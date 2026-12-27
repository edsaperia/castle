// The secret passage (docs/UNDERGROUND.md): from a cellar's wall, straight out under the curtain wall, to where the land
// lets it come up. Its line is the plan's (`wayUnder`); how deep it runs and where it ends are worked out here, on the
// land as it is laid. It is low and narrow, of rough stone, and dark.
import type { FloorPlan, WayUnder } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { metres } from '../scale';
import type { Covered } from './garden';
import { FLOOR, HALF_WALL } from './measures';
import type { MeshMaker, Place } from './meshData';
import { fallenStone, growTuft } from './ruins';

/** Laid of the same rough slabs as the castle's paving: a stone that nothing else here is made of would take half a second to paint. */
const STONE = 'Flagstone floor';
/** Its walls' inner faces, and its crown over its floor: 1.3 m wide, and 2 m high in the middle. */
const HALF_WIDTH = 0.32;
const CROWN = 1;
/** Its outline over its floor, from its right foot over the top to its left one, looking out. */
const OUTLINE: readonly (readonly [number, number])[] = [[HALF_WIDTH, 0], [HALF_WIDTH, 0.62], [0.23, 0.85], [0, CROWN], [-0.23, 0.85], [-HALF_WIDTH, 0.62], [-HALF_WIDTH, 0]];
/** As much earth and stone is over its crown at least. */
const COVER = 0.08;
/** Its steps. */
const TREAD = metres(0.5);
const RISER = metres(0.32);
/** It starts to go down this far from the cellar. */
const LEVEL_AT_FIRST = 0.75;
/** Its walls are drawn in lengths of this, each a little out of line with the last. */
const LENGTH = 0.6;
const ROUGH = 0.025;
/** The stone round its mouth: how wide, and how far it stands out of the ground. */
const KERB = { wide: 0.14, high: 0.05 };
/** How far the stone across its last step stands over the ground. */
const SILL = 0.02;
/** Half the width of the stone that shuts the light out round it. */
const CASING = 0.45;
/** It comes up this far past the wall at least, and no further than the second. */
const NEAREST = 2;
const FURTHEST = 24;
/** The land is looked at this far apart. */
const LOOK = 0.25;
/** Where nothing comes up, it ends this far from the cellar: 7 m. */
const FALLEN_AT = 3.5;
/** No deeper than this: 9 m. */
const DEEPEST = -4.5;
/** Ground that falls faster than this, in rise over run, is a hillside, and the mouth is a hole in it. */
const HILLSIDE = 0.16;

/** The ground past its mouth is no steeper than this, and it keeps this far from a tree's middle. */
const STEEPEST = 0.5;
const OFF_TREES = 0.75;
/** A tree further off than this hides nothing. */
const BY_TREES = 6;

/** The land where the passage goes, by place in plan. */
export interface PassageLand {
  heightAt(x: number, y: number): number;
  isWet(x: number, y: number): boolean;
  /** Whether it is a plot of a garden, or a path beside one. */
  isPlanted(x: number, y: number): boolean;
  /** Whether nobody has laid anything there: no road and no lawn. */
  isWild(x: number, y: number): boolean;
  trees: readonly Point[];
}

export interface SecretPassage {
  /** The middle of its foot in the cellar's wall, and the way it runs, level. */
  from: Point;
  out: Point;
  /** Its floor, tread by tread: each from where the last ended to `to`, at a height. */
  treads: { to: number; height: number }[];
  /** Where its roof ends, and where its steps come out on the ground. */
  roofed: number;
  end: number;
  /** What hides its mouth. */
  mouth: 'hillside' | 'hatch' | 'fallen';
  /** The ground beside its open steps, to its right and its left, at each of `rimAt`. */
  rimAt: number[];
  rim: [number, number][];
  /** How high the stone over the end of its roof is. */
  lip: number;
  /** The ground at its last step's end, and a kerb's width on: at the right, in the middle and at the left. */
  sill: number[][];
}

