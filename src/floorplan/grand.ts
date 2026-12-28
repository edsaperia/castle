import type { CastleRecipe } from '../recipe/recipe';
import type { Rng } from '../rng';
import type { Building, DraftArch } from './building';
import type { Lattice } from './lattice';
import type { Walls } from './walls';

/** The recipe's dials for grand architecture. */
export type GrandRecipe = Pick<CastleRecipe, 'roomSizes' | 'greatTowers' | 'towerRise' | 'stairwells' | 'greatArches' | 'scales' | 'magic'> & Partial<Pick<CastleRecipe, 'criticalRoute'>>;

/** How far one arch may carry rooms between piers or walls: 3 cells, about 5 units (10 m). Magic knows no such limit. */
export const LONGEST_BAY = 3;
/** The longest block that is carried on arches, in cells. */
const LONGEST_ARCH = 9;
/** The steps of magic from which each rule of building may be broken. */
export const FREE_SPANS = 1;
export const FREE_STAIRWELLS = 2;
export const TOWERS_ON_TOWERS = 3;

/** This castle can't have a grand thing it was asked for; another try may find the space. */
export class NoSpace extends Error {}

/** How many storeys over the castle's top floor its great towers may use. */
export function storeysAbove({ greatTowers, towerRise, scales, magic }: GrandRecipe): number {
  if (greatTowers === 0 && scales < 2) return 0;
  // A turret stands on top. By magic there is a stem, and a tower of two storeys on that.
  return (greatTowers > 0 || scales >= 3 ? towerRise : 0) + 1 + (magic >= TOWERS_ON_TOWERS ? 3 : 0);
}

/**
 * The next size down of an eight-sided block: smaller by 1 + √2, the width of an octagon with sides of 1. The sizes
 * that come out nearly even are 12, 5, 2 and 1 cells out to a straight side, and 17, 7, 3 and 1 slantwise.
 */
export const nextScale = (deep: number) => Math.round(deep / (1 + Math.SQRT2));

/** Whether a cell this far from the middle is in the eight-sided block that reaches `deep` cells out. */
export const isInEightSided = (deep: number, a: number, b: number) =>
  Math.max(Math.abs(a), Math.abs(b)) <= deep && Math.abs(a) + Math.abs(b) <= Math.round(deep * Math.SQRT2);

/** Its eight corners, each a cell. */
export function eightCorners(deep: number): [number, number][] {
  const side = Math.round(deep * Math.SQRT2) - deep;
  return [[deep, side], [deep, -side], [-deep, side], [-deep, -side], [side, deep], [side, -deep], [-side, deep], [-side, -deep]];
}

type Offsets = readonly (readonly [number, number])[];

interface TowerShape {
  cells: Offsets;
  /** Cells that are octagons, and of those the ones that carry a turret. */
  octagons: Offsets;
  turrets: Offsets;
  /** Where its landing is, and the two cells beside it, both octagons, where its stairs go up by turns. */
  climb: Offsets;
}

const block = (from: number, to: number): Offsets =>
  Array.from({ length: (to - from + 1) ** 2 }, (_, i) => [from + Math.floor(i / (to - from + 1)), from + (i % (to - from + 1))] as const);
const eightSided = (deep: number): Offsets => block(-deep, deep).filter(([a, b]) => isInEightSided(deep, a, b));
const CORNERS = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
const ROUND = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

const SQUARE_TOWER: TowerShape = { cells: block(0, 1), octagons: [[0, 0], [1, 1]], turrets: [], climb: [[0, 1], [0, 0], [1, 1]] };
const LARGE_SQUARE_TOWER: TowerShape = { cells: block(-1, 1), octagons: [...CORNERS, [0, 0]], turrets: CORNERS, climb: [[0, 1], [0, 0], [1, 1]] };
/** Four octagons round a diamond. */
const CLOVER_TOWER: TowerShape = { cells: [[0, 0], ...ROUND], octagons: ROUND, turrets: [], climb: [[0, 0], [1, 0], [0, 1]] };
const EIGHT_SIDED_TOWER: TowerShape = { cells: eightSided(2), octagons: [...eightCorners(2), [1, 0], [0, 1]], turrets: eightCorners(2), climb: [[0, 0], [1, 0], [0, 1]] };
/** What stands on a tower by magic: three cells across, on a stem of two. */
const UPPER = block(-1, 1);
const STEM = block(0, 1);

