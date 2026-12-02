// The way into the theater. The page you are on goes back to where the cinema screen will be, and the theater is
// drafted round it in pencil, piece by piece, from your seat: the screen set out first, then the walls and the
// ceiling, the shading, the house lights, and each row of seats in turn, the far row first and your own last.
// When the room stands, the projector lamp comes on over the page, the film starts on that screen, and the pencil
// goes from the real room, the lines last.
//
// The drawing is not a picture. It is projected here from the theater's own dimensions through the
// theater's own camera (both copied from room.js), so each line lies on the edge it describes when the
// 3D room appears. The alternative, a traced illustration, could not match the room at every window shape.
const dialog = document.getElementById('theater');
const opener = document.getElementById('theater-entry');
const stage = document.getElementById('theater-stage');
const intro = document.getElementById('theater-intro');
const still = matchMedia('(prefers-reduced-motion: reduce)');
const shell = document.getElementById('portfolio-shell');
const canvas = document.getElementById('theater-canvas');
const projection = document.getElementById('theater-projection');
const root = document.documentElement;
const NS = 'http://www.w3.org/2000/svg';
// BLUE is the construction pencil: setting-out lines are drawn in it and rubbed out once the room stands.
const BLUE = 'rgba(104, 156, 208, .5)';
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
  // A drafted line is not a ruled one. Long strokes wander by a fraction of a pixel along their length, as a pencil
  // on paper does. It is done in the geometry: a turbulence filter would do it too, but a filter over a drawing
  // that is still being drawn is slow on phones and not drawn alike by every browser.
  let grain = 7;
  const waver = () => (grain = (grain * 16807) % 2147483647) / 2147483647 - .5;
  const hand = d => d.split('M').filter(Boolean).map(piece => {
    const pts = piece.split('L').map(p => p.trim().split(' ').map(Number));
    let out = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.min(6, Math.floor(len / (120 * unitW)));
      for (let k = 1; k <= n; k++) { const u = k / (n + 1), w = waver() * 1.3 * unitW; out += 'L' + (a[0] + (b[0] - a[0]) * u - (b[1] - a[1]) / len * w).toFixed(1) + ' ' + (a[1] + (b[1] - a[1]) * u + (b[0] - a[0]) / len * w).toFixed(1); }
      out += 'L' + b[0].toFixed(1) + ' ' + b[1].toFixed(1);
    }
    return out;
  }).join('');
  const stroke = (s, at, color, weight, o = {}) => {
    if (!s.d) return;
    const el = document.createElementNS(NS, 'path');
    el.setAttribute('d', o.fill ? s.d : hand(s.d));
    el.setAttribute('pathLength', '1');
    el.style.cssText = 'stroke:' + (o.guide ? BLUE : color) + ';stroke-width:' + (weight * unitW).toFixed(2) + ';stroke-dasharray:1;stroke-dashoffset:1;opacity:0';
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
  // The setting-out lines stop at the edge of the screen. The page is on it, and a line across a page, the two
  // diagonals above all, reads as the page struck out.
  const offScreen = document.createElementNS(NS, 'clipPath'), round = document.createElementNS(NS, 'path');
  offScreen.id = 'fl-off-screen';
  round.setAttribute('clip-rule', 'evenodd');
  round.setAttribute('d', 'M0 0H' + W + 'V' + H + 'H0ZM' + corners.map(c => c[0].toFixed(1) + ' ' + c[1].toFixed(1)).join('L') + 'Z');
  offScreen.append(round);
  svg.querySelector('defs').append(offScreen);
  guides.setAttribute('clip-path', 'url(#fl-off-screen)');
  const vp = point([0, EYE[1], -4000]);
  const reach = Math.hypot(W, H);
  stroke(rule(vp, [0, vp[1]]), 700, FAINT, .8, { guide: true, quick: 2.4 });
  stroke(rule(vp, [W, vp[1]]), 700, FAINT, .8, { guide: true, quick: 2.4 });
  stroke(join([rule([vp[0] - 7, vp[1]], [vp[0] + 7, vp[1]]), rule([vp[0], vp[1] - 7], [vp[0], vp[1] + 7])]), 700, LINE, 1, { guide: true });
  corners.forEach((c, i) => {
    const l = Math.hypot(c[0] - vp[0], c[1] - vp[1]);
    stroke(rule(c, [c[0] + (c[0] - vp[0]) / l * reach, c[1] + (c[1] - vp[1]) / l * reach]), 860 + i * 55, FAINT, .8, { guide: true, quick: 2.2 });
  });
  // More setting out, as it would be done on the board: the screen's diagonals to find its centre, the centre line
  // of the middle aisle, the rays that the outer ends of the rows lie on, and a tick where each row will stand.
  stroke(rule(corners[0], corners[2]), 940, FAINT, .7, { guide: true, quick: 2 });
  stroke(rule(corners[1], corners[3]), 1000, FAINT, .7, { guide: true, quick: 2 });
  stroke(rule(vp, [vp[0], H]), 1060, FAINT, .7, { guide: true, quick: 1.6 });
  for (const side of [-1, 1]) {
    const end = point([side * 7.775, floorOf(0), frontOf(0)]), l = Math.hypot(end[0] - vp[0], end[1] - vp[1]) || 1;
    stroke(rule(vp, [end[0] + (end[0] - vp[0]) / l * reach, end[1] + (end[1] - vp[1]) / l * reach]), 1120, FAINT, .7, { guide: true, quick: 2 });
  }
  stroke(join(Array.from({ length: ROWS }, (_, row) => { const p = point([0, floorOf(row), frontOf(row)]), t = (5 + row * 2.4) * unitW; return depth([0, floorOf(row), frontOf(row)]) > .3 ? rule([p[0] - t, p[1]], [p[0] + t, p[1]]) : { d: '', len: 0 }; })), 1240, FAINT, .9, { guide: true, quick: 1.4 });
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

  // Shading, the way a draughtsman puts it in: short pencil strokes laid side by side across a surface. `across`
  // strokes run from one edge of the surface to the opposite edge, so they close up with distance as the surface does.
  const hatch = (a, b, c, d, across, at, weight = .6) => {
    const at3 = (p, q, u) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u], marks = [];
    for (let i = 0; i < across; i++) { const u = (i + .5) / across; marks.push(path([at3(a, b, u), at3(d, c, u)])); }
    stroke(join(marks), at, FAINT, weight, { quick: 3, max: 640 });
  };
  for (const s of [-1, 1]) {
    // The base of each side wall, below the rail, and the upper wall above the panels.
    hatch([s * 7.9, 1.5, -6.6], [s * 7.9, 1.5, BACK], [s * 7.9, .42, BACK], [s * 7.9, .42, -6.6], 34, 1960);
    hatch([s * 7.9, 6.02, -6.6], [s * 7.9, 6.02, BACK], [s * 7.9, 5.9, BACK], [s * 7.9, 5.9, -6.6], 34, 2040, .5);
  }
  // The face of the stage under the screen.
  hatch([-7.7, .3, -4.77], [7.7, .3, -4.77], [7.7, .03, -4.77], [-7.7, .03, -4.77], 46, 2000);

  // The way out: a door in the wing to the left of the screen, and the sign over it. Both are in the room itself,
  // in this place, so they are still there when the drawing has gone.
  const DOOR = -6.71;
  stroke(path([[-7.27, .74, DOOR], [-7.27, 2.63, DOOR], [-6.45, 2.63, DOOR], [-6.45, .74, DOOR]]), 1560, FINE, .8, { quick: 1.6 });
  stroke(path([[-6.58, 1.62, DOOR], [-6.58, 1.78, DOOR]]), 1700, LINE, .9);
  stroke(path([[-6.94, 2.71, DOOR], [-6.6, 2.71, DOOR], [-6.6, 2.89, DOOR], [-6.94, 2.89, DOOR]], true), 1660, FINE, .7, { quick: 1.6 });
  const sign = document.createElementNS(NS, 'path');
  sign.setAttribute('d', area([[-6.92, 2.73, DOOR], [-6.62, 2.73, DOOR], [-6.62, 2.87, DOOR], [-6.92, 2.87, DOOR]]));
  sign.style.cssText = 'fill:#c2452f;stroke:none;opacity:0';
  room.append(sign);
  // Switched on with the other lamps: off, a flicker, on.
  const signAt = 1980 + ROWS * 150 + 330 + 260;
  running.push(sign.animate({ opacity: [0, .9, .2, .85], offset: [0, .2, .45, 1] }, { delay: signAt * pace, duration: 170, fill: 'forwards' }));

  // The projector's throw: from the port in the back wall, above and behind you, to the four corners of the screen.
  // You only see it because of what hangs in the air, so it is two faint planes of haze and their edges.
  const PORT = [0, 5.35, 9.1], HAZE = 'rgba(214, 209, 196, ';
  const scr = [[-sx, sTop], [sx, sTop], [sx, sBot], [-sx, sBot]].map(c => [c[0], c[1], SCREEN.z]);
  tone(area([scr[0], scr[1], PORT]), 1320, HAZE + '.014)', room, 700);
  tone(area([scr[3], scr[2], PORT]), 1320, HAZE + '.022)', room, 700);
  scr.forEach((corner, i) => stroke(path([corner, PORT]), 1280 + i * 40, HAZE + '.13)', .7, { quick: 1.2 }));

  // The house lights, set into the ceiling where its joints cross, come on in a wave from the screen toward you.
  // They are in the drawing only: when the room takes over they are gone, which is the house lights going down.
  [-4.4, -1.6, 1.2, 4, 6.8].forEach((z, i) => [-4.59, -1.53, 1.53, 4.59].forEach((x, j) => lamp([x - .13, 6.62, z], [x + .13, 6.62, z], 2120 + i * 120 + j * 22)));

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
    // The seam across each back, and the gap under the headrest.
    stroke(join(SEATS.map(x => { const z = ROW_Z + row * PITCH + .22 - .2 * (x / 7) ** 2, h = floorOf(row) + .93; return path([[x - .29, h, z], [x + .29, h, z]]); })), at + 260, FINE, near * .8, { layer, quick: 3 });
  }

  // 4. The wall lamps: three down each side, and the pair beside the screen.
  for (const s of [-1, 1]) [-4.25, .9, 6.05].forEach((z, i) => lamp([s * 7.795, 2.47, z], [s * 7.795, 2.21, z], lit + 380 + i * 60));
  lamp([-7.3, 2.07, -6.5], [-7.3, 1.72, -6.5], lit + 300);
  lamp([6.65, 2.07, -6.5], [6.65, 1.72, -6.5], lit + 340);
  // The setting-out lines have done their work once the lights are on: rub them out.
  running.push(guides.animate({ opacity: [1, 0] }, { delay: (lit - 200) * pace, duration: 520 * pace, easing: 'ease-in-out', fill: 'forwards' }));

  // lampAt: when the lamps of the room come on, which is when the projector does.
  return { svg, tones, guides, rows, corners, vp, lampAt: lit, end: end + 140 };
}

