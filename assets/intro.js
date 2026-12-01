// The way into the theater. The lit wall pulls in to become the cinema screen, the room is drafted
// around it in pencil, far wall first and your own row last, and then the real room comes up under the lines.
//
// The drawing is not a picture. It is projected here from the theater's own dimensions through the
// theater's own camera (both copied from room.js), so each line lies on the edge it describes when the
// 3D room appears. The alternative, a traced illustration, could not match the room at every window shape.
const dialog = document.getElementById('theater');
const opener = document.getElementById('theater-entry');
const stage = document.getElementById('theater-stage');
const intro = document.getElementById('theater-intro');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const NS = 'http://www.w3.org/2000/svg';
const PAPER = '#060607', INK = '#ecebe8', LINE = '#9b9a95', FINE = '#6a6964', FAINT = '#3a3a35', WARM = '#d2a06a';

// ---- The room, in metres (from room.js) ----
const EYE = [0, 2.51, 7.56];
const SCREEN = { y: 3.64, z: -6.645, w: 11.06, h: 4.82 };
const ROWS = 9, PITCH = 1.43, ROW_Z = -2.52, AISLES = [-4.2, 0, 4.2], AISLE_HALF = .545;
const SEATS = [-3.24, -2.43, -1.62, -.81, .81, 1.62, 2.43, 3.24, -6.87, -5.99, -5.11, 5.11, 5.99, 6.87].sort((a, b) => a - b);
const floorOf = row => .09 + row * .155;
const frontOf = row => ROW_Z + row * PITCH - PITCH / 2;

const rad = d => d * Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };

// The same lens the room uses: it widens with the window and tips up a little on wide ones.
function lens(W, H) {
  const aspect = W / H;
  const across = 49 + 13 * smooth(.58, 1.78, aspect);
  const fov = Math.max(31, 2 * Math.atan(Math.tan(rad(across / 2)) / aspect) * 180 / Math.PI);
  const f = unit(sub([0, 2.94 + .32 * smooth(.62, 1.4, aspect), -6.4], EYE)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f);
  const t = Math.tan(rad(fov / 2)), NEAR = .22;
  const view = p => { const d = sub(p, EYE); return [dot(d, r), dot(d, u), dot(d, f)]; };
  const px = v => [(v[0] / (v[2] * t * aspect) * .5 + .5) * W, (.5 - v[1] / (v[2] * t) * .5) * H];
  // A run of 3D points as a pencil stroke: SVG path data and its length on screen, cut where it passes behind you.
  const path = (points, closed) => {
    const v = points.map(view);
    if (closed) v.push(v[0]);
    let d = '', len = 0, pen = false;
    for (let i = 0; i < v.length - 1; i++) {
      let a = v[i], b = v[i + 1];
      if (a[2] < NEAR && b[2] < NEAR) { pen = false; continue; }
      if (a[2] < NEAR) { const k = (NEAR - a[2]) / (b[2] - a[2]); a = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, NEAR]; pen = false; }
      const cut = b[2] < NEAR;
      if (cut) { const k = (NEAR - a[2]) / (b[2] - a[2]); b = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, NEAR]; }
      const A = px(a), B = px(b);
      d += (pen ? '' : 'M' + A[0].toFixed(1) + ' ' + A[1].toFixed(1)) + 'L' + B[0].toFixed(1) + ' ' + B[1].toFixed(1);
      len += Math.hypot(B[0] - A[0], B[1] - A[1]);
      pen = !cut;
    }
    return { d, len };
  };
  // A flat surface as a filled shape. A surface that runs past you (the ceiling, a near tread) is cut at the
  // near plane as a polygon, since cutting its edges one by one would leave a shape that cannot be filled.
  const area = points => {
    const v = points.map(view), kept = [];
    for (let i = 0; i < v.length; i++) {
      const a = v[i], b = v[(i + 1) % v.length], ain = a[2] >= NEAR, bin = b[2] >= NEAR;
      if (ain) kept.push(a);
      if (ain !== bin) { const k = (NEAR - a[2]) / (b[2] - a[2]); kept.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, NEAR]); }
    }
    return kept.length < 3 ? '' : 'M' + kept.map(p => { const q = px(p); return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L') + 'Z';
  };
  return { path, area, point: p => px(view(p)), depth: p => view(p)[2] };
}

