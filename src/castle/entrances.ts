// What stands before each of the castle's gates, as plain data worked out from the finished floor plan alone
// (docs/ENTRANCES.md). Each entrance is in its gate's own frame: `along` the wall, and `out` from it, with 0, 0 in the
// middle of the gate's edge. The stone and the land are made on different threads, and both read it from here.
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import type { EntranceChoice } from '../recipe/recipe';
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

/** The way over the moat: a drawbridge let down from the front arch, and a stone bridge from where it lands to the far bank. */
export interface MoatBridge { halfWidth: number; from: number; lands: number; to: number }

/** A walled court beyond the bridge. Its gate is in one of its sides, so that nobody comes straight at the drawbridge. */
export interface Barbican {
  /** The side its gate is in: 1 is the way `along` grows. */
  side: 1 | -1;
  halfWidth: number;
  /** From the moat's far bank out to its front wall. */
  from: number;
  to: number;
  wallTop: number;
  /** The middle of its gate is this far out. */
  gateOut: number;
  turrets: { radius: number; foot: number; top: number };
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
  bridge?: MoatBridge;
  barbican?: Barbican;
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
/** Of the others, the shares with a barbican and a moat, and with a moat alone. The rest have only a gatehouse. */
const OUTWORKS = { barbican: 0.4, moat: 0.4 };

/** Which of the recipe's kinds a castle has. */
function choiceFor({ recipe: { entrance, siteKind, curtainWall, symmetry }, seed }: FloorPlan): Exclude<EntranceChoice, 'any'> {
  if (entrance !== 'any') return entrance;
  // On a rock, by a gorge or behind two rings, a castle is a fortress.
  const isFortress = siteKind === 'crag' || siteKind === 'gorge' || curtainWall === 'concentric';
  if (!isFortress && chanceOf(seed)('entrance') < (symmetry === 'none' ? PALACES.usual : PALACES.symmetric)) return 'porch';
  const roll = chanceOf(seed)('outworks');
  return roll < OUTWORKS.barbican ? 'barbican' : roll < OUTWORKS.barbican + OUTWORKS.moat ? 'moat' : 'gatehouse';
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

function barbicanFor({ to }: MoatBridge, seed: number): Barbican {
  const from = to - 0.2;
  return { side: chanceOf(seed)('barbican side') < 0.5 ? -1 : 1, halfWidth: 4, from, to: from + 5.2, wallTop: 1.75, gateOut: from + 2.6, turrets: { radius: 0.8, foot: 0.95, top: 2.9 } };
}

const known = new WeakMap<FloorPlan, readonly Entrance[]>();

/** What stands before each gate, in the order of `plan.gates`. */
export function entrancesOf(plan: FloorPlan): readonly Entrance[] {
  const before = known.get(plan);
  if (before) return before;
  const choice = choiceFor(plan);
  const kind = choice === 'plain' || choice === 'porch' ? choice : 'gatehouse';
  const hasRoofs = chanceOf(plan.seed)('gatehouse roofs') < 0.55;
  const made = plan.gates.map(({ cell, edge: [p, q], inward }, i): Entrance => {
    const isFront = i === 0;
    const out: Point = [-inward[0], -inward[1]];
    const { length } = gatehouseFor(1, isFront, false).passage;
    const bridge: MoatBridge | undefined = choice === 'moat' || choice === 'barbican' ? { halfWidth: 0.78, from: length, lands: length + 2.9, to: length + MOAT_REACHES + 0.6 } : undefined;
    return {
      kind, isFront, out, along: [out[1], -out[0]], at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2],
      back: Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.5 ? -BEFORE_WALL : 0,
      ...(kind === 'gatehouse' && { gatehouse: gatehouseFor(storeysAt(plan, cell), isFront, hasRoofs && isFront) }),
      ...(kind === 'porch' && { porch: porchFor(isFront) }),
      ...(bridge && { bridge }),
      ...(bridge && choice === 'barbican' && isFront && { barbican: barbicanFor(bridge, plan.seed) }),
    };
  });
  known.set(plan, made);
  return made;
}

/** The buttress on each front corner of a porch: how far its middle is outside the corner, and how far its face stands out from the front. */
export const PORCH_BUTTRESS = { aside: 0.08, out: 0.16 };
/** A porch's cheek walls, beside its steps. */
export const CHEEK = 0.36;
/** The paving that leads to the foot of a porch's steps. */
export const PATH = { halfWidth: 1.1, long: 5 };

/** The paving of a barbican's court: from the bridge, and across to the gate. */
export const COURT_PAVING = 0.95;

/** Whether a place in a barbican's court has nothing on it but grass. */
function isBareCourt({ halfWidth, from, to, gateOut, side }: Barbican, u: number, v: number, spare: number): boolean {
  const wall = 0.3 + spare;
  if (Math.abs(u) > halfWidth - wall - 0.3 || v > to - wall - 0.3 || v < from + spare) return false;
  const paved = COURT_PAVING + spare;
  return !(Math.abs(u) < paved && v < gateOut + paved || u * side > -paved && Math.abs(v - gateOut) < paved);
}

/** Whether a place on the ground, or any within `spare` of it, is under some entrance's stone. */
export function isUnderEntrance(plan: FloorPlan, x: number, y: number, spare: number): boolean {
  return entrancesOf(plan).some((entrance) => {
    if (entrance.kind === 'plain') return false;
    const [along, v] = inFrame(entrance, x, y);
    const u = Math.abs(along);
    if (entrance.gatehouse) {
      const { passage, body, drums } = entrance.gatehouse;
      if (u < body.halfWidth + spare && v > entrance.back && v < passage.length + spare || Math.hypot(u - drums.aside, v - drums.out) < drums.foot + spare) return true;
      const { bridge, barbican } = entrance;
      if (bridge && u < bridge.halfWidth + 0.3 + spare && v > bridge.from && v < bridge.to + spare) return true;
      // Its towers stand out from its corners, and over the moat's bank.
      if (barbican && [barbican.from, barbican.to].some((at) => Math.hypot(u - barbican.halfWidth, v - at) < barbican.turrets.foot + 0.05 + spare)) return true;
      return barbican !== undefined && u < barbican.halfWidth + 1 + spare && v > barbican.from - spare && v < barbican.to + 1 + spare && !isBareCourt(barbican, along, v, spare);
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

// The moat.

/** A moat or a ditch, by how far a place is from the castle's stone: dry on high ground, where no water would stand. */
export interface Moat {
  isWet: boolean;
  /** Whether it goes all the way round. On a rock, whose sides are cliffs, a ditch before its one gate is enough. */
  isRound: boolean;
}
/**
 * It starts this far from the castle. Each bank is so wide. They are straight slopes, and those of a wet one are wider
 * than the land's squares are across, or the water's edge would be a saw. A dry one is cut steep, for its rock to show, but
 * not too steep to climb out of.
 */
const BANKS = { near: 0.3, wet: 2.05, dry: 1.6 };
/** From a cell's middle to about where its walls stand. */
export const CELL_REACH = 1.1;
/** How far from the castle's stone it reaches. */
export const MOAT_REACHES = 6.4;
/** How deep its bed is under the castle's ground, and how high its water stands. No deeper than one can wade: 0.9 m. */
const MOAT_BED = { wet: 1, dry: 2.1 };
export const MOAT_WATER = -0.55;

export function moatOf(plan: FloorPlan): Moat | null {
  if (!entrancesOf(plan).some(({ bridge }) => bridge)) return null;
  const { siteKind } = plan.recipe;
  const isOnRock = siteKind === 'crag' || siteKind === 'coast' || siteKind === 'gorge';
  return { isWet: !isOnRock, isRound: !isOnRock || plan.gates.length > 1 };
}

/** How far below the castle's ground the moat is cut, this far from the castle's stone, at a place in plan. */
export function moatDepth(plan: FloorPlan, { isWet, isRound }: Moat, away: number, x: number, y: number): number {
  const { near } = BANKS;
  const bank = isWet ? BANKS.wet : BANKS.dry;
  const cut = Math.min(clampShare((away - near) / bank), clampShare((MOAT_REACHES - away) / bank));
  // Before the front wall it is whole, and it runs out beside the castle.
  const kept = isRound ? 1 : clampShare((inFrame(entrancesOf(plan)[0], x, y)[1] + 5) / 4);
  return cut * kept * (isWet ? MOAT_BED.wet : MOAT_BED.dry);
}

/** Round stone that the moat keeps its distance from, besides the castle's cells: each gatehouse's towers and front, as [place, radius]. */
export function outerStone(plan: FloorPlan): [Point, number][] {
  return entrancesOf(plan).flatMap((entrance): [Point, number][] => {
    if (!entrance.gatehouse) return [];
    const { drums: { aside, out, foot }, passage: { length } } = entrance.gatehouse;
    return [[outOfFrame(entrance, -aside, out), foot], [outOfFrame(entrance, aside, out), foot], [outOfFrame(entrance, 0, length - 1), 1]];
  });
}

/** Places in plan where the ground is to be level with the castle: the far bank by each bridge, and a barbican's court. */
export function levelPlaces(plan: FloorPlan): Point[] {
  return entrancesOf(plan).flatMap((entrance) => {
    const { bridge, barbican } = entrance;
    const places: Point[] = bridge ? [outOfFrame(entrance, 0, bridge.to), outOfFrame(entrance, 0, bridge.to + 1.5)] : [];
    if (!barbican) return places;
    for (let u = -barbican.halfWidth; u <= barbican.halfWidth; u += 1) for (let v = barbican.from + 1.5; v <= barbican.to; v += 1) places.push(outOfFrame(entrance, u, v));
    return places;
  });
}

/** The way out from the front gate, as far as the plan alone says: places along it in the gate's frame, and which way it then goes. */
export interface WayOut { places: Point[]; heading: Point; height: number }

export function wayOut(plan: FloorPlan): WayOut {
  const { gatehouse, porch, bridge, barbican } = entrancesOf(plan)[0];
  if (barbican) {
    const { side, halfWidth, gateOut } = barbican;
    return { places: [[0, 0], [0, gatehouse!.passage.length], [0, gateOut], [side * (halfWidth + 0.9), gateOut]], heading: [side, 0], height: 0 };
  }
  if (porch) {
    const { landing, steps: { count, riser, tread } } = porch;
    return { places: [[0, 0], [0, landing + count * tread + PATH.long]], heading: [0, 1], height: -count * riser };
  }
  // From a little in under the end of the bridge, or past the paving and the gates of a railed forecourt.
  return { places: [[0, 0], [0, bridge ? bridge.to - 0.05 : 6.6]], heading: [0, 1], height: 0 };
}

/** Where the player starts, if no road leads up to the gate: this far out from the front gate. */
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
