export const printedQuotes = {
  didi: 1, silent: 2, joi: 3, swan: 4, perks: 5, jujutsu: 6, titan: 7,
  vinland: 8, bebop: 9, gatsby: 10, kubo: 11, lost: 12, everything: 13, entergalactic: 14
};

const displayFont = '500 64px "Barlow Condensed"';
const paperFont = '600 54px "Klee One"';
const stageFont = '400 53px Newsreader';
const serif = '400 50px Newsreader';
const serifItalic = 'italic 48px Newsreader';
const celFont = '600 48px "Courier New", monospace';

function breakAt(line, cuts) {
  const words = line.split(' ');
  return [0, ...cuts].map((start, i) => words.slice(start, cuts[i]).join(' '));
}

function composePrint(ink, id, first, second) {
  const main = '“' + first;
  const reply = second + '”';
  function rows(content, x, y, width, font, { align = 'left', leading = 50, accent = false } = {}) {
    ink.textAlign = align;
    ink.font = font;
    ink.fillStyle = accent ? '#0f0' : '#f00';
    for (const [index, line] of content.entries()) ink.fillText(line, x, y + index * leading, width);
  }
  switch (id) {
    case 'perks':
      rows(breakAt(main, [4]), 657, 294, 454, serif, { leading: 48 });
      rows(breakAt(reply, [5]), 658, 402, 453, serifItalic, { leading: 49, accent: true });
      break;
    case 'jujutsu':
      rows([main], 82, 133, 380, displayFont);
      rows(breakAt(reply, [3]), 84, 210, 358, '500 72px "Barlow Condensed"', { leading: 64, accent: true });
      break;
    case 'titan':
      rows([main], 574, 417, 822, serif, { align: 'center' });
      rows([reply], 574, 473, 640, serifItalic, { align: 'center', accent: true });
      break;
    case 'vinland':
      rows(breakAt(main, [4]), 761, 111, 342, serif, { leading: 52 });
      rows([reply], 763, 228, 331, serifItalic, { accent: true });
      break;
    case 'bebop':
      ink.transform(1, -.048, 0, 1, 0, 13);
      rows(breakAt(main, [3]), 79, 232, 358, celFont, { leading: 51 });
      rows([reply], 80, 347, 360, '600 43px "Courier New", monospace', { accent: true });
      break;
    case 'gatsby':
      rows(breakAt(main, [4]), 670, 111, 413, serif, { leading: 49 });
      rows(breakAt(reply, [3]), 672, 224, 400, serifItalic, { leading: 49, accent: true });
      break;
    case 'kubo':
      rows([main], 88, 104, 436, serif);
      rows(breakAt(reply, [4]), 90, 161, 416, serifItalic, { leading: 49, accent: true });
      break;
    case 'lost':
      rows(breakAt(main, [4, 8]), 71, 87, 321, serif, { leading: 44 });
      rows(breakAt(reply, [4]), 72, 225, 317, serifItalic, { leading: 44, accent: true });
      break;
    case 'everything':
      rows(breakAt(main, [2]), 55, 244, 285, displayFont, { leading: 55 });
      rows(breakAt(reply, [2, 5]), 1103, 258, 294, displayFont, { align: 'right', leading: 55, accent: true });
      break;
    case 'entergalactic':
      rows([main], 574, 390, 615, 'italic 57px Newsreader', { align: 'center' });
      rows([reply], 574, 450, 654, displayFont, { align: 'center', accent: true });
      break;
  }
}

export async function renderQuotePrint(id, [first, second]) {
  if (document.fonts) {
    await Promise.all([serif, displayFont, paperFont].map(font => document.fonts.load(font).catch(() => {})));
  }
  const canvas = document.createElement('canvas');
  canvas.width = 1152;
  canvas.height = 502;
  const ink = canvas.getContext('2d');
  ink.fillStyle = '#000';
  ink.fillRect(0, 0, canvas.width, canvas.height);
  ink.fillStyle = '#f00';

  if (id === 'didi') {
    ink.textAlign = 'center';
    ink.font = 'italic 52px Newsreader, Georgia, serif';
    ink.fillText('“' + first, 563, 101, 520);
    ink.font = '45px Newsreader, Georgia, serif';
    ink.fillText(second + '”', 563, 166, 595);
  } else if (id === 'silent') {
    ink.font = paperFont;
    ink.fillText('“' + first, 101, 266, 420);
    ink.fillText(second + '”', 102, 321, 407);
  } else if (id === 'joi') {
    ink.font = displayFont;
    ink.fillText('“' + first, 721, 130, 385);
    const prefix = 'should be ';
    ink.fillText(prefix, 722, 187);
    const x = 722 + ink.measureText(prefix).width;
    ink.fillStyle = '#0f0';
    ink.fillText(second.slice(prefix.length) + '”', x, 187, 1096 - x);
  } else if (id === 'swan') {
    const [opening, rest] = first.split(' is ');
    ink.font = stageFont;
    ink.fillText('“' + opening + ' is', 84, 125, 480);
    ink.fillText(rest, 86, 181, 480);
    ink.font = 'italic 49px Newsreader';
    ink.fillText(second + '”', 85, 249, 478);
  } else {
    composePrint(ink, id, first, second);
  }
  return canvas;
}
