// The lift up a castle's stairwell (docs/MACHINES.md, *The lift*): a cage on a rope over a wheel, with a weight on the
// rope's other end that goes down as it goes up. It takes whoever steps on (`src/castle/carriers.ts`).
import { hastenOn } from '../../machines/clock';
import { machinesInPlay } from '../../machines/live';
import type { Machine, Part } from '../../machines/machine';
import { createRide } from '../../machines/ride';
import { direction } from '../../architecture/plan';
import { aboutOf, type Carrier } from '../carriers';
import { STEP_HEIGHT } from '../../player/measures';
import type { Vec } from '../../clatter/clatter';
import type { Storeys } from '../storeys';
import { FLOOR, VAULT_TOP } from '../measures';
import type { MachineMaker } from './makers';
import { entersAt, liftPlaceOf } from './liftPlace';

/** Half its floor's side, clear of the piers at the shaft's corners; and how far up from the floor it stands at its foot. */
export const LIFT = { half: 0.6, step: 0.05, weight: 0.075, hangs: 0.74, wheel: 0.08 } as const;
/** Grid units that it goes in a second: 1.1 m/s, a walk. */
export const SPEED = 0.55;
/** At most so long at once, in seconds, however long a picture took: it goes less far than a step is high, so that nobody is left under it. */
const AT_ONCE = STEP_HEIGHT / 2 / SPEED;
/** The middles of its two wheels are so far under the ceiling. */
export const UNDER = 0.24;
/** The shaft that comes to its wheel from the star clock, which is a machine of its own: while that stands, so does the lift. */
export const LIFT_DRIVE = 'lift shaft';

/** The side its weight hangs down: one that nobody goes in or out by. */
export const weightAt = (enters: number) => ([1, 3, 2] as const).find((side) => side !== enters)!;

/** Where it is, the way out at its head, and how far round from there the way in at its foot is. */
export function shaftOf(storeys: Storeys) {
  const place = liftPlaceOf(storeys.plan);
  if (!place) return undefined;
  const { well, shaft, deck } = place;
  const middle = storeys.cells.get(shaft)!.centre;
  const [x, y] = direction(middle, storeys.cells.get(deck)!.centre);
  const out = [x, -y] as const;
  const low = (well.from - 1) * FLOOR;
  return { place, room: storeys.at(well.from, shaft), at: { x: middle[0], y: low, z: -middle[1] }, out, enters: entersAt(place), rises: (well.to - well.from) * FLOOR, ceiling: (well.to - 1) * FLOOR + VAULT_TOP };
}

export const lift: MachineMaker = {
  name: 'lift',
  canBe: (storeys) => typeof shaftOf(storeys)?.room === 'object',
  make({ storeys }): Machine | undefined {
    const shaft = shaftOf(storeys);
    if (!shaft || typeof shaft.room !== 'object') return undefined;
    const { at, out: [ox, oz], enters, rises, ceiling, room } = shaft;
    // Down a side that nobody goes in or out by.
    const free = weightAt(enters);
    const [wx, wz] = free === 1 ? [-oz, ox] : free === 3 ? [oz, -ox] : [-ox, -oz];
    const over = ceiling - UNDER;
    // A wheel's axle is along z where its yaw is 0, and this one's is level and square to the way to the weight.
    const yaw = Math.atan2(-wz, wx);
    const own = { room: room.id, yaw, rate: 0 };
    const parts: Part[] = [
      { id: 'weight', kind: 'weight', ...own, at: { x: at.x + wx * LIFT.hangs, y: over, z: at.z + wz * LIFT.hangs }, size: LIFT.weight, ends: true, starts: 0, reach: rises },
      // The rope comes up on the outer side of each: from the weight over the one, across, and down to the cage.
      { id: 'far wheel', kind: 'pulley', what: 'rope', ...own, at: { x: at.x + wx * (LIFT.hangs - LIFT.wheel), y: over, z: at.z + wz * (LIFT.hangs - LIFT.wheel) }, size: LIFT.wheel, reach: 0, needs: ['pulling'], by: ['weight'] },
      { id: 'wheel', kind: 'pulley', what: 'rope', ...own, at: { x: at.x + wx * LIFT.wheel, y: over, z: at.z + wz * LIFT.wheel }, size: LIFT.wheel, reach: 0, needs: ['pulling'], by: ['far wheel'] },
      { id: 'lift', kind: 'works', what: 'lift', ...own, yaw: Math.atan2(-oz, ox), at: { ...at, y: at.y + LIFT.step }, size: LIFT.half, reach: rises - LIFT.step, ends: true, starts: 0, to: { x: at.x, y: over, z: at.z }, needs: ['pulling'], by: ['wheel'] },
    ];
    return { name: 'lift', parts };
  },
};