const poly = q => 'polygon(' + q.map(p => p[0].toFixed(1) + 'px ' + p[1].toFixed(1) + 'px').join(',') + ')';

// The transform that takes a box of w by h, from its top left corner, onto the four points q (top left, then round
// by the right). A page seen in perspective is not a scaled page: its far edge is shorter than its near one.
function warp(w, h, q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1;
  if (!det) return 'none';
  const g = (dx3 * dy2 - dx2 * dy3) / det, k = (dx1 * dy3 - dx3 * dy1) / det;
  return 'matrix3d(' + [
    (x1 - x0 + g * x1) / w, (y1 - y0 + g * y1) / w, 0, g / w,
    (x3 - x0 + k * x3) / h, (y3 - y0 + k * y3) / h, 0, k / h,
    0, 0, 1, 0,
    x0, y0, 0, 1].map(v => +v.toFixed(10)).join(',') + ')';
}

// Where the page comes to rest: on the screen, as large as the screen will take it at the window's own shape, seen
// through the room's lens. On a wide window that is most of the screen; on a phone it is a tall strip in the middle.
function pageOnScreen(W, H) {
  const { point } = lens(W, H), shape = W / H, h = Math.min(SCREEN.h, SCREEN.w / shape), w = h * shape;
  return [[-w / 2, h / 2], [w / 2, h / 2], [w / 2, -h / 2], [-w / 2, -h / 2]].map(c => point([c[0], SCREEN.y + c[1], SCREEN.z]));
}

