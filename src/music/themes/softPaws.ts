// "On Soft Paws": the tiptoe. D Dorian, four to the bar with a lazy swing. The bass creeps down by the smallest steps
// (d c b b♭ a), snaps mark the back of the beat, and the lute's tune begins just after everyone expects it to.
import { again, join, rest, type Theme } from '../theme';

const BAR = 8;

/** Two bars of creeping: down from d by b natural and b flat to a, and c# leads back. */
const CREEP = `
  d3':2 a2':2 d3':2 c3':2 | b2':2 bb2':2 a2':2 c#3':2`;
const VERSE_BASS = join(again(CREEP, 2), `
  g2':2 d3':2 g2':2 a2':2 | bb2':2 d3':2 g2':2 bb2':2 |
  a2':2 e3':2 a2':2 g2':2 | f2':2 e2':2 d2':2 -:2`);

const TUNE = `
  -:1 a4':1 d5>:2 c5':1 a4':1 -:2      | -:1 b4':1 g4:2 a4':2 -:2 |
  -:1 a4':1 (d5:1 e5:1) f5>:2 e5':1 c5':1 | d5':1 b4':1 d5':1 bb4':1 a4:2 -:2 |
  -:1 g4':1 (bb4:1 d5:1) c5':1 bb4':1 g4':1 a4':1 | bb4>:3 a4:1 (g4:1 f4:1) e4':2 |
  -:1 e4':1 (a4:1 c#5:1) e5>:1 d5':1 c#5':1 a4':1 | d5':1 -:1 c#5':1 -:1 d5>':2 -:2`;

/** The off-beat: a dry pluck of two strings, after the beat. */
const OFFBEAT = join(again(`
  -:3 [e4 a4]':1 -:3 [e4 a4]':1 | -:3 [d4 g4]':1 -:3 [e4 g4]':1`, 2), `
  -:3 [d4 g4]':1 -:3 [c4 e4]':1 | -:3 [d4 f4]':1 -:3 [d4 g4]':1 |
  -:3 [c#4 e4]':1 -:3 [c#4 e4]':1 | -:8`);