const placeOn = ({ from, out }: Pick<SecretPassage, 'from' | 'out'>, along: number, aside: number): Point =>
  // `aside` is to the right, looking out.
  [from[0] + out[0] * along + out[1] * aside, from[1] + out[1] * along - out[0] * aside];

/** What a mouth may have to do without, a little more at each try: trees are cut down for it, and there is less room before it. */
const TRIES = [{ isByTrees: false, onward: 1.5, dry: 0.9 }, { isByTrees: true, onward: 1.5, dry: 0.9 }, { isByTrees: true, onward: 0.5, dry: 0.5 }] as const;

/** Lays the passage under the land: null where the plan has none. Where it can come up nowhere, its roof has fallen in not far from the cellar. */
export function layPassage(plan: FloorPlan, all: PassageLand, chance: (name: string) => number): SecretPassage | null {
  const way = plan.underground?.wayUnder;
  if (!way) return null;
  // Of all the wood, only the trees near its line matter.
  const [[ax, ay], [bx, by]] = way.edge;
  const isNear = ([x, y]: Point) => {
    const [dx, dy] = [x - (ax + bx) / 2, y - (ay + by) / 2];
    const along = Math.min(way.clearAt + FURTHEST, Math.max(way.clearAt, dx * way.out[0] + dy * way.out[1]));
    return Math.hypot(dx - way.out[0] * along, dy - way.out[1] * along) < BY_TREES;
  };
  const land = { ...all, trees: all.trees.filter(isNear) };
  for (const one of TRIES) {
    const found = layOut(way, land, chance, one);
    if (found) return found;
  }
  const { edge: [p, q], out } = way;
  return { from: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], out, treads: [{ to: FALLEN_AT, height: -FLOOR }], roofed: FALLEN_AT, end: FALLEN_AT, mouth: 'fallen', rimAt: [], rim: [], lip: 0, sill: [] };
}

