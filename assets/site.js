// The skier. Each section declares the line he takes through it, in units of page width measured from the section's
// own top: data-run for the wide drawing and data-run-n for the narrow one, or data-wave (and data-wave-n) on a page
// whose height comes from its words, where the line is a wave generated to fit. data-fit says how tall the section
// was drawn, so a taller window stretches the line with it. The script joins the lines into one course down the page:
// he skis each piece and is in the air between pieces, so every edge between sections is a jump.
// He does not ski uphill: scrolling back up leaves him and his tracks where they are.
//
// The file runs in this order: building the course, drawing the snow, the frame loop, the lift, then start-up.
const site = document.getElementById('portfolio-shell');
const snow = site.querySelector('canvas.snow');
const pen = snow.getContext('2d');
const lift = site.querySelector('svg.lift');           // only on a page with a lift
const ski = site.querySelector('.ski:not(.shadow)');
const shadow = site.querySelector('.ski.shadow');
const narrow = matchMedia('(max-width: 1199px)');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const NS = 'http://www.w3.org/2000/svg';
// The page is lit from the upper left: this is the way its shadows fall, and the way the far wall of a groove faces the light.
const LIGHT = [.9, .44];
const SUN = [LIGHT[0] / Math.hypot(...LIGHT), LIGHT[1] / Math.hypot(...LIGHT)];
const FLOOR = '#2c2c2b', GROOVE = '#070707', LIP = '#a9a8a4', GRAIN = '#ecebe8';
const TONES = [.26, .44, .68, .95];
const SPAN = 48;       // samples in each length of track
const HOOK = 340;      // milliseconds he takes to turn round and be collected by his chair
const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const turnTo = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
// Mostly near, a few far: how far a grain of snow is thrown, as a share of the longest throw.
const throwOf = rnd => Math.min(3, -Math.log(1 - rnd() * .999)) * .5;

let course = null;     // everything derived from layout; rebuilt when the layout changes
let at = 0;            // where he is, as a fractional index into the course. His tracks run to here.
let started = false;   // false until the first run begins
let arriving = false;  // on his way in from the top of the page, at his own pace
let carve = 0;         // how far his skis are turned into the current turn
let impact = 0;        // the dip as he lands a jump, 1 fading to 0
let turn = 0, turnGoal = 0; // the sideways stop
let ride = null;       // set while he is on the lift
let timed = null;      // set on a page that plays his run on a clock: { e } is how much of it has played, 0 to 1
let raf = 0, last = 0;
let idleTimer, meltTimer;
const pose = { x: 0, y: 0, a: 0 };   // where he was last drawn
const flying = [];                   // snow that is in the air this frame
// The snow is drawn on one canvas a little over two windows tall, which is moved to stay under the window
// as the page scrolls. (The alternative, a canvas the length of the page, is past what a phone will allocate.)
const win = { top: 0, scale: 1 };
// The window height the canvas is sized for. Not innerHeight itself: on a phone that changes every time the
// browser's toolbar slides away, and each change would mean a new canvas.
let tall = innerHeight;

// Asks for a frame. A frame that was asked for and never came (a page brought back from the back-forward cache can
// lose one, and so can a browser that stalls) must not block every request after it, so a stale one is dropped.
let askedAt = 0;
const queue = () => {
  const now = performance.now();
  if (raf && now - askedAt > 500) { cancelAnimationFrame(raf); raf = 0; }
  if (!raf) { raf = requestAnimationFrame(tick); askedAt = now; }
};
// He is hidden in the stylesheet until the script has put him somewhere: the frame loop shows him, straight after
// placing him, so there is never a frame with him on show at the corner of the page where an unplaced image sits.
let seen = false;
const show = on => { seen = on; ski.style.visibility = shadow.style.visibility = on ? 'visible' : 'hidden'; };

// ---------------------------------------------------------------- Building the course

// Moves a path written from a section's top to where that section sits on the page.
// Every command used here (M C L Q T) takes x y pairs, so every second number is a y.
function shift(d, dy, sy) {
  let i = 0;
  return d.replace(/-?\d*\.?\d+/g, n => (i++ % 2 ? +(+n * sy + dy).toFixed(2) : n));
}

// A wave down a section of any height: "x amplitude period start tail".
function wave(spec, height) {
  const [x, amp, per, y0 = 0, tail = 0] = spec.split(' ').map(Number);
  let d = 'M' + x + ' ' + y0 + ' Q' + (x + amp) + ' ' + (y0 + per / 4) + ' ' + x + ' ' + (y0 + per / 2);
  for (let y = y0 + per; y < height - tail; y += per / 2) d += ' T' + x + ' ' + y.toFixed(2);
  return d;
}

