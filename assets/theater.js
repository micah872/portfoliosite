import { composeJoiQuote } from './film-quote.js?v=art-reel-2';
import { scenes } from './film-program.js?v=last-light';
import { createQuoteReveal } from './quote-reveal.js';
import { shotDurations } from './shot-motion.js';
import { printedQuotes } from './screen-lettering.js?v=art-reel-3';

const dialog = document.getElementById('theater');
const opener = document.getElementById('theater-entry');
const stage = document.getElementById('theater-stage');
const canvas = document.getElementById('theater-canvas');
const projection = document.getElementById('theater-projection');
const fallback = document.getElementById('theater-fallback');
const back = document.getElementById('theater-back');
const title = document.getElementById('theater-label');
const quote = document.getElementById('theater-quote');
const status = document.getElementById('theater-loading');
const advance = document.getElementById('theater-advance');
const nextStill = new Image();
nextStill.fetchPriority = 'low';
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const revealQuote = createQuoteReveal(quote, motion);
const root = document.documentElement;
const options = new URLSearchParams(location.search);
const testJoiTitle = options.get('title-test') === 'joi';
const art = options.get('art');
const requestedFilm = options.get('film') ?? { aisle: 'kubo', glass: 'didi' }[art];
const firstFilm = Math.max(0, scenes.findIndex(scene => scene.id === requestedFilm));
const titleStudy = testJoiTitle ? document.createElement('div') : null;
if (titleStudy) {
  titleStudy.className = 'theater-title-study';
  titleStudy.hidden = true;
  titleStudy.setAttribute('aria-hidden', 'true');
  const year = document.createElement('span');
  year.textContent = '2049';
  titleStudy.append('Blade Runner', year);
  projection.append(titleStudy);
}
let room;
let roomModule;
let roomPromise;
let unavailable = false;
let current = -1;
let playing = -1;
let failed = -1;
let version = 0;
let visit = 0;
let leaving = false;
let loadingTimer;
let titleTimer;
let titleHandoff;

function hideTitleStudy() {
  clearTimeout(titleTimer);
  titleHandoff = null;
  if (titleStudy) titleStudy.hidden = true;
}

function finishTitleStudy() {
  const handoff = titleHandoff;
  hideTitleStudy();
  handoff?.();
}

function raiseTheater() {
  if (!dialog.open || leaving || dialog.classList.contains('is-raised')) return;
  // Commit the offscreen position before starting both tracks of the move.
  getComputedStyle(dialog).transform;
  root.classList.add('theater-raised');
  dialog.classList.add('is-raised');
}

function leaveTheater() {
  if (!dialog.open || leaving) return;
  leaving = true;
  const leavingVisit = visit;
  room?.freeze();
  root.classList.remove('theater-raised');
  dialog.classList.remove('is-raised');
  const travel = dialog.getAnimations().find(animation => animation.transitionProperty === 'transform');
  const close = () => {
    if (dialog.open && leavingVisit === visit) dialog.close();
  };
  const away = window.flIntro?.leave?.();
  if (away) away.then(close, close);
  else if (travel) travel.finished.then(close, close);
  else close();
}

motion.addEventListener('change', () => {
  if (motion.matches) finishTitleStudy();
});

function showFallback(reason) {
  unavailable = true;
  clearTimeout(loadingTimer);
  canvas.hidden = true;
  stage.classList.add('is-flat');
  status.hidden = false;
  status.textContent = reason;
}

function warmRoom() {
  roomModule ??= import('./room.js?v=last-light');
  return roomModule;
}

function getRoom() {
  if (!roomPromise) {
    const controls = {
      reducedMotion: motion,
      onCaptionLight(level) {
        projection.style.setProperty('--caption-light', level);
      },
      onSeated() {
        if (!dialog.open) return;
        clearTimeout(loadingTimer);
        status.hidden = true;
        stage.classList.add('is-live');
      },
      onScreenPosition(left, top, bottom, width) {
        projection.style.setProperty('--screen-left', left.toFixed(3) + '%');
        projection.style.setProperty('--screen-top', top.toFixed(3) + '%');
        projection.style.setProperty('--screen-height', (bottom - top).toFixed(3) + '%');
        projection.style.setProperty('--screen-width', width.toFixed(3) + '%');
      }
    };
    roomPromise = warmRoom().then(({ buildRoom }) => {
      room = buildRoom(canvas, controls);
      return room;
    }).catch(() => {
      showFallback('The theater view couldn’t load. You can still view the films.');
      return null;
    });
  }
  return roomPromise;
}

