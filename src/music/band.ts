// The band: who plays what, how high and low they can go, and where they sit. Plain numbers.
import type { InstrumentName } from './theme';

export type Family = 'plucked' | 'bowed' | 'blown' | 'drum';

export interface Player {
  readonly name: InstrumentName;
  readonly family: Family;
  /** What it is, for the page. */
  readonly about: string;
  /** Lowest and highest key it plays (a4 is 69); drums have none. */
  readonly range?: readonly [number, number];
  /** How loud in the mix, in decibels. */
  readonly level: number;
  /** Where it sits, from -1 (left) to 1 (right). */
  readonly seat: number;
  /** How much of it goes to the room, in decibels. */
  readonly room: number;
  /** How a person plays it, in thousandths of a second: how late they sit on the beat, and how far they stray from it. */
  readonly late: number;
  readonly stray: number;
  /** Has so little above 6 kHz that its sounds can be kept at half the browser's sampling rate, and so in half the space. */
  readonly isDark?: true;
  /** Written with strokes (letters), not notes. */
  readonly strokes?: Readonly<Record<string, string>>;
}

export const BAND: readonly Player[] = [
  { name: 'lute', family: 'plucked', isDark: true, about: 'Gut strings in pairs, plucked with the fingers. The fox’s own.', range: [55, 86], level: 0, seat: -0.12, room: -11, late: 9, stray: 7 },
  { name: 'gittern', family: 'plucked', about: 'The lute’s small, bright cousin, played with a quill. It keeps the off-beat.', range: [55, 86], level: -7, seat: 0.45, room: -12, late: 2, stray: 5 },
  { name: 'psaltery', family: 'plucked', about: 'Metal strings on a flat box, plucked with quills. It rings.', range: [60, 93], level: -4, seat: 0.55, room: -8, late: 4, stray: 6 },
  { name: 'plucked bass', family: 'plucked', isDark: true, about: 'One thick gut string on a big body. It does the tiptoeing.', range: [38, 62], level: -1, seat: 0.05, room: -18, late: -2, stray: 5 },
  { name: 'vielle', family: 'bowed', isDark: true, about: 'The mediaeval fiddle, bowed. The bat’s own.', range: [55, 88], level: -1, seat: -0.45, room: -9, late: 4, stray: 9 },
  { name: 'recorder', family: 'blown', isDark: true, about: 'A wooden whistle flute. The mouse’s own.', range: [72, 98], level: -1, seat: 0.3, room: -9, late: 3, stray: 8 },
  { name: 'shawm', family: 'blown', about: 'A loud, nasal double reed, the oboe’s grandparent.', range: [60, 84], level: -4, seat: 0.5, room: -10, late: 2, stray: 7 },
  { name: 'bombard', family: 'blown', isDark: true, about: 'The big, low shawm. The dachshund’s own.', range: [43, 67], level: 0, seat: -0.25, room: -12, late: 10, stray: 8 },
  { name: 'hurdy-gurdy', family: 'bowed', isDark: true, about: 'Strings bowed by a wheel, holding one chord for ever.', range: [43, 69], level: -9, seat: -0.6, room: -12, late: 0, stray: 4 },
  { name: 'buzzing bridge', family: 'bowed', about: 'The hurdy-gurdy’s loose bridge, rattled in rhythm by a flick of the wheel.', range: [43, 69], level: -9, seat: -0.6, room: -14, late: 0, stray: 5 },
  { name: 'tabor', family: 'drum', about: 'A small drum with a rattling gut snare, played with a stick.', level: -8, seat: 0.35, room: -12, late: 0, stray: 5, strokes: { x: 'struck', o: 'tapped softly' } },
  { name: 'frame drum', family: 'drum', isDark: true, about: 'A wide skin on a hoop, played with the hands.', level: -3, seat: -0.2, room: -13, late: -1, stray: 5, strokes: { D: 'the deep middle', t: 'the rim' } },
  { name: 'finger cymbals', family: 'drum', about: 'Two tiny brass cymbals.', level: -12, seat: 0.65, room: -7, late: 3, stray: 6, strokes: { x: 'struck' } },
  { name: 'finger snaps', family: 'drum', about: 'The whole band, trying not to make a noise.', level: -5, seat: 0.15, room: -7, late: 6, stray: 6, strokes: { x: 'snapped' } },
];

export const playerOf = (name: InstrumentName): Player => BAND.find((player) => player.name === name)!;
