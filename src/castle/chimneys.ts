// The chimney over a kitchen's hearth, as plain data (docs/CASTLE.md): its flue goes up inside the hearth's own wall, through
// whatever is over the kitchen, and comes out of the roof there as a tall stack with two pots, which smokes. Where there is a
// bridge or a court in its way, it leans aside in its first storey, and goes up through the bay beside.
import type { Point } from '../grid/grid';
import { distance } from '../architecture/plan';
import type { Building } from './feature';
import type { Furnishings } from './furnish';
import { FLOOR } from './measures';
import type { MeshMaker, Place } from './meshData';
import { isBeforeRopeway } from './ropeway';
import { isBuilt } from './storeys';

export interface Chimney {
  /** The kitchen whose hearth it is. */
  readonly room: string;
  /** Its middle in plan, and the way its long side runs. */
  readonly at: Point;
  readonly run: Point;
  /** Where the stack's foot is, in the roof, and its top, under the pots. */
  readonly foot: number;
  readonly top: number;
  /** The mouths of its pots, in plan and up. */
  readonly mouths: readonly Place[];
}

/** In grid units. The stack is over the highest that a pitched roof goes, by about its own width twice, so that it shows from the road. */
const STACK = { wide: 0.56, deep: 0.36, over: 2.75, in: 0.3, aside: 0.45, pots: { apart: 0.26, high: 0.36, radius: 0.1 } } as const;
/** Clear of the crown's own spire and of its neighbours', which stand in from their edges. */
const FROM_SPIRE = 0.9;

/** The floor whose space a flue comes out into, from a kitchen's up through a cell: only out of a plain roof, with nothing over it. */
function outOf(storeys: Building['storeys'], roofs: Building['roofs'], cell: string, kitchen: number): number | undefined {
  let floor = kitchen;
  while (isBuilt(storeys.at(floor, cell))) floor++;
  if (roofs.get(`${floor} ${cell}`)?.kind !== 'pitched') return undefined;
  for (let above = floor; above <= storeys.highest; above++) if (storeys.at(above, cell) !== undefined) return undefined;
  return floor;
}

export function chimneysOver({ models, pieces }: Pick<Furnishings, 'models' | 'pieces'>, { storeys, roofs, ropeway }: Pick<Building, 'storeys' | 'roofs' | 'ropeway'>): Chimney[] {
  return pieces.flatMap(({ model, room, at: [x, y], facing }): Chimney[] => {
    if (models[model].kind !== 'Kitchen hearth' || room === null) return [];
    const [ix, iy] = [Math.cos(facing), Math.sin(facing)];
    const over: Point = [x + ix * STACK.in, y + iy * STACK.in];
    const own = storeys.cellAt(...over);
    if (own === undefined) return [];
    const kitchen = storeys.plan.rooms.find(({ id }) => id === room)!.floor;
    const { centre } = storeys.cells.get(own)!;
    const beside = storeys.cells.get(own)!.sides.flatMap(({ beyond, from, to, length }) => {
      const middle: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
      const far = distance(middle, centre);
      return beyond === undefined || length < 1 ? [] : [{ cell: beyond, at: [0, 1].map((k) => middle[k] + ((middle[k] - centre[k]) / far) * STACK.aside) as unknown as Point }];
    }).sort((a, b) => distance(a.at, over) - distance(b.at, over));
    const found = [{ cell: own, at: over }, ...beside].map((one) => ({ ...one, floor: outOf(storeys, roofs, one.cell, kitchen) })).find(({ floor }) => floor !== undefined);
    if (!found) return [];
    const { at } = found;
    const floor = found.floor!;
    if ([...roofs.values()].some((one) => one.kind !== 'pitched' && one.floor >= floor && distance(storeys.cells.get(one.cell)!.centre, at) < FROM_SPIRE)) return [];
    const base = (floor - 1) * FLOOR;
    const top = base + STACK.over;
    const run: Point = [-iy, ix];
    const ends = [-1, 1].map((side): Point => [at[0] + run[0] * side * STACK.wide, at[1] + run[1] * side * STACK.wide]);
    if (ropeway && isBeforeRopeway(ropeway, ends[0], ends[1], base, top + 1)) return [];
    const { apart, high } = STACK.pots;
    return [{ room, at, run, foot: base, top, mouths: [-1, 1].map((side): Place => [at[0] + (run[0] * side * apart) / 2, at[1] + (run[1] * side * apart) / 2, top + high]) }];
  });
}

/** A stack of the castle's own white stone: a plinth where it leaves the roof, a plain shaft, a cap in two steps, and two clay pots. */
export function buildChimney(maker: MeshMaker, { at: [x, y], run: [rx, ry], foot, top, mouths }: Chimney): void {
  const ring = (grow: number, z: number): Place[] => ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]) => {
    const [along, out] = [a * (STACK.wide / 2 + grow), b * (STACK.deep / 2 + grow)];
    return [x + rx * along - ry * out, y + ry * along + rx * out, z];
  });
  const rings = [[0.06, foot], [0.06, foot + 2.02], [0, foot + 2.08], [0, top - 0.24], [0.04, top - 0.2], [0.04, top - 0.12], [0.09, top - 0.07], [0.09, top]].map(([grow, z]) => ring(grow, z));
  rings.slice(1).forEach((upper, j) => rings[j].forEach((p, i) => maker.face('Carved stone', [p, rings[j][(i + 1) % 4], upper[(i + 1) % 4], upper[i]])));
  maker.face('Carved stone', rings.at(-1)!);
  const { high, radius } = STACK.pots;
  for (const [px, py, mouth] of mouths) {
    const round = (r: number, z: number): Place[] => Array.from({ length: 8 }, (_, k) => [px + r * Math.cos((k * Math.PI) / 4), py + r * Math.sin((k * Math.PI) / 4), z]);
    const pot = [round(radius, mouth - high), round(radius * 0.8, mouth - high * 0.25), round(radius * 1.05, mouth - high * 0.12), round(radius, mouth)];
    pot.slice(1).forEach((upper, j) => pot[j].forEach((p, i) => maker.face('Roof slates', [p, pot[j][(i + 1) % 8], upper[(i + 1) % 8], upper[i]])));
    maker.face('Roof slates', round(radius, mouth - 0.01));
  }
}
