// What a minigame is to the page that plays it (docs/MINIGAMES.md): it finds a place in a castle, begins there at once,
// and then says, picture by picture, where the body is, what its paws do, where it is seen from and what is said.
import type { OpenCastle } from '../castle/createCastle';
import type { Doing } from '../crew/acts';
import type { GuardBody } from '../guards/guards';
import type { View } from '../player/walk';
import type { Asked, MinigameResult, Round } from './frame';
import type { HeardAt } from '../sounds/ears';
import type { MinigameStage } from './stage';

export type Name = 'climb';

export interface Spot { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number }

/** The body as the page draws it: its feet, the way it faces, and what its paws do. */
export interface Body extends Spot { readonly standing: boolean; readonly vy: number; readonly doing: Doing }

/** Words for the player: the first is the task, and `now` is what matters at this moment, if anything does. */
export interface Says { readonly task: string; readonly now?: string }

/** A minigame under way. */
export interface Playing {
  readonly round: Round;
  /** Lets one tick of the walk pass. */
  tick(seconds: number, asked: Asked): void;
  readonly body: Body;
  /** Where it is seen from, `seconds` after the last picture. */
  camera(seconds: number): View;
  readonly says: Says;
  /** What the button does now. */
  readonly button: string;
  /** From 0 to 1: the grip that is left, or the breath. Undefined shows none. */
  readonly meter: number | undefined;
  readonly seconds: number;
  readonly par: number;
  /** How well it went, once it is over. `verdict` says it in words, and `ends` is then where the player goes on from. */
  readonly result: MinigameResult | undefined;
  readonly verdict: string | undefined;
  readonly ends: Spot;
  /** Anybody else in it, for the guards' drawing. */
  readonly others: readonly GuardBody[];
  /** What is to be heard since it was last asked, with which of the crew plays it. Without it, it is silent. */
  heard?(animal: string): readonly HeardAt[];
  /** Draws what is its own. `paws` is between the paws of the body as it is drawn. */
  draw(stage: MinigameStage, seconds: number, paws: { x: number; y: number; z: number }): void;
  dispose(): void;
}

export interface Minigame {
  readonly name: Name;
  /** As a person would call it. */
  readonly label: string;
  /** Begins it somewhere in the castle, or says that the castle has no place for it. The same castle, round and seed always give the same. */
  begin(castle: OpenCastle, round: Round, seed: number): Playing | undefined;
}
