// What every minigame shares (docs/minigames/shared.md): the round it is played at, how it is told what the player asks for, and
// how it says how well it went. A minigame starts without a menu, in the castle as it stands, and always ends: a mistake
// costs time, noise or loot, and never stops the heist. Plain data, with no drawing and no browser.

import type { Done } from '../deeds/deed';

/** How far into a heist it is played, and so how hard it is. */
export type Round = 1 | 2 | 3 | 4 | 5;
export const ROUNDS: readonly Round[] = [1, 2, 3, 4, 5];

/** What the player asks for in one tick: the stick, each way from -1 to 1, and whether the button went down in it, and is held. */
export interface Asked {
  readonly right: number;
  readonly up: number;
  readonly press: boolean;
  readonly isHeld: boolean;
  /** How far a swipe or the mouse has turned to the left and up since the last tick, in radians. */
  readonly turnLeft?: number;
  readonly turnUp?: number;
  /** For one whose swipes look round (`Playing.swipeLooks`): a finger that held has begun to swipe since the last tick, and so holds no more; its letting go is no letting go. */
  readonly isLook?: boolean;
  /** For one that is played with fingers on the picture itself: what they have done since the last tick, and the key that turns a thing over. */
  readonly touches?: readonly Touch[];
  readonly turn?: boolean;
  /** How wide the picture is, for a height of 1. */
  readonly wide?: number;
  /** At the faster pace, or crouched, for one that is walked. */
  readonly fast?: boolean;
  readonly crouch?: boolean;
  /** What has been done of the deeds that it offered (`Playing.deeds`), by their ids. A press, a letting go and an end are told in one tick alone. */
  readonly deeds?: ReadonlyMap<string, Done>;
}
/** A finger, or the mouse, on the picture: x to the right and y up from its middle, in halves of the picture's height. */
export interface Touch { readonly kind: 'down' | 'move' | 'up' | 'lost'; readonly id: number; readonly x: number; readonly y: number; readonly isFinger: boolean }
export const NOTHING_ASKED: Asked = { right: 0, up: 0, press: false, isHeld: false };

/** How it went, for the clock, the loot, the music and the narrator. */
export interface MinigameResult {
  /** From 0 to 1. */
  readonly quality: number;
  readonly grade: 'well' | 'slowly' | 'badly';
  /** Seconds taken, and the seconds it is meant to take. */
  readonly seconds: number;
  readonly par: number;
  /** How often somebody heard. */
  readonly noises: number;
  /** Falls, or shots wasted. */
  readonly mistakes: number;
  /** Seconds of those that were lost at one go and not played, for a countdown that ran meanwhile. */
  readonly lost?: number;
  /** It was gone round, and never played to its end. */
  readonly isMissed?: boolean;
  /** Left by the page's own button before it was done. */
  readonly isLeft?: true;
  /** Clean springs, or shots on the mark. */
  readonly clean: number;
  /** It ended with them in a guard's hands: he leads them off. */
  readonly isTaken?: boolean;
}

const WELL = 0.7;
const SLOWLY = 0.35;
/** What a noise and a mistake take off, besides the time they cost. */
const EACH_NOISE = 0.07;
const EACH_MISTAKE = 0.05;

export const gradeOf = (quality: number): MinigameResult['grade'] => (quality >= WELL ? 'well' : quality >= SLOWLY ? 'slowly' : 'badly');

/** Works out the grade: 1 in half the par, 0.75 on it, and nothing in two and a half times it. Help caps it below *slowly*. */
export function judge({ seconds, par, noises, mistakes, clean, lost }: Omit<MinigameResult, 'quality' | 'grade'>, isHelped = false): MinigameResult {
  const raw = Math.min(1, 1.25 - 0.5 * (seconds / par)) - EACH_NOISE * noises - EACH_MISTAKE * mistakes;
  const quality = Math.max(0, Math.min(raw, isHelped ? SLOWLY / 2 : 1));
  return { quality, grade: gradeOf(quality), seconds, par, noises, mistakes, clean, ...(lost !== undefined && { lost }) };
}

/** Something that happened in a tick, for the drawing, the sounds and the words. */
export interface Happening<Kind extends string = string> {
  readonly kind: Kind;
  /** Counts up through the run. */
  readonly number: number;
  /** Seconds into the run. */
  readonly at: number;
}