function layOut(way: WayUnder, land: PassageLand, chance: (name: string) => number, { isByTrees, onward: far, dry }: (typeof TRIES)[number]): SecretPassage | null {
  const { edge: [p, q], out, clearAt } = way;
  const line = { from: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as Point, out };
  const start = -FLOOR;
  const count = Math.ceil((clearAt + FURTHEST) / LOOK) + 1;
  const steps = Array.from({ length: count }, (_, i) => i * LOOK);
  /** The lowest ground across the passage at each place, for its roof to be under. */
  const ground = steps.map((s) => Math.min(...[-0.45, 0, 0.45].map((aside) => land.heightAt(...placeOn(line, s, aside)))));
  const slope = RISER / TREAD;
  // A tread can be a riser higher than the slope of them all, and one's head is under the roof still on the next.
  const need = CROWN + COVER + 2 * RISER;
  let best: { cost: number; end: number; low: number; roofed: number; isHillside: boolean } | undefined;
  for (let i = Math.ceil((clearAt + NEAREST) / LOOK); i < count - 4; i++) {
    const end = steps[i];
    const top = ground[i];
    // As deep as it has to be for the lowest ground over it, up to where its last steps begin.
    const floorAt = (s: number, low: number) => Math.max(low, top - slope * (end - s));
    let low = Math.min(start, top);
    let roofed = 0;
    for (let turn = 0; turn < 4; turn++) {
      roofed = 0;
      for (let k = i; k > 0; k--) if (ground[k] - floorAt(steps[k], low) >= need) { roofed = steps[k]; break; }
      const short = Math.min(0, ...steps.slice(0, Math.round(roofed / LOOK) + 1).map((s, k) => ground[k] - need - floorAt(s, low)));
      if (short > -1e-6) break;
      low += short;
    }
    // Down from the cellar's floor, and all of its open steps past the castle.
    const down = LEVEL_AT_FIRST + (start - low) / slope;
    const isUnder = steps.every((s, k) => s > roofed || ground[k] - Math.max(floorAt(s, low), s < down ? start - slope * Math.max(0, s - LEVEL_AT_FIRST) : -Infinity) >= need - 1e-6);
    if (low < DEEPEST || roofed < clearAt + 0.6 || roofed < down || !isUnder || end - roofed > 4.5) continue;
    // Its open steps are cut into the ground all the way.
    if (steps.some((s, k) => s > roofed && s < end && ground[k] < floorAt(s, low) + 0.02)) continue;
    const beside = (by: number) => [[0, 0], [by, 0], [-by, 0], [0, by], [0, -by]].map(([a, b]) => placeOn(line, end + a, b));
    if (beside(dry).some(([x, y]) => land.isWet(x, y))) continue;
    if ([roofed, (roofed + end) / 2, end, end + 1].some((s) => land.isPlanted(...placeOn(line, s, 0)))) continue;
    const [ax, ay] = placeOn(line, (roofed + end) / 2, 0);
    const nearTree = Math.min(...land.trees.map(([x, y]) => Math.hypot(x - ax, y - ay)), BY_TREES);
    // One can walk on from it: over no steep ground, and past no tree.
    const onward = Array.from({ length: Math.round(far / LOOK) + 1 }, (_, k) => placeOn(line, end + k * LOOK, 0));
    const heights = onward.map(([x, y]) => land.heightAt(x, y));
    if (heights.some((height, k) => k > 0 && Math.abs(height - heights[k - 1]) > STEEPEST * LOOK)) continue;
    if (!isByTrees && (land.trees.some(([x, y]) => onward.some(([ox, oy]) => Math.hypot(x - ox, y - oy) < OFF_TREES)) || nearTree < OFF_TREES + (end - roofed) / 2)) continue;
    const isHillside = (ground[i - 2] - ground[i + 4]) / (6 * LOOK) > HILLSIDE;
    // Out of a hillside, in the wild, by a tree, and not a long way off.
    const cost = (isHillside ? 0 : 3) + (beside(1.2).every(([x, y]) => land.isWild(x, y)) ? 0 : 2.5) + nearTree * 0.4 + (end - clearAt) * 0.12 + (end - roofed) * 0.6 + chance(`mouth ${i}`) * 0.8;
    if (!best || cost < best.cost) best = { cost, end, low, roofed, isHillside };
  }
  if (!best) return null;
  const { end, low, roofed, isHillside } = best;
  const top = land.heightAt(...placeOn(line, end, 0));
  // Back from the ground at its end, one riser down at each tread, and on from the cellar the same way.
  const climb: { to: number; height: number }[] = [];
  for (let k = 0; top - RISER * k > low + 1e-6; k++) climb.unshift({ to: end - TREAD * k, height: top - RISER * k });
  const treads = [{ to: LEVEL_AT_FIRST, height: start }];
  while (treads.at(-1)!.height > low + 1e-6) treads.push({ to: treads.at(-1)!.to + TREAD, height: Math.max(low, treads.at(-1)!.height - RISER) });
  const foot = climb.length ? climb[0].to - TREAD : end;
  treads[treads.length - 1].to = Math.max(foot, treads.at(-1)!.to);
  treads.push(...climb);
  const rimAt = Array.from({ length: Math.ceil((end - roofed) / 0.3) + 1 }, (_, i, all = Math.ceil((end - roofed) / 0.3)) => roofed + ((end - roofed) * i) / all);
  const rim = rimAt.map((s): [number, number] => [land.heightAt(...placeOn(line, s, HALF_WIDTH + KERB.wide)), land.heightAt(...placeOn(line, s, -HALF_WIDTH - KERB.wide))]);
  const across = (s: number) => [HALF_WIDTH + KERB.wide, 0, -HALF_WIDTH - KERB.wide].map((aside) => land.heightAt(...placeOn(line, s, aside)));
  const lip = Math.max(...across(roofed - KERB.wide), ...across(roofed)) + KERB.high;
  return { ...line, treads, roofed, end, mouth: isHillside ? 'hillside' : 'hatch', rimAt, rim, lip, sill: [across(end), across(end + KERB.wide)] };
}