// A straight stroke on the sheet that runs a little past both ends, the way a drafted line does.
const rule = (a, b, by = 0) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[0] - a[0]) / l * by, y = (b[1] - a[1]) / l * by;
  return { d: 'M' + (a[0] - x).toFixed(1) + ' ' + (a[1] - y).toFixed(1) + 'L' + (b[0] + x).toFixed(1) + ' ' + (b[1] + y).toFixed(1), len: l + 2 * by };
};
const join = strokes => ({ d: strokes.map(s => s.d).join(''), len: strokes.reduce((n, s) => n + s.len, 0) });

let running = [];   // animations of the current visit
let finish = null;  // ends the drawing early
let visit = 0;

function draft(W, H, pace) {
  const { path, area, point, depth } = lens(W, H);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = '<defs><radialGradient id="fl-halo"><stop offset="0" stop-color="' + WARM + '" stop-opacity=".5"/><stop offset=".4" stop-color="' + WARM + '" stop-opacity=".14"/><stop offset="1" stop-color="' + WARM + '" stop-opacity="0"/></radialGradient></defs>';
  // Four layers, because they leave at different times: the room's surfaces, the setting-out lines, the room's shell, and the seating.
  const group = () => document.createElementNS(NS, 'g');
  const tones = group(), guides = group(), room = group(), rows = group();
  svg.append(tones, guides, room, rows);
  const unitW = Math.max(1, Math.min(W, H * 1.6) / 1440);
  // One pencil, one speed: a long line takes longer to draw than a short one.
  const speed = 2.1 * unitW;
  let end = 0;
  const stroke = (s, at, color, weight, o = {}) => {
    if (!s.d) return;
    const el = document.createElementNS(NS, 'path');
    el.setAttribute('d', s.d);
    el.setAttribute('pathLength', '1');
    el.style.cssText = 'stroke:' + color + ';stroke-width:' + (weight * unitW).toFixed(2) + ';stroke-dasharray:1;stroke-dashoffset:1;opacity:0';
    if (o.fill) el.setAttribute('class', 'seat');
    (o.layer || (o.guide ? guides : room)).append(el);
    const dur = clamp(s.len / speed / (o.quick || 1), 130, o.max || 760);
    running.push(el.animate({ opacity: [0, 1] }, { delay: at * pace, duration: 1, fill: 'forwards' }));
    running.push(el.animate({ strokeDashoffset: [1, 0] }, { delay: at * pace, duration: dur * pace, easing: 'cubic-bezier(.35, 0, .25, 1)', fill: 'forwards' }));
    // Once a seat is outlined it takes its cloth colour, the way a rendering is washed in after the line work.
    if (o.dye) running.push(el.animate({ fill: [PAPER, o.dye] }, { delay: (at + dur * .6) * pace, duration: 620 * pace, easing: 'ease-out', fill: 'forwards' }));
    end = Math.max(end, at + dur);
  };
  // A surface, washed in behind its lines.
  const tone = (d, at, color, layer = tones, dur = 560) => {
    if (!d) return;
    const el = document.createElementNS(NS, 'path');
    el.setAttribute('d', d);
    el.style.cssText = 'fill:' + color + ';stroke:none;opacity:0';
    layer.append(el);
    running.push(el.animate({ opacity: [0, 1] }, { delay: at * pace, duration: dur * pace, easing: 'cubic-bezier(.3, 0, .2, 1)', fill: 'forwards' }));
    end = Math.max(end, at + dur);
  };
  const lamp = (a, b, at, layer = room) => {
    const s = path([a, b]);
    if (!s.d) return;
    const el = document.createElementNS(NS, 'path');
    el.setAttribute('d', s.d);
    el.style.cssText = 'stroke:' + WARM + ';stroke-width:' + (1.8 * unitW).toFixed(2) + ';opacity:0';
    // Each lamp throws a little light of its own, larger the nearer it is.
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], far = depth(mid), glow = document.createElementNS(NS, 'circle');
    if (far > .6) {
      const c = point(mid);
      glow.setAttribute('cx', c[0].toFixed(1)); glow.setAttribute('cy', c[1].toFixed(1));
      glow.setAttribute('r', clamp(260 * unitW / far, 7, 90).toFixed(1));
      glow.style.cssText = 'fill:url(#fl-halo);opacity:0';
      layer.append(glow);
      running.push(glow.animate({ opacity: [0, 1, .3, 1], offset: [0, .2, .45, 1] }, { delay: at * pace, duration: 180, fill: 'forwards' }));
    }
    layer.append(el);
    // A switch, not a fade: off, a flicker, on.
    running.push(el.animate({ opacity: [0, 1, .25, 1], offset: [0, .2, .45, 1] }, { delay: at * pace, duration: 160, fill: 'forwards' }));
    end = Math.max(end, at + 180);
  };

  // 1. Setting out: eye level, the vanishing point, and the rays through the screen's corners.
  const sx = SCREEN.w / 2, sTop = SCREEN.y + SCREEN.h / 2, sBot = SCREEN.y - SCREEN.h / 2;
  const corners = [[-sx, sTop], [sx, sTop], [sx, sBot], [-sx, sBot]].map(c => point([c[0], c[1], SCREEN.z]));
  const vp = point([0, EYE[1], -4000]);
  const reach = Math.hypot(W, H);
  stroke(rule(vp, [0, vp[1]]), 700, FAINT, .8, { guide: true, quick: 2.4 });
  stroke(rule(vp, [W, vp[1]]), 700, FAINT, .8, { guide: true, quick: 2.4 });
  stroke(join([rule([vp[0] - 7, vp[1]], [vp[0] + 7, vp[1]]), rule([vp[0], vp[1] - 7], [vp[0], vp[1] + 7])]), 700, LINE, 1, { guide: true });
  corners.forEach((c, i) => {
    const l = Math.hypot(c[0] - vp[0], c[1] - vp[1]);
    stroke(rule(c, [c[0] + (c[0] - vp[0]) / l * reach, c[1] + (c[1] - vp[1]) / l * reach]), 860 + i * 55, FAINT, .8, { guide: true, quick: 2.2 });
  });
  const past = 9 * unitW;
  [[0, 1], [1, 2], [3, 2], [0, 3]].forEach(([a, b], i) => stroke(rule(corners[a], corners[b], past), 800 + i * 95, INK, 1.5, { quick: 1.6 }));
  stroke(path([[-sx - .17, sTop + .15], [sx + .17, sTop + .15], [sx + .17, sBot - .15], [-sx - .17, sBot - .15]].map(c => [c[0], c[1], SCREEN.z]), true), 1180, LINE, .9, { quick: 2 });

  // 2. The shell: the long edges come toward you from the screen wall, then the ceiling and the wall panels.
  // Behind the lines each surface is washed in with its own tone, so the room reads as planes and not as wire.
  const FRONT = -6.9, BACK = 9.2;
  // The screen wall, in four pieces round the screen, so the wall does not cover the screen's own light.
  const fx = sx + .17, fTop = sTop + .15, fBot = sBot - .15;
  [[[-8.15, 0], [-fx, 0], [-fx, 6.65], [-8.15, 6.65]], [[fx, 0], [8.15, 0], [8.15, 6.65], [fx, 6.65]], [[-fx, fTop], [fx, fTop], [fx, 6.65], [-fx, 6.65]], [[-fx, 0], [fx, 0], [fx, fBot], [-fx, fBot]]]
    .forEach(q => tone(area(q.map(c => [c[0], c[1], FRONT])), 1260, '#0a0a0d'));
  tone(area([[-8.15, 6.65, FRONT], [8.15, 6.65, FRONT], [8.15, 6.65, BACK], [-8.15, 6.65, BACK]]), 1520, '#0c0c10', tones, 760);
  for (const s of [-1, 1]) {
    tone(area([[s * 8.15, 0, FRONT], [s * 8.15, 6.65, FRONT], [s * 8.15, 6.65, BACK], [s * 8.15, 0, BACK]]), 1440, '#09090c', tones, 700);
    // The acoustic panels, every third one darker, lit in turn from the screen wall toward you.
    for (let p = 0; p < 7; p++) { const z = -4.88 + p * 1.86; tone(area([[s * 7.9, 1.71, z], [s * 7.9, 5.83, z], [s * 7.9, 5.83, z + 1.86], [s * 7.9, 1.71, z + 1.86]]), 1760 + p * 62, p % 3 === 1 ? '#0d0e12' : '#12141a', tones, 420); }
    tone(area([[5.785, .365], [7.515, .365], [7.515, 6.135], [5.785, 6.135]].map(c => [s * c[0], c[1], -6.72])), 1520, '#0d0d10');
    // Velvet.
    tone(area([[s * 5.7, 6.04, -6.44], [s * 6.42, 6.04, -6.44], [s * 6.5, .72, -6.44], [s * 5.64, .72, -6.44]]), 1680, '#22121a', tones, 820);
  }
  tone(area([[-7.75, .314, FRONT], [7.75, .314, FRONT], [7.75, .314, -4.77], [-7.75, .314, -4.77]]), 1900, '#0d0c10');
  stroke(path([[-8.15, 6.65, FRONT], [8.15, 6.65, FRONT]]), 1240, LINE, 1, { quick: 2 });
  stroke(path([[-7.2, 6.055, -6.63], [7.2, 6.055, -6.63]]), 1300, FINE, .8, { quick: 2 });
  for (const s of [-1, 1]) {
    stroke(path([[s * 8.15, 6.65, FRONT], [s * 8.15, 6.65, BACK]]), 1300, LINE, 1.2);
    stroke(path([[s * 7.9, 6.07, FRONT], [s * 7.9, 6.07, BACK]]), 1400, FINE, .9);
    stroke(path([[s * 7.9, 1.58, FRONT], [s * 7.9, 1.58, BACK]]), 1460, FINE, .9);
    for (const x of [1.53, 4.59]) stroke(path([[s * x, 6.65, -6.4], [s * x, 6.65, BACK]]), 1500 + x * 26, FAINT, .8);
    // The wing beside the screen, and the curtain that hangs in front of it.
    stroke(path([[5.785, .365], [7.515, .365], [7.515, 6.135], [5.785, 6.135]].map(c => [s * c[0], c[1], -6.72]), true), 1480, FINE, .8, { quick: 1.5 });
    [5.76, 5.88, 6.0, 6.12, 6.24, 6.36].forEach((x, i) => stroke(path([[s * x, 6.04, -6.44], [s * (x + .012 * (i - 2.5)), 3.4, -6.43], [s * (x + .03 * (i - 2.5)), .72, -6.44]]), 1600 + i * 42, FINE, .7));
    // Acoustic panels: one upright between each, stepping toward you.
    for (let p = 0; p < 8; p++) { const z = -4.88 + p * 1.86; stroke(path([[s * 7.9, 5.83, z], [s * 7.9, 1.71, z]]), 1700 + p * 62, FINE, .7 + p * .05); }
    // Where the stepped floor meets the side.
    const side = [[s * 7.775, .314, FRONT], [s * 7.775, .314, -4.77], [s * 7.775, 0, -4.77], [s * 7.775, 0, frontOf(0)]];
    for (let row = 0; row < ROWS; row++) side.push([s * 7.775, floorOf(row), frontOf(row)], [s * 7.775, floorOf(row), frontOf(row + 1)]);
    stroke(path(side), 1820, FINE, .8, { max: 900 });
  }
  // Ceiling panels: the joints across, which with the long joints make the grid you read depth from.
  [-4.4, -1.6, 1.2, 4, 6.8].forEach((z, i) => stroke(path([[-8.15, 6.65, z], [8.15, 6.65, z]]), 1640 + i * 70, FAINT, .8, { quick: 2 }));
  stroke(path([[-7.75, .314, -4.77], [7.75, .314, -4.77]]), 1880, LINE, .9, { quick: 2 });

  // 3. The floor and the seats, row by row, the far row first. Each seat is filled with the paper colour, so a
  // nearer row covers what is behind it as it is drawn. That is all the hidden-line removal there is.
  const back = (x, row) => {
    const z = ROW_Z + row * PITCH + .22 - .2 * (x / 7) ** 2, y0 = floorOf(row) + .385, y1 = floorOf(row) + 1.175, w = .355, c = .12;
    return path([[x - w, y0, z], [x - w, y1 - c, z], [x - w + c * .3, y1 - c * .3, z], [x - w + c, y1, z], [x + w - c, y1, z], [x + w - c * .3, y1 - c * .3, z], [x + w, y1 - c, z], [x + w, y0, z]], true);
  };
  const arms = (x, row) => {
    const z = ROW_Z + row * PITCH + .16 - .2 * (x / 7) ** 2, y = floorOf(row) + .64;
    return join([path([[x - .4, y, z], [x - .4, y, z - .42]]), path([[x + .4, y, z], [x + .4, y, z - .42]])]);
  };
  const ROW_AT = 1980, ROW_GAP = 150;
  const lit = ROW_AT + ROWS * ROW_GAP + 330;
  for (let row = 0; row < ROWS; row++) {
    const at = ROW_AT + row * ROW_GAP, near = .78 + row * .075, y = floorOf(row), below = row ? floorOf(row - 1) : 0, z0 = frontOf(row), z1 = frontOf(row + 1);
    // Each row is one piece of the build: its riser, its tread, its carpet, its lights and its seats, and it comes up into place together.
    const layer = group();
    rows.append(layer);
    running.push(layer.animate({ transform: ['translateY(' + ((7 + row * 3.4) * unitW).toFixed(1) + 'px)', 'translateY(0)'] }, { delay: at * pace, duration: 520 * pace, easing: 'cubic-bezier(.2, .7, .2, 1)', fill: 'backwards' }));
    tone(area([[-7.775, below, z0], [7.775, below, z0], [7.775, y, z0], [-7.775, y, z0]]), at, '#070709', layer, 300);
    tone(area([[-7.775, y, z0], [7.775, y, z0], [7.775, y, z1], [-7.775, y, z1]]), at, '#0c0b0f', layer, 300);
    for (const x of AISLES) tone(area([[x - AISLE_HALF, y, z0], [x + AISLE_HALF, y, z0], [x + AISLE_HALF, y, z1], [x - AISLE_HALF, y, z1]]), at + 60, '#15121b', layer, 360);
    stroke(path([[-7.775, y, z0], [7.775, y, z0]]), at, FINE, near, { layer, quick: 2.4 });
    // The carpet edges of the three aisles, tread by tread.
    stroke(join(AISLES.flatMap(x => [-1, 1].map(e => path([[x + e * AISLE_HALF, y, z0], [x + e * AISLE_HALF, y, z1]])))), at + 40, FAINT, near, { layer, quick: 1.4 });
    // The step lights belong to their rows, so a nearer row's seats can hide them, as they do in the room. They are switched on last.
    for (const x of AISLES) lamp([x - .185, y + .024, z0 + .061], [x + .185, y + .024, z0 + .061], lit + row * 42, layer);
    stroke(join(SEATS.map(x => arms(x, row))), at + 60, FINE, near * .8, { layer, quick: 3 });
    stroke(join(SEATS.map(x => back(x, row))), at + 90, row > 4 ? LINE : FINE, near * 1.1, { layer, fill: true, max: 560, quick: 2.6, dye: 'rgb(' + (24 + row * 2) + ',' + (15 + row) + ',' + (19 + row) + ')' });
  }

  // 4. The wall lamps: three down each side, and the pair beside the screen.
  for (const s of [-1, 1]) [-4.25, .9, 6.05].forEach((z, i) => lamp([s * 7.795, 2.47, z], [s * 7.795, 2.21, z], lit + 380 + i * 60));
  lamp([-7.3, 2.07, -6.5], [-7.3, 1.72, -6.5], lit + 300);
  lamp([6.65, 2.07, -6.5], [6.65, 1.72, -6.5], lit + 340);
  // The setting-out lines have done their work once the lights are on: rub them out.
  running.push(guides.animate({ opacity: [1, 0] }, { delay: (lit - 200) * pace, duration: 520 * pace, easing: 'ease-in-out', fill: 'forwards' }));

  return { svg, tones, guides, rows, corners, vp, end: end + 140 };
}

