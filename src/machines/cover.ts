// A noise under a louder one: while a bell of the castle rings, or near a great wheel or millstones that turn, what the crew do is hardly
// heard (docs/MACHINES.md). It is one rule for all the machines.
import type { Vec } from '../clatter/clatter';
import { metres } from '../scale';
import type { PartKind } from './machine';
import { machinesInPlay } from './live';
import type { MachineRun } from './run';

/** For so long after each stroke, in seconds; and how far a noise then still carries, as a share. */
export const COVER = { seconds: 2, carries: 0.25 } as const;
/** What is loud for as long as it turns, by what it is or else its kind: how near it a noise has to be made, and how far that then still carries, as a share. */
export const LOUD: Readonly<Partial<Record<PartKind | 'millstones', { readonly within: number; readonly carries: number }>>> = {
  treadwheel: { within: metres(6), carries: 0.5 },
  'water wheel': { within: metres(12), carries: 0.35 },
  millstones: { within: metres(14), carries: 0.25 },
};

/** How far a noise carries now, as a share of what it otherwise would: all of it where nothing hides it. */
export function carriesUnder(runs: readonly MachineRun[], at?: Vec): number {
  return Math.min(1, ...runs.flatMap((run) => run.machine.parts.map((part) => {
    if (part.kind === 'bell') return run.rungAgo(part.id) < COVER.seconds ? COVER.carries : 1;
    const loud = LOUD[part.what as 'millstones'] ?? LOUD[part.kind];
    return at && loud && run.speedOf(part.id) > 0.5 && Math.hypot(at.x - part.at.x, at.y - part.at.y, at.z - part.at.z) < loud.within ? loud.carries : 1;
  })));
}
/** A noise in a castle, as far as it carries now. */
export function underMachines<Noise extends { readonly carries: number; readonly at?: Vec }>(dressed: object, noise: Noise): Noise {
  const share = carriesUnder(machinesInPlay(dressed), noise.at);
  return share < 1 ? { ...noise, carries: noise.carries * share } : noise;
}
