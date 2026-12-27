// The mill of a castle across a river (docs/MACHINES.md): a wheel against the wall of a room on the bank, with open sky
// over it, and a sluice upstream that lets the river on to it.
import { walksOf } from '../askedRooms';
import type { Point } from '../../grid/grid';
import type { Part } from '../../machines/machine';
import { HALF_WALL } from '../measures';
import { spansOver } from '../overChannel';
import type { MachineMaker } from './makers';
import { before, facing, plainWalls, type PlainWall } from './walls';

/** The wheel's radius, how high its axle is over the bank's floors, and how far out from the wall its middle is. It dips so far into the river, whose water is a unit down. */
const WHEEL = { radius: 1.75, axle: 0.55, out: 1.2 } as const;
/** A sluice's width, and how far upstream of the wheel's middle it is. */
const SLUICE = { wide: 0.95, along: 2.35 } as const;

export const mill: MachineMaker = {
  name: 'mill',
  make(castle) {
    const { plan, storeys } = castle;
    if (plan.channel?.kind !== 'river') return undefined;
    const walked = new Set(walksOf(plan).flatMap((walk) => walk.map(({ floor, cell }) => `${floor} ${cell}`)));
    /** Whether there is nothing but river before a wall, so far to each side of its middle, on a floor. */
    const isOpen = ({ middle: [x, y], inwards: [ix, iy] }: PlainWall, floor: number, reach: number) => {
      for (let along = -reach; along <= reach + 1e-9; along += 0.25) {
        for (const out of [0.3, 1, 1.6, 2]) {
          const cell = storeys.cellAt(x + iy * along - ix * (out + 2 * HALF_WALL), y - ix * along - iy * (out + 2 * HALF_WALL));
          if (!storeys.isOverChannel(cell) || storeys.at(floor, cell) !== undefined) return false;
        }
      }
      return true;
    };
    const [p, q] = plan.gate.edge;
    const gate: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const found = plan.rooms.filter((room) => room.floor === 1 && !room.openToSky && !room.purpose && !room.cells.some((cell) => walked.has(`1 ${cell}`)))
      .flatMap((room) => plainWalls(castle, room, 1.5, 0, true)).filter((wall) => storeys.isOverChannel(wall.beyond) && isOpen(wall, 1, 2.4) && isOpen(wall, 2, 1.5))
      .sort((a, b) => Math.hypot(a.middle[0] - gate[0], a.middle[1] - gate[1]) - Math.hypot(b.middle[0] - gate[0], b.middle[1] - gate[1]))[0] as PlainWall | undefined;
    if (!found) return undefined;
    const outwards: Point = [-found.inwards[0], -found.inwards[1]];
    const out = -(WHEEL.out + 2 * HALF_WALL);
    // Upstream or down, whichever has no pier in it.
    const piers = [...spansOver(storeys).flatMap((span) => span.piers), ...plan.channel.bridges.flatMap((bridge) => bridge.piers)];
    const side = [1, -1].find((way) => { const { x, z } = before(found, way * SLUICE.along, out, 0); return piers.every(([a, b]) => Math.hypot(a - x, b + z) > 1); });
    const parts: Part[] = side === undefined ? [] : [
      { id: 'sluice', kind: 'sluice', room: null, at: before(found, side * SLUICE.along, out, -1.05), yaw: facing(outwards) + (side * Math.PI) / 2, size: SLUICE.wide, rate: 0.25, ends: true, back: 0.5 },
      { id: 'wheel', kind: 'water wheel', room: null, at: before(found, 0, out, WHEEL.axle), yaw: facing(outwards), size: WHEEL.radius, by: ['sluice'], needs: ['water'], after: 0.8, rate: 0.7 * side },
    ];
    if (side === undefined) parts.push({ id: 'wheel', kind: 'water wheel', room: null, at: before(found, 0, out, WHEEL.axle), yaw: facing(outwards), size: WHEEL.radius, rate: 0.7 });
    return { name: 'mill', parts };
  },
};