// What one visit leaves waiting, so that closing the theater can clear all of it: the timer that ends the drawing,
// the promise the theater script is holding for, the watch for the room coming alive, and the page's move.
let drawTimer = 0, release = null, unwatch = null, pageMove = null;

// The theater's window is clear while the page can still be seen through it, and the page is held as it is: the
// theater's own styles would nudge and dim it. The theater also hides the page's scrollbar, which would make the
// page wider by the bar. So the width the page has now is written down, to the fraction of a pixel (a bar is not
// a whole number of pixels wide on every display), and the stylesheet holds the page to it. Only on the way in:
// on the way out the bar is already hidden, and what is measured then is not the page as it should be.
function clearWindow() {
  if (!root.classList.contains('theater-open')) root.style.setProperty('--theater-page', root.getBoundingClientRect().width + 'px');
  root.classList.add('theater-building');
  dialog.classList.add('is-building');
  shell.style.transition = 'none';
  shell.style.opacity = '1';
}
// The page's move between the window and the screen, as steps for an animation: `back` is from the screen to the
// window. Its corners go in straight lines, eased; each step is the transform that puts the page on them.
function pageSteps(W, H, back) {
  // Measured with nothing moving it: the theater eases the page a little way down when it opens.
  shell.style.transform = 'none';
  const box = shell.getBoundingClientRect(), ox = -box.left, oy = -box.top, on = pageOnScreen(W, H), full = [[0, 0], [W, 0], [W, H], [0, H]];
  shell.style.transform = '';
  shell.style.transformOrigin = '0 0';
  shell.style.willChange = 'transform';
  // Only what is in the window goes onto the screen: without this the rest of a long page would hang off it.
  shell.style.clipPath = 'inset(' + oy + 'px ' + (box.width - ox - W) + 'px ' + (box.height - oy - H) + 'px ' + ox + 'px)';
  return Array.from({ length: 15 }, (_, i) => {
    const t = i / 14, u = back ? 1 - t : t, e = u * u * u * (u * (u * 6 - 15) + 10);
    return { offset: t, transform: 'translate(' + ox + 'px,' + oy + 'px) ' + warp(W, H, full.map((p, c) => [p[0] + (on[c][0] - p[0]) * e, p[1] + (on[c][1] - p[1]) * e])) + ' translate(' + -ox + 'px,' + -oy + 'px)' };
  });
}