/** How high its floor is at a distance from the cellar's wall. */
export const floorOf = ({ treads }: SecretPassage, along: number): number => (treads.find(({ to }) => along < to - 1e-9) ?? treads.at(-1)!).height;

/** The hole in the land over its open steps, under the stone round it. */
export function passagePits(passage: SecretPassage): Point[][] {
  if (passage.mouth === 'fallen') return [];
  const wide = HALF_WIDTH + KERB.wide / 2;
  const at = (along: number, aside: number) => placeOn(passage, along, aside);
  const [first, last] = [passage.roofed - KERB.wide / 2, passage.end + KERB.wide / 2];
  return [[at(first, wide), at(last, wide), at(last, -wide), at(first, -wide)]];
}

/** A lawn is left unmown this far round its mouth, and thins out over as much again. */
const UNMOWN = 1.6;

/** How much of a lawn is left at a place, from 0 to 1: none round the mouth, where the grass and the brambles hide it. */
export function lawnLeft({ from, out, roofed, end, mouth }: SecretPassage, x: number, y: number): number {
  if (mouth === 'fallen') return 1;
  const [dx, dy] = [x - from[0], y - from[1]];
  const along = Math.min(end, Math.max(roofed, dx * out[0] + dy * out[1]));
  return Math.min(1, Math.max(0, Math.hypot(dx - out[0] * along, dy - out[1] * along) / UNMOWN - 1));
}

/** Whether a tree would stand in its way out, or in the ground over it. */
export function isFelledFor({ from, out, roofed, end }: SecretPassage, x: number, y: number): boolean {
  const [dx, dy] = [x - from[0], y - from[1]];
  const along = Math.min(end + 1.5, Math.max(roofed - 0.4, dx * out[0] + dy * out[1]));
  return Math.hypot(dx - out[0] * along, dy - out[1] * along) < OFF_TREES + 0.1;
}

/** The ground that its open steps and the stone round them take up, where no grass grows. */
export const passageCover = (passage: SecretPassage | null): Covered[] =>
  (!passage || passage.mouth === 'fallen' ? [] : [{ from: placeOn(passage, passage.roofed, 0), to: placeOn(passage, passage.end - 0.1, 0), radius: HALF_WIDTH + KERB.wide }]);

/** The sky's light at a place in it: least far in, and more on the open steps. Undefined for what is not in it. */
export function passageLight(passage: SecretPassage, x: number, y: number, z: number): number | undefined {
  const [dx, dy] = [x - passage.from[0], y - passage.from[1]];
  const [along, aside] = [dx * passage.out[0] + dy * passage.out[1], dx * passage.out[1] - dy * passage.out[0]];
  if (along < -0.1 || along > passage.end + 0.6 || Math.abs(aside) > 1.2) return undefined;
  if (passage.mouth === 'fallen') return 0.02;
  if (along <= passage.roofed) return 0.5 * Math.exp((along - passage.roofed) / 0.9);
  // Deep between its walls there is less of the sky.
  const share = (along - passage.roofed) / (passage.end - passage.roofed);
  const rim = passage.rim[Math.min(passage.rim.length - 1, Math.round(share * (passage.rim.length - 1)))];
  const deep = Math.max(0, Math.min(...rim) - z);
  return Math.max(0.35, 0.87 - deep * 0.5);
}

