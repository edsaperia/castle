// What a minigame is played with, standing in the castle from when a heist's plan is made, and left as it was played (#263:
// "nothing arrives for a puzzle and nothing vanishes after it"). The heist sets them, the `minigames` feature draws them
// while they are not being played, and the minigame itself while they are; each knows nothing else of the other.
import type { ShutWay } from '../castle/shutWays';
import type { MinigameStage } from './stage';

export interface Standing {
  /** The hall it is in, and the room beyond its way out, from which some of it can be seen. */
  readonly rooms: readonly string[];
  readonly around: { readonly x: number; readonly y: number; readonly z: number; readonly radius: number };
  /** What of it nobody walks through, as it stands now. */
  shut(): readonly ShutWay[];
  /** The round of the heist that it is played in has begun: for what is otherwise until then. */
  comes?(): void;
  /** Its way out is open to everybody from now on, whether or not it was played. */
  open(): void;
  /** Takes away for good whatever of it stands where this says somebody is to go. */
  clear?(isWanted: (at: { readonly x: number; readonly y: number; readonly z: number }) => boolean): void;
  /** Makes its drawing, once for each castle's stage, for the minigame to use as well. */
  show(stage: MinigameStage): StandingView;
  /** While it is played, which draws it itself. */
  isPlayed: boolean;
  /** Changes whenever it stands otherwise than before. */
  readonly version: number;
}
export interface StandingView { /** As it stands, with nobody playing. */ idle(): void; dispose(): void }

let current: { readonly dressed: object; readonly all: readonly Standing[] } | undefined;
export const setStanding = (dressed: object, all: readonly Standing[]): void => { current = all.length ? { dressed, all } : undefined; };
const NONE: readonly Standing[] = [];
export const standingIn = (dressed: object): readonly Standing[] => (current?.dressed === dressed ? current.all : NONE);

/** What stands for a place that a heist found, by the place itself. */
const byPlace = new WeakMap<object, Standing>();
export const standFor = <Own extends Standing>(laid: object, own: Own): Own => { byPlace.set(laid, own); return own; };
export const standingFor = (laid: object): Standing | undefined => byPlace.get(laid);