function build() {
  const cq = site.clientWidth / 100;
  const isNarrow = narrow.matches;
  const K = +(site.dataset[isNarrow ? 'kN' : 'k'] || (isNarrow ? 2.7 : 1));
  const top0 = site.getBoundingClientRect().top + scrollY;
  // His skis sit this far apart in the drawing of him, so his tracks do too.
  const skiWide = parseFloat(getComputedStyle(ski).getPropertyValue('--ski')) || 7.6 * K, stance = skiWide * .114;
  flying.length = 0;

  const step = .3 * Math.sqrt(K);
  const samples = [], pieces = [], landings = [];
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let prev = null;
  const ruler = mk('svg', { width: 0, height: 0, style: 'position:absolute' }), probe = mk('path', {});
  ruler.append(probe);
  site.append(ruler);
  site.querySelectorAll('[data-run], [data-wave]').forEach(el => {
    const top = (el.getBoundingClientRect().top + scrollY - top0) / cq, h = el.offsetHeight / cq;
    const spec = el.dataset[isNarrow ? 'runN' : 'run'] || (el.dataset.wave && wave(el.dataset[isNarrow ? 'waveN' : 'wave'], h));
    if (!spec) return;
    const drawnAt = +(el.dataset[isNarrow ? 'fitN' : 'fit'] || 0), stretch = drawnAt ? h / drawnAt : 1;
    spec.split('|').map(s => s.trim()).filter(Boolean).forEach(local => {
      probe.setAttribute('d', shift(local, top, stretch));
      const len = probe.getTotalLength(), a = probe.getPointAtLength(0);
      if (prev) {
        // In the air: a straight line from the lip to the landing, with no track under it.
        const n = Math.max(8, Math.round(Math.hypot(a.x - prev.x, a.y - prev.y) / step));
        for (let k = 1; k < n; k++) { const u = k / n; samples.push({ x: prev.x + (a.x - prev.x) * u, y: prev.y + (a.y - prev.y) * u, air: Math.sin(Math.PI * u) }); }
        landings.push(samples.length);
      }
      const first = samples.length;
      for (let l = 0; l < len; l += step) { const p = probe.getPointAtLength(l); samples.push({ x: p.x, y: p.y, air: 0 }); }
      const e = probe.getPointAtLength(len);
      samples.push({ x: e.x, y: e.y, air: 0 });
      pieces.push([first, samples.length - 1]);
      prev = e;
    });
  });
  ruler.remove();
  const n = samples.length;
  if (!n) { course = null; ski.hidden = shadow.hidden = snow.hidden = true; return; }
  ski.hidden = shadow.hidden = snow.hidden = false;
  let ym = -1e9;
  samples.forEach((s, i) => {
    // Heading from a wide span, so it turns as steadily as he does and does not twitch at each sample.
    const a = samples[Math.max(0, i - 5)], b = samples[Math.min(n - 1, i + 5)];
    s.a = Math.atan2(b.y - a.y, b.x - a.x);
    s.nx = -Math.sin(s.a); s.ny = Math.cos(s.a);
    ym = Math.max(ym, s.y); s.ym = ym;
  });
  // How hard he is turning at each point: positive is a turn towards his right-hand side as drawn.
  for (let i = 0; i < n; i++) {
    const s = samples[i], a = samples[Math.max(0, i - 4)], b = samples[Math.min(n - 1, i + 4)];
    s.bend = s.air || a.air || b.air ? 0 : turnTo(a.a, b.a) / (8 * step);
  }
  // Pressure on his edges. It follows the turn but peaks late: a skier is heaviest coming out of the fall line,
  // not going into it. So the pressure at a point is the tightness of the line a little way back, averaged.
  // (The narrow drawing only has room for gentle turns beside the words, so there a gentle turn counts as a full one.)
  const full = isNarrow ? .13 : .2;
  const raw = samples.map(s => (s.air ? 0 : smooth(.02, full, Math.abs(s.bend) * K)));
  const lag = Math.round(.9 * K / step), spread = Math.round(.8 * K / step);
  samples.forEach((s, i) => {
    let sum = 0, count = 0;
    for (let j = i - lag - spread; j <= i - lag + spread; j++) if (j >= 0 && j < n) { sum += raw[j]; count++; }
    s.p = s.air || !count ? 0 : sum / count;
    s.hit = 0;
  });
  // Both skis come down hard off a jump.
  landings.forEach(l => { for (let j = 0; j < 12 && l + j < n; j++) samples[l + j].hit = Math.pow(1 - j / 12, 1.5); });

  // His tracks are cut into the snow, not drawn on it. Each ski leaves a groove whose width is the pressure on it:
  // a hairline where he is running flat between turns, opening out through each turn, wider under the outside ski
  // than the inside one. The wall of the groove that faces the light is bright and the rest is in shadow, so a track
  // heading one way is lit differently from the same track coming back.
  // Each groove is one outline, filled. (Stroked lengths laid end to end, the earlier way, show their joins.)
  const band = () => ({ ax: new Float32Array(n), ay: new Float32Array(n), bx: new Float32Array(n), by: new Float32Array(n) });
  const rib = [0, 1].map(() => ({ floor: band(), dark: band(), lip: band() }));
  const lay = (r, i, cx, cy, s, off, half) => {
    r.ax[i] = cx + s.nx * (off + half); r.ay[i] = cy + s.ny * (off + half); r.bx[i] = cx + s.nx * (off - half); r.by[i] = cy + s.ny * (off - half);
  };
  samples.forEach((s, i) => {
    const lit = s.nx * SUN[0] + s.ny * SUN[1], facing = Math.pow(Math.abs(lit), .75), q = clamp(s.bend * K / .04, -1, 1);
    for (const side of [0, 1]) {
      const sg = side ? -1 : 1, share = .72 - .28 * q * sg;
      const hw = K * (.05 + .16 * Math.min(1, (.08 + .92 * s.p) * share + s.hit));
      const cx = s.x + s.nx * sg * stance / 2, cy = s.y + s.ny * sg * stance / 2;
      // Three tones across the groove: the wall nearer the light is in its own shadow, the packed floor is a shade
      // paler than the snow around it, and the far wall catches the light and stands a little proud of the edge.
      lay(rib[side].floor, i, cx, cy, s, 0, hw);
      lay(rib[side].dark, i, cx, cy, s, -lit * hw * .6, hw * .4 * facing);
      lay(rib[side].lip, i, cx, cy, s, lit * hw * .78, (hw * .4 + .014 * K) * facing);
    }
  });
  // Cut into lengths only so a frame can skip the ones it is not near. They overlap, so no join lies on an edge.
  const reach = stance / 2 + .4 * K + .3, spans = [];
  pieces.forEach(([first, lastOne]) => {
    for (let a = first; a < lastOne; a += SPAN) {
      const b = Math.min(lastOne, a + SPAN + 2), sp = { a, b, x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
      for (let i = a; i <= b; i++) { const s = samples[i]; sp.x0 = Math.min(sp.x0, s.x - reach); sp.y0 = Math.min(sp.y0, s.y - reach); sp.x1 = Math.max(sp.x1, s.x + reach); sp.y1 = Math.max(sp.y1, s.y + reach); }
      spans.push(sp);
    }
  });

  // Snow. Each grain knows where it left his ski and where it comes to rest: as he passes it is thrown from the one
  // to the other and stays there. It comes off the outside ski, outwards and on down the hill, more of it and further
  // the harder he is turning, so each turn leaves a plume that is thick against the track and thins out.
  const grains = [], marks = [];
  const grain = (x, y, idx, ox, oy, near) => grains.push(newGrain(x, y, idx, ox, oy, near, cq, rnd));
  const fan = (s, idx, spreadBy, near1, far1, count) => {
    for (let j = 0; j < count; j++) {
      const a = s.a + (rnd() - .5) * spreadBy, f = throwOf(rnd), r = K * (near1 + f * far1);
      grain(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, idx, s.x, s.y, 1 - f / 1.6);
    }
  };
  for (let i = 4; i < n - 4; i++) {
    const s = samples[i];
    if (s.air) continue;
    const e = s.p, out = s.bend > 0 ? -1 : 1, tx = Math.cos(s.a), ty = Math.sin(s.a);
    const ox = s.x + s.nx * out * stance / 2, oy = s.y + s.ny * out * stance / 2;
    if (e < .2) {
      // Running flat he still raises a little dust off the tails.
      if (i % 9 === 0 && rnd() < .5) { const side = rnd() < .5 ? -1 : 1, r = K * (.5 + rnd() * .7); grain(s.x + s.nx * side * r - tx * rnd() * K, s.y + s.ny * side * r - ty * rnd() * K, i + 1, s.x, s.y, .35); }
      continue;
    }
    const want = e * e * 3.2 / Math.sqrt(K);
    for (let g = Math.floor(want) + (rnd() < want % 1 ? 1 : 0); g > 0; g--) {
      // (Not as far on the narrow drawing, where the words are close by.)
      const fwd = .12 + rnd() * .95, f = throwOf(rnd), r = K * (isNarrow ? .6 : 1) * (.3 + f * (.8 + 2.7 * e));
      const dx = (Math.cos(fwd) * s.nx * out + Math.sin(fwd) * tx) * r, dy = (Math.cos(fwd) * s.ny * out + Math.sin(fwd) * ty) * r;
      grain(ox + dx, oy + dy, i + 2, ox, oy, 1 - f / 1.5);
    }
  }
  landings.forEach(i => fan(samples[i], i, 2.4, .4, 2.6, 46));
  // Where he stops for good the snow goes on ahead of him, clear of where he is standing.
  fan(samples[n - 1], n - 2, 1.5, 1.5, 1.5, 84);
  grains.sort((a, b) => a.idx - b.idx);
  // Pole plants: one small hole on the inside of each new turn, where he reaches for it.
  pieces.forEach(([first, lastOne]) => {
    let sign = 0, since = 99;
    for (let i = first + 3; i < lastOne - 3; i++, since++) {
      const v = samples[i].bend * K, sg = v > .035 ? 1 : v < -.035 ? -1 : 0;
      if (!sg) continue;
      if (sg !== sign && since > 10) {
        const s = samples[i], d = stance / 2 + 1.1 * K;
        marks.push({ x: s.x + s.nx * sg * d + Math.cos(s.a) * .5 * K, y: s.y + s.ny * sg * d + Math.sin(s.a) * .5 * K, r: .085 * K, idx: i });
        since = 0;
      }
      sign = sg;
    }
  });

  const ops = [...site.querySelectorAll('.op')].map(el => { const r = el.getBoundingClientRect(); return { el, left: r.left, top: r.top + scrollY, h: r.height }; });
  // shown and planted count the grains and pole marks laid so far; drawn is how far the tracks were last painted to;
  // loose holds the snow thrown by his stops, which is not part of the course.
  course = { cq, K, skiWide, stance, reach, n, samples, spans, rib, grains, marks, landings, top0, ops, loose: [], stops: 0, shown: 0, planted: 0, drawn: 0, stale: true };
}

// One grain of snow: where it lies (x, y), where it left his ski (ox, oy), its half-width h, which of the four
// tones it is, the point on the course that throws it, and how long it is in the air. t0 is set while it is flying.
function newGrain(x, y, idx, ox, oy, near, cq, rnd) {
  return { x, y, idx, ox, oy, h: (.8 + 1.5 * Math.pow(rnd(), 2.5)) / 2 / cq, b: clamp(Math.floor((near - rnd() * .45) * 4), 0, 3), t: 220 + rnd() * 380, t0: 0, cx: ox, cy: oy, cs: .55 };
}

// ---------------------------------------------------------------- Drawing the snow

// Keeps the canvas under the window. Answers true when everything on it must be drawn again, or with the strip
// (in page units) that has come into view, or false when nothing moved.
function fitWindow() {
  const c = course, vh = innerHeight, W = site.clientWidth, pageH = site.clientHeight;
  const H = Math.min(pageH, Math.ceil(tall * 2.3 / 4) * 4), S = scrollY - c.top0;
  // Whole quarter steps of scale and whole fours of offset, so the drawing lands on the same pixels wherever the canvas sits.
  const scale = Math.max(1, Math.floor(Math.min(devicePixelRatio || 1, Math.sqrt(9e6 / (W * H))) * 4) / 4);
  let fresh = false;
  if (snow.width !== Math.round(W * scale) || snow.height !== Math.round(H * scale)) {
    snow.width = Math.round(W * scale); snow.height = Math.round(H * scale);
    snow.style.height = H + 'px';
    win.scale = scale; fresh = true;
  }
  if (fresh || (S < win.top + vh * .15 && win.top > 0) || (S + vh > win.top + H - vh * .15 && win.top + H < pageH)) {
    const top = clamp(Math.round((S - (H - vh) * .6) / 4) * 4, 0, Math.max(0, pageH - H)), by = top - win.top;
    if (!by && !fresh) return false;
    win.top = top; snow.style.transform = 'translateY(' + top + 'px)';
    if (fresh || Math.abs(by) > H * .8 || (by * scale) % 1) return true;
    // Most of what is drawn is still under the window. Slide it across and draw only the strip that has come into view:
    // drawing the lot again costs a frame or two every time the canvas moves, which shows on the ride up.
    pen.save(); pen.setTransform(1, 0, 0, 1, 0, 0); pen.globalCompositeOperation = 'copy'; pen.drawImage(snow, 0, -by * scale); pen.restore();
    return by < 0 ? [0, top / c.cq, 100, (top - by) / c.cq] : [0, (top + H - by) / c.cq, 100, (top + H) / c.cq];
  }
  return false;
}

// One side of a groove from sample a to sample b, as far as he has got.
function outline(r, a, b, head) {
  const e = Math.min(b, Math.floor(head)), f = head - e;
  pen.moveTo(r.ax[a], r.ay[a]);
  for (let i = a + 1; i <= e; i++) pen.lineTo(r.ax[i], r.ay[i]);
  if (e < b && f > 0) {
    pen.lineTo(mix(r.ax[e], r.ax[e + 1], f), mix(r.ay[e], r.ay[e + 1], f));
    pen.lineTo(mix(r.bx[e], r.bx[e + 1], f), mix(r.by[e], r.by[e + 1], f));
  }
  for (let i = e; i >= a; i--) pen.lineTo(r.bx[i], r.by[i]);
  pen.closePath();
}

// Draws the snow. With a box (in page units) only that much is wiped and drawn again: the frame-to-frame case,
// where all that has changed is the length under him and the snow in the air around him.
function paint(box) {
  const c = course, s = win.scale, u = s * c.cq, dy = win.top * s;
  let x0 = 0, y0 = 0, x1 = snow.width, y1 = snow.height;
  if (box) {
    x0 = Math.max(0, Math.floor(box[0] * u) - 1); y0 = Math.max(0, Math.floor(box[1] * u - dy) - 1);
    x1 = Math.min(x1, Math.ceil(box[2] * u) + 1); y1 = Math.min(y1, Math.ceil(box[3] * u - dy) + 1);
    if (x1 <= x0 || y1 <= y0) return;
  }
  pen.save();
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.beginPath(); pen.rect(x0, y0, x1 - x0, y1 - y0); pen.clip();
  pen.clearRect(x0, y0, x1 - x0, y1 - y0);
  pen.setTransform(u, 0, 0, u, 0, -dy);
  const bx0 = x0 / u, bx1 = x1 / u, by0 = (y0 + dy) / u, by1 = (y1 + dy) / u;
  const near = c.spans.filter(sp => sp.a < c.drawn && sp.x0 < bx1 && sp.x1 > bx0 && sp.y0 < by1 && sp.y1 > by0);
  if (near.length) {
    for (const [part, tone] of [['floor', FLOOR], ['dark', GROOVE], ['lip', LIP]]) {
      pen.beginPath();
      for (const sp of near) { outline(c.rib[0][part], sp.a, sp.b, c.drawn); outline(c.rib[1][part], sp.a, sp.b, c.drawn); }
      pen.fillStyle = tone; pen.fill();
    }
  }
  for (let i = 0; i < c.planted; i++) {
    const m = c.marks[i];
    if (m.x < bx0 - 1 || m.x > bx1 + 1 || m.y < by0 - 1 || m.y > by1 + 1) continue;
    pen.fillStyle = GROOVE; pen.beginPath(); pen.arc(m.x, m.y, m.r, 0, 6.2832); pen.fill();
    pen.fillStyle = LIP; pen.beginPath(); pen.arc(m.x + SUN[0] * m.r * .7, m.y + SUN[1] * m.r * .7, m.r * .5, 0, 6.2832); pen.fill();
  }
  // Snow lying still is set on whole pixels, so a grain is a crisp speck and not a smudge. Snow in the air is not.
  pen.fillStyle = GRAIN;
  for (let b = 0; b < 4; b++) {
    let any = false;
    pen.beginPath();
    const put = g => {
      if (g.b !== b) return;
      if (g.t0) {
        const h = g.h * g.cs;
        if (g.cx + h < bx0 || g.cx - h > bx1 || g.cy + h < by0 || g.cy - h > by1) return;
        pen.rect(g.cx - h, g.cy - h, 2 * h, 2 * h);
      } else {
        if (g.x + g.h < bx0 || g.x - g.h > bx1 || g.y + g.h < by0 || g.y - g.h > by1) return;
        const side = Math.max(1, Math.round(2 * g.h * u)) / u;
        pen.rect(Math.round((g.x - g.h) * u) / u, Math.round((g.y - g.h) * u) / u, side, side);
      }
      any = true;
    };
    for (let i = 0; i < c.shown; i++) put(c.grains[i]);
    for (const g of c.loose) put(g);
    if (any) { pen.globalAlpha = TONES[b]; pen.fill(); }
  }
  pen.restore();
}

// Brings his tracks and the snow up to a point on the course. `live` is true when he is actually skiing past:
// then the snow is thrown. When the course is only being brought up to date (a resize, a restored scroll) it is just there.
// It only ever goes forward. Starting again is wipe()'s job.
function trail(k, live, now = performance.now()) {
  const c = course;
  const fit = fitWindow(), all = fit === true || c.stale;
  let box = null;
  const grow = (x, y, m) => {
    if (!box) { box = [x - m, y - m, x + m, y + m]; return; }
    if (x - m < box[0]) box[0] = x - m; if (y - m < box[1]) box[1] = y - m;
    if (x + m > box[2]) box[2] = x + m; if (y + m > box[3]) box[3] = y + m;
  };
  c.stale = false;
  if (k > c.drawn) for (let i = Math.max(0, Math.floor(c.drawn) - 2), e = Math.min(c.n - 1, Math.ceil(k) + 1); i <= e; i++) grow(c.samples[i].x, c.samples[i].y, c.reach);
  c.drawn = Math.max(c.drawn, k);
  let thrown = 0;
  while (c.shown < c.grains.length && c.grains[c.shown].idx <= k) {
    const g = c.grains[c.shown++];
    grow(g.x, g.y, g.h + .2);
    if (live && thrown++ < 70) { g.t0 = now; g.cx = g.ox; g.cy = g.oy; g.cs = .55; flying.push(g); }
  }
  while (c.planted < c.marks.length && c.marks[c.planted].idx <= k) { const m = c.marks[c.planted++]; grow(m.x, m.y, m.r * 2 + .2); }
  // Thrown fast off the edge, slowing as it lands.
  for (let j = flying.length - 1; j >= 0; j--) {
    const g = flying[j], t = (now - g.t0) / g.t;
    grow(g.cx, g.cy, g.h + .2);
    if (t >= 1) { g.t0 = 0; grow(g.x, g.y, g.h + .2); flying.splice(j, 1); continue; }
    const e = 1 - Math.pow(1 - t, 3);
    g.cx = mix(g.ox, g.x, e); g.cy = mix(g.oy, g.y, e); g.cs = .55 + .45 * e;
    grow(g.cx, g.cy, g.h + .2);
  }
  if (all) { paint(); return; }
  if (fit) paint(fit);
  if (box) paint(box);
}

// Clean snow: nothing laid, nothing in the air.
function wipe() {
  const c = course;
  for (const g of flying) g.t0 = 0;
  flying.length = 0;
  c.loose = []; c.stops = 0; c.shown = c.planted = 0; c.drawn = 0; c.stale = true;
}

// ---------------------------------------------------------------- The frame loop

// Where down the course the scroll position puts him. He rides a little above the middle of the window,
// and over the last stretch of the page that point drifts down so he reaches the end of his line when the page does.
function indexFor(S) {
  const c = course, vh = innerHeight, max = document.documentElement.scrollHeight - vh;
  if (max <= 0) return c.n - 1;
  const e1 = (c.samples[c.n - 1].ym * c.cq + c.top0 - max) / vh;
  const f = .46 + (e1 - .46) * smooth(.86, 1, clamp(S / max, 0, 1));
  const target = (S + vh * f - c.top0) / c.cq;
  let lo = 0, hi = c.n - 1;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (c.samples[mid].ym < target) lo = mid + 1; else hi = mid; }
  return lo;
}

