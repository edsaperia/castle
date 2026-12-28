// The mill of a castle across a river (docs/MACHINES.md): a sluice lets the river on to a wheel against the wall of a room
// on the bank, and the wheel's axle comes in and turns the millstones and a sack hoist.
import type { Point } from '../../grid/grid';
import type { Part } from '../../machines/machine';
import { MILL } from '../../props/millWorks';
import { HALF_WALL } from '../measures';
import type { MachineMaker } from './makers';
import { handSide, millWallOf, SLUICE, sluiceSide, WHEEL_OUT, type MillWall } from './millPlace';
import { before, facing } from './walls';
import { standingWater } from '../wetCellar';

/** The wheel's radius. It dips so far into the river, whose water is a unit down. */
const WHEEL = { radius: 1.75 } as const;
/** The chain goes out through the wall so far beside the wheel's middle, so high, over a pulley so far in from it; and comes down to the sluice's windlass, so far over its middle. */
const CHAIN = { along: 0.76, high: 1.6, deep: 0.27, radius: 0.09, windlass: 1.47 } as const;
/** It is wound in from end to end at this pace, and runs out as fast as this. */
const WINDS = { rate: 0.25, ends: true, back: 1.6 } as const;
/** How fast the river turns the wheel, in radians in a second. */
const SPEED = 0.7;

/** The hand wheel by the stones and its chain, which holds the sluice up: over a pulley, along to the sluice's side if that is the other, and out. */
function chainTo(wall: MillWall, side: number, hand: number): Part[] {
  const inside = { room: wall.room.id, yaw: Math.atan2(wall.inwards[0], -wall.inwards[1]) };
  const { along, high, deep, radius } = CHAIN;
  const [wheel, over, across] = [before(wall, hand * MILL.hand.aside, MILL.hand.deep, MILL.hand.high), before(wall, hand * along, deep, high), before(wall, side * along, deep, high)];
  const chained = (by: string) => ({ needs: ['pulling' as const], by: [by], after: 0.05, ...WINDS });
  return [
    { id: 'hand wheel', kind: 'drum', what: 'hand wheel', room: wall.room.id, at: wheel, yaw: facing(wall.inwards), size: MILL.hand.radius, ...WINDS },
    { id: 'hand pulley', kind: 'pulley', ...inside, at: over, to: wheel, size: radius, ...chained('hand wheel') },
    ...(side === hand ? [] : [{ id: 'far pulley', kind: 'pulley', ...inside, at: across, to: over, size: radius, ...chained('hand pulley') } satisfies Part]),
    { id: 'chain out', kind: 'pulley', what: 'chain', ...inside, at: before(wall, side * along, -HALF_WALL, high), to: across, size: radius, ...chained(side === hand ? 'hand pulley' : 'far pulley') },
    { id: 'sluice chain', kind: 'pulley', what: 'chain', room: null, yaw: inside.yaw, at: before(wall, side * SLUICE.along, SLUICE.out, -1.05 + CHAIN.windlass), to: before(wall, side * along, -HALF_WALL, high), size: radius, ...chained('chain out') },
  ];
}

export const mill: MachineMaker = {
  name: 'mill',
  canBe: (storeys) => storeys.plan.channel !== undefined && millWallOf(storeys) !== undefined,
  make({ plan, storeys }) {
    const wall = millWallOf(storeys);
    if (!wall || !plan.channel) return undefined;
    const outwards: Point = [-wall.inwards[0], -wall.inwards[1]];
    const out = -WHEEL_OUT;
    const side = sluiceSide(storeys, wall);
    const hand = handSide(storeys, wall);
    const speed = SPEED * (side ?? 1);
    const parts: Part[] = [];
    if (side && hand) parts.push(...chainTo(wall, side, hand));
    if (side) parts.push({
      id: 'sluice', kind: 'sluice', room: null, at: before(wall, side * SLUICE.along, out, -1.05), yaw: facing(outwards) + (side * Math.PI) / 2, size: SLUICE.wide, rate: 0.25, ends: true,
      // It comes down by its own weight.
      back: 1.6, ...(hand ? { by: ['sluice chain'], needs: ['pulling' as const], after: 0.15 } : {}),
    });
    const driven = (by: string) => ({ by: [by], needs: ['turning' as const] });
    const inside = { room: wall.room.id, yaw: facing(wall.inwards) };
    parts.push(
      { id: 'wheel', kind: 'water wheel', room: null, at: before(wall, 0, out, MILL.axle), yaw: facing(outwards), size: WHEEL.radius, rate: speed, ...(side === undefined ? {} : { by: ['sluice'], needs: ['water' as const], after: 0.8 }) },
      // Seen from inside it goes the other way round.
      { id: 'pit wheel', kind: 'cog', what: 'pit wheel', ...inside, at: before(wall, 0, MILL.pit.deep, MILL.axle), size: MILL.pit.radius, rate: -speed, ...driven('wheel'), after: 0.1 },
      { id: 'upright shaft', kind: 'shaft', what: 'mill shaft', ...inside, at: before(wall, 0, MILL.stones.deep, 0), size: MILL.stones.high, rate: -speed * MILL.pit.gain, ...driven('pit wheel'), after: 0.1 },
      { id: 'millstones', kind: 'works', what: 'millstones', ...inside, at: before(wall, 0, MILL.stones.deep, 0), size: MILL.stones.radius, rate: -speed * MILL.pit.gain, ...driven('upright shaft'), after: 0.3 },
      ...(wall.hasHoist ? [{ id: 'sack hoist', kind: 'works', what: 'sack hoist', ...inside, at: before(wall, 0, MILL.hoist.deep, 0), size: MILL.hoist.high, rate: 0.09, ...driven('upright shaft'), after: 0.3 } satisfies Part] : []),
    );
    if (side) parts.push(...standingWater(storeys));
    return { name: 'mill', parts };
  },
};
