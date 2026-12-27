// The great spit of a kitchen (docs/MACHINES.md): the fire's heat goes up the flue and turns a fan in it, cogs take that to a
// chain and a rope, the chain turns the spit and the rope works a dumb waiter up to the hall over it, where it rings a bell.
// The wheels are all on the hearth's own wall, so that one can follow it by eye. As plain data: a floor plan says where.
import type { Vec } from '../../clatter/clatter';
import type { Machine, Part } from '../../machines/machine';
import { metres } from '../../scale';

/** The middle of a stretch of wall, at the floor, and which way it faces, as a part's `yaw`. */
export interface WallPlace { readonly foot: Vec; readonly yaw: number }

/** Where it stands: the kitchen, the hall straight over it, and a side of a cell for each of its two halves. */
export interface SpitPlace {
  readonly kitchen: string;
  readonly hall: string;
  /** The hearth, with the wheels on its breast and the flue going up behind them. */
  readonly hearth: WallPlace;
  /** The dumb waiter, on any wall that both rooms have. The wheels are laid so that the last is on its side of the hearth. */
  readonly waiter: WallPlace;
  /** From the kitchen's floor to the hall's, in grid units. */
  readonly storey: number;
  /** Whether one finds its flue shut, and the machine still, with the lever to throw: so it is where Fox is alone. */
  readonly isShut?: boolean;
}

/**
 * In metres: from the hearth's middle along the wall, up from the floor, and the wheels' radii where their teeth meet. All
 * of it is within one side of a cell, which is 3.4 m from corner to corner and has a pier at each end.
 */
export const SPIT = {
  wide: 3,
  /** How far out from the wall the breast stands, with the wheels on it. */
  front: 1.07,
  fan: { along: -0.55, up: 2.95, radius: 0.62 },
  small: { radius: 0.2, turn: -0.12 },
  great: { radius: 0.36, turn: -0.62 },
  wheel: { along: 1.2, up: 1.02, radius: 0.27 },
  spit: { up: 1.02, out: 1.41, long: 2.3 },
  /** From the middle of its own wall. */
  waiter: { wide: 1.2, out: 0.48, low: 0.85, winder: { up: 3.45, out: 1, radius: 0.13 }, bell: 2.75, tray: 0.86 },
  /** The drums on the great cog, for the chain and for the rope. */
  drum: 0.16,
} as const;
/** Radians a second for the fan, seconds for the waiter to go up, and to wait at each end. */
const PACE = { fan: 1.4, up: 7, rests: 5 } as const;
/** Seconds until each answers to the one before it. */
const AFTER = { flue: 0.8, fan: 0.6, cog: 0.25, belt: 0.35 } as const;

/** A place by metres along a wall to the right of whoever faces it, up, and out from it. */
const onWall = ({ foot, yaw }: WallPlace, along: number, up: number, out: number): Vec => ({
  x: foot.x + metres(-Math.sin(yaw) * along + Math.cos(yaw) * out),
  y: foot.y + metres(up),
  z: foot.z + metres(-Math.cos(yaw) * along - Math.sin(yaw) * out),
});

export function greatSpit({ kitchen, hall, hearth, waiter: lift, storey, isShut = false }: SpitPlace): Machine {
  const { yaw } = hearth;
  // Mirrored where the waiter is to the left.
  const hand = -(lift.foot.x - hearth.foot.x) * Math.sin(yaw) - (lift.foot.z - hearth.foot.z) * Math.cos(yaw) < 0 ? -1 : 1;
  const at = (along: number, up: number, out: number): Vec => onWall(hearth, along * hand, up, out);
  const { fan, small, great, wheel, spit, waiter, front, drum } = SPIT;
  const next = (from: { along: number; up: number; radius: number }, { radius, turn }: { radius: number; turn: number }) =>
    ({ along: from.along + Math.cos(turn) * (from.radius + radius), up: from.up + Math.sin(turn) * (from.radius + radius), radius });
  const second = next(fan, small);
  const third = next(second, great);
  const turns = { fan: PACE.fan * hand, small: -PACE.fan * hand * (fan.radius / small.radius), great: PACE.fan * hand * (fan.radius / great.radius) };
  const part = (id: string, kind: Part['kind'], place: Vec, size: number, more: Partial<Part>): Part => ({ id, kind, room: kitchen, at: place, yaw, size: metres(size), rate: 1, ...more });
  const cog = (id: string, { along, up, radius }: { along: number; up: number; radius: number }, rate: number, more: Partial<Part>) =>
    part(id, 'cog', at(along, up, front), radius, { needs: ['turning'], after: AFTER.cog, rate, ...more });
  return {
    name: 'spit',
    parts: [
      part('kitchen fire', 'fire', at(0, 0.4, 0.55), 1, {}),
      part('flue', 'flue', at(0, 2.1, 0.55), 0.8, { needs: ['heat'], by: ['kitchen fire'], after: AFTER.flue, ...(isShut && { fault: 'shut' }) }),
      cog('fan', fan, turns.fan, { what: 'fan', needs: ['smoke'], by: ['flue'], after: AFTER.fan }),
      cog('small cog', second, turns.small, { by: ['fan'] }),
      cog('great cog', third, turns.great, { by: ['small cog'] }),
      cog('spit wheel', wheel, turns.great * (drum / (wheel.radius * 0.62)), { by: ['great cog'], after: AFTER.belt }),
      part('great spit', 'works', at(0, spit.up, spit.out), spit.long, { what: 'spit', yaw: yaw + Math.PI / 2, needs: ['turning'], by: ['spit wheel'], after: AFTER.cog, rate: 1.7 }),
      part('winder', 'drum', onWall(lift, 0, waiter.winder.up, waiter.winder.out), waiter.winder.radius, { yaw: lift.yaw, needs: ['turning'], by: ['great cog'], after: AFTER.belt, rate: turns.great * (drum / waiter.winder.radius) }),
      part('dumb waiter', 'works', onWall(lift, 0, waiter.low, waiter.out), waiter.tray, { yaw: lift.yaw, what: 'dumb waiter', needs: ['pulling'], by: ['winder'], after: AFTER.belt, rate: 1 / PACE.up, ends: true, rests: PACE.rests }),
      // It is rung each time the waiter comes `there`: going, it only means that it will be.
      part('hall bell', 'bell', { ...onWall(lift, 0, waiter.bell, waiter.out + 0.4), y: lift.foot.y + storey + metres(waiter.bell) }, 0.17, { yaw: lift.yaw, room: hall, needs: ['turning'], by: ['great cog'], after: AFTER.belt }),
    ],
  };
}
