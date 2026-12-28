// A machine's fire with its flue shut (docs/MACHINES.md): it burns low, and its smoke comes out into the room. Open, it
// draws again and flares up. For any machine that has a flue driven by a fire. Plain data; `smoke.ts` draws the smoke.
import type { MachineRun } from '../../machines/run';
import type { Snuffed } from '../snuffed';

/** How high it burns with no draught, as a share, and how long it takes to go down to that or to come up from it, in seconds. */
export const LOW = 0.38;
const [SINKS, FLARES] = [3.5, 1.4];
/** Where the flame and its light are, by the middle of the hearth, in grid units. */
const HEARTH = 0.9;
/** It is told in so many steps, so that the flames in sight are handed over again no oftener. */
const STEPS = 24;

/** The fire that a flue is over. */
export const fireOf = ({ machine }: Pick<MachineRun, 'machine'>, flue: string) =>
  machine.parts.find(({ id, kind }) => kind === 'fire' && machine.parts.find((one) => one.id === flue)?.by?.includes(id));

/** Lets each fire of a machine burn as its flue draws, from one moment to the next. */
export function burnsByItsFlue(run: MachineRun, snuffed: Pick<Snuffed, 'burn'>): (seconds: number) => void {
  const fires = run.machine.parts.flatMap(({ id, kind }) => {
    const fire = kind === 'flue' ? fireOf(run, id) : undefined;
    return fire?.room ? [{ flue: id, room: fire.room, at: fire.at, share: run.stateOf(id) === 'going' ? 1 : LOW, told: 1 }] : [];
  });
  return (seconds) => {
    for (const one of fires) {
      const draws = run.stateOf(one.flue) === 'going';
      one.share = draws ? Math.min(1, one.share + ((1 - LOW) * seconds) / FLARES) : Math.max(LOW, one.share - ((1 - LOW) * seconds) / SINKS);
      const now = one.share === LOW ? LOW : Math.round(one.share * STEPS) / STEPS;
      if (now === one.told) continue;
      one.told = now;
      snuffed.burn(one.room, one.at.x, -one.at.z, HEARTH, now);
    }
  };
}
