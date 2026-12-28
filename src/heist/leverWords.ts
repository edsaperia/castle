// What Fox says of a lever that is none of the scene's (#518: two strangers took the high bridge's, on its post by a dressing
// table, for something of theirs): what it is for, to whoever stops before it and looks at it, once. Those that a scene has are
// thrown by coming up to them (leverScene.ts), and one who only goes by to the bridge is told nothing. Plain data.
import { WINCH } from '../castle/drawnBridges';
import type { Machine, Part } from '../machines/machine';
import type { Player } from '../player/movement';
import { metres } from '../scale';
import type { Plan } from './plan';

export const LEVER_SAYS = {
  bridge: 'The household’s own lever, for the high bridge. We leave it be.',
  ours: 'The lever for the high bridge. That one, we’ll want.',
  floor: 'That lever locks the false stones in the floor.',
} as const;
/** How long it stays said, in seconds: longer than of something shut, for it says more. */
export const LEVER_SAID = 4;
/** Every line of it, for whoever records them. */
export const everyLeverLine = (): string[] => Object.values(LEVER_SAYS);

/** Stood before: so near its foot, so squarely facing it, no faster than this a second, for so many seconds. */
export const STANDS = { near: metres(1.3), facing: 0.75, slow: metres(0.3), for: 0.6 } as const;

interface Levers { readonly machines: readonly Machine[]; readonly floorLevers: readonly Part[] }

/** The lever that whoever is played stands before, if any. */
export function leverBefore({ machines, floorLevers }: Levers, { x, y, z, yaw, vx, vz }: Pick<Player, 'x' | 'y' | 'z' | 'yaw' | 'vx' | 'vz'>): { readonly lever: Part; readonly machine?: Machine } | undefined {
  if (Math.hypot(vx, vz) > STANDS.slow) return undefined;
  const isBefore = ({ at }: Part) => {
    const [dx, dz] = [at.x - x, at.z - z];
    const far = Math.hypot(dx, dz);
    return far < STANDS.near && at.y > y && at.y - y < metres(1.6) && (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) > STANDS.facing * far;
  };
  for (const machine of machines) {
    const lever = machine.parts.some(({ id }) => id === WINCH) && machine.parts.find((part) => part.kind === 'lever' && isBefore(part));
    if (lever) return { lever, machine };
  }
  const lever = floorLevers.find(isBefore);
  return lever && { lever };
}

/** What is said of it at a beat: the far one of the bridge that Bat's rope goes over is thrown once the rope has been crossed. */
export function leverSays({ rope }: Pick<Plan, 'rope'>, beat: number, { lever, machine }: { readonly lever: Pick<Part, 'id'>; readonly machine?: Pick<Machine, 'name'> }): string {
  if (!machine) return LEVER_SAYS.floor;
  return rope?.bridge === machine.name && rope.lever === lever.id && beat <= rope.for ? LEVER_SAYS.ours : LEVER_SAYS.bridge;
}

export interface LeverLooks {
  /** What is to be said now, if anything: once for each stop before one. */
  look(before: ReturnType<typeof leverBefore>, seconds: number): ReturnType<typeof leverBefore>;
}
export function createLeverLooks(): LeverLooks {
  let [at, stood]: [Part | undefined, number] = [undefined, 0];
  return {
    look(before, seconds) {
      if (before?.lever !== at) [at, stood] = [before?.lever, 0];
      if (!before) return undefined;
      const was = stood;
      stood += seconds;
      return was < STANDS.for && stood >= STANDS.for ? before : undefined;
    },
  };
}
