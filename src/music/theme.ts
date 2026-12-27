// What a theme is: its mode, its speed, its sections, and who plays what in each, as plain data.
import { barsOf, type Note } from './notation';

/** Everyone in the band. */
export type InstrumentName =
  | 'lute' | 'gittern' | 'psaltery' | 'plucked bass'
  | 'vielle' | 'recorder' | 'shawm' | 'bombard' | 'hurdy-gurdy' | 'buzzing bridge'
  | 'tabor' | 'frame drum' | 'finger cymbals' | 'finger snaps';

export interface Section {
  readonly name: string;
  readonly bars: number;
  /** Each player's part for the whole of the section, written down or already read. Whoever has none is silent. */
  readonly parts: Partial<Record<InstrumentName, string | readonly Note[]>>;
  /** How loud each plays here, in decibels against their usual; for a part that steps back or forward. */
  readonly level?: Partial<Record<InstrumentName, number>>;
}

export interface Theme {
  readonly id: string;
  readonly name: string;
  /** A sentence or two on what it is like, for whoever chooses. */
  readonly about: string;
  readonly mode: string;
  /** The notes of the mode, its final (home note) first. */
  readonly notes: readonly string[];
  /** Notes from outside the mode, as mediaeval singers added them (*musica ficta*), and why each is there. */
  readonly added: Readonly<Record<string, string>>;
  /** Steps (eighth notes) to a bar, and how they group into beats: 6/8 is [3, 3]. */
  readonly beats: readonly number[];
  readonly stepsPerMinute: number;
  /** How late the second eighth of a pair comes: 0.5 is even, 0.67 a full swing. */
  readonly swing: number;
  /** Who leads: the tune's own player, whom the others keep out of the way of. */
  readonly lead: InstrumentName;
  readonly sections: readonly Section[];
  /** How many of the notes that could have an ornament do; for the players who lead, and otherwise a third and less. */
  readonly ornaments?: number;
  /** How long a drone is held before it starts afresh, in bars; 8 if not said. */
  readonly droneBars?: number;
}

export const stepsPerBar = ({ beats }: Pick<Theme, 'beats'>): number => beats.reduce((sum, steps) => sum + steps, 0);
export const barsIn = ({ sections }: Pick<Theme, 'sections'>): number => sections.reduce((sum, { bars }) => sum + bars, 0);
export const secondsIn = (theme: Theme): number => (barsIn(theme) * stepsPerBar(theme) * 60) / theme.stepsPerMinute;

/** The same writing `times` over, for ostinatos. */
export const again = (text: string, times: number): string => Array.from({ length: times }, () => text.trim().replace(/\|\s*$/, '')).join(' | ');
/** Pieces of writing one after another. */
export const join = (...texts: string[]): string => texts.map((text) => text.trim().replace(/\|\s*$/, '')).join(' | ');
/** Rests for some bars. */
export const rest = (bars: number, perBar: number): string => again(`-:${perBar}`, bars);
export { barsOf };
