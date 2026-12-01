const signalMarks = '0127/+#=<>:';

function hash(x, y) {
  const value = Math.imul(x + 41, 374761393) ^ Math.imul(y + 19, 668265263);
  return (Math.imul(value ^ (value >>> 13), 1274126177) >>> 0) / 4294967295;
}

const lettering = {
  wash: {
    duration: 940, feather: .22,
    delay: (x, y, speckle, grain, flow) => .12 + .84 * Math.min(
      Math.hypot(x - .13, (y - .39) * .58),
      Math.hypot(x - .57, (y - .72) * .58) + .14,
      Math.hypot(x - .91, (y - .19) * .58) + .11
    ) + .068 * flow + .10 * speckle
  },
  emulsion: {
    duration: 950, feather: .22,
    delay: (x, y, speckle, grain, flow) => .15 + .43 * speckle + .10 * grain + .08 * flow
  },
  karaoke: {
    duration: 830, feather: .32,
    delay: (x, y, speckle) => .08 + .32 * Math.hypot((x - .4) * .95, (y - .38) * .67) + .32 * speckle
  },
  multiverse: {
    duration: 850, feather: .15,
    delay: (x, y, speckle, grain) => .12 + .40 * (x < .5 ? x : 1 - x) + .20 * Math.abs(y - (x < .5 ? .27 : .64)) + .20 * grain
  },
  headlights: {
    duration: 940, feather: .25,
    delay: (x, y, speckle, grain, flow) => .09 + .58 * x + .095 * (1 - y) + .045 * flow
  },
  ink: {
    duration: 685, feather: .14,
    delay: (x, y, speckle, grain, flow) => .11 + .40 * Math.abs(x - .24 - y * .26) + .25 * grain + .065 * flow
  },
  charcoal: {
    duration: 890, feather: .15,
    delay: (x, y, speckle, grain) => .12 + .25 * x + .32 * grain + .19 * speckle
  },
  weathered: {
    duration: 990, feather: .26,
    delay: (x, y, speckle, grain, flow) => .16 + .24 * y + .21 * Math.abs(x - .5) + .15 * speckle + .08 * flow
  },
  bloom: {
    duration: 850, feather: .25,
    delay: (x, y, speckle, grain, flow) => .06 + .69 * Math.hypot(x - .51, (y - .49) * .50) + .09 * speckle + .05 * flow
  },
  lantern: {
    duration: 960, feather: .20,
    delay: (x, y, speckle, grain, flow) => .05 + .49 * Math.hypot(x - .18, (y - .88) * .79) + .15 * grain + .065 * flow
  },
  cel: {
    duration: 730, feather: .15,
    delay: (x, y, speckle, grain) => .14 + (y > .49 ? .24 : 0) + .26 * (1 - x) + .08 * grain
  },
  stage: {
    duration: 1020, feather: .28,
    delay: (x, y, speckle, grain, flow) => .13 + .50 * Math.abs(x - .26 + y * .23) + .16 * y + .04 * flow
  },
  water: {
    duration: 1050, feather: .25,
    delay: (x, y, speckle, grain, flow) => .09 + .36 * x + .27 * Math.abs(y - .74) + .078 * flow + .048 * grain
  }
};

function makeExposureMask({ delay, feather }) {
  const canvas = document.createElement('canvas');
  canvas.width = 164;
  canvas.height = 70;
  const context = canvas.getContext('2d');
  if (!context) return null;

  const pixels = context.createImageData(canvas.width, canvas.height);
  const field = new Float32Array(canvas.width * canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const i = y * canvas.width + x;
      const flow = Math.sin(.13 * x + .72 * Math.sin(.14 * y))
        * Math.cos(.11 * y - .052 * x);
      field[i] = Math.max(0, Math.min(1 - feather, delay(
        x / canvas.width, y / canvas.height, hash(x, y), hash(x >> 2, y >> 2), flow
      )));
    }
  }

  return progress => {
    for (let i = 0; i < field.length; i++) {
      const alpha = Math.min(1, Math.max(0, (progress - field[i]) / feather));
      pixels.data[i * 4 + 3] = 255 * alpha * alpha * (3 - 2 * alpha);
    }
    context.putImageData(pixels, 0, 0);
    return 'url(' + canvas.toDataURL() + ')';
  };
}

