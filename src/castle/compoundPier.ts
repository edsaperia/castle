// Compound pillars: a core with a slender shaft against it under each rib and arch it carries, all on one moulded plinth,
// each shaft with its own moulded base and capital, under one abacus. They stand in grand rooms in place of plain
// columns. Like the castle's other piers, each cell draws the part of a pillar in its own corner, so a pillar is whole
// wherever cells meet, whatever their shapes, and each rib that springs from it has its shaft.
import type { Room } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import type { Corner } from './halfWall';
import { overAbacus } from './heads';
import { FLOOR } from './measures';
import type { CastleMaterial, MeshMaker, Place } from './meshData';

/** How thick a pillar is: its core, each shaft, and its plinth, all as radii from its middle but `shaft`, its own. */
export interface PillarSize { core: number; shaft: number; plinth: number }

/** Free-standing among the cells of a room: no broader than the plain column's room (`COLUMN` and its foot), to keep its ways clear. */
export const FREE_PILLAR: PillarSize = { core: 0.085, shaft: 0.04, plinth: 0.17 };
/** Against a wall, where a plain pier was. */
export const WALL_PILLAR: PillarSize = { core: 0.13, shaft: 0.058, plinth: 0.24 };
/** Under a wide vault, from pier to pier. */
export const GREAT_PILLAR: PillarSize = { core: 0.18, shaft: 0.08, plinth: 0.34 };

/** A wide vault's pillars have a shaft under each arch from pier to pier, along the plan's diagonals, and under each crease between. */
export const WIDE_SHAFTS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);

/** How high the plinth is, and the shafts' bases on it. */
export const PLINTH = 0.15;
const BASE = 0.12;
/** The capital, from its necking to the top of the abacus over it. */
const CAPITAL = 0.2;
const ABACUS = 0.055;
/** How far round a shaft can be seen past the core, either way from straight out. */
const SEEN = (100 / 180) * Math.PI;

export type ShaftStyle = 'round' | 'filleted';

/** The rooms whose vaults stand on compound pillars: great halls, the top room, and any other room more than a storey high. Humbler rooms keep plain columns. */
export const hasCompoundPillars = ({ kind, floorsHigh }: Room): boolean =>
  kind === 'greatHall' || kind === 'topRoom' || floorsHigh > 1 && !['stairTower', 'straightStair', 'stairwell', 'corridor', 'courtyard', 'bridge', 'wallWalk'].includes(kind);

/** Each room's shafts are all round, or all filleted. */
export const shaftStyleOf = ({ id }: Room, chance: (name: string) => number): ShaftStyle => (chance(`shafts ${id}`) < 0.5 ? 'round' : 'filleted');

/**
 * One shaft, at `angle` from the pillar's middle, with its capital's top at `top` over the floor of its storey: under a
 * rib, all of it that is seen is in one cell (`whole`); under an arch over an edge between two cells, each has half,
 * the half anticlockwise of the angle (`after`) or clockwise of it (`before`).
 */
export interface PillarShaft { angle: number; top: number; part: 'whole' | 'after' | 'before' }

/**
 * The shafts in one cell's corner of a pillar, given the angles of all the pillar's shafts: one strictly inside the
 * corner is all here, and one along either of its sides has its half here.
 */
export function shaftsIn({ from, to }: Pick<Corner, 'from' | 'to'>, angles: readonly number[], top: number): PillarShaft[] {
  const TOUCH = 0.02;
  return angles.flatMap((angle): PillarShaft[] => {
    let turn = angle;
    while (turn < from - TOUCH) turn += 2 * Math.PI;
    while (turn > from + 2 * Math.PI - TOUCH) turn -= 2 * Math.PI;
    const [isFrom, isTo] = [Math.abs(turn - from) < TOUCH, Math.abs(turn + 2 * Math.PI - to) < TOUCH || Math.abs(turn - to) < TOUCH];
    if (isFrom && isTo) return [{ angle: from, top, part: 'whole' }];
    if (isFrom) return [{ angle: from, top, part: 'after' }];
    if (isTo) return [{ angle: to, top, part: 'before' }];
    return turn < to ? [{ angle: turn, top, part: 'whole' }] : [];
  });
}

/** How far from a pillar's middle its shafts stand: a little out from the core, so that each casts its own shadow. */
export const shaftReach = ({ core, shaft }: PillarSize) => core + 0.4 * shaft;

/** Where a shaft stands, in plan. */
export const shaftAt = ([x, y]: Point, size: PillarSize, angle: number): Point => [x + shaftReach(size) * Math.cos(angle), y + shaftReach(size) * Math.sin(angle)];

/** The angles a part of a shaft runs between, round its own middle. */
function arcOf({ angle, part }: PillarShaft): [number, number] {
  if (part === 'after') return [angle, angle + SEEN];
  if (part === 'before') return [angle - SEEN, angle];
  return [angle - SEEN, angle + SEEN];
}

/** A surface of revolution round `at`, between two angles, through a profile of [radius, height] from the bottom up. */
function turned(maker: MeshMaker, material: CastleMaterial, [x, y]: Point, [from, to]: readonly [number, number], segments: number, base: number, profile: readonly (readonly [number, number])[]) {
  const angles = Array.from({ length: segments + 1 }, (_, i) => from + ((to - from) * i) / segments);
  const place = (angle: number, [r, z]: readonly [number, number]): Place => [x + r * Math.cos(angle), y + r * Math.sin(angle), base + z];
  for (let i = 1; i < angles.length; i++) {
    for (let j = 1; j < profile.length; j++) {
      const [low, high] = [profile[j - 1], profile[j]];
      maker.face(material, [place(angles[i - 1], low), place(angles[i], low), place(angles[i], high), place(angles[i - 1], high)]);
    }
  }
}