export function buildPassage(maker: MeshMaker, passage: SecretPassage, chance: (name: string) => number) {
  const { roofed, end, treads, rimAt, rim, lip, sill, mouth } = passage;
  const at = (along: number, aside: number, z: number): Place => [...placeOn(passage, along, aside), z];
  // The floor: worn slabs, with a face to each step.
  let from = 0;
  treads.forEach(({ to, height }, i) => {
    maker.face('Flagstone floor', [at(from, HALF_WIDTH + 0.04, height), at(to, HALF_WIDTH + 0.04, height), at(to, -HALF_WIDTH - 0.04, height), at(from, -HALF_WIDTH - 0.04, height)]);
    const next = treads[i + 1]?.height;
    if (next !== undefined && Math.abs(next - height) > 1e-6) {
      const [low, high] = [Math.min(next, height), Math.max(next, height)];
      // It is seen from the lower side.
      const [a, b] = next > height ? [HALF_WIDTH + 0.04, -HALF_WIDTH - 0.04] : [-HALF_WIDTH - 0.04, HALF_WIDTH + 0.04];
      maker.face('Carved stone', [at(to, b, low), at(to, a, low), at(to, a, high), at(to, b, high)]);
    }
    from = to;
  });

  // Its walls and roof, in lengths. The roof follows the steps' slope, and never comes lower than the crown over them.
  const count = Math.max(2, Math.round(roofed / LENGTH));
  const ringAt = Array.from({ length: count + 1 }, (_, i) => (roofed * i) / count);
  const baseOf = (s: number) => Math.max(floorOf(passage, Math.max(0, s - 1e-6)), floorOf(passage, Math.min(end - 1e-6, s + 1e-6)));
  /** The highest floor within reach, so that nobody's head is ever over the roof between two rings. */
  const base = ringAt.map((s, i) => {
    const [a, b] = [ringAt[Math.max(0, i - 1)], i === count ? s + TREAD : ringAt[i + 1]];
    return Math.max(baseOf(s), ...treads.flatMap(({ to, height }, k) => ((treads[k - 1]?.to ?? 0) < b && to > a ? [height] : [])));
  });
  const lowest = ringAt.map((s, i) => Math.min(...[ringAt[Math.max(0, i - 1)], s, ringAt[Math.min(count, i + 1)]].map((one) => Math.min(floorOf(passage, Math.max(0, one - 1e-6)), floorOf(passage, Math.min(end - 1e-6, one + 1e-6))))));
  const rings = ringAt.map((s, i) => OUTLINE.map(([aside, up], k): Place => {
    const isEnd = i === 0 || i === count;
    // Out of line only outwards, for one to walk through it unhindered.
    const off = isEnd ? 0 : 1 + ROUGH * 2 * chance(`stone ${i} ${k}`);
    if (up === 0) return at(s, aside * (off || 1), lowest[i] - 0.05);
    return at(s, aside * (off || 1), base[i] + up * (off || 1));
  }));
  for (let i = 1; i < rings.length; i++) for (let k = 1; k < OUTLINE.length; k++) {
    const [a, b, c, d] = [rings[i - 1][k - 1], rings[i][k - 1], rings[i][k], rings[i - 1][k]];
    // Four corners a little out of one plane.
    maker.face(STONE, [b, a, d]);
    maker.face(STONE, [b, d, c]);
  }

  // A casing round it in the earth, which nobody sees: the ground throws no shadow, and the sun would shine in by the walls' feet.
  for (let i = 1; i < rings.length; i++) {
    const [s, t] = [ringAt[i - 1], ringAt[i]];
    const [high, next] = [base[i - 1], base[i]].map((z) => z + CROWN + COVER);
    const foot = Math.min(lowest[i - 1], lowest[i]) - 0.3;
    maker.face(STONE, [at(s, CASING, high), at(t, CASING, next), at(t, -CASING, next), at(s, -CASING, high)]);
    maker.face(STONE, [at(s, CASING, foot), at(t, CASING, foot), at(t, CASING, next), at(s, CASING, high)]);
    maker.face(STONE, [at(t, -CASING, foot), at(s, -CASING, foot), at(s, -CASING, high), at(t, -CASING, next)]);
  }

  // Closed round its two ends: against the back of the cellar's doorway, and under the edge of the ground.
  const close = (ring: readonly Place[], along: number, [low, high]: readonly [number, number], wide: number, isFacingOut: boolean) => {
    const put = (corners: Place[]) => maker.face(STONE, isFacingOut ? corners.reverse() : corners);
    const [right, left] = [at(along, wide, low), at(along, -wide, low)];
    const top = (k: number): Place => at(along, OUTLINE[k][0] * (wide / HALF_WIDTH), high);
    // Beside it, up to where the vault starts, and then over each piece of its outline.
    put([ring[0], right, [right[0], right[1], ring[1][2]], ring[1]]);
    put([left, ring[6], ring[5], [left[0], left[1], ring[5][2]]]);
    put([ring[1], [right[0], right[1], ring[1][2]], top(1)]);
    put([ring[5], top(5), [left[0], left[1], ring[5][2]]]);
    for (let k = 1; k < 5; k++) put([ring[k], top(k), top(k + 1), ring[k + 1]]);
  };
  close(rings[0], 0, [-FLOOR - 0.05, -0.25], 0.62, false);
  if (mouth === 'fallen') {
    // A heap of the roof's stones, to the top.
    for (let i = 0; i < 46; i++) {
      const own = (what: string) => chance(`fallen ${what} ${i}`);
      const up = own('up') * CROWN;
      const off = (own('aside') - 0.5) * 2 * (HALF_WIDTH - 0.08) * (up > 0.8 ? 0.5 : 1);
      fallenStone(maker, placeOn(passage, roofed - 0.12 - (1 - up / CROWN) * 0.9 * own('along'), off), -FLOOR + up - 0.12, 0.26 + 0.2 * own('size'), own('turn') * Math.PI, (own('tip') - 0.5) * 1.2);
    }
    const last = rings[count];
    maker.face(STONE, last);
    // The casing goes on past them, and is shut.
    const [far, top, foot] = [roofed + 0.6, -FLOOR + CROWN + 0.25, -FLOOR - 0.3];
    maker.face(STONE, [at(roofed, CASING, top), at(far, CASING, top), at(far, -CASING, top), at(roofed, -CASING, top)]);
    maker.face(STONE, [at(roofed, CASING, foot), at(far, CASING, foot), at(far, CASING, top), at(roofed, CASING, top)]);
    maker.face(STONE, [at(far, -CASING, foot), at(roofed, -CASING, foot), at(roofed, -CASING, top), at(far, -CASING, top)]);
    maker.face(STONE, [at(far, CASING, foot), at(far, -CASING, foot), at(far, -CASING, top), at(far, CASING, top)]);
    return;
  }
  close(rings[count], roofed, [lowest[count] - 0.05, lip], HALF_WIDTH + 0.001, true);

  // The open steps' walls, up to a kerb on the ground.
  for (const [k, side] of [[0, 1], [1, -1]] as const) {
    const [near, far] = [side * HALF_WIDTH, side * (HALF_WIDTH + KERB.wide)];
    for (let i = 1; i < rimAt.length; i++) {
      const [s, t] = [rimAt[i - 1], rimAt[i]];
      const [a, b] = [rim[i - 1][k] + KERB.high, rim[i][k] + KERB.high];
      const low = Math.min(floorOf(passage, s), floorOf(passage, t - 1e-6)) - 0.1;
      const turned = (corners: Place[]) => (side > 0 ? corners : corners.reverse());
      maker.face(STONE, turned([at(t, near, low), at(s, near, low), at(s, near, a), at(t, near, b)]));
      maker.face(STONE, turned([at(t, near, b), at(s, near, a), at(s, far, a), at(t, far, b)]));
      maker.face(STONE, turned([at(s, far, a - KERB.high - 0.12), at(t, far, b - KERB.high - 0.12), at(t, far, b), at(s, far, a)]));
    }
  }
  // Over the end of its roof.
  const back = roofed - KERB.wide;
  const wide = HALF_WIDTH + KERB.wide;
  const under = Math.min(...rim[0]) - 0.2;
  maker.face(STONE, [at(roofed, wide, lip), at(roofed, -wide, lip), at(back, -wide, lip), at(back, wide, lip)]);
  maker.face(STONE, [at(back, wide, under), at(back, -wide, under), at(back, -wide, lip), at(back, wide, lip)].reverse());
  for (const side of [1, -1]) {
    const turned = (corners: Place[]) => (side > 0 ? corners : corners.reverse());
    maker.face(STONE, turned([at(back, side * wide, under), at(roofed, side * wide, under), at(roofed, side * wide, lip), at(back, side * wide, lip)]));
    maker.face(STONE, turned([at(roofed, side * wide, under), at(roofed, side * HALF_WIDTH, under), at(roofed, side * HALF_WIDTH, lip), at(roofed, side * wide, lip)]));
  }

  // A sill across the last step, hardly over the ground, which slopes there: and the kerbs' ends stand on it.
  const asides = [wide, 0, -wide];
  const near = sill[0].map((z) => Math.max(z, treads.at(-1)!.height) + SILL);
  const far = sill[1].map((z) => z + SILL);
  const deep = Math.min(...near, ...far) - 0.25;
  const past = end + KERB.wide;
  for (const k of [1, 2]) {
    const [a, b] = [asides[k - 1], asides[k]];
    maker.face(STONE, [at(end, b, near[k]), at(end, a, near[k - 1]), at(past, a, far[k - 1])]);
    maker.face(STONE, [at(end, b, near[k]), at(past, a, far[k - 1]), at(past, b, far[k])]);
    maker.face(STONE, [at(end, a, deep), at(end, b, deep), at(end, b, near[k]), at(end, a, near[k - 1])].reverse());
    maker.face(STONE, [at(past, a, deep), at(past, b, deep), at(past, b, far[k]), at(past, a, far[k - 1])]);
  }
  for (const [k, side] of [[0, 1], [1, -1]] as const) {
    const turned = (corners: Place[]) => (side > 0 ? corners : corners.reverse());
    const top = rim.at(-1)![k] + KERB.high;
    maker.face(STONE, turned([at(end, side * wide, deep), at(past, side * wide, deep), at(past, side * wide, far[k * 2]), at(end, side * wide, near[k * 2])]));
    maker.face(STONE, turned([at(end, side * wide, deep), at(end, side * HALF_WIDTH, deep), at(end, side * HALF_WIDTH, top), at(end, side * wide, top)]));
  }

  hide(maker, passage, chance, mouth);
}

