// "The Crooked Stair": seven steps to the bar, two and two and three, so the third step of the stair is always longer
// than your foot expects. E Phrygian, whose second note leans down on its first; g# gives the endings their raised
// eyebrow. The tune belongs to the bombard, a low reed that takes itself seriously.
import { again, join, type Theme } from '../theme';

const GROOVE = `
  e3':1 -:1 b2':1 -:1 f3':2 e3':1 | e3':1 -:1 b2':1 -:1 d3':2 b2':1`;
const VERSE_BASS = join(again(GROOVE, 2), `
  a2':1 -:1 e3':1 -:1 a2':2 b2':1 | c3':1 -:1 a2':1 -:1 f2':2 g2':1 |
  f2':1 -:1 c3':1 -:1 f3':2 d3':1 | e3':1 -:1 b2':1 -:1 e2>':1 -:2`);

const TUNE = `
  -:2 e3':1 g3':1 a3>:2 g3':1 | b3>:2 a3':1 g3':1 b3:3 |
  -:2 b3':1 b3':1 c4>:2 b3':1 | (e4:2 d4:1) b3':1 a3:2 b3':1 |
  (c4:2 b3:1) a3':1 c4:2 d4':1 | (e4>:2 c4:1) a3':1 c4:2 b3':1 |
  a3:2 a3':1 g3':1 (f3:2 f3':1) | (g#3:2 f3:1) g#3':1 e3>':1 -:2`;

const VERSE_LUTE = join(again(`
  -:3 [e4 g4]':1 -:2 [e4 g4]':1 | -:3 [e4 g4]':1 -:2 [d4 f4]':1`, 2), `
  -:3 [c4 e4]':1 -:2 [d4 g4]':1 | -:3 [c4 e4]':1 -:2 [b3 d4]':1 |
  -:3 [c4 f4]':1 -:2 [d4 f4]':1 | -:3 [b3 e4]':1 [b3 e4 g#4]>':1 -:2`);

const octavesUp = (text: string, by: number): string => text.replace(/([a-g][#b]?)(\d)/g, (_, name: string, octave: string) => name + (Number(octave) + by));

export const crookedStair: Theme = {
  id: 'crooked-stair',
  name: 'The Crooked Stair',
  about: 'The limp. Seven steps to the bar, so the last one always lands late, under a grumbling low reed with a very high opinion of itself. The darkest and the oddest.',
  mode: 'E Phrygian',
  notes: ['e', 'f', 'g', 'a', 'b', 'c', 'd'],
  added: { 'g#': 'brightens the endings on e' },
  beats: [2, 2, 3],
  stepsPerMinute: 222,
  swing: 0.5,
  lead: 'bombard',
  sections: [
    {
      name: 'The first steps', bars: 4,
      parts: {
        'plucked bass': again(GROOVE, 2),
        'hurdy-gurdy': `[e3 b3]:7 | [e3 b3]:7 | [e3 b3]:7 | [e3 b3]:5 -:2`,
        'frame drum': `D......|D......|D.t....|D.t.D.t`,
        'finger cymbals': `.......|.......|x......|.......`,
      },
    },
    {
      name: 'The tune', bars: 8,
      parts: {
        bombard: TUNE,
        'plucked bass': VERSE_BASS,
        lute: VERSE_LUTE,
        'frame drum': join(again('D.t.D.t|D.t.D..', 3), 'D.t.D.t|D.t.D..'),
      },
      level: { lute: -7 },
    },
    {
      name: 'The tune, mocked', bars: 8,
      parts: {
        bombard: TUNE,
        psaltery: `
          e5':1 e5':1 -:5 | -:4 f5':1 d5':1 b4':1 | e5':1 e5':1 -:5 | -:7 |
          e5:2 -:5 | -:7 | -:2 f5':1 e5':1 d5':1 c5':1 a4':1 | b4:2 -:2 e5>':1 -:2`,
        'plucked bass': VERSE_BASS,
        lute: VERSE_LUTE,
        'frame drum': join(again('D.t.D.t|D.ttD.t', 3), 'D.t.D.t|D.t.D..'),
        tabor: join(again('..o..o.|..o..oo', 3), '..o..o.|x.x.x..'),
        'finger snaps': join(again('.......|.....xx', 3), '.......|.......'),
      },
      level: { lute: -7 },
    },
    {
      name: 'Moonlight on the landing', bars: 8,
      parts: {
        vielle: `
          (g4:4 e4:2 g4:1) | (b4:2 a4:1 b4:1) d5:3 | (c5:4 b4:2 a4:1) | b4:4 -:3 |
          (a4:4 f4:2 a4:1) | (g4:2 f4:1 g4:1) c5>:3 | (a4:2 f4:1 e4:1) (d4:2 f4:1) | (e4:2 f4:1 g#4:1) b4':1 -:2`,
        lute: `
          (c4:1 e4:1) g4:1 e4:1 c5:1 g4:1 e4:1 | (b3:1 d4:1) g4:1 d4:1 b4:1 g4:1 d4:1 |
          (a3:1 c4:1) e4:1 c4:1 a4:1 e4:1 c4:1 | (b3:1 e4:1) g4:1 e4:1 b4:1 g4:1 e4:1 |
          (a3:1 c4:1) f4:1 c4:1 a4:1 f4:1 c4:1 | (g3:1 c4:1) e4:1 c4:1 g4:1 e4:1 c4:1 |
          (a3:1 d4:1) f4:1 d4:1 a4:1 f4:1 d4:1 | [b3 e4]':1 -:3 [b3 e4 g#4]':1 -:2`,
        'plucked bass': `
          c3':1 -:1 g2':1 -:1 c3':1 -:1 e3':1 | g2':1 -:1 d3':1 -:1 g2':1 -:1 b2':1 |
          a2':1 -:1 e3':1 -:1 a2':1 -:1 c3':1 | e3':1 -:1 b2':1 -:1 e2':1 -:2 |
          f2':1 -:1 c3':1 -:1 f2':1 -:1 a2':1 | c3':1 -:1 g2':1 -:1 e2':1 -:1 g2':1 |
          d3':1 -:1 a2':1 -:1 f2':1 -:1 d2':1 | e2':1 -:1 b2':1 -:1 e3':1 -:2`,
        'finger cymbals': again('x......|....x..', 4),
        'frame drum': again('D...t..|D...t.t', 4),
      },
      level: { lute: -7, 'frame drum': -4 },
    },
    {
      name: 'Up to the top', bars: 8,
      parts: {
        bombard: TUNE,
        shawm: octavesUp(TUNE, 1),
        recorder: octavesUp(TUNE, 2),
        psaltery: `
          e5':1 e5':1 -:5 | -:4 f5':1 d5':1 b4':1 | e5':1 e5':1 -:5 | -:7 |
          e5:2 -:5 | -:7 | -:2 f5':1 e5':1 d5':1 c5':1 a4':1 | b4:2 -:2 e5>':1 -:2`,
        lute: VERSE_LUTE,
        'plucked bass': VERSE_BASS,
        // Its fifth would grate on the tune's c and f, so the drone keeps to e.
        'hurdy-gurdy': join(again('e3:7', 7), 'e3:5 -:2'),
        'frame drum': join(again('D.t.D.t|D.ttD.t', 3), 'D.t.D.t|D.t.D..'),
        tabor: join(again('x.o.x.o|x.oox.o', 3), 'x.o.x.o|x.xxx..'),
        'finger cymbals': join(again('x...x..', 7), 'x......'),
      },
      level: { shawm: -5, recorder: -7, bombard: 1, lute: -7 },
    },
  ],
};
