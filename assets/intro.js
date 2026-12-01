// The way into the theater, made of light. The lit wall of the page pulls in to become the cinema screen while
// everything else falls dark. Then the screen's light reaches out across the room: the real room, which has been
// there in the dark all along, showing first around the screen and last in the corners and your own row.
//
// Nothing is drawn. (An earlier version drafted the room in pencil lines first. Next to the room itself the
// drawing looked like a diagram of it.) The only geometry here is where the screen sits in the window, worked
// out from the theater's own dimensions and camera (both copied from room.js) so the glow lands on it exactly.
const dialog = document.getElementById('theater');
const opener = document.getElementById('theater-entry');
const stage = document.getElementById('theater-stage');
const intro = document.getElementById('theater-intro');
const still = matchMedia('(prefers-reduced-motion: reduce)');

// ---- The room, in metres (from room.js) ----
const EYE = [0, 2.51, 7.56];
const SCREEN = { y: 3.64, z: -6.645, w: 11.06, h: 4.82 };

const rad = d => d * Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };

// The four corners of the screen in window pixels, through the same lens the room uses: it widens with the
// window and tips up a little on wide ones.
function screenIn(W, H) {
  const aspect = W / H;
  const across = 49 + 13 * smooth(.58, 1.78, aspect);
  const fov = Math.max(31, 2 * Math.atan(Math.tan(rad(across / 2)) / aspect) * 180 / Math.PI);
  const f = unit(sub([0, 2.94 + .32 * smooth(.62, 1.4, aspect), -6.4], EYE)), r = unit(cross(f, [0, 1, 0])), u = cross(r, f);
  const t = Math.tan(rad(fov / 2));
  const point = p => { const d = sub(p, EYE), z = dot(d, f); return [(dot(d, r) / (z * t * aspect) * .5 + .5) * W, (.5 - dot(d, u) / (z * t) * .5) * H]; };
  const x = SCREEN.w / 2, top = SCREEN.y + SCREEN.h / 2, bottom = SCREEN.y - SCREEN.h / 2;
  return [[-x, top], [x, top], [x, bottom], [-x, bottom]].map(c => point([c[0], c[1], SCREEN.z]));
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
const el = name => { const d = document.createElement('div'); d.className = name; return d; };

// What one visit leaves waiting, so that closing the theater can clear all of it: its animations, the timer for
// the next step, the promise the theater script is holding for, and the watch for the room coming alive.
let visit = 0, running = [], timer = 0, release = null, unwatch = null, skip = null;

function begin() {
  if (dialog.open && !intro.hidden) return;
  const mine = ++visit;
  const ready = new Promise(resolve => { release = resolve; });
  // The theater script waits on this before it starts the room. (The name is from when there was a drawing.)
  window.flIntro = { drawn: ready };
  if (still.matches) { intro.hidden = true; release(); return; }
  // If the entrance cannot be made, the room must still open.
  try { enter(mine); } catch { clear(); release(); }
}

function enter(mine) {
  const W = innerWidth, H = innerHeight, screen = screenIn(W, H);
  const cx = (screen[0][0] + screen[1][0]) / 2, cy = (screen[0][1] + screen[3][1]) / 2, sw = screen[1][0] - screen[0][0], sh = screen[3][1] - screen[0][1];
  let seen = null;
  try { seen = sessionStorage.getItem('fl-theater'); } catch {}
  const pace = seen ? .65 : 1;

  // The dark, with an opening in it shaped like the screen's spill: wider than tall. Until the light spreads the
  // whole sheet is simply dark (the stylesheet's background), and this waits behind the screen, small.
  const far = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, H - cy), Math.hypot(W - cx, H - cy));
  const dark = el('dark'), dw = far * 2.2, dh = far * 1.5;
  dark.style.cssText = 'left:' + (cx - dw / 2).toFixed(1) + 'px;top:' + (cy - dh / 2).toFixed(1) + 'px;width:' + dw.toFixed(1) + 'px;height:' + dh.toFixed(1) + 'px;transform:scale(.16)';
  intro.style.background = '';
  // The wall that becomes the screen, and the light the screen throws back at you while it is the only thing lit.
  // The lamp on it is brightest a little above the middle and falls off to the edges, as a projector's is: a flat
  // fill would read as a grey panel and not as a screen with light on it.
  const lit = el('lit'), lamp = el('lamp');
  lamp.style.background = 'radial-gradient(ellipse ' + (sw * .66).toFixed(0) + 'px ' + (sh * .78).toFixed(0) + 'px at ' + cx.toFixed(0) + 'px ' + (cy - sh * .05).toFixed(0) + 'px, #dedacd 0%, #bdb8ab 42%, #827e74 78%, #4b4943 100%)';
  lit.append(lamp);
  lit.style.clipPath = poly(wallNow());
  const halo = el('halo');
  halo.style.background = 'radial-gradient(ellipse ' + (sw * .78).toFixed(0) + 'px ' + (sh * 1.15).toFixed(0) + 'px at ' + cx.toFixed(0) + 'px ' + cy.toFixed(0) + 'px, rgba(214, 209, 196, .16), rgba(214, 209, 196, .05) 60%, rgba(214, 209, 196, 0) 100%)';
  intro.replaceChildren(dark, halo, lit);
  intro.hidden = false;
  running = [];
  const play = (node, frames, opts) => { const a = node.animate(frames, { fill: 'forwards', ...opts }); running.push(a); return a; };

  // 1. The page goes dark and the wall pulls in to the screen, warming from wall grey to a lamp's white as it lands.
  const morph = 820 * pace;
  play(intro, { opacity: [0, 1] }, { duration: 200 * pace, easing: 'ease-out' });
  play(lit, { clipPath: [poly(wallNow()), poly(screen)] }, { delay: 80 * pace, duration: morph, easing: 'cubic-bezier(.65, 0, .2, 1)' });
  play(lamp, { opacity: [0, 0, 1], offset: [0, .5, 1] }, { delay: 80 * pace, duration: morph + 160 * pace, easing: 'ease-in-out' });
  play(halo, { opacity: [0, 1] }, { delay: morph * .6, duration: 520 * pace, easing: 'ease-out' });

  // 2. The screen is up: the theater can start the room behind the dark. Then, once the room is there, 3.
  let opened = false;
  const open = quick => {
    if (opened || mine !== visit) return;
    opened = true;
    unwatch?.();
    const spread = (quick ? 700 : 1500) * pace, ease = 'cubic-bezier(.3, 0, .2, 1)';
    // 3. The light reaches out: the opening in the dark grows from the screen until it has passed every corner,
    // and the lamp's white clears off the screen to leave the film.
    intro.style.background = 'none';
    play(dark, { transform: ['scale(.16)', 'scale(3.6)'] }, { duration: spread, easing: ease });
    play(halo, { opacity: [1, 0] }, { duration: spread * .7, easing: ease });
    play(lit, { opacity: [1, 0] }, { delay: spread * .08, duration: spread * .55, easing: ease }).finished.then(() => {}, () => {});
    timer = setTimeout(() => { if (mine === visit) clear(); }, spread + 60);
  };
  const landed = () => {
    if (mine !== visit) return;
    try { sessionStorage.setItem('fl-theater', '1'); } catch {}
    release();
    const there = () => stage.classList.contains('is-live') || stage.classList.contains('is-flat');
    if (there()) { open(); return; }
    // While the room is still coming, the lamp flickers a little, the way one does warming up.
    play(lit, { opacity: [1, .93, 1, .96, 1] }, { duration: 1100, iterations: Infinity, easing: 'ease-in-out', fill: 'none' });
    const watch = new MutationObserver(() => { if (there()) open(); });
    watch.observe(stage, { attributes: true, attributeFilter: ['class'] });
    // If the room never reports in, its still picture is behind the dark all the same: do not hold it back for ever.
    const patience = setTimeout(open, 4000);
    unwatch = () => { watch.disconnect(); clearTimeout(patience); unwatch = null; };
  };
  timer = setTimeout(landed, 80 * pace + morph + 160 * pace);
  // A press skips ahead: to the screen if the wall is still moving, and through the rest quickly after that.
  skip = () => {
    if (mine !== visit) return;
    if (!opened && !unwatch) { clearTimeout(timer); running.forEach(a => { try { a.finish(); } catch {} }); landed(); }
    if (!opened) open(true);
  };
}

function clear() {
  clearTimeout(timer);
  unwatch?.();
  skip = null;
  running.forEach(a => { try { a.cancel(); } catch {} });
  running = [];
  intro.hidden = true;
  intro.style.background = '';
  intro.replaceChildren();
}

opener.addEventListener('click', begin);
if (location.hash === '#theater') begin();
intro.addEventListener('click', () => skip?.());
dialog.addEventListener('close', () => {
  visit++;
  clear();
  // Nothing is waiting on the entrance any more, but let go of whoever was.
  release?.();
});
// The entrance is laid out for one window shape, so a new shape ends it. Only a new width counts: on a phone the
// height changes whenever the browser's toolbar slides away.
let laidWide = innerWidth;
addEventListener('resize', () => { if (innerWidth !== laidWide && !intro.hidden) { visit++; clear(); release?.(); } laidWide = innerWidth; });