/** What stands round its mouth, so that nobody sees it who does not know of it: old stones, brambles and long grass. */
function hide(maker: MeshMaker, passage: SecretPassage, chance: (name: string) => number, mouth: SecretPassage['mouth']) {
  const { roofed, end, rim, rimAt } = passage;
  const groundAt = (along: number, side: 0 | 1) => {
    const share = Math.min(1, Math.max(0, (along - roofed) / (end - roofed))) * (rimAt.length - 1);
    const [low, high] = [Math.floor(share), Math.ceil(share)];
    return rim[low][side] + (rim[high][side] - rim[low][side]) * (share - low);
  };
  for (let i = 0; i < 14; i++) {
    const own = (what: string) => chance(`by the mouth ${what} ${i}`);
    const side = i % 2 as 0 | 1;
    const along = roofed - 0.7 + (end - roofed + 0.6) * own('along');
    const out = HALF_WIDTH + KERB.wide + 0.12 + 0.5 * own('out');
    const place = placeOn(passage, along, side === 0 ? out : -out);
    const z = groundAt(along, side);
    if (mouth === 'hillside' ? own('kind') < 0.45 : own('kind') < 0.2) fallenStone(maker, place, z - 0.08, 0.3 + 0.35 * own('size'), own('turn') * Math.PI, (own('tip') - 0.5) * 0.7);
    else growTuft(maker, own('plant') < 0.6 ? 'shrub' : 'grass', [...place, z - 0.04], 0.35 + 0.4 * own('size'), own('roll'));
  }
}

/** Where someone stands who has come in by it, or is about to leave: in the cellar, before its doorway. */
export const insideOf = ({ from, out }: Pick<SecretPassage, 'from' | 'out'>): Point => [from[0] - out[0] * (HALF_WALL + 0.2), from[1] - out[1] * (HALF_WALL + 0.2)];