function place(el, x, y, a, sc) {
  el.style.transform = 'translate(calc(' + x.toFixed(2) + 'cqw - 50%), calc(' + y.toFixed(2) + 'cqw - 50%)) rotate(' + a.toFixed(3) + 'rad) scale(' + sc.toFixed(3) + ')';
}

// Him on his skis at the point `at`: where, which way he faces, and how far off the ground.
function skiPose(moving) {
  const c = course, i = Math.floor(at), f = at - i, a = c.samples[i], b = c.samples[Math.min(c.n - 1, i + 1)];
  // While he is moving, his skis are turned a little further round than the line he is travelling: a skidded turn.
  carve += (clamp(mix(a.bend, b.bend, f) * c.K * 1.5, -.26, .26) * moving - carve) * .16;
  let heading = a.a + turnTo(a.a, b.a) * f + carve;
  // And he leans into it: his body rides inside the arc his skis are cutting, so the tracks swing out wide of him.
  const lean = carve / .26 * .55 * c.K;
  const x = mix(a.x, b.x, f) - Math.sin(heading) * lean, y = mix(a.y, b.y, f) + Math.cos(heading) * lean;
  // He turns across the hill to stop: at the end of the course, and whenever the page stops under him.
  if (at > c.n - 6) heading += (at - (c.n - 6)) / 5 * 1.25;
  heading += turn * 1.15;
  return { x, y, heading, air: mix(a.air, b.air, f) };
}