export const softPaws: Theme = {
  id: 'soft-paws',
  name: 'On Soft Paws',
  about: 'The tiptoe. A plucked bass creeps down by the smallest steps, fingers snap on the back of the beat, and a sly lute comes in late. The most like a caper film.',
  mode: 'D Dorian',
  notes: ['d', 'e', 'f', 'g', 'a', 'b', 'c'],
  added: { bb: 'softens b on the way down to a', 'c#': 'leads up to d' },
  beats: [2, 2, 2, 2],
  stepsPerMinute: 224,
  swing: 0.61,
  lead: 'lute',
  sections: [
    {
      name: 'In the dark', bars: 4,
      parts: {
        'plucked bass': `
          d3':1 -:3 a2':1 -:3 | c3':1 -:3 b2':1 -:1 bb2':1 -:1 |
          d3':1 -:3 a2':1 -:3 | a2':1 -:1 a2':1 -:1 c#3':1 -:3`,
        'hurdy-gurdy': `[d3 a3]:8 | [d3 a3]:8 | [d3 a3]:8 | [d3 a3]:6 -:2`,
        'finger snaps': `..x...x.|..x...x.|..x...x.|..x.....`,
      },
    },
    {
      name: 'The tune', bars: 8,
      parts: {
        lute: TUNE,
        'plucked bass': VERSE_BASS,
        gittern: OFFBEAT,
        'finger snaps': again('..x...x.', 8),
        'frame drum': join(again('D.....t.|D..D....', 3), 'D.....t.|D.D.D...'),
      },
    },
    {
      name: 'The tune, answered', bars: 8,
      parts: {
        lute: TUNE,
        recorder: `
          -:6 a5':1 a5':1 | -:6 e5':1 g5':1 | -:8 | -:6 (c#6:1 e6':1) |
          d6:4 -:4 | (d6:2 bb5:2) g5:2 e5':2 | e5:6 -:2 | a5':1 -:1 g5':1 -:1 f5>':2 -:2`,
        'plucked bass': VERSE_BASS,
        gittern: OFFBEAT,
        'finger snaps': join(again('..x...x.', 7), '..x...xx'),
        'frame drum': join(again('D..t..t.|D..D..t.', 3), 'D..t..t.|D.D.D...'),
        tabor: join(again('..o...o.|..o...oo', 3), '..o...o.|x.x.x...'),
      },
    },
    {
      name: 'Along the gallery', bars: 8,
      parts: {
        vielle: `
          (d5:6 b4:1 c5:1) | (d5:3 e5:1) (d5:2 b4:2) | (c5:6 g4:1 a4:1) | (c5:3 d5:1) (e5:2 c5:2) |
          (f5>:4 e5:2) c5:2 | (d5:6 c5:1 bb4:1) | (bb4:2 g4:2) a4:4 | -:8`,
        bombard: `
          -:8 | -:4 g3':1 a3':1 b3':1 -:1 | -:8 | -:4 c4':1 b3':1 g3':1 -:1 |
          -:8 | -:4 bb3':1 a3':1 f3':1 -:1 | -:8 | -:8`,
        lute: join(rest(7, BAR), `-:2 e4':1 g4':1 bb4':1 a4':1 c#5':1 e5':1`),
        gittern: `
          -:3 [d4 g4]':1 -:3 [d4 g4]':1 | -:3 [d4 g4]':1 -:3 [d4 g4]':1 |
          -:3 [e4 g4]':1 -:3 [e4 g4]':1 | -:3 [e4 g4]':1 -:3 [e4 g4]':1 |
          -:3 [f4 a4]':1 -:3 [f4 a4]':1 | -:3 [f4 bb4]':1 -:3 [f4 bb4]':1 |
          -:3 [d4 g4]':1 -:3 [e4 a4]':1 | -:8`,
        'plucked bass': `
          g2':2 b2':2 d3':2 b2':2 | g2':2 b2':2 d3':2 e3':2 | c3':2 g2':2 c3':2 e3':2 | c3':2 g2':2 e2':2 g2':2 |
          f2':2 a2':2 c3':2 a2':2 | bb2':2 d3':2 f3':2 d3':2 | g2':2 e2':2 a2':2 -:2 | a2>':1 -:7`,
        'frame drum': join(again('D..t..t.|D..D..t.', 3), 'D..t..t.|D.......'),
        'finger cymbals': join(again('x.......|....x...', 3), 'x.......|........'),
        'finger snaps': join(again('........', 7), '..x...x.'),
      },
      level: { lute: 1 },
    },
    {
      name: 'All together', bars: 8,
      parts: {
        lute: TUNE,
        recorder: `
          -:1 a5':1 d6>:2 c6':1 a5':1 -:2      | -:1 b5':1 g5:2 a5':2 -:2 |
          -:1 a5':1 (d6:1 e6:1) f6>:2 e6':1 c6':1 | d6':1 b5':1 d6':1 bb5':1 a5:2 -:2 |
          -:1 g5':1 (bb5:1 d6:1) c6':1 bb5':1 g5':1 a5':1 | (bb5:3 a5:1) (g5:1 f5:1) e5':2 |
          -:1 e5':1 (a5:1 c#6:1) e6>:1 d6':1 c#6':1 a5':1 | d6':1 -:1 c#6':1 -:1 d6>':2 -:2`,
        vielle: `
          (a4:4 f4:2 e4:2) | (d4:4 e4:2) g4:2 | (f4:4 a4:2 g4:2) | d4:4 e4:4 |
          g4:6 e4:2 | (f4:4 d4:2) g4:2 | e4:4 (a4:2 g4:2) | a4':2 g4':2 f4>':2 -:2`,
        bombard: `
          d3':1 -:7 | -:4 a3':1 -:1 c#4':1 -:1 | d4':1 -:7 | -:4 a3':1 -:1 c#4':1 -:1 |
          g3':1 -:7 | bb3':1 -:3 g3':1 -:1 bb3':1 -:1 | a3':1 -:7 | f3':1 -:1 e3':1 -:1 d3>':2 -:2`,
        gittern: OFFBEAT,
        'plucked bass': VERSE_BASS,
        'finger snaps': join(again('..x...x.', 7), '......xx'),
        'frame drum': join(again('D..t..t.|D..D..tt', 3), 'D..t..t.|D.D.D...'),
        tabor: join(again('..x..ox.|..x..oxo', 3), '..x.o.xo|x.x.x...'),
        'finger cymbals': join(again('x.......|........', 3), 'x.......|....x...'),
      },
      level: { recorder: -2, vielle: -4 },
    },
  ],
};
