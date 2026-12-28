// The great spit of a kitchen (docs/MACHINES.md): the fire's heat goes up the flue and turns a fan in it, cogs take that to a
// chain and a rope, the chain turns the spit and the rope works a dumb waiter up to the hall over it, where it rings a bell.
// The wheels are all on the hearth's own wall, so that one can follow it by eye. As plain data: a floor plan says where.
import type { Vec } from '../../clatter/clatter';
import type { Machine, Part } from '../../machines/machine';
import type { MachineRun } from '../../machines/run';
import { meshedTurn, teethOf } from '../../props/machineParts';
import { metres } from '../../scale';
import { SPIT } from '../../spitMeasures';
import { FLOOR } from '../measures';
import type { MachineMaker } from './makers';
import { spitWallsOf } from './spitPlace';

/** The middle of a stretch of wall, at the floor, and which way it faces, as a part's `yaw`. */
export interface WallPlace { readonly foot: Vec; readonly yaw: number }

/** Where it stands: the kitchen, the hall straight over it, and a side of a cell for each of its two halves. */
export interface SpitPlace {
  readonly kitchen: string;
  /** None where the hall is not over it: then there is no waiter. */
  readonly hall?: string;
  /** The hearth, with the wheels on its breast and the flue going up behind them. */
  readonly hearth: WallPlace;
  /** The dumb waiter, on any wall that both rooms have. The wheels are laid so that the last is on its side of the hearth. */
  readonly waiter?: WallPlace;
  /** From the kitchen's floor to the hall's, in grid units. */
  readonly storey: number;
  /** Whether one finds its flue shut, and the machine still, with the lever to throw: so it is where Fox is alone. */
  readonly isShut?: boolean;
}

/** Radians a second for the fan, seconds for the waiter to go up, and to wait at each end. */
const PACE = { fan: 1.4, up: 7, rests: 5 } as const;
/** The bell swings for so many seconds, by so much at first, in radians, and so fast. */
const SWING = { for: 3, by: 0.55, pace: 11 } as const;
/** The design of hearth that the machine is on (`furnitureFitting.ts`). */
export const GREAT = 'Great spit';
/** Seconds until each answers to the one before it. */
const AFTER = { flue: 0.8, fan: 0.6, cog: 0.25, belt: 0.35 } as const;

/** A place by metres along a wall to the right of whoever faces it, up, and out from it. */
const onWall = ({ foot, yaw }: WallPlace, along: number, up: number, out: number): Vec => ({
  x: foot.x + metres(Math.cos(yaw) * along + Math.sin(yaw) * out),
  y: foot.y + metres(up),
  z: foot.z + metres(-Math.sin(yaw) * along + Math.cos(yaw) * out),
});