function tick(now) {
  raf = 0;
  const c = course;
  if (!c || !started) { window.flBusy = false; return; }
  // The time since the last frame, kept sane: a long gap (a hidden tab) counts as one frame, and so does no gap at
  // all. Two frames can arrive with the same timestamp, and dividing by that zero would leave a NaN in his pose
  // that never clears, freezing him where he stood.
  const gap = now - last;
  const dt = gap > 120 || gap < 1 ? 16 : Math.min(48, gap);
  last = now;
  // On the lift the script moves the page, in the same frame that places him, so the two cannot drift apart by a frame.
  const S = ride ? haul(now) : scrollY;
  const goal = timed ? timed.e * (c.n - 1) : Math.max(indexFor(S), at);
  // The scroll says where he is headed. He gets there on his own momentum: quick to start, easing in as he
  // arrives, so a notch of the wheel is a glide and not a jump. Slower on the run in from the top of the page.
  const was = at;
  if (timed || still.matches) at = goal;
  else at += (goal - at) * (1 - Math.exp(-dt / (arriving ? 430 : 105)));
  if (Math.abs(goal - at) < .03) { at = goal; arriving = false; }
  const moving = still.matches ? 0 : clamp(Math.abs(at - was) / dt / .06, 0, 1);
  trail(at, moving > .04, now);
  // Coming down off a jump he takes the landing in his legs: a quick dip that springs back.
  if (c.landings.some(l => l > was && l <= at)) impact = moving;
  impact *= Math.exp(-dt / 130);

  const p = ride ? liftPose(now, S) : skiPose(moving);
  if (!p) return;      // the ride ended in this frame and a new run has been started
  const h = (.5 + 5 * p.air) * c.K * (1 - .5 * impact);
  place(ski, p.x, p.y, p.heading, 1 + .34 * p.air - .13 * impact);
  place(shadow, p.x + LIGHT[0] * h, p.y + LIGHT[1] * h, p.heading, 1 + .1 * p.air - .13 * impact);
  pose.x = p.x; pose.y = p.y; pose.a = p.heading;
  if (!seen) show(true);

  // Each opening shows you the side of its recess that faces you, so it shifts as it goes past.
  const vh = innerHeight;
  c.ops.forEach(o => {
    if (o.top > S + vh * 1.5 || o.top + o.h < S - vh * .5) return;
    o.el.style.setProperty('--ox', (innerWidth / 2 - o.left).toFixed(1) + 'px');
    o.el.style.setProperty('--oy', (S + vh / 2 - o.top).toFixed(1) + 'px');
  });

  // The theater holds its heavy work until the page is still. Tell it when he is moving without the page moving.
  window.flBusy = arriving || !!ride;
  if (Math.abs(turnGoal - turn) > .01) turn += (turnGoal - turn) * .28; else turn = turnGoal;
  if (at !== goal || turn !== turnGoal || Math.abs(carve) > .004 || impact > .01 || ride || flying.length) queue();
}

