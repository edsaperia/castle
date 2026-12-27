// What each theme plays while the heist is on: eight bars that go round, one bass and one set of chords, and over them a
// tune for each of the crew on their own instrument. Any tune can take over from another at any bar, and any of them fit
// together. The fox is sly and smooth; the mouse quick and nervous, in small steps; the bat swoops, in long notes and
// sudden drops; the dachshund is low, dogged and dignified. *On Soft Paws*, the castle's own, has all four.
import type { Section, Theme } from '../theme';
import { again } from '../theme';
import { crookedStair } from '../themes/crookedStair';
import { nimbleFingers } from '../themes/nimbleFingers';
import { softPaws } from '../themes/softPaws';

/** The crew, by the names of `src/crew/crew.ts`. */
export type Crew = 'fox' | 'mouse' | 'bat' | 'dachshund';
export const CREW: Readonly<Record<Crew, { readonly name: string; readonly plays: 'lute' | 'recorder' | 'vielle' | 'bombard' }>> = {
  fox: { name: 'The fox', plays: 'lute' },
  mouse: { name: 'The mouse', plays: 'recorder' },
  bat: { name: 'The bat', plays: 'vielle' },
  dachshund: { name: 'The dachshund', plays: 'bombard' },
};

export interface GameMusic {
  readonly theme: Theme;
  /** How much louder all of it is played, in decibels, so that the proposals can be compared fairly. */
  readonly louder?: number;
  readonly bass: string;
  /** The off-beat plucks. */
  readonly chords: string;
  readonly tunes: Readonly<Partial<Record<Crew, string>>>;
  /** The drone that climbs as the plan is nearly blown. */
  readonly climb: string;
  /** Drums for each level, two bars that repeat. */
  /** What is heard in the crown room, over the same chords, so that it can come in at any bar. */
  readonly crown?: Section['parts'];
  readonly drums: readonly Partial<Record<'frame drum' | 'tabor' | 'finger snaps' | 'finger cymbals', string>>[];
}

const part = (theme: Theme, section: number, name: 'lute' | 'recorder' | 'gittern' | 'plucked bass'): string => theme.sections[section].parts[name] as string;

