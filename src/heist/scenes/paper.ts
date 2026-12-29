// Where things are on the sheet on the tavern's table (planView.ts): the side view of the castle on its left, or over all of
// it, and the page of one floor on its right, turned a little as a page lies. Plain numbers, in metres of the table from the
// middle of the sheet: x to the right, y up it.
import type { Pages } from '../../castle/pages';
import type { Point } from '../../grid/grid';
import type { Step } from '../telling/board';
import { heightOfFloor, type OnSheet } from '../telling/strokes';

export type TablePlace = readonly [x: number, y: number];
type Rect = { readonly left: number; readonly right: number; readonly low: number; readonly top: number };

/** The side view where there is a page beside it, and where there is none. */
const BESIDE: Rect = { left: -0.45, right: -0.02, low: -0.165, top: 0.285 };
const WHOLE: Rect = { left: -0.38, right: 0.38, low: -0.165, top: 0.285 };
/** And over an offer's buttons. */
const ASKED: Rect = { ...WHOLE, low: -0.07 };
/** The page: its middle, its size, and how it is turned. */
export const PAGE = (() => {
  const [wide, high] = [0.455, 0.47];
  return { at: [0.232, 0.055] as TablePlace, wide, high, turn: -0.02, corners: [[-wide / 2, -high / 2], [wide / 2, -high / 2], [wide / 2, high / 2], [-wide / 2, high / 2]] as readonly TablePlace[] };
})();
/** Clear of its edges, and more at its top, for its title. */
const MARGIN = { side: 0.022, foot: 0.022, top: 0.058 } as const;

/** How the side view is drawn: how many times steeper than it is, so that a floor has room for a pawn, and what it takes up, in grid units as drawn. */
export interface SideScale { readonly steep: number; readonly left: number; readonly right: number; readonly low: number; readonly top: number }
/** Over the roofs and to the sides there is sky, in grid units; no steeper than this. */
const [SKY, AIR, STEEPEST] = [3.4, 3.2, 3];

/** The lines of the castle's front, in grid units to the side and as steep as they are drawn, and the ground. */
export function sideLines({ side: { blocks, lowest, highest } }: Pick<Pages, 'side'>): { readonly lines: OnSheet[][]; /** Between two floors. */ readonly floors: OnSheet[][]; readonly ground: OnSheet[][]; readonly scale: SideScale } {
  const [left, right] = [Math.min(...blocks.map((one) => one.left)) - AIR, Math.max(...blocks.map((one) => one.right)) + AIR];
  const tall = heightOfFloor(highest + 1) - heightOfFloor(lowest) + SKY;
  const steep = Math.min(STEEPEST, Math.max(1, ((BESIDE.top - BESIDE.low) / tall) / ((BESIDE.right - BESIDE.left) / (right - left))));
  const [lines, floors]: [OnSheet[][], OnSheet[][]] = [[], []];
  /** Where one part of a floor goes on into the next, there is no wall. */
  const isWithin = (floor: number, at: number) => blocks.filter((one) => one.floor === floor && (Math.abs(one.left - at) < 1e-6 || Math.abs(one.right - at) < 1e-6)).length > 1;
  for (const { floor, left: from, right: to, isTop } of blocks) {
    const [low, top] = [heightOfFloor(floor) * steep, heightOfFloor(floor + 1) * steep];
    for (const at of [from, to]) if (!isWithin(floor, at)) lines.push([[at, low], [at, top]]);
    (floor === lowest ? lines : floors).push([[from, low], [to, low]]);
    if (!isTop) continue;
    // Battlements: up and down along the top.
    const [count, tooth] = [Math.max(1, Math.round((to - from) / 1.7)), 0.45 * steep];
    const step = (to - from) / (count * 2 + 1);
    for (let i = 0; i <= count * 2; i++) {
      const [a, b, y] = [from + step * i, from + step * (i + 1), i % 2 ? top : top + tooth];
      lines.push([[a, y], [b, y]]);
      if (i < count * 2) lines.push([[b, top], [b, top + tooth]]);
    }
  }
  const ground: OnSheet[][] = [[[left, 0], [right, 0]]];
  for (let u = left + 1; u < right; u += (right - left) / 16) ground.push([[u, 0], [u - 0.9, -0.75]]);
  return { lines, floors, ground, scale: { steep, left, right, low: heightOfFloor(lowest) * steep, top: (heightOfFloor(highest + 1) + SKY) * steep } };
}