// A new run: clean snow, and he drops in from the top of the page.
function newRun() {
  if (!course) return;
  wipe();
  at = 0; carve = 0; turn = turnGoal = 0;
  trail(0);
  snow.classList.remove('melt');
  arriving = started = true;
  queue();
}
// Old tracks melt before a new run.
function melt() {
  snow.classList.add('melt');
  show(false);
  clearTimeout(meltTimer);
  meltTimer = setTimeout(newRun, 560);
}

// When you stop, he stops: skis thrown sideways and a little snow, which stays where it fell.
function settle() {
  const c = course;
  if (!c || ride || timed || still.matches) return;
  const k = Math.round(at);
  // Back at the top with him somewhere below, out of sight: that run is over.
  if (scrollY < 4 && c.samples[k].y * c.cq + c.top0 > innerHeight + 60) { melt(); return; }
  if (k < 14 || k > c.n - 8 || c.samples[k].air || k < indexFor(scrollY) - 2) return;
  turnGoal = 1;
  if (c.stops < 40 && !c.loose.some(g => Math.abs(g.idx - k) < 30)) {
    const s = c.samples[k], now = performance.now();
    for (let j = 0; j < 34; j++) {
      const a = s.a + (Math.random() - .5) * 1.5, f = throwOf(Math.random), r = c.K * (1.5 + f * 2);
      const g = newGrain(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, k, s.x, s.y, 1 - f / 1.6, c.cq, Math.random);
      g.t0 = now;
      c.loose.push(g); flying.push(g);
    }
    c.stops++;
  }
  queue();
}

