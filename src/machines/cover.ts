// A noise under a louder one: while a bell of the castle rings, what the crew do is hardly heard (docs/MACHINES.md).
import { machinesInPlay } from './live';
import type { MachineRun } from './run';

/** For so long after each stroke, in seconds; and how far a noise then still carries, as a share. */
export const COVER = { seconds: 2, carries: 0.25 } as const;

export const isCovered = (runs: readonly MachineRun[]): boolean => runs.some((run) => run.machine.parts.some(({ kind, id }) => kind === 'bell' && run.rungAgo(id) < COVER.seconds));
/** A noise in a castle, as far as it carries now. */
export const underBells = <Noise extends { readonly carries: number }>(dressed: object, noise: Noise): Noise => (isCovered(machinesInPlay(dressed)) ? { ...noise, carries: noise.carries * COVER.carries } : noise);
