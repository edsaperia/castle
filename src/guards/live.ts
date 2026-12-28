// The guards at work on the page, for their drawing to find: the page sets them going (play.ts) and the castle's drawing
// of them (the `guards` feature's view) reads them, each knowing nothing else of the other.
import type { Gaoler } from './gaoler';
import type { GuardBody } from './guards';
import type { WheelGuard } from './wheelGuard';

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

/** The gaoler that a scene plays with, in the castle whose dungeon is his: the drawing has him asleep where none does. */
let gaoler: { readonly dressed: object; readonly gaoler: Gaoler } | undefined;

/** The one that is asleep where no scene has one, as his drawing has him. */
let sleeper: { readonly dressed: object; readonly gaoler: Gaoler } | undefined;
export const setSleepingGaoler = (dressed: object, own: Gaoler | undefined): void => {
  if (own) sleeper = { dressed, gaoler: own };
  else if (sleeper?.dressed === dressed) sleeper = undefined;
};
/** Whoever is at the dungeon's table of this castle, a scene's or not: for his snoring. */
export const gaolerOf = (dressed: object): Gaoler | undefined => gaolerInPlay(dressed) ?? (sleeper?.dressed === dressed ? sleeper.gaoler : undefined);

export const setGaolerInPlay = (dressed: object, own: Gaoler | undefined): void => { gaoler = own && { dressed, gaoler: own }; };
export const gaolerInPlay = (dressed: object): Gaoler | undefined => (gaoler?.dressed === dressed ? gaoler.gaoler : undefined);

/** The guard of this castle's treadwheel, once it is drawn, for a scene to send off or to have the wheel of. */
let inWheel: { readonly dressed: object; readonly guard: WheelGuard } | undefined;
export const setWheelGuard = (dressed: object, guard: WheelGuard | undefined): void => {
  if (guard) inWheel = { dressed, guard };
  else if (inWheel?.dressed === dressed) inWheel = undefined;
};
export const wheelGuardInPlay = (dressed: object): WheelGuard | undefined => (inWheel?.dressed === dressed ? inWheel.guard : undefined);