addEventListener('scroll', () => {
  // Once you take over, he keeps up with you: the unhurried pace is only for the run in.
  arriving = false;
  turnGoal = 0;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(settle, 420);
  queue();
}, { passive: true });

// ---------------------------------------------------------------- The lift

// "Back to top" puts up a chairlift from where he is standing to the top of his run and takes him up it, past the
// tracks he has just made. He is off the top as the page arrives, and drops in again from the same place.
function takeLift() {
  const c = course, from = scrollY, vh = innerHeight;
  const plain = () => scrollTo({ top: 0, behavior: still.matches ? 'auto' : 'smooth' });
  if (ride) return;
  // No lift on this page, or nothing to ride: just go up. Stopping at the top starts his next run.
  if (still.matches || !lift || !c || !started || from < vh * .6) { plain(); return; }
  const f0 = (pose.y * c.cq + c.top0 - from) / vh, top = c.samples[0];
  if (f0 < .05 || f0 > 1.05 || pose.y - top.y < 20) { plain(); return; }
  // from and sent: where the page was when he got on, and where the lift last put it. length: milliseconds for the
  // climb. x0, y0, a0: where he stood and which way he faced. f0, fm, spot: how far down the window he is at the
  // start, in the middle of the ride, and now. cut and over: when the visitor took the page back, and when he left the window.
  const r = { t0: performance.now(), from, sent: from, grade: 0, length: clamp(1400 + from * .5, 2400, 3600), x0: pose.x, y0: pose.y, a0: pose.a, a1: Math.atan2(top.y - pose.y, top.x - pose.x), f0, fm: Math.min(f0, .56), spot: f0, cut: 0, over: 0, melted: false };
  r.lift = stringLift(r, top);
  ride = r;
  turnGoal = 0;
  // The class goes on the lift itself. (On the page wrapper it would have every element on the page restyled, twice a ride.)
  lift.classList.add('on'); liftOver.classList.add('on');
  for (const [name, opts] of HANDS) addEventListener(name, handBack, opts);
  queue();
}
// Anything the visitor does to move the page themselves gives it back to them, and he finishes the ride on his own.
const HANDS = [['wheel', { passive: true }], ['touchstart', { passive: true }], ['pointerdown', { passive: true }], ['keydown', undefined]];
function handBack() {
  if (ride && !ride.cut && !ride.over) ride.cut = performance.now();
  queue();
}
// Ends a ride wherever it has got to. The snow may already be melting for the new run, so that is undone here too.
function cancelRide() {
  for (const [name, opts] of HANDS) removeEventListener(name, handBack, opts);
  ride = null;
  lift.classList.remove('on'); liftOver.classList.remove('on');
  snow.classList.remove('melt');
}
function endRide() {
  cancelRide();
  newRun();
}

// Moves the page for this frame of the ride and answers with where it now is.
function haul(now) {
  const r = ride;
  // If the page is not where the lift last put it, something else moved it (the scrollbar, say): hand it back.
  if (!r.cut && Math.abs(scrollY - r.sent) > 3) handBack();
  if (r.cut) return scrollY;
  const g = r.grade = clamp((now - r.t0 - HOOK) / r.length, 0, 1);
  scrollTo(0, r.from * (1 - g * g * g * (g * (g * 6 - 15) + 10)));
  return r.sent = scrollY;
}

// Him on the lift. He goes up the rope facing the way it goes, holding his place in the window while the page comes
// down past him, then carries on off the top. Answers nothing once he has gone and the next run has begun.
function liftPose(now, S) {
  const c = course, r = ride, L = r.lift, hooked = smooth(0, HOOK, now - r.t0);
  let spot;
  if (r.cut) {
    // The visitor took the page back: he finishes the ride on his own and the page is theirs.
    const o = clamp((now - r.cut) / 560, 0, 1);
    spot = mix(r.spot, -.3, o * o);
    if (o === 1) r.over = r.over || now;
  } else {
    spot = r.spot = mix(mix(r.f0, r.fm, smooth(0, .4, r.grade)), -.24, smooth(.6, 1, r.grade));
    if (r.grade === 1) r.over = r.over || now;
  }
  if ((r.cut || r.grade > 1 - 520 / r.length) && !r.melted) { r.melted = true; snow.classList.add('melt'); }
  if (r.over && now - r.over > 200) { endRide(); return null; }
  const y = (S + spot * innerHeight - c.top0) / c.cq, gone = (y - r.y0) / L.ty;
  // Each tower gives the chair a knock as its grip runs over the sheaves. Before that, a slower swing as it takes his weight.
  if (gone > L.towers[L.next]) { L.next++; L.knock = now; }
  const swing = .07 * hooked * Math.exp(-(now - r.t0) / 900) * Math.sin((now - r.t0) / 150) + .04 * Math.exp(-(now - L.knock) / 220) * Math.sin((now - L.knock) / 48);
  // While he turns round, his chair comes off the wheel and up behind him, slowing to collect him.
  moveLift(L, gone - L.lead * (1 - hooked));
  // He rides at the rope's height: his shadow is close under him at the station and furthest off at a tower.
  return { x: r.x0 + L.tx * gone, y, heading: r.a0 + turnTo(r.a0, r.a1) * hooked + swing, air: hooked * (L.high(gone) / c.K - .5) / 5 };
}

