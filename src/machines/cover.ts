// A noise under a louder one: while a bell of the castle rings, or near millstones that turn, what the crew do is hardly heard
// (docs/MACHINES.md).
import { metres } from '../scale';
import { machinesInPlay } from './live';
import type { MachineRun } from './run';

/**
 * How far a noise then still carries, as a share. A bell covers the whole castle for so many seconds after each stroke.
 * Millstones cover what is so near them, for as long as they go at half their speed or more.
 */
export const COVER = { carries: 0.25, seconds: 2, near: metres(14), speed: 0.5 } as const;

type At = { readonly x: number; readonly y: number; readonly z: number };
/** Whether a noise at a place is under a louder one. One from nowhere in particular is only under a bell. */
export const isCovered = (runs: readonly MachineRun[], at?: At): boolean => runs.some((run) => run.machine.parts.some(({ kind, id, what, at: own }) =>
  (kind === 'bell' && run.rungAgo(id) < COVER.seconds)
  || (at !== undefined && what === 'millstones' && run.speedOf(id) >= COVER.speed && Math.hypot(at.x - own.x, at.y - own.y, at.z - own.z) < COVER.near)));
/** A noise in a castle, as far as it carries now. */
export const underMachines = <Noise extends { readonly carries: number; readonly at?: At }>(dressed: object, noise: Noise): Noise =>
  (isCovered(machinesInPlay(dressed), noise.at) ? { ...noise, carries: noise.carries * COVER.carries } : noise);