/** Which parts of a pillar's height are in one storey: whether its plinth is, and how far it goes down into the ground; and where its capital's top is, if it is. */
export interface PillarStorey { base: number; hasFoot: boolean; head?: number; /** The top of the springer on its abacus, and of any stilt (heads.ts). */ springer?: number; stilt?: number; sink?: number; /** Its foot is so far down, in a sunken hall. */ drop?: number; /** The storey's own height, if it is not a whole one. */ height?: number }

/** A shaft's profile in one storey. */
function shaftProfile(r: number, { hasFoot, head, height = FLOOR }: PillarStorey): [number, number][] {
  const foot: [number, number][] = hasFoot
    ? [[r + 0.014, PLINTH], [r + 0.014, PLINTH + 0.045], [r + 0.005, PLINTH + 0.07], [r + 0.01, PLINTH + 0.09], [r, PLINTH + BASE]]
    : [[r, 0]];
  if (head === undefined) return [...foot, [r, height]];
  // A ring at the necking, and a bell that flares out to the abacus.
  const neck = head - CAPITAL;
  return [...foot, [r, neck], [r + 0.012, neck + 0.015], [r, neck + 0.03], [r + 0.03, head - ABACUS - 0.03], [r + 0.04, head - ABACUS]];
}

/** The core's profile in one storey: the plinth, the core itself, and the abacus over all the capitals. */
function coreProfile(size: PillarSize, { hasFoot, head, springer, stilt, sink = 0, height = FLOOR }: PillarStorey): [number, number][] {
  const { core, plinth } = size;
  const foot: [number, number][] = hasFoot ? [[plinth, -sink], [plinth, PLINTH - 0.05], [plinth - 0.02, PLINTH], [core, PLINTH]] : [[core, 0]];
  if (head === undefined) return [...foot, [core, height]];
  const reach = abacusReach(size);
  // On the abacus, the springer, a little inside its edge, up to where the ribs have come out of it. Its top is against the vault, and never seen.
  const over = overAbacus({ abacus: head, springer: springer ?? head, stilt }, reach - 0.01, core);
  return [...foot, [core, head - ABACUS], [reach, head - ABACUS], [reach, head], ...over];
}

/** How far a pillar's abacus reaches from its middle: over every shaft's capital. */
export const abacusReach = ({ core, shaft }: PillarSize) => core + 0.4 * shaft + shaft + 0.045;

/**
 * The part of a compound pillar in one corner of a cell, in one storey: its core, its plinth and abacus, and its shafts.
 * Each shaft's capital may be at its own height, under its own rib.
 */
export function compoundPier(maker: MeshMaker, { at, from, to }: Corner, size: PillarSize, storey: PillarStorey, shafts: readonly PillarShaft[], style: ShaftStyle = 'round') {
  if (storey.drop && storey.hasFoot) {
    // What is below the ground, as a storey of its own.
    compoundPier(maker, { at, from, to }, size, { base: storey.base - storey.drop, hasFoot: true, height: storey.drop }, shafts, style);
    storey = { ...storey, hasFoot: false };
  }
  const segments = Math.max(1, Math.round((to - from) / (Math.PI / 4)));
  // The core runs up to the highest capital, and the abacus over it is at the lowest: a shaft under a higher rib goes on past it.
  const heads = shafts.map(({ top }) => top);
  const head = storey.head === undefined ? undefined : heads.length ? Math.min(...heads) : storey.head;
  turned(maker, 'Carved stone', at, [from, to], segments, storey.base, coreProfile(size, { ...storey, head }));
  for (const shaft of shafts) {
    const own = { ...storey, head: storey.head === undefined ? undefined : shaft.top };
    const middle = shaftAt(at, size, shaft.angle);
    turned(maker, 'Carved stone', middle, arcOf(shaft), shaft.part === 'whole' ? 4 : 2, storey.base, shaftProfile(size.shaft, own));
    if (style === 'filleted') fillet(maker, middle, shaft, size.shaft, own);
  }
}

/** The narrow flat band down the face of a filleted shaft, from its base to its necking. */
function fillet(maker: MeshMaker, [x, y]: Point, { angle, part }: PillarShaft, r: number, { base, hasFoot, head, height = FLOOR }: PillarStorey) {
  const [low, high] = [hasFoot ? PLINTH + BASE : 0, head === undefined ? height : head - CAPITAL];
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const [width, proud] = [r * 0.45, 0.012];
  const at = (side: number, out: number, z: number): Place => [x + c * out - s * side, y + s * out + c * side, base + z];
  const sides = part === 'whole' ? [-width, width] : part === 'after' ? [0, width] : [-width, 0];
  const [near, far] = [r - 0.004, r + proud];
  maker.face('Carved stone', [at(sides[0], far, low), at(sides[1], far, low), at(sides[1], far, high), at(sides[0], far, high)]);
  if (part !== 'after') maker.face('Carved stone', [at(-width, near, low), at(-width, far, low), at(-width, far, high), at(-width, near, high)]);
  if (part !== 'before') maker.face('Carved stone', [at(width, far, low), at(width, near, low), at(width, near, high), at(width, far, high)]);
}