// The way out is the way in, backward. The theater asks for it when it is left, and closes when the promise is kept.
// The room goes to paper, the drawn theater comes up on it whole, and it is taken down in the reverse of the order it went up:
// the lamp off the screen (and the page is there, where it was left), your own row first and the far row last, the
// lights, the walls, the screen's frame. Then the page comes forward to fill the window.
//
// It is not drawn a second time, backward. Each stroke of the drawing is an animation with a start and a length, so
// each is turned round and started as long before the end as it once started after the beginning. It goes quicker
// than it came: leaving should not take as long as arriving. A press on it goes straight home.
const UNDRAW = .32, RETURN = 640;
function leave() {
  if (still.matches || !shell || !dialog.open) return null;
  clearTimeout(drawTimer);
  finish = null;
  unwatch?.();
  // Left to itself the theater's window slides up off the top as it closes. It stays where it is.
  dialog.style.transition = 'none';
  dialog.style.transform = 'none';
  // Left before the room was finished: the pencil goes and the page comes back the way it went.
  if (!intro.hidden && dialog.classList.contains('is-building') && pageMove) {
    running.push(intro.animate({ opacity: [1, 0] }, { duration: 260, easing: 'ease-out', fill: 'forwards' }));
    pageMove.reverse();
    return pageMove.finished;
  }
  running.forEach(a => { try { a.cancel(); } catch {} });
  running = [];
  const W = innerWidth, H = innerHeight;
  clearWindow();
  const home = pageSteps(W, H, true);
  const { sheet } = compose(W, H, UNDRAW);
  // The setting-out lines were rubbed out when the room was built. They are not put back to be rubbed out again.
  sheet.guides.style.display = 'none';
  const whole = Math.max(...running.map(a => a.effect.getComputedTiming().endTime));
  for (const a of running) {
    const was = a.effect.getComputedTiming();
    a.effect.updateTiming({ delay: RETURN + whole - was.delay - was.duration, direction: 'reverse', fill: 'both' });
  }
  // The same in reverse: the room goes to paper, and then the pencil comes up on the paper. The paper is the
  // sheet's own black, held by this animation and no longer (the window is clear, for the page), and by the time it
  // lets go the room is no longer shown under it: what is behind the sheet from then on is the page.
  running.push(intro.animate({ backgroundColor: ['rgba(6, 6, 7, 0)', PAPER, PAPER], offset: [0, .68, 1] }, { duration: RETURN - 60, easing: 'ease-out' }));
  running.push(intro.firstElementChild.animate({ opacity: [0, 1] }, { delay: 190, duration: RETURN - 270, easing: 'ease-out', fill: 'backwards' }));
  for (const under of [canvas, projection]) running.push(under.animate({ opacity: [1, 0] }, { delay: RETURN - 80, duration: 1, fill: 'forwards' }));
  pageMove = shell.animate(home, { delay: RETURN + whole - 380, duration: 820, fill: 'both' });
  // The theater's own name sits where the page's will arrive. It goes first, or for a few frames there are two.
  const label = dialog.querySelector('.theater-return');
  if (label) running.push(label.animate({ opacity: [1, 0] }, { delay: RETURN + whole - 380, duration: 240, fill: 'forwards' }));
  return new Promise(done => {
    finish = done;
    pageMove.finished.then(done, done);
  });
}

