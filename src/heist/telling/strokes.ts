// The way of a scene as a hand draws it to explain (Ed, 2026-12-29: "right now it crosses itself and happens quickly and
// doesn't tell us much"): on the side view a stroke along each floor and a dotted line for each stair; on the page of a floor
// a few strokes from room to room, that never cross each other. Plain numbers, on the blueprint's sheet.
import type { Ways } from './telling';

/** A place on the blueprint's sheet, whose gate is at its foot. */
export type OnSheet = readonly [u: number, v: number];
export const onSheet = (x: number, y: number): OnSheet => [(x - y) * Math.SQRT1_2, (x + y) * Math.SQRT1_2];
/** A place on the side view: as far to the right as it is on the sheet, and how high its floor is. */
export type OnSide = readonly [u: number, high: number];
/** One stroke of the side view: along a floor, or dotted, where they go up or down, or through the air. */
export interface SideStroke { readonly from: OnSide; readonly to: OnSide; readonly isDotted: boolean }

/** How high a floor is over the ground, in grid units: 1 is the ground. */
export const heightOfFloor = (floor: number): number => (floor - 1) * 2;

/** Which floor each place of a way is on, a stair's steps being on none until they end. */
function runsOf(path: readonly number[], graph: Pick<Ways, 'x' | 'y' | 'floor'>): { floor: number; path: number[] }[] {
  const runs: { floor: number; path: number[] }[] = [];
  for (const node of path) {
    const last = runs.at(-1);
    if (last?.floor === graph.floor[node]) last.path.push(node);
    else runs.push({ floor: graph.floor[node], path: [node] });
  }
  return runs;
}

/** A floor that is only passed on a stair has no stroke of its own shorter than this, in grid units. */
const SHORT = 1.6;

/** The way from the side. */
export function fromTheSide(path: readonly number[], graph: Pick<Ways, 'x' | 'y' | 'floor'>): SideStroke[] {
  const u = (node: number) => onSheet(graph.x[node], graph.y[node])[0];
  const runs = runsOf(path, graph);
  const strokes: SideStroke[] = [];
  let at: OnSide | undefined;
  runs.forEach(({ floor, path: own }, i) => {
    const high = heightOfFloor(floor);
    const [first, last] = [u(own[0]), u(own.at(-1)!)];
    const isPassed = i > 0 && i < runs.length - 1 && Math.abs(last - first) < SHORT;
    if (isPassed) return;
    if (at) strokes.push({ from: at, to: [first, high], isDotted: true });
    if (Math.abs(last - first) > 1e-6) strokes.push({ from: [first, high], to: [last, high], isDotted: false });
    at = [last, high];
  });
  return strokes;
}

const far = ([a, b]: OnSheet, [c, d]: OnSheet) => Math.hypot(a - c, b - d);
/** How far a place is from a straight line between two others. */
export function offLine([x, y]: OnSheet, [ax, ay]: OnSheet, [bx, by]: OnSheet): number {
  const [dx, dy] = [bx - ax, by - ay];
  const k = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * k, y - ay - dy * k);
}
/** Only the places that a hand would go by: whatever is further than this from the straight line between them, in grid units; and no more than so many, over a long way the wide turns alone. */
const [STRAYS, FEW] = [1.1, 10];
export function simplified(line: readonly OnSheet[]): OnSheet[] {
  let strays = STRAYS;
  for (;; strays *= 1.25) { const few = within(line, strays); if (few.length <= FEW) return few; }
}
function within(line: readonly OnSheet[], strays: number): OnSheet[] {
  if (line.length < 3) return [...line];
  let [most, at] = [0, 0];
  for (let i = 1; i < line.length - 1; i++) { const off = offLine(line[i], line[0], line.at(-1)!); if (off > most) [most, at] = [off, i]; }
  return most <= strays ? [line[0], line.at(-1)!] : [...within(line.slice(0, at + 1), strays).slice(0, -1), ...within(line.slice(at), strays)];
}

/** Where two strokes cross, if they do, but for an end that they share. */
export function crossing([ax, ay]: OnSheet, [bx, by]: OnSheet, [cx, cy]: OnSheet, [dx, dy]: OnSheet): OnSheet | undefined {
  const [rx, ry, sx, sy] = [bx - ax, by - ay, dx - cx, dy - cy];
  const turn = rx * sy - ry * sx;
  if (Math.abs(turn) < 1e-9) return undefined;
  const [t, k] = [((cx - ax) * sy - (cy - ay) * sx) / turn, ((cx - ax) * ry - (cy - ay) * rx) / turn];
  return t >= 0 && t <= 1 && k >= 0 && k <= 1 ? [ax + rx * t, ay + ry * t] : undefined;
}
/** Without its loops: where it comes back to itself, what it did meanwhile is left out. */
export function withoutKnots(line: readonly OnSheet[]): OnSheet[] {
  const left = [...line];
  for (let i = 0; i < left.length - 1; i++) {
    // The last that crosses it: all between is one loop.
    for (let k = left.length - 2; k > i + 1; k--) {
      const at = crossing(left[i], left[i + 1], left[k], left[k + 1]);
      if (at) { left.splice(i + 1, k - i, at); break; }
    }
  }
  return left.filter((place, i) => i === 0 || far(place, left[i - 1]) > 1e-6);
}

/**
 * The way on the page of a floor: from where they come on to that floor for the last time before its end, or from where they
 * begin; `isWhole` where that is where they begin, and not off a stair.
 */
export function onThePage(path: readonly number[], graph: Pick<Ways, 'x' | 'y' | 'floor'>, floor: number): { readonly line: OnSheet[]; readonly isWhole: boolean } {
  const runs = runsOf(path, graph);
  const at = runs.map((run) => run.floor).lastIndexOf(floor);
  if (at < 0) return { line: [], isWhole: false };
  return { line: withoutKnots(simplified(runs[at].path.map((node) => onSheet(graph.x[node], graph.y[node])))), isWhole: at === 0 };
}

/** The first part of a line, `share` of its length. */
export function partOf(line: readonly OnSheet[], share: number): OnSheet[] {
  if (line.length < 2 || share >= 1) return [...line];
  const lengths = line.slice(1).map((to, i) => far(to, line[i]));
  let left = lengths.reduce((sum, one) => sum + one, 0) * Math.max(0, share);
  const part: OnSheet[] = [line[0]];
  for (let i = 0; i < lengths.length && left > 0; i++) {
    const k = lengths[i] ? Math.min(1, left / lengths[i]) : 1;
    part.push([line[i][0] + (line[i + 1][0] - line[i][0]) * k, line[i][1] + (line[i + 1][1] - line[i][1]) * k]);
    left -= lengths[i];
  }
  return part;
}