/** The side view as it lies: `beside` from 0, over all of the sheet, to 1, with a page beside it. */
export interface SideLaid { readonly at: TablePlace; readonly scale: number; readonly from: readonly [number, number] }
export function layOut({ left, right, low, top }: SideScale, beside: number, isAsked = false): SideLaid {
  const whole = isAsked ? ASKED : WHOLE;
  const [a, b, c, d] = (['left', 'right', 'low', 'top'] as const).map((edge) => whole[edge] + (BESIDE[edge] - whole[edge]) * beside);
  const scale = Math.min((b - a) / (right - left), (d - c) / (top - low));
  return { at: [(a + b) / 2, c + ((d - c) - (top - low) * scale) * 0.3], scale, from: [(left + right) / 2, low] };
}
export const onSide = ({ at: [x, y], scale, from: [u, h] }: SideLaid, [pu, ph]: OnSheet): TablePlace => [x + (pu - u) * scale, y + (ph - h) * scale];

/** What of a floor is on its page: the middle of it, on the blueprint's sheet, and how many metres of the table a grid unit is. */
export interface PageSeen { readonly middle: OnSheet; readonly scale: number }
/** No less than so many grid units of it, 48 m, for the room to be known by what is about it; and so much round what is told. */
const [LEAST, ROUND] = [24, 3];
export function framed({ extent, rooms }: Pages, { page, line }: Step, steps: readonly Step[]): PageSeen {
  const [w, h] = [PAGE.wide - MARGIN.side * 2, PAGE.high - MARGIN.foot - MARGIN.top];
  const [wide, high] = [extent.right - extent.left, extent.top - extent.low];
  const all: PageSeen = { middle: [(extent.left + extent.right) / 2, (extent.low + extent.top) / 2], scale: Math.min(w / wide, h / high) };
  if (page?.floor === 'roofs' || page === undefined) return { ...all, scale: all.scale * 0.86 };
  // The way there, the room, and whatever is told of on that floor while the page lies there.
  const places: Point[] = [...[line, ...steps.map((one) => one.line)].flat().map(([u, v]): Point => [u, v]), ...(page.room !== undefined ? rooms.get(page.room)?.cells.flat() ?? [] : []),
    ...steps.flatMap(({ tokens, ring }) => [...tokens, ...(ring ? [ring] : [])]).filter(({ floor }) => floor === page.floor).map(({ at: [u, v] }): Point => [u, v])];
  if (!places.length) return all;
  const [us, vs] = [places.map(([u]) => u), places.map(([, v]) => v)];
  const [left, right, low, top] = [Math.min(...us) - ROUND, Math.max(...us) + ROUND, Math.min(...vs) - ROUND, Math.max(...vs) + ROUND];
  const scale = Math.max(all.scale, Math.min(w / Math.max(LEAST, right - left), h / Math.max(LEAST * (h / w), top - low)));
  // Not further to a side than the castle goes.
  const held = (middle: number, from: number, to: number, seen: number) => (to - from <= seen ? (from + to) / 2 : Math.min(to - seen / 2, Math.max(from + seen / 2, middle)));
  return { scale, middle: [held((left + right) / 2, extent.left, extent.right, w / scale), held((low + top) / 2, extent.low, extent.top, h / scale)] };
}

/** A place of the page, from its own middle, on the table; `turned` how much of its turn it has. */
export function besideThePage([x, y]: TablePlace, turned: number): TablePlace {
  const [s, c] = [Math.sin(PAGE.turn * turned), Math.cos(PAGE.turn * turned)];
  return [PAGE.at[0] + x * c - y * s, PAGE.at[1] + x * s + y * c];
}
/** And a place of the floor that is on it. */
export const onPage = ({ middle: [u, v], scale }: PageSeen, [pu, pv]: OnSheet, turned: number): TablePlace =>
  besideThePage([(pu - u) * scale, (pv - v) * scale + (MARGIN.foot - MARGIN.top) / 2], turned);