// The window dark again (the page is behind the lamp by now, or the theater is closing), and the page let go.
function darkWindow() {
  dialog.classList.remove('is-building');
  try { pageMove?.cancel(); } catch {}
  pageMove = null;
  for (const p of ['transition', 'opacity', 'transformOrigin', 'clipPath', 'willChange']) shell.style[p] = '';
}

function begin() {
  if (!intro.hidden) return;
  const mine = ++visit;
  const drawn = new Promise(resolve => { release = resolve; });
  window.flIntro = { drawn, leave };
  if (still.matches || !shell) { intro.hidden = true; release(); return; }
  // If the drawing cannot be made, the room must still open: the theater script is waiting on `drawn`.
  try { draw(mine); } catch { darkWindow(); intro.hidden = true; intro.replaceChildren(); release(); }
}

// The room drafted, with the projector lamp that comes on over its screen, put on the sheet. This is what building
// it and taking it down have in common. Every animation of it is in `running`, timed from now.
function compose(W, H, pace) {
  const sheet = draft(W, H, pace);
  // The lamp comes on with the room's own lamps, over the page: brightest a little above the middle and falling off
  // toward the edges, as a projector's light does, and with a flicker as it catches.
  const lit = document.createElement('div'), q = sheet.corners, lx = (q[0][0] + q[1][0]) / 2, ly = (q[0][1] + q[3][1]) / 2, lw = q[1][0] - q[0][0], lh = q[3][1] - q[0][1];
  lit.className = 'lit';
  lit.style.clipPath = poly(sheet.corners);
  lit.style.background = 'radial-gradient(ellipse ' + (lw * .7).toFixed(0) + 'px ' + (lh * .82).toFixed(0) + 'px at ' + lx.toFixed(0) + 'px ' + (ly - lh * .05).toFixed(0) + 'px, #e6e3d8 0%, #d2cec2 45%, #a9a59a 80%, #7d7a71 100%)';
  const frame = document.createElement('div');
  frame.className = 'sheet';
  // The lamp spills into the room: lighter near the screen, gone by the walls.
  const glow = document.createElement('div');
  glow.className = 'glow';
  glow.style.background = 'radial-gradient(ellipse ' + (lw * .82).toFixed(0) + 'px ' + (lh * 1.25).toFixed(0) + 'px at ' + lx.toFixed(0) + 'px ' + ly.toFixed(0) + 'px, rgba(226, 222, 212, .2), rgba(226, 222, 212, .07) 55%, rgba(226, 222, 212, 0) 100%)';
  frame.append(lit, sheet.svg, glow);
  const lampAt = (sheet.lampAt + 300) * pace;
  running.push(lit.animate({ opacity: [0, .72, .3, 1], offset: [0, .2, .4, 1] }, { delay: lampAt, duration: 480, fill: 'forwards' }));
  running.push(glow.animate({ opacity: [0, 1] }, { delay: lampAt + 90, duration: 700 * pace, easing: 'ease-out', fill: 'forwards' }));
  intro.replaceChildren(frame);
  intro.hidden = false;
  return { sheet, lit, glow, whole: Math.max(sheet.end * pace, lampAt + 480) };
}

