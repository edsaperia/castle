// What stands before each of the castle's gates, as plain data worked out from the finished floor plan alone
// (docs/ENTRANCES.md). Each entrance is in its gate's own frame: `along` the wall, and `out` from it, with 0, 0 in the
// middle of the gate's edge. The stone and the land are made on different threads, and both read it from here.
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { chanceOf } from './chance';
import { FLOOR, HALF_WALL } from './measures';

/** An arch over upright sides: half its width, where it starts to curve, and its point. */
export interface ArchLine { half: number; springing: number; top: number }

/** Two round towers forward of the wall, and a block between them with a passage through it. */
export interface Gatehouse {
  /** From the gate to the front arch. It has a pointed vault, which springs and comes to its point at these heights. */
  passage: { halfWidth: number; springing: number; top: number; length: number };
  arch: ArchLine;
  /** The block round the passage, up to its flat roof. */
  body: { halfWidth: number; top: number };
  /** Each tower's middle is this far along either way, and this far out. It is `foot` in radius on the ground, and `radius` higher up. */
  drums: { aside: number; out: number; radius: number; foot: number; top: number; hasRoofs: boolean };
}

/** A tall vaulted porch on a landing, at the head of a wide flight of steps. */
export interface Porch {
  halfWidth: number;
  depth: number;
  arch: ArchLine;
  /** The vault over it, from side to side. */
  vault: ArchLine;
  eaves: number;
  apex: number;
  /** How far out the landing reaches, and where the steps start down. */
  landing: number;
  steps: { count: number; riser: number; tread: number; halfWidth: number };
}

export interface Entrance {
  kind: 'plain' | 'gatehouse' | 'porch';
  /** Whether it is the front gate's, the grandest. */
  isFront: boolean;
  /** The middle of the gate's edge, and the unit directions along the wall and out. */
  at: Point;
  along: Point;
  out: Point;
  /** How far behind the gate's edge the castle's wall stands on either side of it: a gate can be in an octagon's face, before the wall. */
  back: number;
  gatehouse?: Gatehouse;
  porch?: Porch;
}

/** The castle's face at the gate stands this far out from the gate's edge. An entrance's own back wall covers it. */
export const BACK_FACE = HALF_WALL + 0.05;
/** A gate in an octagon's face is this far before the walls beside it. */
const BEFORE_WALL = 0.42;

export const outOfFrame = ({ at, along, out }: Pick<Entrance, 'at' | 'along' | 'out'>, u: number, v: number): Point =>
  [at[0] + along[0] * u + out[0] * v, at[1] + along[1] * u + out[1] * v];

export const inFrame = ({ at, along, out }: Pick<Entrance, 'at' | 'along' | 'out'>, x: number, y: number): Point => {
  const [dx, dy] = [x - at[0], y - at[1]];
  return [dx * along[0] + dy * along[1], dx * out[0] + dy * out[1]];
};

/** How many of the castle's storeys stand at its gate. */
function storeysAt({ floors, rooms }: FloorPlan, cell: string): number {
  let highest = 1;
  for (const { floor, solid } of floors) if (solid.includes(cell)) highest = Math.max(highest, floor);
  for (const { cells, floor, floorsHigh, openToSky } of rooms) if (!openToSky && cells.includes(cell)) highest = Math.max(highest, floor + floorsHigh - 1);
  return highest;
}

/** The share of castles that read as palaces, by how they are laid out. */
const PALACES = { usual: 0.28, symmetric: 0.55 };

function kindOf({ recipe: { entrance, siteKind, curtainWall, symmetry }, seed }: FloorPlan): Entrance['kind'] {
  if (entrance !== 'any') return entrance;
  // On a rock, by a gorge or behind two rings, a castle is a fortress.
  if (siteKind === 'crag' || siteKind === 'gorge' || curtainWall === 'concentric') return 'gatehouse';
  return chanceOf(seed)('entrance') < (symmetry === 'none' ? PALACES.usual : PALACES.symmetric) ? 'porch' : 'gatehouse';
}

function gatehouseFor(storeys: number, isFront: boolean, hasRoofs: boolean): Gatehouse {
  // In step with the wall it stands before, and never so low that the vault has nothing over it.
  const body = Math.min(5.2, Math.max(3.4, storeys * FLOOR - 1.6)) - (isFront ? 0 : 0.3);
  const [radius, foot] = isFront ? [1.15, 1.3] : [0.95, 1.08];
  return {
    passage: { halfWidth: 0.9, springing: 1.3, top: 2.6, length: isFront ? 3 : 2.4 },
    arch: { half: 0.75, springing: 1.15, top: 2.35 },
    body: { halfWidth: 1.2, top: body },
    drums: { aside: isFront ? 2.35 : 2.12, out: isFront ? 2.5 : 2, radius, foot, top: body + (isFront ? 1.7 : 1.1), hasRoofs },
  };
}

function porchFor(isFront: boolean): Porch {
  const [apex, eaves] = isFront ? [5.3, 3.5] : [4.7, 3.3];
  return {
    halfWidth: 1.75, depth: 2.3, arch: { half: 0.95, springing: 1.5, top: 2.95 }, vault: { half: 1.4, springing: 1.6, top: 3.15 }, eaves, apex,
    landing: 3.3, steps: { count: isFront ? 10 : 8, riser: 0.16, tread: 0.3, halfWidth: isFront ? 3 : 2.4 },
  };
}

const known = new WeakMap<FloorPlan, readonly Entrance[]>();

