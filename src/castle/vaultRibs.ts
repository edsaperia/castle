// The ribs of a wide vault: one along each crease where its webs meet, and one under each arch from pier to pier, each
// springing from its own shaft of a compound pillar. They follow the vault as it is, whatever shape its facets give it,
// a little under it.
import type { FloorPlan, Room } from '../floorplan/floorPlan';
import { H, type Point } from '../grid/grid';
import { headUnder, type Head } from './heads';
import { HALF_BAND, heightOver, type Facet, type Rows } from './greatVaults';
import type { MeshMaker, Place } from './meshData';
import { pointKey, type Storeys } from './storeys';
import { shapeOfHall } from './vaultBays';

/** How broad and how deep a wide vault's ribs are. */
export const WIDE_RIB = { half: 0.06, deep: 0.09 };

/** The head of a pillar under a wide vault whose ribs start on it at a springing (heads.ts). */
export const wideHead = (springing: number): Head => headUnder([{ under: springing - WIDE_RIB.deep, top: springing }], springing);

/** A rib, as places along its top, which lies against the vault. */
export interface VaultRib { kind: 'crease' | 'arch'; line: Place[] }

/** A bay as `divide` gives it. */
interface Bay { a: readonly [number, number]; b: readonly [number, number] }

/** How many pieces a rib is drawn in. */
const PIECES = 8;

/**
 * The ribs of a wide vault over some bays. `isIn` says whether a place in plan is under the vault, and `coreAt` how
 * far from its middle the shafts stand of a pillar where bays meet, if one stands there. A crease's rib starts at its
 * shaft, and an arch's rib runs between the shafts at its two ends.
 */
export function vaultRibs(rows: Rows, bays: readonly Bay[], facets: readonly Facet[], springing: number, isIn: (at: Point) => boolean, coreAt: (at: Point) => number | undefined): VaultRib[] {
  const at = (a: number, b: number): Point => [rows.a[0] * a + rows.b[0] * b, rows.a[1] * a + rows.b[1] * b];
  const height = (p: Point) => {
    const z = heightOver(facets, p);
    return Number.isFinite(z) ? z : springing;
  };
  const ribs: (VaultRib & { kept?: number })[] = [];
  for (const { a: [a0, a1], b: [b0, b1] } of bays) {
    const [ma, mb] = [(a0 + a1) / 2, (b0 + b1) / 2];
    const [ra, rb] = [(a1 - a0) / 2 - HALF_BAND, (b1 - b0) / 2 - HALF_BAND];
    for (const sa of [-1, 1]) {
      for (const sb of [-1, 1]) {
        const corner: [number, number] = [ma + sa * (ra + HALF_BAND), mb + sb * (rb + HALF_BAND)];
        if (!isIn(at(ma + sa * ra * 0.5, mb + sb * rb * 0.5))) continue;
        // From the shaft to where the crease begins, level, then up the crease to the bay's middle.
        const core = coreAt(at(...corner));
        const start = core === undefined ? [] : [[corner[0] - (sa * core) / Math.SQRT2, corner[1] - (sb * core) / Math.SQRT2] as const];
        const crease = Array.from({ length: PIECES + 1 }, (_, i) => [ma + sa * ra * (1 - i / PIECES), mb + sb * rb * (1 - i / PIECES)] as const);
        // Over its pillar's head counts as under the vault, even where the pillar stands in a wall.
        ribs.push({ kind: 'crease', line: [...start, ...crease].map(([a, b]): Place => [...at(a, b), height(at(a, b))]), kept: start.length });
      }
    }
  }
  // Under each arch between two pillars, along the lines that bays meet on, but not along the walls.
  const linesA = [...new Set(bays.flatMap(({ a }) => a))].sort((p, q) => p - q);
  const linesB = [...new Set(bays.flatMap(({ b }) => b))].sort((p, q) => p - q);
  const along = (fixed: number, from: number, to: number, isA: boolean) => {
    const place = (k: number): Point => (isA ? at(fixed, k) : at(k, fixed));
    const aside = (k: number, by: number): Point => (isA ? at(fixed + by, k) : at(k, fixed + by));
    const middle = (from + to) / 2;
    if (!isIn(aside(middle, 0.3)) || !isIn(aside(middle, -0.3))) return;
    const [s, t] = [from + (coreAt(place(from)) ?? 0), to - (coreAt(place(to)) ?? 0)];
    const line = Array.from({ length: PIECES + 1 }, (_, i) => place(s + ((t - s) * i) / PIECES));
    ribs.push({ kind: 'arch', line: line.map((p): Place => [...p, height(p)]) });
  };
  for (const a of linesA.slice(1, -1)) linesB.slice(1).forEach((b, j) => along(a, linesB[j], b, true));
  for (const b of linesB.slice(1, -1)) linesA.slice(1).forEach((a, j) => along(b, linesA[j], a, false));
  return ribs.flatMap(({ kind, line, kept = 0 }) => partsInside(line, isIn, kept).map((part): VaultRib => ({ kind, line: part })));
}

