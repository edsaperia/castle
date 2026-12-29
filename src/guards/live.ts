// The guards at work on the page, for their drawing to find: the page sets them going (play.ts) and the castle's drawing
// of them (the `guards` feature's view) reads them, each knowing nothing else of the other.
import { metres } from '../scale';
import type { SleeperSays } from '../heist/lightSleeper';
import type { Gaoler } from './gaoler';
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

/** The castle whose wheel's guard has gone off for the night, and is not to be seen. */
let leftIn: object | undefined;
export const setWheelLeft = (dressed: object, isLeft: boolean): void => {
  if (isLeft) leftIn = dressed;
  else if (leftIn === dressed) leftIn = undefined;
};
export const isWheelLeft = (dressed: object): boolean => leftIn === dressed;

/** A drawn curtain of a sleeper's room: its two ends at the wall in the drawing's x and z, the height of the floor, and for how much longer it swings, in seconds. */
export interface DrawnCurtain { readonly from: { readonly x: number; readonly z: number }; readonly to: { readonly x: number; readonly z: number }; readonly floor: number; swings: number; /** The line of sun that falls in between the two halves, if any does, and whether the player is in it. */ readonly sun?: SunLine; isIn?: boolean }
/** A line of sun, in the drawing's units: from the middle of the window, the way it goes over the floor, how much it falls in each unit of that, between which heights it comes in, and how far it goes before a wall. */
export interface SunLine { readonly x: number; readonly z: number; readonly dx: number; readonly dz: number; readonly falls: number; readonly low: number; readonly high: number; readonly reach: number }
/** Whoever else of the house is asleep somewhere in a castle, and in which room (docs/ASLEEP.md): their drawing says who. */
export interface AsleepIn { readonly room: string; readonly own: Gaoler; /** How sharp their ears are for a footstep, for a gaoler's 1. */ readonly ears?: number; /** One who hangs, and the camera is going through him: he is not drawn. */ isInEye?: boolean; readonly how?: string; /** His room is light, and he sees across it. */ readonly isInLight?: boolean; /** What Fox says of them, where that is not what he says of a gaoler. */ readonly says?: SleeperSays; readonly curtains?: readonly DrawnCurtain[] }
let others: { readonly dressed: object; readonly asleep: readonly AsleepIn[] } | undefined;
export const setAsleep = (dressed: object, asleep: readonly AsleepIn[] | undefined): void => {
  if (asleep) others = { dressed, asleep };
  else if (others?.dressed === dressed) others = undefined;
};
/** Whoever hangs where the camera goes, behind somebody who walks under them, is out of the picture while it does (#560). */
const IN_EYE = { up: metres(1.6), near: metres(0.85) } as const;
export function clearSleepers(dressed: object, { x, y, z }: { readonly x: number; readonly y: number; readonly z: number }): void {
  for (const one of asleepIn(dressed)) if (one.how === 'hanging') { const { body } = one.own; one.isInEye = Math.hypot(body.x - x, body.y + IN_EYE.up - y, body.z - z) < IN_EYE.near; }
}
/** The plan is blown, and all of them are up at once (src/campaign/atHome.ts). It goes on for as long as this is called. */
export const wakeAll = (dressed: object): void => { for (const { own } of asleepIn(dressed)) own.hears(1); };
/** The time is running out, and each of them that sleeps stirs, but nobody wakes of it. */
export const stirAll = (dressed: object): void => { for (const { own } of asleepIn(dressed)) own.stirs(); };
/** All of them: those the house has, and those who have nodded off since. */
export const asleepIn = (dressed: object): readonly AsleepIn[] => [...(others?.dressed === dressed ? others.asleep : []), ...(dozers?.dressed === dressed ? dozers.asleep : [])];

/** A guard who has nodded off on the floor by the last round (src/heist/dozing.ts): the page says where, and their drawing who. */
export interface Dozer { readonly room: string; readonly at: { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number } }
let dozing: { readonly dressed: object; readonly where: readonly Dozer[] } | undefined;
export const setDozing = (dressed: object, where: readonly Dozer[] | undefined): void => {
  if (where) dozing = { dressed, where };
  else if (dozing?.dressed === dressed) dozing = undefined;
};
const NOBODY: readonly Dozer[] = [];
export const dozingIn = (dressed: object): readonly Dozer[] => (dozing?.dressed === dressed ? dozing.where : NOBODY);
let dozers: { readonly dressed: object; readonly asleep: readonly AsleepIn[] } | undefined;
export const setDozers = (dressed: object, asleep: readonly AsleepIn[] | undefined): void => {
  if (asleep) dozers = { dressed, asleep };
  else if (dozers?.dressed === dressed) dozers = undefined;
};
