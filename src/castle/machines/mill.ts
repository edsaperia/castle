// The mill of a castle across a river (docs/MACHINES.md): a sluice lets the river on to a wheel against the wall of a room
// on the bank, and the wheel's axle comes in and turns the millstones and a sack hoist.
import type { Point } from '../../grid/grid';
import type { Part } from '../../machines/machine';
import { MILL } from '../../props/millWorks';
import { HALF_WALL } from '../measures';
import { spansOver } from '../overChannel';
import type { MachineMaker } from './makers';
import { millWallOf } from './millPlace';
import { before, facing } from './walls';

/** The wheel's radius, and how far out from the wall its middle is. It dips so far into the river, whose water is a unit down. */
const WHEEL = { radius: 1.75, out: 1.2 } as const;
/** A sluice's width, and how far upstream of the wheel's middle it is. */
const SLUICE = { wide: 0.95, along: 2.35 } as const;
/** How fast the river turns the wheel, in radians in a second. */
const SPEED = 0.7;

export const mill: MachineMaker = {
  name: 'mill',
  make({ plan, storeys }) {
    const wall = millWallOf(storeys);
    if (!wall || !plan.channel) return undefined;
    const outwards: Point = [-wall.inwards[0], -wall.inwards[1]];
    const out = -(WHEEL.out + 2 * HALF_WALL);
    // Upstream or down, whichever has no pier in it.
    const piers = [...spansOver(storeys).flatMap((span) => span.piers), ...plan.channel.bridges.flatMap((bridge) => bridge.piers)];
    const side = [1, -1].find((way) => { const { x, z } = before(wall, way * SLUICE.along, out, 0); return piers.every(([a, b]) => Math.hypot(a - x, b + z) > 1); });
    const speed = SPEED * (side ?? 1);
    const parts: Part[] = side === undefined ? [] : [
      { id: 'sluice', kind: 'sluice', room: null, at: before(wall, side * SLUICE.along, out, -1.05), yaw: facing(outwards) + (side * Math.PI) / 2, size: SLUICE.wide, rate: 0.25, ends: true, back: 0.5 },
    ];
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
    return { name: 'mill', parts };
  },
};
