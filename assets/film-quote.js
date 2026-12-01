export const joiStudy = {
  id: 'joi',
  title: 'Blade Runner 2049',
  file: 'blade-runner-2049.jpg',
  alt: 'Joi’s pink hologram towers over K on a rainy walkway.',
  note: 'Joi fills the frame. K is almost lost in the rain.',
  lines: ['Anything real', 'should be a mess.'],
  colors: [0x6597eb, 0xe35eae, 0x995c9f],
  beam: 0xd28cd6,
  spill: 40,
  look: 'neon',
  effect: 'signal',
  revealMs: 480
};

export function composeJoiQuote(quote) {
  const firstLine = document.createElement('span');
  firstLine.textContent = '“Anything real';
  const secondLine = document.createElement('span');
  const turn = document.createElement('em');
  turn.textContent = 'a mess.”';
  secondLine.append('should be ', turn);
  quote.replaceChildren(firstLine, ' ', secondLine);
}