// The lit wall as it stands on the page right now, as four corners in window pixels.
function wallNow() {
  const shell = document.getElementById('portfolio-shell'), cq = shell.clientWidth / 100;
  const el = document.querySelector('[data-wall]');
  if (!el || !el.offsetWidth) return [[0, 0], [innerWidth, 0], [innerWidth, innerHeight], [0, innerHeight]];
  const r = el.getBoundingClientRect(), Hh = r.height / cq, slope = parseFloat(getComputedStyle(shell).getPropertyValue('--slope')) || 7.6;
  // Where the wall's shadow line (116 degrees, 3.9 past centre) crosses a given height.
  const lineAt = y => clamp(50 + (3.9 - (y - Hh / 2) * .4384) / .8988, 0, 100);
  const bx = lineAt(Hh - slope / 2);
  return [[0, 0], [lineAt(0), 0], [bx, Hh - slope * (1 - bx / 100)], [0, Hh - slope]].map(p => [r.left + p[0] * cq, r.top + p[1] * cq]);
}
const poly = q => 'polygon(' + q.map(p => p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px').join(',') + ')';

// What one visit leaves waiting, so that closing the theater can clear all of it: the timer that ends the drawing,
// the promise the theater script is holding for, and the watch for the room coming alive.
let drawTimer = 0, release = null, unwatch = null;