// Builds the lift for one ride and answers with the parts the ride moves. It is a chairlift seen from above: a rope in
// two strands round a wheel at the bottom, towers that carry both strands on a crossarm, and chairs hung from the rope,
// his among them. It is drawn in the rope's own coordinates (along it, across it), so every part is a plain rectangle
// or line. The rope and the chairs' grips go above him and the seats below: he hangs under the rope and sits on the seat.
// Height is what the shadows are for. The rope is low at the station, climbs to the first tower and sags between
// towers, and every shadow falls as far from its part as that part is high. So the rope's shadow is a row of shallow
// scallops, and a chair's shadow drifts towards it and away again as the chair crosses a span.
let liftOver = null;
function stringLift(r, summit) {
  const c = course, K = c.K, px = 1 / c.cq, gap = 2.6 * K, top = 3 * K, low = .3 * top, sag = .26 * top;
  const len = Math.hypot(summit.x - r.x0, summit.y - r.y0), tx = (summit.x - r.x0) / len, ty = (summit.y - r.y0) / len, nx = -ty, ny = tx;
  // Where a shadow falls for each unit of height, along the rope and across it.
  const fa = LIGHT[0] * tx + LIGHT[1] * ty, fb = LIGHT[0] * nx + LIGHT[1] * ny;
  // foot: the wheel. head: well past the top of the page. seatAt: his seat is behind the middle of the drawing of him.
  const foot = -2.9 * K, head = len + 70, half = 1.9 * K, seatAt = -c.skiWide * .148, every = 34 * K, span = 46 * K;
  const towers = [];
  for (let a = 9 * K; a < len + span; a += span) towers.push(a);
  const high = a => {
    if (a <= foot) return low;
    if (a < towers[0]) return low + (top - low) * smooth(foot, towers[0], a);
    const u = (a - towers[0]) / span % 1;
    return a >= towers[towers.length - 1] ? top : top - sag * 4 * u * (1 - u);
  };
  const fall = (a, b, h) => 'translate(' + (a + fa * h).toFixed(2) + ' ' + (b + fb * h).toFixed(2) + ')';
  const w = n => (n * px).toFixed(3);

  const view = '0 0 100 ' + (site.clientHeight / c.cq).toFixed(2), matrix = 'matrix(' + [tx, ty, nx, ny, r.x0, r.y0].map(v => v.toFixed(4)).join(' ') + ')';
  if (!liftOver) { liftOver = lift.cloneNode(false); liftOver.classList.add('over'); site.append(liftOver); }
  lift.setAttribute('viewBox', view); liftOver.setAttribute('viewBox', view);

  // It puts itself up from the bottom: the rope runs out up the hill and each tower and chair appears as the rope reaches it.
  const pace = innerHeight / c.cq / 420;
  const late = (el, a) => { el.animate({ opacity: [0, 1] }, { duration: 160, delay: Math.max(0, a - foot) / pace, fill: 'backwards' }); return el; };
  // A rope, or its shadow, running out. (A path and not a line: pathLength on a line is not honoured everywhere.)
  const run = (cls, d, wide) => {
    const el = mk('path', { class: cls, d, pathLength: 1, 'stroke-dasharray': 1, 'stroke-width': w(wide) });
    el.animate({ strokeDashoffset: [1, 0] }, { duration: (head - foot) / pace, easing: 'linear', fill: 'backwards' });
    return el;
  };
  const rope = (cls, b, wide) => run(cls, 'M' + foot.toFixed(2) + ' ' + b.toFixed(2) + 'L' + head.toFixed(2) + ' ' + b.toFixed(2), wide);
  const ropeShadow = b => {
    let d = '';
    for (let a = foot; a <= head; a += 1.5 * K) d += (d ? 'L' : 'M') + (a + fa * high(a)).toFixed(2) + ' ' + (b + fb * high(a)).toFixed(2);
    return run('', d, 1.6);
  };

  const under = mk('g', { transform: matrix }), over = mk('g', { transform: matrix }), shade = mk('g', { class: 'shade' }), seats = mk('g', {});
  const clip = mk('clipPath', { id: 'lift-above-station' });
  clip.append(mk('rect', { x: foot, y: -500, width: head - foot + 100, height: 1000 }));
  // ups and downs: the sets of chairs on each strand. casts: every chair's shadow. next and knock: the tower he
  // reaches next, and when he last passed one. lead: how far back his chair starts.
  const L = { ups: [], downs: [], casts: [], towers, high, fa, fb, tx, ty, next: 0, knock: -1e9, lead: 2.7 * K, radius: gap / 2, hub: foot.toFixed(2) + ' ' + (gap / 2).toFixed(2) };
  // A set of chairs that moves as one. Clipped at the wheel, where a chair leaves one strand for the other.
  const band = (parent, list) => { const hold = mk('g', { 'clip-path': 'url(#lift-above-station)' }), g = mk('g', {}); hold.append(g); parent.append(hold); list.push(g); return g; };

  shade.append(ropeShadow(0), ropeShadow(gap), late(mk('circle', { r: gap / 2, transform: fall(foot, gap / 2, low), 'stroke-width': w(1.6) }), foot));
  over.append(rope('rope back', gap, 1.1), rope('rope', 0, 1.3));
  // The wheel, turning with the rope.
  const wheel = mk('g', {});
  L.spokes = mk('g', {});
  for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3, dx = Math.cos(a) * gap / 2, dy = Math.sin(a) * gap / 2; L.spokes.append(mk('line', { class: 'rope back', x1: foot - dx, y1: gap / 2 - dy, x2: foot + dx, y2: gap / 2 + dy, 'stroke-width': w(1) })); }
  wheel.append(L.spokes, mk('circle', { class: 'rope', cx: foot, cy: gap / 2, r: gap / 2, 'stroke-width': w(1.3) }), mk('circle', { class: 'hub', cx: foot, cy: gap / 2, r: .3 * K, 'stroke-width': w(1.2) }));
  over.append(late(wheel, foot));

  for (const a of towers) {
    // The mast stands on the ground, so its shadow starts at its foot and runs out to the shadow of the crossarm.
    shade.append(late(mk('line', { x1: a, y1: gap / 2, x2: a + fa * top, y2: gap / 2 + fb * top, 'stroke-width': w(2.6) }), a));
    // The crossarm, with a train of sheaves over each strand. Its shadow is the same shape in one piece.
    const cast = mk('g', { transform: fall(a, 0, top) }), arm = mk('g', { transform: fall(a, 0, 0) });
    cast.append(mk('line', { x1: 0, y1: -.7 * K, x2: 0, y2: gap + .7 * K, 'stroke-width': w(2.4) }));
    arm.append(mk('line', { class: 'steel', x1: 0, y1: -.7 * K, x2: 0, y2: gap + .7 * K, 'stroke-width': w(2.4) }));
    for (const b of [0, gap]) {
      cast.append(mk('line', { class: 'round', x1: -1.15 * K, y1: b, x2: 1.15 * K, y2: b, 'stroke-width': w(3.4) }));
      arm.append(mk('line', { class: 'sheave', x1: -1.15 * K, y1: b, x2: 1.15 * K, y2: b, 'stroke-width': w(1.2) }));
      for (const along of [-.96, -.32, .32, .96]) arm.append(mk('circle', { class: 'wheel', cx: along * K, cy: b, r: .17 * K }));
    }
    arm.append(mk('circle', { class: 'hub', cx: 0, cy: gap / 2, r: .34 * K, 'stroke-width': w(1.2) }));
    shade.append(late(cast, a));
    over.append(late(arm, a));
  }

  const bands = { 1: [band(seats, L.ups), band(shade, L.ups), band(over, L.ups)], [-1]: [band(seats, L.downs), band(shade, L.downs), band(over, L.downs)] };
  // A chair from above: the seat, a back along the edge behind the rider, an arm at each end, and the bail that hangs it
  // from its grip on the rope. `way` is 1 going up and -1 coming down, because riders face the way they are going.
  const chair = (a, b, way) => {
    const [seatG, castG, gripG] = bands[way], seat = mk('g', { transform: fall(a, b, 0) }), back = -.5 * K * way, front = .46 * K * way;
    seat.append(
      mk('rect', { class: 'pan', x: -.5 * K, y: -half * .97, width: K, height: half * 1.94, rx: .2 * K }),
      mk('line', { class: 'rope', x1: back, y1: -half, x2: front, y2: -half, 'stroke-width': w(1.1) }),
      mk('line', { class: 'rope', x1: back, y1: half, x2: front, y2: half, 'stroke-width': w(1.1) }),
      mk('line', { class: 'rope', x1: back, y1: 0, x2: 0, y2: 0, 'stroke-width': w(1.1) }),
      mk('line', { class: 'steel round', x1: back, y1: -half, x2: back, y2: half, 'stroke-width': w(2.2) }));
    seatG.append(late(seat, a));
    const cast = mk('rect', { class: 'solid', x: a - .55 * K, y: b - half, width: K, height: 2 * half, rx: .22 * K });
    castG.append(late(cast, a));
    L.casts.push({ el: cast, a, way });
    gripG.append(late(mk('rect', { class: 'grip', x: a - .42 * K, y: b - .14 * K, width: .84 * K, height: .28 * K, rx: .1 * K }), a));
  };
  for (let j = -3; j <= 5; j++) chair(seatAt + j * every, 0, 1);
  for (let a = every * .5; a < 2 * len + 160; a += every) chair(a, gap, -1);

  under.append(shade, seats);
  lift.replaceChildren(clip, under);
  liftOver.replaceChildren(over);
  moveLift(L, -L.lead);
  return L;
}