interface Riding { readonly carrier: Carrier; readonly machine: string; readonly part: Part }
const known = new WeakMap<object, readonly Riding[]>();

/** The floors of a castle's machines that carry people, the same ones each time it is asked. */
function ridingIn(dressed: { readonly machines: readonly Machine[]; readonly storeys: Storeys }): readonly Riding[] {
  let own = known.get(dressed.machines);
  if (!own) known.set(dressed.machines, own = dressed.machines.flatMap(({ name, parts }) => parts.filter(({ kind, what }) => kind === 'works' && what === 'lift').map((part): Riding => {
    const { out, enters } = shaftOf(dressed.storeys)!;
    return { machine: name, part, carrier: { at: part.at, rises: part.reach!, half: part.size, along: out, doors: [{ side: 0, end: 1 }, { side: enters, end: 0 }], ride: createRide(part.reach! / SPEED) } };
  })));
  return own;
}
export const carriersIn = (dressed: Parameters<typeof ridingIn>[0]): readonly Carrier[] => ridingIn(dressed).map(({ carrier }) => carrier);

const driveOf = (dressed: object) => machinesInPlay(dressed).find(({ machine }) => machine.parts.some(({ id }) => id === LIFT_DRIVE));
/** Whether the lift has what turns its wheel: a castle's star clock, if it has one, and with that all it needs to go. */
export function isDriven(dressed: object): boolean {
  const run = driveOf(dressed);
  return !run || run.stateOf(LIFT_DRIVE) === 'going';
}

/** Those whose lift has been sent for from its foot. */
const called = new WeakSet<object>();
/** Those whose clock is to strike as the next one is brought up. */
const greeting = new WeakSet<object>();
export const callLift = (dressed: object): void => { called.add(dressed); greeting.add(dressed); };
/** Puts the lift at one of its ends, with nobody having sent for it: at its head for a heist that finds it stuck there. */
export function standLift(dressed: Parameters<typeof ridingIn>[0], end: 0 | 1): void {
  called.delete(dressed);
  greeting.delete(dressed);
  for (const { carrier } of ridingIn(dressed)) carrier.ride.stand(end);
}

/** Moves them on, by where the player is; and the parts of their machines with them, for whoever draws and hears those. */
export function moveCarriers(dressed: Parameters<typeof ridingIn>[0], player: Vec, seconds: number): void {
  for (const { carrier, machine, part } of ridingIn(dressed)) {
    const run = machinesInPlay(dressed).find((one) => one.machine.name === machine);
    const about = aboutOf(carrier, player);
    // Sent for, it comes to its foot for whoever is to have it, unless somebody is at it already.
    if (called.has(dressed) && (carrier.ride.moved === 0 || about.isOn || about.waitsAt !== undefined)) called.delete(dressed);
    carrier.ride.tick(Math.min(seconds, AT_ONCE), called.has(dressed) ? { ...about, waitsAt: 0 } : about, (!run || run.stateOf(part.id) === 'going') && isDriven(dressed));
    // The clock that drives it strikes as whoever it was sent for comes up.
    if (greeting.has(dressed) && about.isOn && carrier.ride.moved === 1) {
      greeting.delete(dressed);
      const clock = driveOf(dressed);
      if (clock) hastenOn(clock, 0.2);
    }
    if (!run) continue;
    run.put(part.id, carrier.ride.moved);
    run.put('weight', carrier.ride.moved);
    for (const wheel of ['far wheel', 'wheel']) run.put(wheel, (-carrier.ride.moved * carrier.rises) / LIFT.wheel);
  }
}