export function greatSpit({ kitchen, hall, hearth, waiter: lift, storey, isShut = false }: SpitPlace): Machine {
  const { yaw } = hearth;
  // Mirrored where the waiter is to the left.
  const hand = lift && (lift.foot.x - hearth.foot.x) * Math.cos(yaw) - (lift.foot.z - hearth.foot.z) * Math.sin(yaw) < 0 ? -1 : 1;
  const at = (along: number, up: number, out: number): Vec => onWall(hearth, along * hand, up, out);
  const { fan, wheel, spit, lever, waiter, front, drum } = SPIT;
  const part = (id: string, kind: Part['kind'], place: Vec, size: number, more: Partial<Part>): Part => ({ id, kind, room: kitchen, at: place, yaw, size: metres(size), rate: 1, ...more });
  const parts: Part[] = [
    part('kitchen fire', 'fire', at(0, 0.4, 0.5), 1, {}),
    part('flue', 'flue', at(0, 2.1, 0.5), 0.8, { needs: ['heat'], by: ['kitchen fire'], after: AFTER.flue, ...(isShut && { fault: 'shut' }) }),
    // Over to one side while the flue is open.
    part('lever', 'lever', at(lever.along, lever.up, front), lever.long, { needs: ['smoke'], by: ['flue'], rate: 2.5, ends: true, back: 2.5 }),
    part('fan', 'cog', at(fan.along, fan.up, front), fan.radius, { what: 'fan', needs: ['smoke'], by: ['flue'], after: AFTER.fan, rate: PACE.fan * hand }),
  ];
  // Each wheel on the last's edge, its teeth in the other's gaps.
  let last: { along: number; up: number; radius: number; turned: number; rate: number } = { ...fan, turned: 0, rate: PACE.fan * hand };
  for (const [id, { radius, turn }, by, what] of [['small cog', SPIT.small, 'fan', 'steel'], ['great cog', SPIT.great, 'small cog', 'brass']] as const) {
    const [along, up] = [last.along + Math.cos(turn) * (last.radius + radius), last.up + Math.sin(turn) * (last.radius + radius)];
    const towards = hand > 0 ? turn : Math.PI - turn;
    const own = { along, up, radius, turned: meshedTurn(metres(last.radius), last.turned, metres(radius), towards), rate: (-last.rate * teethOf(metres(last.radius))) / teethOf(metres(radius)) };
    parts.push(part(id, 'cog', at(along, up, front), radius, { what, needs: ['turning'], by: [by], after: AFTER.cog, rate: own.rate, starts: own.turned }));
    last = own;
  }
  const great = last;
  const belt = (id: string, what: string, to: Vec, from: Vec): Part => part(id, 'pulley', to, drum.radius, { what, to: from, needs: ['turning'], by: ['great cog'], after: AFTER.belt, rate: great.rate });
  const wheelTurns = great.rate * 0.8;
  parts.push(
    belt('spit chain', 'belt', at(wheel.along, wheel.up, front + drum.chain), at(great.along, great.up, front + drum.chain)),
    part('spit wheel', 'cog', at(wheel.along, wheel.up, front), wheel.radius, { what: 'steel', needs: ['pulling'], by: ['spit chain'], rate: wheelTurns }),
    part('great spit', 'works', at(0, spit.up, spit.out), spit.long, { what: 'spit', yaw: hand > 0 ? yaw : yaw + Math.PI, needs: ['turning'], by: ['spit wheel'], after: AFTER.cog, rate: 1.7 }),
  );
  if (!lift || !hall) return { name: 'spit', parts };
  // The same tray twice: one is seen in the kitchen until it is through the ceiling, and the other in the hall from there.
  const { winder } = waiter;
  const own = { yaw: lift.yaw, needs: ['pulling' as const], by: ['winder'], after: AFTER.belt, rate: 1 / PACE.up, ends: true as const, rests: PACE.rests, reach: storey };
  parts.push(
    belt('waiter rope', 'rope belt', onWall(lift, 0, winder.up, winder.out + 0.12), at(great.along, great.up, front + drum.rope)),
    part('winder', 'drum', onWall(lift, 0, winder.up, winder.out), winder.radius, { what: 'rope', yaw: lift.yaw, needs: ['pulling'], by: ['waiter rope'], rate: great.rate }),
    part('dumb waiter', 'works', onWall(lift, 0, 0, waiter.out), waiter.wide, { what: 'dumb waiter', ...own }),
    part('waiter in the hall', 'works', { ...onWall(lift, 0, 0, waiter.out), y: lift.foot.y + storey }, waiter.wide, { room: hall, what: 'hall waiter', ...own }),
    // It is rung each time the waiter comes `there` (`tends`): going, it only means that it will be.
    part('dinner bell', 'bell', { ...onWall(lift, 0, 0, waiter.out), y: lift.foot.y + storey + metres(waiter.bell) }, 0.15, { room: hall, what: 'hung', yaw: lift.yaw, needs: ['pulling'], by: ['winder'], rate: 0 }),
  );
  return { name: 'spit', parts };
}

/** Rings for dinner each time the waiter comes up, and lets the bell swing. */
export function ringsForDinner(run: MachineRun): (seconds: number) => void {
  if (!run.machine.parts.some(({ id }) => id === 'dinner bell')) return () => {};
  let told = run.happenings.at(-1)?.number ?? 0;
  return () => {
    for (const { kind, part, number } of [...run.happenings]) {
      if (number <= told) continue;
      told = number;
      if (kind === 'there' && part === 'waiter in the hall') run.ring('dinner bell');
    }
    const ago = run.rungAgo('dinner bell');
    run.put('dinner bell', ago < SWING.for ? SWING.by * Math.exp((-ago * 4) / SWING.for) * Math.sin(ago * SWING.pace) : 0);
  };
}

export const spit: MachineMaker = {
  name: 'spit',
  tends: ringsForDinner,
  make({ storeys, made: { furnishings } }) {
    const walls = spitWallsOf(storeys);
    const hearth = walls && furnishings.pieces.find(({ model, room }) => room === walls.kitchen.id && furnishings.models[model].furniture?.design === GREAT);
    if (!walls || !hearth) return undefined;
    const { kitchen, hall, waiter } = walls;
    const { at: [x, y, z], facing } = hearth;
    return greatSpit({
      kitchen: kitchen.id, hearth: { foot: { x, y: z, z: -y }, yaw: facing + Math.PI / 2 }, storey: FLOOR,
      ...(waiter && hall ? { hall: hall.id, waiter: { foot: { x: waiter.middle[0], y: z, z: -waiter.middle[1] }, yaw: Math.atan2(waiter.inwards[1], waiter.inwards[0]) + Math.PI / 2 } } : {}),
    });
  },
};