function draw(mine) {
  const W = innerWidth, H = innerHeight;
  let seen = null;
  try { seen = sessionStorage.getItem('fl-theater'); } catch {}
  const pace = seen ? .55 : 1;
  running = [];
  // The page goes back onto the screen. It is the real page, moved: nothing is laid over it, and what is round it
  // as it goes is the dark behind every page of the site, which is the paper the room is drawn on.
  clearWindow();
  // It is there a little before the first lines reach across the window.
  pageMove = shell.animate(pageSteps(W, H, false), { duration: 900 * pace, fill: 'both' });
  const { sheet, lit, glow, whole } = compose(W, H, pace);

  // The finished room is held for a moment under its lamp before the film.
  const total = whole + 420;
  clearTimeout(drawTimer);
  drawTimer = setTimeout(() => finish?.(), total);
  finish = () => {
    if (mine !== visit) return;
    clearTimeout(drawTimer);
    finish = null;
    running.forEach(a => { try { a.finish(); } catch {} });
    try { sessionStorage.setItem('fl-theater', '1'); } catch {}
    // The lamp covers the screen now, with the page behind it.
    darkWindow();
    release();
    settle(mine, sheet, lit, glow);
  };
}

// Once the drawing is finished it waits for the room. Then the pencil goes from the paper, the paper clears to the
// room, and the lamp's white clears to the film.
function settle(mine, sheet, lit, glow) {
  let left = false;
  const leave = () => {
    if (left || mine !== visit || intro.hidden) return;
    left = true;
    unwatch();
    const ease = 'cubic-bezier(.4, 0, .2, 1)';
    // The pencil goes first and quickly, the paper after it and slowly at first: by the time the room can be made
    // out the lines are gone. (They used to be left lying on the rendered room for a second and a half. A drawing
    // of a room over a rendering of the same room is two pictures that do not agree, and it looked like a fault.)
    const all = [
      sheet.svg.animate({ opacity: [1, 0] }, { duration: 560, easing: ease, fill: 'forwards' }),
      glow.animate({ opacity: [1, 0] }, { duration: 700, easing: ease, fill: 'forwards' }),
      lit.animate({ opacity: [1, 0] }, { delay: 180, duration: 820, easing: ease, fill: 'forwards' }),
      intro.animate({ backgroundColor: [PAPER, 'rgba(6, 6, 7, .84)', 'rgba(6, 6, 7, 0)'], offset: [0, .36, 1] }, { duration: 1000, easing: ease, fill: 'forwards' })
    ];
    running.push(...all);
    all[all.length - 1].finished.then(() => { if (mine === visit) { intro.hidden = true; intro.replaceChildren(); } }, () => {});
  };
  const ready = () => stage.classList.contains('is-live') || stage.classList.contains('is-flat');
  const watch = new MutationObserver(() => { if (ready()) leave(); });
  watch.observe(stage, { attributes: true, attributeFilter: ['class'] });
  // A room that fails says so (is-flat), so this only covers one that is slow. The finished drawing is held for it,
  // because what stands in for a room still warming up is a still picture framed differently from the drawing, and
  // the paper would clear onto a room that does not line up with it.
  const patience = setTimeout(leave, 7000);
  unwatch = () => { watch.disconnect(); clearTimeout(patience); unwatch = null; };
  if (ready()) leave();
}

// When the theater closes, focus goes back to the button that opened it, which is right: someone using a keyboard
// is put back where they were. But a browser then decides for itself whether to ring the button, and a phone
// rings it, for someone who only ever pressed the screen. So it is not left to the browser. A keyboard used to
// open the theater (a click that no pointer made counts no presses) or inside it means a ring; otherwise the
// button comes back quiet, and stays quiet until a key is pressed or focus moves on.
let keyed = false;
opener.addEventListener('click', event => { keyed = event.detail === 0; }, { capture: true });
dialog.addEventListener('keydown', () => { keyed = true; }, { capture: true });
dialog.addEventListener('close', () => { opener.classList.toggle('is-quiet', !keyed); });
const ringAgain = () => opener.classList.remove('is-quiet');
opener.addEventListener('blur', ringAgain);
addEventListener('keydown', ringAgain, { capture: true });

// Before the theater's own listener, which opens its window: the window has to be clear by then.
opener.addEventListener('click', begin, { capture: true });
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
  darkWindow();
  dialog.style.transition = dialog.style.transform = '';
  root.classList.remove('theater-building');
  root.style.removeProperty('--theater-page');
});
// The drawing is made for one window shape, so a new shape ends it. Only a new width counts: on a phone the height
// changes whenever the browser's toolbar slides away.
let drawnWide = innerWidth;
addEventListener('resize', () => { if (innerWidth !== drawnWide && !intro.hidden) finish?.(); drawnWide = innerWidth; });
