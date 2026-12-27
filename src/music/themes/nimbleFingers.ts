// "Nimble Fingers": an estampie, the one kind of instrumental dance that survives written down from the time. Each
// tune (a *punctum*) is played twice, first with an open ending that hangs on the second note of the mode, then with a
// closed one that comes home. Six quick steps to the bar, over a drone, in G Mixolydian.
import { again, join, type Theme } from '../theme';

const OPEN = `
  (g5:2 b5:1) a5':2 f5':1 | (g5:1 f5:1 e5:1) d5':2 -:1 | (e5:1 f5:1 g5:1) f5':2 g5':1 | a5>:3 -:3`;
const CLOSED = `
  (g5:2 b5:1) a5':2 f5':1 | (g5:1 f5:1 e5:1) d5':2 -:1 | (e5:1 f5:1 g5:1) a5':2 f#5':1 | g5>:3 -:3`;
const FIRST = `
  g5':2 a5':1 b5':2 g5':1 | d6>:3 b5':2 -:1 | (c6:2 b5:1) a5':2 c6':1 | (b5:1 a5:1 g5:1) d5':2 -:1`;
const SECOND = `
  d6>':2 d6':1 e6':2 d6':1 | (c6:1 b5:1 c6:1) d6':2 -:1 | b5':2 b5':1 c6':2 b5':1 | (a5:1 g5:1 a5:1) b5':2 -:1`;

const OPEN_BASS = `
  g2':1 -:2 f2':1 -:2 | c3':1 -:2 b2':1 -:2 | c3':1 -:2 f2':1 -:2 | d3':1 -:2 a2':1 -:2`;
const CLOSED_BASS = `
  g2':1 -:2 f2':1 -:2 | c3':1 -:2 b2':1 -:2 | c3':1 -:2 d3':1 -:2 | g2':1 -:2 g2':1 -:2`;
const FIRST_BASS = `
  g2':1 -:2 d3':1 -:2 | g2':1 -:2 b2':1 -:2 | c3':1 -:2 a2':1 -:2 | g2':1 -:2 d2':1 -:1 d2':1`;
const SECOND_BASS = `
  g2':1 -:2 c3':1 -:2 | a2':1 -:2 g2':1 -:2 | e2':1 -:2 c3':1 -:2 | f2':1 -:2 g2':1 -:1 d2':1`;

const OPEN_LUTE = `
  -:2 [b3 d4]':1 -:2 [a3 c4]':1 | -:2 [c4 e4]':1 -:2 [b3 d4]':1 | -:2 [c4 e4]':1 -:2 [a3 c4]':1 | [a3 d4]':1 -:4 [a3 d4]':1`;
const CLOSED_LUTE = `
  -:2 [b3 d4]':1 -:2 [a3 c4]':1 | -:2 [c4 e4]':1 -:2 [b3 d4]':1 | -:2 [c4 e4]':1 -:2 [a3 d4]':1 | [g3 d4 g4]':1 -:5`;
const FIRST_LUTE = `
  -:2 [b3 d4]':1 -:2 [b3 d4]':1 | -:2 [d4 g4]':1 -:2 [b3 d4]':1 | -:2 [c4 e4]':1 -:2 [c4 e4]':1 | -:2 [b3 d4]':1 -:2 [b3 d4]':1`;
const SECOND_LUTE = `
  -:2 [b3 d4]':1 -:2 [c4 e4]':1 | -:2 [c4 e4]':1 -:2 [b3 d4]':1 | -:2 [b3 e4]':1 -:2 [c4 e4]':1 | -:2 [a3 c4]':1 -:2 [b3 d4]':1`;