/** What stands before each gate, in the order of `plan.gates`. */
export function entrancesOf(plan: FloorPlan): readonly Entrance[] {
  const before = known.get(plan);
  if (before) return before;
  const kind = kindOf(plan);
  const hasRoofs = chanceOf(plan.seed)('gatehouse roofs') < 0.55;
  const made = plan.gates.map(({ cell, edge: [p, q], inward }, i): Entrance => {
    const isFront = i === 0;
    const out: Point = [-inward[0], -inward[1]];
    return {
      kind, isFront, out, along: [out[1], -out[0]], at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2],
      back: Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.5 ? -BEFORE_WALL : 0,
      ...(kind === 'gatehouse' && { gatehouse: gatehouseFor(storeysAt(plan, cell), isFront, hasRoofs && isFront) }),
      ...(kind === 'porch' && { porch: porchFor(isFront) }),
    };
  });
  known.set(plan, made);
  return made;
}

/** A porch's cheek walls, beside its steps. */
export const CHEEK = 0.36;
/** The paving that leads to the foot of a porch's steps. */
export const PATH = { halfWidth: 1.1, long: 5 };

/** Whether a place on the ground, or any within `spare` of it, is under some entrance's stone. */
export function isUnderEntrance(plan: FloorPlan, x: number, y: number, spare: number): boolean {
  return entrancesOf(plan).some((entrance) => {
    if (entrance.kind === 'plain') return false;
    const [along, v] = inFrame(entrance, x, y);
    const u = Math.abs(along);
    if (entrance.gatehouse) {
      const { passage, body, drums } = entrance.gatehouse;
      return u < body.halfWidth + spare && v > entrance.back && v < passage.length + spare || Math.hypot(u - drums.aside, v - drums.out) < drums.foot + spare;
    }
    const { landing, steps } = entrance.porch!;
    const foot = landing + steps.count * steps.tread;
    return u < steps.halfWidth + CHEEK + spare && v > entrance.back && v < foot + spare || u < PATH.halfWidth + spare && v > 0 && v < foot + PATH.long + spare;
  });
}

const clampShare = (value: number) => Math.min(1, Math.max(0, value));

/** The land starts to fall this far before the steps do, so that it is always under them. */
const FALLS_SOONER = 1.2;
/** The low ground before a porch is this wide and deep, and runs out over as much again. */
const LOW = { halfWidth: 6, deep: 7, over: 7 };

/** How far the ground is below the castle's own level at a place in plan, for the steps before its porches. */
export function groundFall(plan: FloorPlan, x: number, y: number): number {
  let most = 0;
  for (const entrance of entrancesOf(plan)) {
    if (!entrance.porch) continue;
    const { landing, steps: { count, riser, tread } } = entrance.porch;
    const [u, v] = inFrame(entrance, x, y);
    const run = count * tread;
    const down = clampShare((v - landing + FALLS_SOONER) / run);
    const kept = Math.min(clampShare((LOW.halfWidth + LOW.over - Math.abs(u)) / LOW.over), clampShare((landing + run + LOW.deep + LOW.over - v) / LOW.over));
    most = Math.max(most, count * riser * down * kept);
  }
  return most;
}

/** Where the player starts: this far out from the front gate. */
const START = { plain: 7, gatehouse: 10, porch: 11.5 };
export const startOut = (plan: FloorPlan): number => START[entrancesOf(plan)[0].kind];

/**
 * How high a stretch of the castle's wall is covered by the entrance built against it, given two places in plan: 0 where
 * nothing is. `near` reaches further, to all that stands before the wall and would hide what hangs on it.
 */
export function wallCoveredTo(plan: FloorPlan, from: Point, to: Point, near = false): number {
  for (const entrance of entrancesOf(plan)) {
    if (entrance.kind === 'plain') continue;
    const [[u0, v0], [u1, v1]] = [inFrame(entrance, ...from), inFrame(entrance, ...to)];
    if (Math.max(Math.abs(v0), Math.abs(v1)) > 0.8) continue;
    const { gatehouse, porch } = entrance;
    const [half, top] = gatehouse ? (near ? [gatehouse.drums.aside + gatehouse.drums.foot, gatehouse.drums.top] : [gatehouse.body.halfWidth, gatehouse.body.top]) : [porch!.halfWidth + (near ? 0.4 : 0), porch!.apex];
    // The gable's roof falls away to the sides: a wall that is not over the gate is covered only up to its eaves.
    const isOver = Math.min(u0, u1) < 0.1 && Math.max(u0, u1) > -0.1;
    if (Math.min(u0, u1) < half - 0.05 && Math.max(u0, u1) > 0.05 - half) return porch && !isOver && !near ? porch.eaves : top;
  }
  return 0;
}

/** Whether some entrance fills a storey of the air at a place, for what light gets by it. */
export function fillsStorey(plan: FloorPlan, x: number, y: number, floor: number): boolean {
  const middle = (floor - 0.5) * FLOOR;
  return entrancesOf(plan).some(({ gatehouse, porch, back, ...frame }) => {
    if (!gatehouse && !porch) return false;
    const [along, v] = inFrame(frame, x, y);
    const u = Math.abs(along);
    if (gatehouse) {
      const { passage, body, drums } = gatehouse;
      if (Math.hypot(u - drums.aside, v - drums.out) < drums.radius) return middle < drums.top;
      return v > back && v < passage.length && u < body.halfWidth && middle < body.top && (u > passage.halfWidth || floor > 1);
    }
    return u < porch!.halfWidth && v > back && v < porch!.depth && floor === 2;
  });
}