/** What the placing of grand things needs to know of the castle being laid out. */
export interface GrandSite {
  building: Building;
  lattice: Lattice;
  walls: Walls;
  /** The cells rooms may stand on. */
  region: readonly number[];
  recipe: GrandRecipe;
  rng: Rng;
  /** How many of anything there is for each one placed, by symmetry. */
  copies: number;
  /** Whether a thing on these cells has a separate image by every motion, and lies in the part that is laid out. */
  mayHold: (cells: readonly number[]) => boolean;
  /** Cells next to the halls, on a floor, that must stay clear. */
  isKeptClear: (floor: number, cell: number) => boolean;
}

const range = (from: number, to: number) => Array.from({ length: Math.max(to - from + 1, 0) }, (_, i) => from + i);

/** Puts the great towers, the halls and the arches down, before the routes: they go round, along and under them. */
export function placeGrandThings(site: GrandSite): void {
  const { recipe, copies } = site;
  const towers = Math.max(recipe.greatTowers, recipe.scales >= 3 ? 1 : 0);
  for (let i = 0; i < Math.ceil(towers / copies); i++) placeTower(site);
  // A heist's castle of grand rooms has them on its ways, its great hall among them, and none of its own beside them.
  const halls = { usual: 0, large: 1, grand: recipe.criticalRoute ? 0 : 2 }[recipe.roomSizes];
  for (let i = 0; i < Math.ceil(halls / copies); i++) placeHall(site);
  for (let i = 0; i < Math.ceil(recipe.greatArches / copies); i++) placeArch(site);
}

const at = ({ lattice }: GrandSite, anchor: number, offsets: Offsets) => offsets.map(([a, b]) => lattice.at(lattice.a(anchor) + a, lattice.b(anchor) + b));

/** Whether nothing has these cells yet, and nothing carried over air is above them. */
const areClear = ({ building }: GrandSite, cells: readonly number[], floors: readonly number[]) => cells.every((cell) =>
  cell >= 0 && building.curtain[cell] === 0 && building.spanFrom[cell] === 0 && floors.every((floor) => building.isFree(floor, cell)));

const pick = <T>(rng: Rng, choices: readonly T[]): T => choices[Math.floor(rng() * choices.length)];

