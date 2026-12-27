// What a minigame is to the page that plays it (docs/MINIGAMES.md): it finds a place in a castle, begins there at once,
// and then says, picture by picture, where the body is, what its paws do, where it is seen from and what is said.
import type { OpenCastle } from '../castle/createCastle';
import type { ShutWay } from '../castle/shutWays';
import type { Doing } from '../crew/acts';
import type { GuardBody } from '../guards/guards';
import type { View } from '../player/walk';
import type { Asked, MinigameResult, Round } from './frame';
import type { HeardAt } from '../sounds/ears';
import type { MinigameStage } from './stage';

export type Name = 'climb' | 'shot' | 'glide' | 'fit';

/** Where it is seen from. With a `distance` of 0 the body is not drawn, as when the eye is where its head is. */
export type Seen = View & { readonly distance?: number };

export interface Spot { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number }

/** The body as the page draws it: its feet, the way it faces, and what its paws do. */
export interface Body extends Spot { readonly standing: boolean; readonly vy: number; readonly doing: Doing }

/** Words for the player: the first is the task, and `now` is what matters at this moment, if anything does. */
export interface Says { readonly task: string; readonly now?: string; /** What there is only so much of: "4 bolts". */ readonly left?: string }

/** A minigame under way. */
export interface Playing {
  readonly round: Round;
  /** Which of the crew it takes, by name: one that only the bat can do. Without it, whoever the player is. */
  readonly who?: string;
  /** Played with fingers on the picture itself, or the mouse: the stick, the view and the button have none of them. */
  readonly isByTouch?: boolean;
  /** Lets one tick of the walk pass. */
  tick(seconds: number, asked: Asked): void;
  readonly body: Body;
  /** Where it is seen from, `seconds` after the last picture. */
  camera(seconds: number): Seen;
  readonly says: Says;
  /** What is said first when a heist begins it, for the player was walking a moment ago. */
  readonly intro?: string;
  /** What the button does now. */
  readonly button: string;
  /** From 0 to 1: the grip that is left, or the breath. Undefined shows none. */
  readonly meter: number | undefined;
  /** What the meter is of, in a word. */
  readonly meterName: string;
  readonly seconds: number;
  readonly par: number;
  /** What aims, if anything does, in the middle of the picture: how steady it is, whether it is on its mark, and how nearly ready, each from 0 to 1. */
  readonly aim?: { readonly steady: number; readonly isOn: boolean; readonly ready: number };
  /** What to call the same minigame somewhere else in the castle: "Another wall". */
  readonly another: string;
  /** What its clean moves and its mistakes are called, one and many. */
  readonly counts: { readonly clean: readonly [string, string]; readonly mistakes: readonly [string, string]; readonly noises?: readonly [string, string] };
  /** How well it went, once it is over. `verdict` says it in words, and `ends` is then where the player goes on from. */
  readonly result: MinigameResult | undefined;
  readonly verdict: string | undefined;
  readonly ends: Spot;
  /** A way that is shut until it is over, or stopped: nobody walks through it, even while it waits to begin. */
  readonly shuts?: ShutWay;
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
  /** Begins it somewhere in the castle, in `room` if one is named, or says that the castle has no place for it. The same castle, round and seed always give the same. */
  begin(castle: OpenCastle, round: Round, seed: number, room?: string): Playing | undefined;
}