export const GAME_MUSIC: readonly GameMusic[] = [
  {
    theme: softPaws,
    bass: part(softPaws, 1, 'plucked bass'),
    chords: part(softPaws, 1, 'gittern'),
    tunes: {
      fox: part(softPaws, 1, 'lute'),
      mouse: `
        f5':1 e5':1 f5':1 -:3 g5':1 a5':1 | b5':1 g5':1 g5':1 -:3 e5':1 g5':1 |
        f5':1 e5':1 f5':1 -:1 a5':1 a5':1 g5':1 e5':1 | -:1 d6':1 -:1 d6':1 a5':1 -:1 g5':1 e5':1 |
        d6':1 bb5':1 -:3 d6':1 e6':1 c6':1 | d6':1 d6':1 f6':1 d6':1 bb5':1 a5':1 g5':1 -:1 |
        e5':1 g5':1 e5':1 -:1 a5':1 f5':1 e5':2 | a5':1 a5':1 g5':1 g5':1 f5>':1 -:3`,
      bat: `
        (a5:6 g4:2) | (d5:4 e5:2) a4:2 | (a5:4 f5:2) c5:2 | (d5:4 a5:2) e5:2 |
        (g5:6 e5:2) | (d5:2 f5:2) d5:2 g4:2 | (c#5:4 a5:2) e5:2 | (a5:2 g5:2) d4>':2 -:2`,
      dachshund: `
        d4>:2 a3':1 a3':1 d4:2 e4:2 | d4:2 d4':1 bb3':1 a3:3 -:1 | d4>:2 a3':1 a3':1 d4:2 c4:2 | b3:2 bb3:2 a3:2 a3':1 g3':1 |
        g3>:2 d4:2 bb3:2 c4:2 | d4:2 f3:2 bb3':1 a3':1 g3:2 | a3>:2 e3':1 e3':1 a3:2 g3:2 | a3:2 e3:2 d3>':2 -:2`,
    },
    crown: {
      psaltery: `
        d5:2 a5:2 f5:4 | d5:2 g5:2 d5:4 | f5:2 a5:2 d6:4 | d6:2 bb5:2 g5:4 |
        bb5:2 g5:2 d5:4 | bb5:2 d6:2 g5:4 | a5:2 e5:2 c#5:4 | d5:8`,
      'plucked bass': `d3:8 | bb2:8 | d3:8 | g2:8 | g2:8 | bb2:8 | a2:8 | d2:6 -:2`,
      'finger cymbals': again('x.......|........', 4),
      'hurdy-gurdy': `[d3 a3]:8 | d3:8 | [d3 a3]:8 | d3:8 | d3:8 | d3:8 | [e3 a3]:8 | [d3 a3]:6 -:2`,
    },
    climb: `d3:8 | d3:8 | f3:8 | f3:8 | g3:8 | g3:8 | a3:8 | a3:6 -:2`,
    drums: [
      { 'finger snaps': '..x...x.|..x...x.', 'finger cymbals': '........|......x.' },
      { 'finger snaps': '..x...x.|..x...x.', 'frame drum': 'D.....t.|D..D....' },
      { 'finger snaps': '..x...x.|..x...xx', 'frame drum': 'D..tD.t.|D..D..tt', tabor: '..o...o.|..o..oo.' },
      { 'frame drum': 'D.t.D.tt|D.t.D.tt', tabor: 'xoooxooo|xoooxoxo' },
      { 'frame drum': 'D.tDD.tt|D.tDD.tt', tabor: 'xoxoxoxo|xoxoxoxx', 'finger cymbals': 'x...x...|x...x.x.' },
    ],
  },
  {
    theme: nimbleFingers,
    louder: -2,
    bass: part(nimbleFingers, 2, 'plucked bass'),
    chords: part(nimbleFingers, 2, 'lute'),
    tunes: {
      fox: `
        (d5:3 b4:2) d5:1 | b4:3 (g4:2 a4:1) | (g4:3 e4:3) | (d4:2 g4:1) (b4:2 a4:1) |
        (b4:3 c5:3) | (c5:3 b4:2) d5:1 | (c5:3 a4:2) c5:1 | (b4:2 g4>:1) -:3`,
      mouse: part(nimbleFingers, 2, 'recorder'),
    },
    climb: `g3:6 | g3:6 | a3:6 | a3:6 | c4:6 | c4:6 | d4:6 | d4:3 -:3`,
    drums: [
      { 'frame drum': 'D.....|D..t..', 'finger cymbals': '......|...x..' },
      { 'frame drum': 'D..t..|D..t..', 'finger snaps': '...x..|...x..' },
      { 'frame drum': 'D.tD.t|D..t.t', tabor: 'x.oo.o|x.ox.o' },
      { 'frame drum': 'D.tD.t|D.tDtt', tabor: 'xooxoo|xooxoo' },
      { 'frame drum': 'DttDtt|DttDtt', tabor: 'xoxxox|xoxxxx', 'finger cymbals': 'x..x..|x..x..' },
    ],
  },
  {
    theme: crookedStair,
    bass: part(crookedStair, 1, 'plucked bass'),
    chords: part(crookedStair, 1, 'lute'),
    tunes: {
      fox: `
        (e5:3 d5:1) c5:2 b4:1 | (g4:3 a4:1) b4:3 | (e5:3 g5:1) f5:2 e5:1 | (e5:2 d5:1) b4:1 a4:2 b4:1 |
        (a4:2 c5:2) e5:2 d5:1 | (e5:3 c5:1) a4:2 b4:1 | (c5:2 a4:2) f4:2 a4:1 | (g#4:2 b4:2) e4>':1 -:2`,
      mouse: `
        -:1 b5':1 b5':1 b5':1 -:1 a5':1 g5':1 | -:1 b5':1 b5':1 -:1 d6':1 b5':1 d6':1 |
        -:1 b5':1 b5':1 b5':1 -:1 c6':1 b5':1 | -:1 g5':1 g5':1 g5':1 f5':1 f5':1 d5':1 |
        -:1 e5':1 e5':1 e5':1 -:1 a5':1 g5':1 | -:1 g5':1 a5':1 a5':1 c6':1 c6':1 d6':1 |
        -:1 a5':1 f5':1 f5':1 a5':1 a5':1 f5':1 | -:1 b5':1 g#5':1 g#5':1 e5>':1 -:2`,
    },
    climb: `e3:7 | e3:7 | g3:7 | g3:7 | a3:7 | a3:7 | b3:7 | b3:5 -:2`,
    drums: [
      { 'frame drum': 'D...t..|D......', 'finger cymbals': '.......|....x..' },
      { 'frame drum': 'D.t.D.t|D.t.D..', 'finger snaps': '.......|.....xx' },
      { 'frame drum': 'D.t.D.t|D.ttD.t', tabor: '..o..o.|..o..oo' },
      { 'frame drum': 'D.ttD.t|D.ttDtt', tabor: 'xoxoxoo|xoxoxoo' },
      { 'frame drum': 'DttDDtt|DttDDtt', tabor: 'xoxoxox|xoxoxxx', 'finger cymbals': 'x...x..|x...x..' },
    ],
  },
];