// Runs the rope on by `rope` page units: the chairs on his strand go up with it and the empties on the other come down.
function moveLift(L, rope) {
  const up = 'translate(' + rope.toFixed(2) + ' 0)', down = 'translate(' + (-rope).toFixed(2) + ' 0)';
  for (const g of L.ups) g.setAttribute('transform', up);
  for (const g of L.downs) g.setAttribute('transform', down);
  L.spokes.setAttribute('transform', 'rotate(' + (rope / L.radius * 57.3).toFixed(1) + ' ' + L.hub + ')');
  for (const s of L.casts) { const h = L.high(s.a + s.way * rope); s.el.setAttribute('transform', 'translate(' + (L.fa * h).toFixed(2) + ' ' + (L.fb * h).toFixed(2) + ')'); }
}
document.querySelectorAll('.totop').forEach(b => b.addEventListener('click', e => { e.preventDefault(); takeLift(); }));

// ---------------------------------------------------------------- Start-up, and changes of layout

// A page with nowhere to scroll (the 404) plays his run once, on a clock, and holds on the last frame.
function play(seconds) {
  timed = { e: still.matches ? 1 : 0 };
  started = true;
  queue();
  if (still.matches) return;
  const t0 = performance.now() + 500;
  const step = now => {
    const t = clamp((now - t0) / (seconds * 1000), 0, 1);
    timed.e = .55 * t + .45 * t * t * (3 - 2 * t);
    queue();
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

let width = 0, height = 0, relayTimer;
function relayout() {
  if (site.clientWidth === width && site.clientHeight === height) return;
  width = site.clientWidth; height = site.clientHeight; tall = innerHeight;
  // A new layout is a new course. Once he has arrived he goes where the scroll says, so he is never left outside the
  // window. On his way in he keeps his place instead, as a share of the course: the layout can change under him then
  // (a scrollbar appears, a font arrives), and putting him where the scroll says would end that run on the spot.
  const share = course ? at / course.n : 0;
  if (ride) cancelRide();
  build();
  if (!course) { window.flBusy = false; return; }
  at = !started ? 0 : timed ? timed.e * (course.n - 1) : arriving ? Math.min(course.n - 1, share * course.n) : indexFor(scrollY);
  trail(at);
  if (!started) show(false);
  queue();
}
// Dragging a window's edge changes the size on every frame, and a course is a lot to build: wait for it to stop.
new ResizeObserver(() => { clearTimeout(relayTimer); relayTimer = setTimeout(relayout, 100); }).observe(site);
relayout();
// The canvas is sized from the window as well as the page, so a window that only gets taller still needs a look.
// Small changes are a phone's toolbar coming and going, which the canvas already has room for.
addEventListener('resize', () => { if (course && Math.abs(innerHeight - tall) > 120) { tall = innerHeight; course.stale = true; trail(at); } });
// Coming back to the page (from another tab, or from the back-forward cache) picks up wherever the scroll now is.
addEventListener('pageshow', queue);
document.addEventListener('visibilitychange', () => { if (!document.hidden) queue(); });
// If the visitor turns reduced motion on mid-ride, stop the ride there.
still.addEventListener('change', () => { if (ride) cancelRide(); queue(); });

// The first run starts once the type is in and the page has stopped moving under him.
// (But not for ever: on a slow connection the type can take seconds, and he should not stand waiting for it. If it
// arrives after he has set off, the layout change is handled like any other.)
Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(go => setTimeout(go, 1200))]).then(() => {
  width = 0; relayout();
  if (!course) return;
  if (site.dataset.play) { play(+site.dataset.play); return; }
  setTimeout(() => {
    if (!course || started) return;
    // Already partway down the page (a reload, a link to a section) or no motion wanted: he is simply there.
    if (scrollY > innerHeight * .5 || still.matches) { started = true; at = indexFor(scrollY); trail(at); queue(); }
    else newRun();
  }, 260);
});
