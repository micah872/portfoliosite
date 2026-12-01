import { joiStudy } from './film-quote.js?v=art-reel-2';

const studies = [
  {
    id: 'lost', title: 'Lost in Translation', file: 'lost-in-translation.jpg',
    alt: 'Charlotte turns toward the camera in a pink wig, holding a microphone.',
    note: 'That pink wig takes some of the weight out of a very quiet film.',
    lines: ['The more you know who you are, and what you want,', 'the less you let things upset you.'],
    colors: [0x5d8bc7, 0xcc9ae2, 0x6bb8ef], beam: 0x9cafef, spill: 39,
    look: 'karaoke', effect: 'karaoke', revealMs: 610,
    caption: { left: 6, top: 13, width: 34, size: 2.8, ink: '#102043', dark: true }
  },
  joiStudy,
  {
    id: 'silent', title: 'A Silent Voice', file: 'a-silent-voice.jpg',
    alt: 'Shōya looks out across the school festival beneath paper pennants.',
    lines: ['I want you to', 'help me live.'],
    colors: [0x9fd9de, 0xffdec4, 0x97c4de], beam: 0xc4e3e3, spill: 54,
    look: 'wash', effect: 'wash', revealMs: 660
  },
  {
    id: 'didi', title: 'Dìdi', file: 'didi.jpg',
    alt: 'Chungsing and Chris share a meal across a table in a softly lit restaurant.',
    note: 'A conversation at a restaurant booth, with the night carrying on outside.',
    lines: ['You are my dream.', 'How could I be ashamed of you?'],
    colors: [0xdca871, 0x719b8c, 0xc7a579], beam: 0xbbac86, spill: 27,
    look: 'memory', effect: 'emulsion', revealMs: 535
  },
  {
    id: 'everything', title: 'Everything Everywhere All at Once', file: 'everything-everywhere.jpg',
    alt: 'Evelyn with a googly eye on her forehead.',
    lines: ['You’re capable of anything', 'because you’re so bad at everything.'],
    colors: [0x7c956d, 0xc88148, 0xd4a84e], beam: 0xd09654, spill: 25,
    look: 'multiverse', effect: 'multiverse', revealMs: 685,
    caption: { split: true, top: 32, size: 2.95, ink: '#f4e1ad', face: 'condensed' }
  },
  {
    id: 'perks', title: 'The Perks of Being a Wallflower', file: 'perks.jpg',
    alt: 'Charlie stands with his arms outstretched in the back of a pickup on a Pittsburgh bridge.',
    lines: ['We can’t choose where we come from,', 'but we can choose where we go from there.'],
    colors: [0x4666a6, 0x6a80d3, 0xd19c63], beam: 0xa0a4cb, spill: 25,
    look: 'headlights', effect: 'headlights', revealMs: 730,
    caption: { left: 54, top: 50, mobileTop: 26, width: 40, size: 2.72, ink: '#f1e5d5' }
  },
  {
    id: 'jujutsu', title: 'Jujutsu Kaisen', file: 'jujutsu-kaisen.jpg',
    alt: 'Yuji looks down in the aftermath of Shibuya.',
    lines: ['I don’t want to', 'regret the way I lived!'],
    colors: [0x55426c, 0x778bc4, 0x86546d], beam: 0x817abb, spill: 18,
    look: 'ink', effect: 'ink', revealMs: 520,
    caption: { left: 7, top: 19, width: 31, size: 3.1, ink: '#cfe5ff', face: 'condensed' }
  },
  {
    id: 'titan', title: 'Attack on Titan', file: 'attack-on-titan.jpg',
    alt: 'Levi leans toward Kenny, who is propped against a tree.',
    lines: ['Everyone had to be drunk on somethin’', 'to keep pushing on.'],
    colors: [0x958146, 0xb29d6a, 0xa87648], beam: 0xc6aa78, spill: 29,
    look: 'charcoal', effect: 'charcoal', revealMs: 655,
    caption: { left: 15, top: 67, mobileTop: 59, width: 70, size: 2.61, ink: '#fff0d1', centered: true, ground: true }
  },
  {
    id: 'vinland', title: 'Vinland Saga', file: 'vinland-saga.jpg',
    alt: 'Seen from above, Thorfinn kneels beside Askeladd.',
    lines: ['How do you plan to live', 'your life, Thorfinn?'],
    colors: [0x91644d, 0xaa956e, 0x71694e], beam: 0xa78a68, spill: 18,
    look: 'weathered', effect: 'weathered', revealMs: 735,
    caption: { left: 65, top: 17, width: 30, size: 2.83, ink: '#f0dfb4' }
  },
  {
    id: 'entergalactic', title: 'Entergalactic', file: 'entergalactic.jpg',
    alt: 'Meadow and Jabari face each other against a violet and orange sky.',
    lines: ['It doesn’t get real', 'until you do it on purpose.'],
    colors: [0x895cc9, 0xd76dc2, 0xe89554], beam: 0xc977be, spill: 43,
    look: 'bloom', effect: 'bloom', revealMs: 620,
    caption: { left: 18, top: 68, mobileTop: 61, width: 64, size: 3.04, ink: '#ffe6ee', face: 'condensed', centered: true, ground: true }
  },
  {
    id: 'kubo', title: 'Kubo and the Two Strings', file: 'kubo.jpg',
    alt: 'A paper lantern floats in the foreground as Kubo and his parents’ spirits stand on the far bank.',
    note: 'The lantern takes up more of the frame than the people across the water.',
    lines: ['The end of one story', 'is merely the beginning of another.'],
    colors: [0xdfaa62, 0xbb7597, 0x79517c], beam: 0xbc86ac, spill: 25,
    look: 'lantern', effect: 'lantern', revealMs: 735,
    caption: { left: 7, top: 13, width: 40, size: 2.83, ink: '#fff1c5' }
  },
  {
    id: 'bebop', title: 'Cowboy Bebop', file: 'cowboy-bebop.jpg',
    alt: 'Spike stands with his back to the camera on the staircase.',
    lines: ['I’m going to find out', 'if I’m really alive.'],
    colors: [0xc3b5a6, 0x9cae9e, 0x9fb0bd], beam: 0xc0c2b0, spill: 38,
    look: 'cel', effect: 'cel', revealMs: 550,
    caption: { left: 7, top: 41, width: 34, size: 2.94, ink: '#1e3432', dark: true }
  },
  {
    id: 'swan', title: 'Black Swan', file: 'black-swan.jpg',
    alt: 'Nina arches back onstage as black feathers spread from her arms.',
    lines: ['Perfection is not just about control.', 'It’s also about letting go.'],
    colors: [0x94776d, 0xc8b8b6, 0xa59ba4], beam: 0xbfb1b8, spill: 30,
    look: 'stage', effect: 'stage', revealMs: 750,
    caption: { left: 8, top: 19, width: 41, size: 2.78, ink: '#fff0ea' }
  },
  {
    id: 'gatsby', title: 'The Great Gatsby', file: 'the-great-gatsby.jpg',
    alt: 'Gatsby reaches his ringed hand out over the dark bay, seen from behind.',
    lines: ['So we beat on, boats against the current,', 'borne back ceaselessly into the past.'],
    colors: [0xb3a289, 0x365a6c, 0x247785], beam: 0x76959c, spill: 17,
    look: 'water', effect: 'water', revealMs: 780,
    caption: { left: 57, top: 13, width: 38, size: 2.78, ink: '#dfecd6' }
  }
];

const screeningOrder = [
  'entergalactic', 'joi', 'perks', 'jujutsu', 'titan', 'vinland', 'bebop',
  'swan', 'lost', 'didi', 'silent', 'everything', 'gatsby', 'kubo'
];

export const scenes = screeningOrder.map(id => studies.find(study => study.id === id));