// Compiling drops a few frames, and the skier only moves while the page scrolls, so each piece of the work
// waits for a still page. Once the theater is open there is nothing left to protect.
let scrolledAt = -Infinity;
addEventListener('scroll', () => { scrolledAt = performance.now(); }, { passive: true });
function stillPage() {
  return new Promise(resolve => {
    const check = () => {
      const quiet = window.flBusy ? 0 : performance.now() - scrolledAt;
      if (dialog.open || quiet >= 1400) resolve();
      else setTimeout(check, 1400 - quiet);
    };
    setTimeout(check);
  });
}

// Builds the room and compiles its shaders without opening it. Opening waits on the same promise.
let roomReady;
function readyRoom() {
  roomReady ??= stillPage().then(getRoom).then(async instance => {
    if (!instance || unavailable) return;
    await instance.warm(stillPage);
    performance.mark('theater-ready');
    if (!dialog.open) prepareAhead(firstFilm);
  }).catch(() => {});
  return roomReady;
}

function filmPrint(scene) {
  return titleStudy && scene.id === 'joi' ? undefined : printedQuotes[scene.id];
}

function prepareAhead(index) {
  const scene = scenes[index];
  const image = '/assets/media/' + scene.file;
  if (room && !unavailable) room.prepare(image, { ...scene, print: filmPrint(scene) });
  else nextStill.src = image;
}

function placeQuote(scene) {
  const caption = scene.caption;
  projection.dataset.study = scene.id;
  projection.dataset.layout = caption ? (caption.split ? 'split' : 'scene') : '';
  projection.dataset.face = caption?.face || 'serif';
  projection.classList.toggle('joi-frame', scene.id === 'joi');
  quote.classList.toggle('joi-quote', scene.id === 'joi');
  projection.toggleAttribute('data-grounded', Boolean(caption?.ground));
  projection.toggleAttribute('data-dark-ink', Boolean(caption?.dark));
  if (!caption) return;
  projection.style.setProperty('--program-left', (caption.left ?? 0) + '%');
  projection.style.setProperty('--program-top', caption.top + '%');
  projection.style.setProperty('--program-top-small', (caption.mobileTop ?? caption.top) + '%');
  projection.style.setProperty('--program-width', (caption.width ?? 100) + '%');
  projection.style.setProperty('--program-size', caption.size + 'cqi');
  projection.style.setProperty('--program-ink', caption.ink);
  projection.style.setProperty('--program-align', caption.centered ? 'center' : 'left');
}

async function show(index, opening = false, restart = false) {
  if (!dialog.open || leaving || current === index) return;
  current = index;
  const sequence = ++version;
  const scene = scenes[index];
  const closing = index === scenes.length - 1;
  const image = '/assets/media/' + scene.file;
  const print = filmPrint(scene);
  hideTitleStudy();
  function onReveal(printApplied = false) {
    if (!dialog.open || leaving || sequence !== version) return;
    revealQuote.hide();
    placeQuote(scene);
    projection.toggleAttribute('data-printed-quote', printApplied);
    clearTimeout(loadingTimer);
    status.hidden = true;
    title.textContent = scene.title;
    playing = index;
    failed = -1;
    advance.hidden = false;
    advance.setAttribute('aria-label', closing ? 'Restart from ' + scenes[0].title : 'Show next film');
    prepareAhead((index + 1) % scenes.length);
    if (scene.id === 'joi') composeJoiQuote(quote);
    else {
      const lines = scene.lines.map((line, index) => {
        const span = document.createElement('span');
        span.textContent = index === 0 ? '“' + line : line + '”';
        return span;
      });
      quote.replaceChildren(lines[0], ' ', lines[1]);
    }
    const showQuote = () => {
      if (dialog.open && sequence === version) revealQuote.show('still');
    };
    if (titleStudy && scene.id === 'joi' && !motion.matches) {
      titleHandoff = showQuote;
      titleStudy.hidden = false;
      titleTimer = setTimeout(finishTitleStudy, 1150);
    } else {
      showQuote();
    }
  }
  try {
    const instance = await getRoom();
    if (!dialog.open || leaving || sequence !== version) return;
    if (instance && !unavailable) {
      await instance.play(image, { ...scene, duration: shotDurations[scene.id], opening, closing, restart, onReveal, print });
    } else {
      fallback.src = image;
      fallback.alt = scene.alt;
      try {
        await fallback.decode();
      } catch {
        if (!dialog.open || leaving || sequence !== version) return;
        fallback.src = image + '?retry=1';
        await fallback.decode();
      }
      if (!dialog.open || leaving || sequence !== version) return;
      fallback.hidden = false;
      status.hidden = true;
      onReveal();
      raiseTheater();
    }
  } catch {
    if (sequence === version) {
      clearTimeout(loadingTimer);
      status.textContent = 'That frame didn’t load. Tap the screen for the next film.';
      status.hidden = false;
      current = playing;
      failed = index;
      advance.hidden = false;
      advance.setAttribute('aria-label', 'Show next film');
      raiseTheater();
    }
  }
}