function begin() {
  if (dialog.open && !intro.hidden) return;
  const mine = ++visit;
  const drawn = new Promise(resolve => { release = resolve; });
  window.flIntro = { drawn };
  if (still.matches) { intro.hidden = true; release(); return; }
  // If the drawing cannot be made, the room must still open: the theater script is waiting on `drawn`.
  try { draw(mine); } catch { intro.hidden = true; intro.replaceChildren(); release(); }
}

function draw(mine) {
  const from = wallNow();
  let seen = null;
  try { seen = sessionStorage.getItem('fl-theater'); } catch {}
  const pace = seen ? .55 : 1;
  running = [];
  const sheet = draft(innerWidth, innerHeight, pace);
  const lit = document.createElement('div');
  lit.className = 'lit';
  lit.style.clipPath = poly(from);
  const frame = document.createElement('div');
  frame.className = 'sheet';
  frame.style.transformOrigin = sheet.vp[0].toFixed(1) + 'px ' + sheet.vp[1].toFixed(1) + 'px';
  // The lamp behind the screen comes on with it and spills into the room: lighter near the screen, gone by the walls.
  const glow = document.createElement('div');
  glow.className = 'glow';
  const c = sheet.corners, gx = (c[0][0] + c[1][0]) / 2, gy = (c[0][1] + c[3][1]) / 2, gw = (c[1][0] - c[0][0]) * .82, gh = (c[3][1] - c[0][1]) * 1.25;
  glow.style.background = 'radial-gradient(ellipse ' + gw.toFixed(0) + 'px ' + gh.toFixed(0) + 'px at ' + gx.toFixed(0) + 'px ' + gy.toFixed(0) + 'px, rgba(226, 222, 212, .2), rgba(226, 222, 212, .07) 55%, rgba(226, 222, 212, 0) 100%)';
  frame.append(lit, sheet.svg, glow);
  running.push(glow.animate({ opacity: [0, 1] }, { delay: 760 * pace, duration: 900 * pace, easing: 'ease-out', fill: 'forwards' }));
  intro.replaceChildren(frame);
  intro.hidden = false;

  const total = sheet.end * pace, morphed = 900 * pace;
  running.push(intro.animate({ opacity: [0, 1] }, { duration: 220 * pace, easing: 'ease-out' }));
  running.push(lit.animate({ clipPath: [poly(from), poly(sheet.corners)] }, { delay: 120 * pace, duration: 780 * pace, easing: 'cubic-bezier(.65, 0, .2, 1)', fill: 'forwards' }));
  // It goes white as it arrives, the way a projector does before the film starts.
  running.push(lit.animate({ backgroundColor: ['#1f1f1f', '#1f1f1f', '#dcdad3'], offset: [0, .5, 1] }, { delay: 120 * pace, duration: 980 * pace, easing: 'ease-in-out', fill: 'forwards' }));
  // The whole sheet eases back toward you as it is drawn: you are being walked to your seat.
  running.push(frame.animate({ transform: ['scale(1)', 'scale(1.045)', 'scale(1)'], offset: [0, morphed / total, 1], easing: ['cubic-bezier(.5, 0, .3, 1)', 'cubic-bezier(.2, 0, .1, 1)'] }, { duration: total, fill: 'forwards' }));

  clearTimeout(drawTimer);
  drawTimer = setTimeout(() => finish?.(), total);
  finish = () => {
    if (mine !== visit) return;
    clearTimeout(drawTimer);
    finish = null;
    running.forEach(a => { try { a.finish(); } catch {} });
    try { sessionStorage.setItem('fl-theater', '1'); } catch {}
    release();
    settle(mine, sheet, lit, glow);
  };
}