/** A great tower: apart from the others, and where the castle is low, so that it stands out from top to bottom. */
function placeTower(site: GrandSite) {
  const { building, lattice, walls, region, recipe, rng } = site;
  const isStacked = recipe.magic >= TOWERS_ON_TOWERS;
  const shapes = recipe.scales >= 3 ? [EIGHT_SIDED_TOWER]
    : isStacked ? [LARGE_SQUARE_TOWER, EIGHT_SIDED_TOWER]
      : [SQUARE_TOWER, LARGE_SQUARE_TOWER, CLOVER_TOWER, EIGHT_SIDED_TOWER];
  const inside = new Set(region);
  const hall = new Set(walls.hall);
  const floors = range(1, building.mainFloors);
  const to = building.mainFloors + 1 + Math.floor(rng() * recipe.towerRise);
  let best: { score: number; shape: TowerShape; anchor: number } | null = null;
  // The shape drawn first is taken if it fits at all, and then the others in turn.
  const first = Math.floor(rng() * shapes.length);
  for (const [i] of shapes.entries()) {
    const shape = shapes[(first + i) % shapes.length];
    for (const anchor of region) {
      const cells = at(site, anchor, shape.cells);
      if (!cells.every((cell) => inside.has(cell) && !building.channel[cell]) || !areClear(site, cells, floors)) continue;
      if (cells.some((cell) => floors.some((floor) => site.isKeptClear(floor, cell)))) continue;
      if (cells.some((cell) => lattice.neighbours[cell].some((n) => hall.has(n))) || !site.mayHold(cells)) continue;
      if (!at(site, anchor, shape.octagons).every((cell) => building.canBeOctagon(cell))) continue;
      const near = building.towers.reduce((sum, tower) => sum + Math.max(0, 8 - Math.min(...tower.cells.map((cell) =>
        Math.abs(lattice.a(cell) - lattice.a(anchor)) + Math.abs(lattice.b(cell) - lattice.b(anchor))))), 0);
      const mean = (of: (cell: number) => number) => cells.reduce((sum, cell) => sum + of(cell), 0) / cells.length;
      const score = 1.2 * mean((cell) => building.height[cell]) + 0.8 * mean((cell) => walls.depth[cell]) + 2 * near + 3 * rng();
      if (!best || score < best.score) best = { score, shape, anchor };
    }
    if (best) break;
  }
  if (!best) throw new NoSpace('no space for a great tower');
  const { shape, anchor } = best;
  const cells = at(site, anchor, shape.cells);
  for (const cell of at(site, anchor, shape.octagons)) building.addOctagon(cell);
  const [landing, one, other] = at(site, anchor, shape.climb);
  const climb = { landing, stairs: [one, other] as const };
  const stem = at(site, anchor, STEM);
  const turrets = at(site, anchor, shape.turrets).filter((cell) => !isStacked || !stem.includes(cell));
  building.addTower({ cells, from: 1, to, turrets, stem: null, climb });
  if (isStacked) building.addTower({ cells: at(site, anchor, UPPER), from: to + 2, to: to + 3, turrets: [], stem, climb });
}

/** The shapes of the largest halls: long ones, broad ones, a cross and an L. */
const HALLS: readonly Offsets[] = [
  ...[[3, 6], [6, 3], [3, 7], [7, 3], [4, 5], [5, 4], [3, 5], [5, 3]].map(([deep, wide]) => range(0, deep - 1).flatMap((a) => range(0, wide - 1).map((b) => [a, b] as const))),
  block(-2, 2).filter(([a, b]) => Math.abs(a) < 2 || Math.abs(b) < 1).filter(([a, b]) => Math.abs(b) < 2 || Math.abs(a) < 1),
  block(0, 4).filter(([a, b]) => a < 2 || b < 2),
];

/** A hall several floors high, with rooms over it if the castle goes on above. */
function placeHall(site: GrandSite) {
  const { building, lattice, region, recipe, rng } = site;
  const inside = new Set(region);
  const main = building.mainFloors;
  const most = Math.min(recipe.roomSizes === 'grand' ? 4 : 3, main - 1);
  const floorsHigh = Math.max(1, most - Math.floor(rng() * 2));
  for (const offsets of [pick(rng, HALLS), pick(rng, HALLS), HALLS[6], HALLS[7], block(-1, 1)]) {
    let best: { score: number; cells: number[]; floor: number } | null = null;
    for (const anchor of region) {
      for (const floor of range(1, Math.min(2, main - floorsHigh))) {
        const cells = at(site, anchor, offsets);
        const floors = range(floor, floor + floorsHigh - 1);
        if (!cells.every((cell) => inside.has(cell)) || !areClear(site, cells, floors) || !site.mayHold(cells)) continue;
        if (cells.some((cell) => floors.some((on) => site.isKeptClear(on, cell)))) continue;
        // Best where it is built up already, and there is something over it.
        const low = cells.filter((cell) => building.height[cell] < floor + floorsHigh).length;
        const besideCourt = cells.some((cell) => lattice.neighbours[cell].some((n) => building.height[n] === 0)) ? -2 : 0;
        const score = 0.5 * low + besideCourt + 2 * floor + 3 * rng();
        if (!best || score < best.score) best = { score, cells, floor };
      }
    }
    if (!best) continue;
    const { cells, floor } = best;
    building.buildUnder(cells, Math.min(main, floor + floorsHigh));
    const room = building.addRoom('greatHall', floor, cells, { floorsHigh });
    for (const cell of building.withImages([cells[0]])) building.unhung.add(building.owner[floor][cell]);
    building.unhung.add(room);
    return;
  }
  throw new NoSpace('no space for a great hall');
}