const octaveDown = (text: string): string => text.replace(/([a-g][#b]?)(\d)/g, (_, name: string, octave: string) => name + (Number(octave) - 1));

const DRONE = `[g2 g3 d4]:6`;
/** The hurdy-gurdy's loose bridge, rattled by a flick of the wheel: long, short, long. */
const BUZZ = `g3':2 g3':1 g3':3`;

export const nimbleFingers: Theme = {
  id: 'nimble-fingers',
  name: 'Nimble Fingers',
  about: 'The dance. A quick, cheeky estampie for recorder over a buzzing hurdy-gurdy, like a pickpocket working a fair. Near the end two players creep upstairs a note each, everyone freezes, and they run for it. The most mediaeval.',
  mode: 'G Mixolydian',
  notes: ['g', 'a', 'b', 'c', 'd', 'e', 'f'],
  added: { 'f#': 'leads up to g in the closed ending' },
  beats: [3, 3],
  stepsPerMinute: 324,
  swing: 0.5,
  lead: 'recorder',
  sections: [
    {
      name: 'The wheel turns', bars: 4,
      parts: {
        'hurdy-gurdy': again(DRONE, 4),
        'buzzing bridge': `-:6 | -:6 | ${BUZZ} | ${BUZZ}`,
        'plucked bass': `-:6 | -:6 | g2':1 -:2 d3':1 -:2 | g2':1 -:2 d2':1 -:1 d2':1`,
        tabor: `......|......|x..o..|x..o.o`,
      },
    },
    {
      name: 'First tune, open', bars: 8,
      parts: {
        recorder: join(FIRST, OPEN),
        'plucked bass': join(FIRST_BASS, OPEN_BASS),
        'hurdy-gurdy': again(DRONE, 8),
        'frame drum': join(again('D..t..', 7), 'D....t'),
      },
    },
    {
      name: 'First tune, closed', bars: 8,
      parts: {
        recorder: join(FIRST, CLOSED),
        'plucked bass': join(FIRST_BASS, CLOSED_BASS),
        lute: join(FIRST_LUTE, CLOSED_LUTE),
        'hurdy-gurdy': again(DRONE, 8),
        'frame drum': join(again('D..t..', 7), 'D..D..'),
        tabor: join(again('x.oo.o|x.ox.o', 3), 'x.oo.o|x..x..'),
      },
      level: { lute: -7 },
    },
    {
      name: 'Second tune, open', bars: 8,
      parts: {
        vielle: join(octaveDown(SECOND), octaveDown(OPEN)),
        'plucked bass': join(SECOND_BASS, OPEN_BASS),
        lute: join(SECOND_LUTE, OPEN_LUTE),
        'hurdy-gurdy': again(DRONE, 8),
        'frame drum': again('D..t.t|D..t..', 4),
        'finger cymbals': again('x.....|......', 4),
      },
      level: { vielle: 1, lute: -7 },
    },
    {
      name: 'Second tune, closed', bars: 8,
      parts: {
        vielle: join(octaveDown(SECOND), octaveDown(CLOSED)),
        recorder: join(SECOND, CLOSED),
        'plucked bass': join(SECOND_BASS, CLOSED_BASS),
        lute: join(SECOND_LUTE, CLOSED_LUTE),
        'hurdy-gurdy': join(again(DRONE, 7), `[g2 g3 d4]:3 -:3`),
        'buzzing bridge': join(again('-:6', 4), again(BUZZ, 3), '-:6'),
        'frame drum': join(again('D..t.t|D..t..', 3), 'D..t.t|D..D..'),
        tabor: join(again('x.oo.o|x.ox.o', 3), 'x.oo.o|x..x..'),
        'finger cymbals': again('x.....|......', 4),
      },
      level: { recorder: -1, vielle: -2, lute: -7 },
    },
    {
      // A *hocket*: one tune cut between two players, a note each. Then nobody moves.
      name: 'On the stairs', bars: 8,
      parts: {
        shawm: `
          g4':1 -:1 a4':1 -:1 b4':1 -:1 | c5':1 -:1 d5':1 -:3 | b4':1 -:1 a4':1 -:1 g4':1 -:1 | f4':1 -:1 g4':1 -:3 |
          g4':1 -:1 a4':1 -:1 b4':1 -:1 | c5':1 -:1 d5':1 -:3 | e5':1 -:1 f5>':1 -:3 | -:6`,
        recorder: `
          -:1 g5':1 -:1 a5':1 -:1 b5':1 | -:1 c6':1 -:1 d6':1 -:2 | -:1 b5':1 -:1 a5':1 -:1 g5':1 | -:1 f5':1 -:1 g5':1 -:2 |
          -:1 g5':1 -:1 a5':1 -:1 b5':1 | -:1 c6':1 -:1 d6':1 -:2 | -:1 e6':1 -:1 f6>':1 -:2 | -:6`,
        'plucked bass': `
          g2':1 -:5 | c3':1 -:2 g2':1 -:2 | g2':1 -:5 | f2':1 -:2 g2':1 -:2 |
          g2':1 -:5 | c3':1 -:2 g2':1 -:2 | c3':1 -:2 d3':1 -:2 | -:6`,
        'frame drum': `t.....|...t..|t.....|...t..|t.....|...t..|t..D..|......`,
        'finger cymbals': `......|......|......|......|......|......|......|...x..`,
      },
      level: { shawm: -3 },
    },
    {
      name: 'Run for it', bars: 8,
      parts: {
        shawm: join(octaveDown(FIRST), octaveDown(CLOSED)),
        recorder: join(FIRST, CLOSED),
        vielle: `
          (b4:3 d5:3) | d5:6 | (e5:3 c5:3) | (b4:3 d5:3) | (b4:3 c5:3) | (c5:3 b4:3) | (c5:3 d5:3) | b4>:3 -:3`,
        'plucked bass': join(FIRST_BASS, CLOSED_BASS),
        lute: join(FIRST_LUTE, CLOSED_LUTE),
        'hurdy-gurdy': join(again(DRONE, 7), `[g2 g3 d4]:3 -:3`),
        'buzzing bridge': join(again(BUZZ, 7), `g3':3 -:3`),
        'frame drum': join(again('D..t.t|D.tD.t', 3), 'D..t.t|D.....'),
        tabor: join(again('x.oxoo|x.ox.o', 3), 'x.oxoo|x.....'),
        'finger cymbals': join(again('x..x..', 7), 'x.....'),
      },
      level: { recorder: 1, vielle: -5, lute: -7, shawm: -1 },
    },
  ],
};
