// The guards at work on the page, for their drawing to find: the page sets them going (play.ts) and the castle's drawing
// of them (the `guards` feature's view) reads them, each knowing nothing else of the other.
import type { GuardBody } from './guards';

export interface GuardsInPlay {
  /** The castle they are in: its dressed stone, as the page and the drawing both have it. */
  readonly dressed: object;
  bodies(): readonly GuardBody[];
  /** How lit a guard is where it stands, 0 to 1. */
  lightOf(body: GuardBody): number;
}

let current: GuardsInPlay | undefined;

export const setGuardsInPlay = (play: GuardsInPlay | undefined): void => { current = play; };
/** The guards at work in this castle, if any are. */
export const guardsInPlay = (dressed: object): GuardsInPlay | undefined => (current?.dressed === dressed ? current : undefined);
