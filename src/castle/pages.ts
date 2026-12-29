// A castle on paper, for the plan on the tavern's table (docs/heist/telling.md): a side view of it, as an architect draws one,
// for up and down; and a page for each floor, with the shape of every room and the great things that stand in it. Plain data,
// on the blueprint's sheet, whose front gate is at its foot (blueprint.ts): u to the right, v up it.
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { blueprintOf, upright, wallsOf, type Blueprint, type Line } from './blueprint';
import type { DressedCastle } from './dressCastle';
import { metres } from '../scale';
import { propsOf } from './features';
import { isBuilt, isRoom, Storeys } from './storeys';

/** A block of a floor as it is seen from the front, and whether there is anything on top of it. */
export interface Block { readonly floor: number; readonly left: number; readonly right: number; readonly isTop: boolean }
export interface SideView { readonly blocks: readonly Block[]; readonly lowest: number; readonly highest: number }
/** A thing in a room that is known again as one walks in: its four corners. */
export type Thing = readonly [Point, Point, Point, Point];
export interface RoomOnPage { readonly floor: number; /** Its cells, corner by corner. */ readonly cells: readonly (readonly Point[])[]; readonly middle: Point; readonly things: readonly Thing[] }

export interface Pages {
  readonly extent: Blueprint['extent'];
  readonly outline: readonly Line[];
  /** The walls of a floor's rooms, by its number: 1 is the ground, 0 the first below it. */
  readonly floors: ReadonlyMap<number, readonly Line[]>;
  readonly rooms: ReadonlyMap<string, RoomOnPage>;
  readonly side: SideView;
}

/** Nearer than this, in grid units, two pieces of a floor are one block from the front; and a sliver is none. */
const [GAP, SLIVER] = [0.6, 1.2];
/** What is so large, in square grid units, is a great thing in a room, and so many of them at the most are drawn. */
const [GREAT, MOST] = [0.32, 5];

/** The front of a castle, a floor at a time. */
export function sideOf(storeys: Storeys): SideView {
  const { lowest, highest } = storeys;
  const cells = [...storeys.cells.values()].map(({ id, sides }) => { const us = sides.map(({ from }) => upright(from)[0]); return { id, left: Math.min(...us), right: Math.max(...us) }; });
  const spans = new Map<number, [number, number][]>();
  for (let floor = lowest; floor <= highest; floor++) {
    // Below ground all else is earth: only its rooms.
    const own = cells.filter(({ id }) => { const filling = storeys.at(floor, id); return floor < 1 ? isRoom(filling) : isBuilt(filling); }).sort((a, b) => a.left - b.left);
    const merged: [number, number][] = [];
    for (const { left, right } of own) {
      const last = merged.at(-1);
      if (last && left - last[1] < GAP) last[1] = Math.max(last[1], right);
      else merged.push([left, right]);
    }
    spans.set(floor, merged.filter(([left, right]) => right - left > SLIVER));
  }
  const blocks = [...spans].flatMap(([floor, all]) => all.flatMap(([left, right]): Block[] => {
    // What the floor above leaves open has battlements, and what it stands on is a line between two floors.
    const above = (spans.get(floor + 1) ?? []).filter(([l, r]) => r > left && l < right);
    if (floor < 1 || !above.length) return [{ floor, left, right, isTop: floor >= 1 }];
    const cuts = [left, ...above.flatMap(([l, r]) => [Math.max(left, l), Math.min(right, r)]), right];
    return cuts.slice(1).flatMap((to, i): Block[] => (to - cuts[i] > 0.05 ? [{ floor, left: cuts[i], right: to, isTop: i % 2 === 0 }] : []));
  }));
  return { blocks, lowest, highest };
}

function thingsIn(dressed: DressedCastle): Map<string, Thing[]> {
  const found = new Map<string, { area: number; corners: Thing }[]>();
  for (const { props: { models, pieces } } of propsOf(dressed)) for (const { model, room, at: [x, y], facing, isLoose } of pieces) {
    const { kind, width, length = 0, furniture } = models[model];
    // The long tables of a great hall lie along their rows, by their middles.
    const isLong = kind === 'Trestle table';
    if (isLoose || (!isLong && (!furniture || width * furniture.depth < GREAT))) continue;
    // From its back, along the way it faces, and to both sides.
    const [fx, fy] = [Math.cos(facing), Math.sin(facing)];
    const corner = (out: number, side: number) => upright([x + fx * out - fy * side, y + fy * out + fx * side]);
    const [b, d, w] = isLong ? [-length / 2, length / 2, metres(0.7)] : [0, furniture!.depth, width / 2];
    found.set(room, [...found.get(room) ?? [], { area: (d - b) * w, corners: [corner(b, -w), corner(d, -w), corner(d, w), corner(b, w)] }]);
  }
  return new Map([...found].map(([room, all]) => [room, all.sort((a, b) => b.area - a.area).slice(0, MOST).map(({ corners }) => corners)]));
}

export function makePages(plan: FloorPlan, dressed?: DressedCastle): Pages {
  const storeys = dressed?.storeys ?? new Storeys(plan);
  const { extent, outline } = blueprintOf(plan);
  const things = dressed ? thingsIn(dressed) : new Map<string, Thing[]>();
  const rooms = new Map(storeys.plan.rooms.map(({ id, floor, cells }): [string, RoomOnPage] => {
    const own = cells.map((cell) => storeys.cells.get(cell)!);
    const middles = own.map(({ centre }) => upright(centre));
    const mean = [0, 1].map((k) => middles.reduce((sum, at) => sum + at[k], 0) / middles.length);
    // The cell nearest to its middle, for a room that goes round a corner.
    const middle = middles.reduce((best, at) => (Math.hypot(at[0] - mean[0], at[1] - mean[1]) < Math.hypot(best[0] - mean[0], best[1] - mean[1]) ? at : best));
    return [id, { floor, cells: own.map(({ sides }) => sides.map(({ from }) => upright(from))), middle, things: things.get(id) ?? [] }];
  }));
  const floors = new Map(Array.from({ length: storeys.highest - storeys.lowest + 1 }, (_, i) => [storeys.lowest + i, wallsOf(storeys, storeys.lowest + i)] as const));
  return { extent, outline, floors, rooms, side: sideOf(storeys) };
}

const made = new WeakMap<DressedCastle, Pages>();
/** The pages of a castle as it stands, made once. */
export function pagesOf(dressed: DressedCastle): Pages {
  const own = made.get(dressed) ?? makePages(dressed.plan, dressed);
  made.set(dressed, own);
  return own;
}