/** How finely a rib is looked along for where it leaves its hall: into this many steps for each of its pieces. */
const STEPS = 12;

/**
 * The parts of a line under the vault. A hall need not fill all of its bays, and a rib ends at the wall where it does
 * not. The first `kept` pieces count as under the vault whatever is under them, but only as the start of a part that
 * goes on past them.
 */
function partsInside(line: readonly Place[], isIn: (at: Point) => boolean, kept = 0): Place[][] {
  const parts: { places: Place[]; reaches: number }[] = [{ places: [], reaches: -1 }];
  line.slice(1).forEach((q, i) => {
    const p = line[i];
    const at = (step: number): Place => [0, 1, 2].map((axis) => p[axis] + ((q[axis] - p[axis]) * step) / STEPS) as unknown as Place;
    const isInside = Array.from({ length: STEPS }, (_, step) => { const [x, y] = at(step + 0.5); return i < kept || isIn([x, y]); });
    isInside.forEach((inside, step) => {
      const part = parts.at(-1)!;
      if (!inside) {
        if (part.places.length) parts.push({ places: [], reaches: -1 });
        return;
      }
      part.reaches = i;
      if (part.places.length === 0) part.places.push(at(step), at(step + 1));
      // On from the piece before, or a step further along this one.
      else if (step === 0) part.places.push(at(1));
      else part.places[part.places.length - 1] = at(step + 1);
    });
  });
  return parts.filter(({ places, reaches }) => places.length > 1 && reaches >= kept).map(({ places }) => places);
}

/** How far from its middle the shafts stand of whichever of some pillars stands at a place: matched by distance, as places worked out two ways round may not round alike. */
export const coresAt = (pillars: readonly { at: Point; core: number }[]) => ([x, y]: Point): number | undefined =>
  pillars.find(({ at }) => Math.hypot(at[0] - x, at[1] - y) < 1e-4)?.core;

/** Draws a rib: its underside and both its sides, hanging from its line. */
export function drawRib(maker: MeshMaker, { line }: VaultRib, { half, deep } = WIDE_RIB) {
  line.slice(1).forEach((q, i) => {
    const p = line[i];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (length < 1e-6) return;
    const [nx, ny] = [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];
    const on = ([x, y, z]: Place, side: number, down: number): Place => [x + nx * side, y + ny * side, z - down];
    maker.face('Carved stone', [on(p, half, deep), on(q, half, deep), on(q, -half, deep), on(p, -half, deep)]);
    maker.face('Carved stone', [on(p, half, 0), on(q, half, 0), on(q, half, deep), on(p, half, deep)]);
    maker.face('Carved stone', [on(q, -half, 0), on(p, -half, 0), on(p, -half, deep), on(q, -half, deep)]);
  });
}

/**
 * Where a wide hall's compound pillars stand: free where all four cells round a place where its bays meet are the
 * hall's, and against its walls where some are and the place is a corner of one of its cells.
 */
export function hallPillars(plan: FloorPlan, storeys: Storeys, room: Room): { free: Point[]; wall: Point[] } {
  const { rows, bays } = shapeOfHall(plan, storeys, room);
  const own = new Set(room.cells);
  const corners = new Set(room.cells.flatMap((id) => storeys.cells.get(id)!.sides.map(({ from }) => pointKey(from))));
  const step = Math.SQRT2 * H;
  const at = (a: number, b: number): Point => [rows.a[0] * a + rows.b[0] * b, rows.a[1] * a + rows.b[1] * b];
  const [linesA, linesB] = [[...new Set(bays.flatMap(({ a }) => a))], [...new Set(bays.flatMap(({ b }) => b))]];
  const [free, wall]: [Point[], Point[]] = [[], []];
  for (const a of linesA) {
    for (const b of linesB) {
      const inside = [[-1, -1], [-1, 1], [1, -1], [1, 1]].filter(([s, t]) => own.has(storeys.cellAt(...at(a + (s * step) / 2, b + (t * step) / 2)) ?? '')).length;
      if (inside === 4) free.push(at(a, b));
      else if (inside > 0 && corners.has(pointKey(at(a, b)))) wall.push(at(a, b));
    }
  }
  return { free, wall };
}