/** For an arch with its rooms from `low` up to `to`: the cells it can pass over, and those its ends can stand on. */
function archGround(site: GrandSite, low: number, to: number): { spans: Uint8Array; supports: Uint8Array } {
  const { building, lattice, region } = site;
  const [spans, supports] = [new Uint8Array(lattice.count), new Uint8Array(lattice.count)];
  for (const cell of region) {
    const height = building.height[cell];
    // There is at least a floor of air between the block and what it passes over.
    if (height <= low - 2 && areClear(site, [cell], range(Math.max(2, height + 1), to)) && range(2, to).every((floor) => !site.isKeptClear(floor, cell))) spans[cell] = 1;
    if (building.spanFrom[cell] === 0 && building.owner[1][cell] < 0 && range(1, low - 1).every((floor) => building.isFree(floor, cell))) supports[cell] = 1;
  }
  return { spans, supports };
}

/**
 * A block of rooms carried over open ground, or over the roof of something low, from one tall part of the castle to
 * another. Where there is nothing tall enough at one end, a support is built there from the ground up.
 */
function placeArch(site: GrandSite) {
  const { building, lattice, region, recipe, rng } = site;
  const isMagic = recipe.magic >= FREE_SPANS;
  const main = building.mainFloors;
  const from = 3 + Math.floor(rng() * Math.min(main - 2, 3));
  let best: { score: number; arch: DraftArch; supports: number[] } | null = null;
  for (const low of range(3, Math.min(main, 6))) {
    const to = Math.min(main, low + Math.floor(rng() * 3));
    const { spans, supports: holds } = archGround(site, low, to);
    const canSpan = (cell: number) => cell >= 0 && spans[cell] === 1;
    const canSupport = (cell: number) => cell >= 0 && holds[cell] === 1;
    for (const along of ['a', 'b'] as const) {
      const step = (cell: number, forward: number, aside: number) => along === 'a'
        ? lattice.at(lattice.a(cell) + forward, lattice.b(cell) + aside) : lattice.at(lattice.a(cell) + aside, lattice.b(cell) + forward);
      for (const corner of region) {
        if (!canSpan(corner)) continue;
        /** Whether a row across the block, so far along, is all of one sort. */
        const isRow = (i: number, width: number, may: (cell: number) => boolean) => {
          for (let j = 0; j < width; j++) if (!may(step(corner, i, j))) return false;
          return true;
        };
        for (const width of [2, 3, 4]) {
          if (!isRow(-1, width, canSupport)) continue;
          for (let length = 1; length <= LONGEST_ARCH; length++) {
            if (!isRow(length - 1, width, canSpan)) break;
            if (length < 2 || width * length < 6 || !isRow(length, width, canSupport)) continue;
            const across = range(0, width - 1);
            const supports = [-1, length].flatMap((i) => across.map((j) => step(corner, i, j)));
            const cells = across.flatMap((j) => range(0, length - 1).map((i) => step(corner, i, j)));
            if (!site.mayHold([...cells, ...supports])) continue;
            const missing = supports.reduce((sum, cell) => sum + Math.max(0, low - building.height[cell]), 0);
            const overCourt = cells.filter((cell) => building.height[cell] === 0).length / cells.length;
            const score = 1.5 * Math.abs(low - from) + 0.8 * missing - 1.1 * Math.min(length, isMagic ? 9 : 6) - 2 * overCourt - 0.4 * width + 4 * rng();
            if (best && score >= best.score) continue;
            const bays = isMagic ? 1 : Math.ceil(length / LONGEST_BAY);
            best = { score, supports, arch: { cells, from: low, to, along, length, width, bays, isMagic } };
          }
        }
      }
    }
  }
  if (!best) throw new NoSpace('no space for a great arch');
  building.buildSupport(best.supports, best.arch.to);
  building.addArch(best.arch);
}