function makeDecoder(quote) {
  const source = quote.getBoundingClientRect();
  if (!source.width || !source.height) return null;
  const layer = document.createElement('span');
  layer.className = 'quote-transmission';
  layer.setAttribute('aria-hidden', 'true');
  const walker = document.createTreeWalker(quote, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const cells = [];

  while (walker.nextNode()) {
    const node = walker.currentNode;
    const ink = getComputedStyle(node.parentElement).color;
    let offset = 0;
    for (const letter of node.textContent) {
      const index = offset;
      offset += letter.length;
      if (!letter.trim()) continue;
      range.setStart(node, index);
      range.setEnd(node, offset);
      const box = range.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      const mark = document.createElement('span');
      mark.className = 'signal-glyph';
      mark.style.left = (box.left - source.left) + 'px';
      mark.style.top = (box.top - source.top) + 'px';
      mark.style.width = box.width + 'px';
      mark.style.lineHeight = box.height + 'px';
      mark.style.setProperty('--final-ink', ink);
      const x = (box.left - source.left) / source.width;
      const phase = hash(index, cells.length);
      cells.push({ mark, letter, openAt: phase * .16 + x * .12, lockAt: .37 + .45 * x + phase * .1 });
      layer.append(mark);
    }
  }

  if (!cells.length) return null;
  quote.append(layer);
  quote.classList.add('is-decoding');
  return {
    draw(progress) {
      const tick = Math.floor(progress * 23);
      for (const [index, cell] of cells.entries()) {
        const locked = progress >= cell.lockAt;
        cell.mark.classList.toggle('is-locked', locked);
        cell.mark.textContent = locked ? cell.letter
          : progress >= cell.openAt ? signalMarks[(index * 17 + tick * 7 + Math.floor(tick / 3)) % signalMarks.length] : '';
      }
    },
    remove() {
      layer.remove();
      quote.classList.remove('is-decoding');
    }
  };
}

export function createQuoteReveal(quote, reducedMotion) {
  const masks = new Map();
  let decoder;
  let frame = 0;
  let settleTimer = 0;
  let fallbackAnimation;

  function settle() {
    cancelAnimationFrame(frame);
    frame = 0;
    clearTimeout(settleTimer);
    settleTimer = 0;
    fallbackAnimation?.cancel();
    fallbackAnimation = null;
    decoder?.remove();
    decoder = null;
    quote.style.removeProperty('mask-image');
  }

  function animate(draw, duration, interval) {
    let lastDrawn = performance.now();
    let elapsed = 0;
    function develop(now) {
      if (document.hidden) {
        settle();
        return;
      }
      if (now - lastDrawn >= interval) {
        // A slow frame should advance the effect without jumping to the finished quote.
        elapsed += Math.min(now - lastDrawn, interval * 1.9);
        if (elapsed >= duration) {
          settle();
          return;
        }
        draw(elapsed / duration);
        lastDrawn = now;
      }
      frame = requestAnimationFrame(develop);
    }
    draw(0);
    frame = requestAnimationFrame(develop);
    settleTimer = setTimeout(settle, duration + 320);
  }

  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) settle();
  });
  window.addEventListener('resize', () => {
    if (decoder) settle();
  });

  return {
    hide() {
      quote.hidden = true;
      settle();
    },
    show(effect) {
      settle();
      quote.hidden = false;
      if (reducedMotion.matches || effect === 'still') {
        return;
      }
      if (effect === 'signal') {
        decoder = makeDecoder(quote);
        if (decoder) animate(decoder.draw, 760, 37);
        return;
      }

      const treatment = lettering[effect] ?? lettering.emulsion;
      if (!masks.has(effect)) {
        const supported = CSS.supports('mask-image', 'linear-gradient(black, transparent)');
        masks.set(effect, supported ? makeExposureMask(treatment) : null);
      }
      const renderMask = masks.get(effect);
      if (!renderMask) {
        fallbackAnimation = quote.animate([{ opacity: 0 }, { opacity: 1 }], { duration: treatment.duration, easing: 'ease-in-out' });
        return;
      }
      animate(progress => { quote.style.maskImage = renderMask(progress); }, treatment.duration, 31);
    }
  };
}
