// Where the words *Leave* and *Go deeper* go on the plan: each as near as it can be to the end of its way, but over no pawn,
// not over the other, and beside the castle where the sheet has room, with a short line from it to the way. Plain numbers,
// in the picture's pixels.
export interface Box { readonly left: number; readonly right: number; readonly top: number; readonly foot: number }
type Spot = readonly [x: number, y: number];
/** Words to be put down: how large they are, and the end of the way that they are of. */
export interface ToPlace { readonly wide: number; readonly high: number; readonly end: Spot }
/** Where they are, and the line from them to their way. */
export interface Placed { readonly box: Box; readonly line: readonly [Spot, Spot] }

/** What it costs, in pixels of a longer line: to be over something, for the line to go through it, and to be over the castle. */
const COSTS = { over: 5000, through: 220, onCastle: 140, nearer: 3 } as const;
const [STEP, GAP] = [8, 5];
/** Two of them nearer than this read as one: both ways may begin by one door. */
const APART = 90;

const between = (a: Box, b: Box) => Math.hypot(Math.max(0, a.left - b.right, b.left - a.right), Math.max(0, a.top - b.foot, b.top - a.foot));
const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.foot && a.foot > b.top;
/** Whether a line goes through a box, by the parts of the line that are within each pair of its sides. */
export function goesThrough([[ax, ay], [bx, by]]: readonly [Spot, Spot], { left, right, top, foot }: Box): boolean {
  let [from, to] = [0, 1];
  for (const [a, d, low, high] of [[ax, bx - ax, left, right], [ay, by - ay, top, foot]] as const) {
    if (Math.abs(d) < 1e-9) { if (a < low || a > high) return false; continue; }
    const [one, other] = [(low - a) / d, (high - a) / d];
    [from, to] = [Math.max(from, Math.min(one, other)), Math.min(to, Math.max(one, other))];
  }
  return from < to;
}

export function placeLabels(all: readonly ToPlace[], sheet: Box, castle: Box, pawns: readonly Box[]): Placed[] {
  const placed: Placed[] = [];
  for (const { wide, high, end } of all) {
    let best: Placed | undefined;
    let least = Infinity;
    for (let left = sheet.left; left + wide <= sheet.right || left === sheet.left; left += STEP) {
      for (let top = sheet.top; top + high <= sheet.foot || top === sheet.top; top += STEP) {
        const box = { left, right: left + wide, top, foot: top + high };
        const clear = { left: left - GAP, right: box.right + GAP, top: top - GAP, foot: box.foot + GAP };
        const near: Spot = [Math.min(clear.right, Math.max(clear.left, end[0])), Math.min(clear.foot, Math.max(clear.top, end[1]))];
        const line = [near, end] as const;
        const cost = Math.hypot(near[0] - end[0], near[1] - end[1]) + (overlaps(box, castle) ? COSTS.onCastle : 0)
          + [...pawns, ...placed.map((one) => one.box)].reduce((sum, other) => sum + (overlaps(clear, other) ? COSTS.over : goesThrough(line, other) ? COSTS.through : 0), 0)
          + placed.reduce((sum, one) => sum + (goesThrough(one.line, clear) ? COSTS.through : 0) + Math.max(0, APART - between(box, one.box)) * COSTS.nearer, 0);
        if (cost < least) [best, least] = [{ box, line }, cost];
      }
    }
    placed.push(best!);
  }
  return placed;
}