function step(direction) {
  if (current !== playing || leaving) return;
  const position = failed < 0 ? playing : failed;
  const next = position < 0 ? firstFilm : (position + direction + scenes.length) % scenes.length;
  show(next, false, playing === scenes.length - 1 && direction === 1);
}

async function enter() {
  if (dialog.open) return;
  const entry = ++visit;
  status.hidden = true;
  status.textContent = '';
  loadingTimer = setTimeout(() => {
    if (!dialog.open || entry !== visit) return;
    status.textContent = 'Opening the theater…';
    status.hidden = false;
    raiseTheater();
  }, 1200);
  opener.setAttribute('aria-expanded', 'true');
  dialog.showModal();
  dialog.focus({ preventScroll: true });
  root.classList.add('theater-open');
  raiseTheater();
  const travel = dialog.getAnimations().find(animation => animation.transitionProperty === 'transform');
  warmRoom().catch(() => {});

  // Paint the opening plate and let the compositor finish the slide before creating WebGL.
  if (travel) await travel.finished.catch(() => {});
  else await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  if (!dialog.open || leaving || entry !== visit) return;
  for (const font of ['500 18px "Barlow Condensed"', '600 18px "Klee One"', '400 18px Newsreader']) {
    document.fonts?.load(font).catch(() => {});
  }
  const instance = await getRoom();
  if (!dialog.open || leaving || entry !== visit) return;
  if (instance && !unavailable) await readyRoom();
  // The room is built and warm by now, but stays dark until the drawing over it is finished.
  await window.flIntro?.drawn;
  if (!dialog.open || leaving || entry !== visit) return;
  if (instance && !unavailable) instance.start();
  if (current < 0) show(firstFilm, true);
}

// Safari has no requestIdleCallback.
const whenIdle = window.requestIdleCallback ?? (run => setTimeout(run, 400));
if (!navigator.connection?.saveData) {
  whenIdle(() => { if (!dialog.open) prepareAhead(firstFilm); }, { timeout: 1400 });
  // After the page's own entrance, so the two never compete.
  const later = () => setTimeout(() => whenIdle(readyRoom, { timeout: 2000 }), 3200);
  if (document.readyState === 'complete') later();
  else addEventListener('load', later, { once: true });
}
// A phone has no hover, so the press itself is the earliest hint there.
for (const eventName of ['pointerenter', 'pointerdown', 'focus']) {
  opener.addEventListener(eventName, () => {
    if (!dialog.open) prepareAhead(firstFilm);
    readyRoom();
  }, { once: true });
}
opener.addEventListener('click', enter);
back.addEventListener('click', leaveTheater);
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  leaveTheater();
});
advance.addEventListener('click', () => step(1));
dialog.addEventListener('keydown', event => {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  step(event.key === 'ArrowLeft' ? -1 : 1);
});
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  room?.stop();
  showFallback('The 3D view lost its connection. You can still view the films.');
  if (current >= 0) {
    const last = current;
    current = -1;
    show(last);
  }
});
dialog.addEventListener('close', () => {
  visit++;
  version++;
  leaving = false;
  clearTimeout(loadingTimer);
  current = -1;
  playing = -1;
  failed = -1;
  advance.hidden = true;
  projection.style.removeProperty('--caption-light');
  room?.stop();
  room?.clear();
  root.classList.remove('theater-open', 'theater-raised');
  dialog.classList.remove('is-raised');
  stage.classList.remove('is-live');
  opener.setAttribute('aria-expanded', 'false');
  title.textContent = '';
  hideTitleStudy();
  revealQuote.hide();
  delete projection.dataset.study;
  projection.removeAttribute('data-printed-quote');
  fallback.hidden = true;
  if (location.hash === '#theater') history.replaceState(null, '', location.pathname + location.search);
  opener.focus({ preventScroll: true });
});
if (location.hash === '#theater') enter();