// Once the drawing is finished it waits for the room. Then the paper goes: the black of the sheet and the drawn
// seats leave together (the seats are what hide the lines behind them, so they cannot outlast their own fill),
// the screen's white clears to the film, and the room's shell is the last pencil left on the real room.
function settle(mine, sheet, lit, glow) {
  let left = false;
  const leave = () => {
    if (left || mine !== visit || intro.hidden) return;
    left = true;
    unwatch();
    const ease = 'cubic-bezier(.4, 0, .2, 1)';
    const all = [
      sheet.guides.animate({ opacity: [1, 0] }, { duration: 320, easing: ease, fill: 'forwards' }),
      intro.animate({ backgroundColor: [PAPER, 'rgba(6, 6, 7, 0)'] }, { duration: 1000, easing: ease, fill: 'forwards' }),
      sheet.tones.animate({ opacity: [1, 0] }, { duration: 1000, easing: ease, fill: 'forwards' }),
      glow.animate({ opacity: [1, 0] }, { duration: 1000, easing: ease, fill: 'forwards' }),
      sheet.rows.animate({ opacity: [1, 0] }, { duration: 1000, easing: ease, fill: 'forwards' }),
      lit.animate({ opacity: [1, 0] }, { delay: 180, duration: 900, easing: ease, fill: 'forwards' }),
      sheet.svg.animate({ opacity: [1, 0] }, { delay: 750, duration: 950, easing: ease, fill: 'forwards' })
    ];
    running.push(...all);
    all[all.length - 1].finished.then(() => { if (mine === visit) { intro.hidden = true; intro.replaceChildren(); } }, () => {});
  };
  const ready = () => stage.classList.contains('is-live') || stage.classList.contains('is-flat');
  const watch = new MutationObserver(() => { if (ready()) leave(); });
  watch.observe(stage, { attributes: true, attributeFilter: ['class'] });
  // If the room never reports in, the film still plays behind: do not hold the drawing over it forever.
  const patience = setTimeout(leave, 9000);
  unwatch = () => { watch.disconnect(); clearTimeout(patience); unwatch = null; };
  if (ready()) leave();
}

opener.addEventListener('click', begin);
if (location.hash === '#theater') begin();
// A press on the drawing skips to the end of it.
intro.addEventListener('click', () => finish?.());
dialog.addEventListener('close', () => {
  visit++;
  finish = null;
  clearTimeout(drawTimer);
  unwatch?.();
  // Nothing is waiting on the drawing any more, but let go of whoever was.
  release?.();
  running.forEach(a => { try { a.cancel(); } catch {} });
  running = [];
  intro.hidden = true;
  intro.replaceChildren();
});
// The drawing is made for one window shape, so a new shape ends it. Only a new width counts: on a phone the height
// changes whenever the browser's toolbar slides away.
let drawnWide = innerWidth;
addEventListener('resize', () => { if (innerWidth !== drawnWide && !intro.hidden) finish?.(); drawnWide = innerWidth; });
