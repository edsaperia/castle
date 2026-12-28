// Vaults and timber ceilings, one cell at a time. The sketches' rib vault (src/architecture/vaults.ts) with far fewer
// triangles, and with one agreed arch over each edge: it depends only on the edge's length, so two cells that are open to
// each other always meet along it.
import { archHeight, archStops } from '../architecture/arches';
import { along, direction, distance, leftOf } from '../architecture/plan';
import { H, type Point } from '../grid/grid';
import { vaultHeights } from './measures';
import type { RibFoot } from './heads';
import type { MeshMaker, Place } from './meshData';

const RIB = { half: 0.045, deep: 0.075 };
/** A rib along an open edge: how far into each cell it goes, and how deep it is. */
const ALONG = { into: 0.072, deep: 0.12 };
/** The block under the foot of a rib beside an octagon: half as wide as this, and out to here, as `besideOctagon` has places. */
const FOOT = { half: 0.06, to: 0.4 };
/** What is there to be seen from behind lies this far over the web itself. */
const BACK = 0.004;

/** Whether p, q and r lie on one line. */
const inLine = (p: Point, q: Point, r: Point) => Math.abs((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) < 1e-6;

/**
 * Whether there is no wall under an edge of a cell: `true` or `false` for the whole of it, or each of its halves by itself.
 * An octagon has two cells beside such an edge, which meet in its middle.
 */
export type OpenEdge = boolean | readonly [boolean, boolean];

/** What is open round a cell, by the edges of its outline. `isSame` tells whether what is beyond a side is the same room. */
export function openEdges(outline: readonly Point[], sides: readonly { from: Point; beyond?: string }[], isSame: (beyond: string | undefined) => boolean): (edge: number) => OpenEdge {
  const all = outline.map((at, i): OpenEdge => {
    const to = outline[(i + 1) % outline.length];
    const first = sides.findIndex(({ from }) => distance(from, at) < 1e-6);
    const next = sides[(first + 1) % sides.length];
    const own = isSame(sides[first].beyond);
    return distance(next.from, to) < 1e-6 ? own : [own, isSame(next.beyond)];
  });
  return (edge) => all[edge];
}

export interface VaultCorner {
  at: Point;
  /** The height its ribs start at, over the vault's floor. */
  foot: number;
  /** The height of its rib, `k` of the way to the middle. */
  rib(k: number): number;
  /** How far of the way to the middle the rib lies level on its column's abacus before it rises (#303). */
  rim: number;
}

/** How far from a corner the column's abacus reaches there, for the vault to start at its rim (heads.ts); 0 where there is none. */
export type ReachAt = (corner: Point) => number;
const NO_REACH: ReachAt = () => 0;

/**
 * The corners of a cell's vault. Beside an octagon a cell has a side pushed in, whose ends lie on the way from its outer
 * corners to its middle: there the rib is the outer corner's own, taken up part of the way along. Over a column, the rib
 * lies level at the springing out to the rim of its abacus, `reachAt` the corner, and only rises from there, to the
 * same crown, so that the ribs start on the rim and not all in one point in the middle (#303).
 */
export function vaultCorners(outline: readonly Point[], centre: Point, floorsHigh: number, reachAt: ReachAt = NO_REACH): VaultCorner[] {
  const { springing, crown } = vaultHeights(floorsHigh);
  const ribFrom = (start: number) => (k: number) => (k <= start ? springing : springing + archHeight((k - start) / (1 - start), 1, 1) * (crown - springing));
  return outline.map((at, i) => {
    const outer = [outline[(i + outline.length - 1) % outline.length], outline[(i + 1) % outline.length]]
      .find((other) => inLine(other, at, centre) && distance(other, centre) > distance(at, centre));
    if (!outer) {
      const rim = Math.min(0.5, reachAt(at) / distance(at, centre));
      return { at, foot: springing, rib: ribFrom(rim), rim };
    }
    const rib = ribFrom(Math.min(0.5, reachAt(outer) / distance(outer, centre)));
    const start = 1 - distance(at, centre) / distance(outer, centre);
    return { at, foot: rib(start), rib: (k) => rib(start + (1 - start) * k), rim: 0 };
  });
}

/**
 * The feet of the ribs of a cell's vault over one of its corners (heads.ts): the rib from it to the middle, the arch
 * over each open edge from it, and the block under the rib beside an octagon, each with its underside and its top
 * where it starts. A place that is not a corner of the outline, as in the middle of an octagon's side, has none.
 */
export function ribFeetAt(outline: readonly Point[], centre: Point, floorsHigh: number, isOpen: (edge: number) => OpenEdge, at: Point): RibFoot[] {
  const i = outline.findIndex((p) => distance(p, at) < 1e-6);
  if (i < 0) return [];
  const { springing } = vaultHeights(floorsHigh);
  const corner = vaultCorners(outline, centre, floorsHigh)[i];
  // A rib that starts higher than the springing is another corner's, passing over this one.
  const feet: RibFoot[] = [{ under: corner.foot - RIB.deep, top: corner.foot, passes: corner.foot > springing + 1e-6 }];
  const n = outline.length;
  // The edge from this corner touches it with its first half, and the edge to it with its second.
  for (const [edge, half] of [[i, 0], [(i + n - 1) % n, 1]] as const) {
    const open = isOpen(edge);
    if (!(typeof open === 'boolean' ? open : open[half])) continue;
    const [p, q] = [outline[edge], outline[(edge + 1) % n]];
    feet.push({ under: inLine(p, q, centre) ? springing : springing - ALONG.deep, top: springing });
  }
  return feet;
}

/** The arch over an open edge, as both its cells have it: its height `k` of the way from either end to the middle. */
function agreedArch(length: number, floorsHigh: number): (k: number) => number {
  const { springing, edge } = vaultHeights(floorsHigh);
  const rise = Math.min(edge - springing, length * 1.2);
  const steepness = Math.max(1, rise / (length / 2));
  return (k) => springing + (archHeight(k, 1, steepness) / steepness) * rise;
}

/**
 * Where the webs meet an edge, and the arch over it if it is open, as a height at a share `u` of the way along it from
 * `a` to `b`: from each corner's foot to a top, level first over the column's abacus there, `from` and `to` in from
 * each end, where its foot is the springing (#303). Both cells beside it have the same line.
 */
function edgeLine(length: number, floorsHigh: number, footA: number, footB: number, from = 0, to = 0): (u: number) => number {
  const { springing, edge } = vaultHeights(floorsHigh);
  const foot = Math.max(footA, footB);
  const rise = Math.min(edge - foot, length * 1.2);
  const top = foot + rise;
  const [ra, rb] = [footA > springing + 1e-6 ? 0 : from, footB > springing + 1e-6 ? 0 : to];
  return (u) => {
    const s = u * length;
    const [own, rim, half] = s < length / 2 ? [footA, ra, length / 2] : [footB, rb, length / 2];
    const k = ((s < length / 2 ? s : length - s) - rim) / (half - rim);
    if (k <= 0) return own;
    const steep = Math.max(1, rise / half);
    return own + (archHeight(Math.min(1, k), 1, steep) / steep) * (top - own);
  };
}

/** The straight pieces that the arch along an octagon's side is drawn in, and those of a rib. */
const [ARCH_STOPS, RIB_STOPS] = [archStops(3), archStops(4)];
/** The shares of the way from the rim of a column's abacus to the middle where a rib that starts there is drawn through. */
const RIM_ROWS = archStops(3);

/** A curve as it is drawn, straight from each of some places to the next. */
function drawn(stops: readonly number[], curve: (k: number) => number): (k: number) => number {
  return (k) => {
    const i = Math.max(1, stops.findIndex((stop) => stop >= k - 1e-9));
    const [p, q] = [stops[i - 1], stops[i]];
    return curve(p) + ((curve(q) - curve(p)) * (k - p)) / (q - p);
  };
}

/** Where one line comes over another between 0 and 1, if it is under it at 0 and over it at 1. */
function crossing(one: (k: number) => number, other: (k: number) => number): number {
  let [low, high] = [0, 1];
  for (let i = 0; i < 30; i++) { const middle = (low + high) / 2; if (one(middle) < other(middle)) low = middle; else high = middle; }
  return low;
}

/** How far up its own rib a cell's side is pushed in beside an octagon: half the octagon's side, of the way to the middle. */
const PUSHED_IN = 0.5 / H;

/**
 * What crosses over one half of an octagon's side that is open to another cell: the octagon's arch, and the rib of the other
 * cell. From the octagon's corner the arch is the lower, and from the middle of the side the rib. A rib along the arch goes
 * only as far as that. Places are from 0 at the octagon's corner to 1 in the middle of its side.
 */
function besideOctagon(floorsHigh: number) {
  const { springing, crown } = vaultHeights(floorsHigh);
  const arch = drawn(ARCH_STOPS, agreedArch(1, floorsHigh));
  const ribFrom = drawn(RIB_STOPS, (k) => springing + archHeight(k, 1, 1) * (crown - springing));
  const rib = (k: number) => ribFrom((1 - k) * PUSHED_IN);
  /** Every place where either line bends, and where they cross. */
  const bends = [0, 1, ...ARCH_STOPS, ...RIB_STOPS.map((stop) => 1 - stop / PUSHED_IN), crossing(arch, rib)].filter((k) => k >= 0 && k <= 1).sort((a, b) => a - b).filter((k, i, all) => i === 0 || k - all[i - 1] > 1e-6);
  // Their undersides are level where the rib along the arch ends.
  const end = crossing((k) => arch(k) - ALONG.deep, (k) => rib(k) - RIB.deep);
  const along: { k: number; z: number }[] = [...ARCH_STOPS.filter((k) => k < end - 1e-6), end].map((k) => ({ k, z: arch(k) }));
  return { arch, rib, bends, along };
}

/**
 * How low a cell's vault hangs over a place in plan, ribs and all: what stands under it, such as an open door, has to be
 * lower. `isOpen` is as in `vault`. Places outside the cell are under nothing.
 */
export function vaultOver(outline: readonly Point[], centre: Point, floorsHigh: number, isOpen: (edge: number) => OpenEdge, reachAt: ReachAt = NO_REACH): (at: Point) => number {
  const { edge: edgeTop, springing } = vaultHeights(floorsHigh);
  const corners = vaultCorners(outline, centre, floorsHigh, reachAt);
  const [beside, deep] = [RIB.half + 0.01, RIB.deep + 0.01];
  const ribs = corners.map(({ at, rib }) => ({ at, rib, d: direction(at, centre), long: distance(at, centre) }));
  const webs = corners.flatMap((a, i) => {
    const b = corners[(i + 1) % corners.length];
    // A side that points straight at the middle has no web.
    if (inLine(a.at, b.at, centre)) return [];
    const open = isOpen(i);
    const [length, run] = [distance(a.at, b.at), direction(a.at, b.at)];
    const [into, foot] = [leftOf(run), Math.max(a.foot, b.foot)];
    const rise = Math.min(edgeTop - foot, length * 1.2);
    // As the vault has them: level over a column's abacus first, and arched alike in both cells.
    const [from, to] = [reachAt(a.at), reachAt(b.at)].map((reach) => Math.min(reach, length / 4));
    const line = edgeLine(length, floorsHigh, a.foot, b.foot, from, to);
    return [{
      a, b, length, run, into, middle: along(a.at, b.at, 1 / 2), depth: (centre[0] - a.at[0]) * into[0] + (centre[1] - a.at[1]) * into[1],
      top: foot + rise, steep: Math.max(1, rise / (length / 2)), arch: open === false ? undefined : foot > springing + 1e-6 ? edgeLine(length, floorsHigh, springing, springing, from, to) : line,
      line,
      isUnderArch: (share: number) => (typeof open === 'boolean' ? open : open[share < 0.5 ? 0 : 1]),
    }];
  });
  // Beside an octagon it has half of the rib along the octagon's arch.
  const { arch: halfArch, along: half } = besideOctagon(floorsHigh);
  const halves = corners.flatMap((a, i) => {
    const b = corners[(i + 1) % corners.length];
    if (!inLine(a.at, b.at, centre) || isOpen(i) === false) return [];
    const [outer, inner] = distance(a.at, centre) > distance(b.at, centre) ? [a.at, b.at] : [b.at, a.at];
    return [{ inner, way: direction(inner, outer), length: distance(inner, outer), into: leftOf(direction(a.at, b.at)) }];
  });
  return ([x, y]) => {
    let low = Infinity;
    for (const { at, rib, d, long } of ribs) {
      // Under a rib, and a little to either side. Its real shape is straight between a few places, and so a little lower than the curve.
      const [far, out] = [(x - at[0]) * d[0] + (y - at[1]) * d[1], Math.abs((x - at[0]) * d[1] - (y - at[1]) * d[0])];
      if (far >= 0 && far <= long && out < beside) low = Math.min(low, rib(far / long) - deep - 0.03);
    }
    for (const { inner, way, length, into } of halves) {
      const off = (x - inner[0]) * into[0] + (y - inner[1]) * into[1];
      const k = ((x - inner[0]) * way[0] + (y - inner[1]) * way[1]) / length;
      if (off >= 0 && off < ALONG.into + 0.01 && k >= 0 && k <= half.at(-1)!.k) low = Math.min(low, halfArch(k) - ALONG.deep - 0.01);
    }
    for (const { a, b, length, run, into, middle, depth, arch, isUnderArch, line } of webs) {
      const off = (x - a.at[0]) * into[0] + (y - a.at[1]) * into[1];
      const share = ((x - a.at[0]) * run[0] + (y - a.at[1]) * run[1]) / length;
      if (arch && isUnderArch(share) && off >= 0 && off < ALONG.into + 0.01 && share >= 0 && share <= 1) low = Math.min(low, arch(share) - ALONG.deep - 0.01);
      // Under the web: how far out from the middle of the vault, and how far to one side, as `vault` has it.
      const lambda = 1 - off / depth;
      if (lambda < 1e-6 || lambda > 1) continue;
      const [mx, my] = [(x - centre[0]) / lambda + centre[0] - middle[0], (y - centre[1]) / lambda + centre[1] - middle[1]];
      const side = ((mx * run[0] + my * run[1]) * 2) / length;
      if (Math.abs(side) > 1) continue;
      const [corner, course] = [side < 0 ? a : b, lambda * Math.abs(side)];
      const t = course > 1 - 1e-9 ? 0 : (1 - lambda) / (1 - course);
      const edge = line(corner === a ? (1 - course) / 2 : 1 - (1 - course) / 2);
      low = Math.min(low, edge * (1 - t) + corner.rib(1 - course) * t - 0.03);
    }
    return low;
  };
}

/**
 * Stone between a cell's rib and the arch over half a side of the octagon beside it, which is open to it. The octagon's
 * arch is at its lowest where the cell's side is pushed in, and at its highest at the cell's outer corner.
 */
function fillBesideOctagon(maker: MeshMaker, a: VaultCorner, b: VaultCorner, centre: Point, base: number, floorsHigh: number) {
  const [outer, inner] = distance(a.at, centre) > distance(b.at, centre) ? [a, b] : [b, a];
  const { arch, rib, bends, along: half } = besideOctagon(floorsHigh);
  const n = leftOf(direction(a.at, b.at));
  const at = (k: number, z: number, into = 0): Place => { const [x, y] = along(inner.at, outer.at, k); return [x + n[0] * into, y + n[1] * into, base + z]; };
  bends.slice(1).forEach((q, i) => {
    const p = bends[i];
    // Seen from this cell where the rib is the higher, and from the octagon where the arch is.
    const sheet = [at(p, arch(p)), at(q, arch(q)), at(q, rib(q)), at(p, rib(p))];
    maker.face('Carved stone', sheet);
    maker.face('Carved stone', [...sheet].reverse());
    // From the octagon one can see over the rib.
    const back = [at(p, rib(p)), at(q, rib(q)), at(q, rib(q), -RIB.half), at(p, rib(p), -RIB.half)];
    maker.face('Carved stone', inner === a ? back.reverse() : back);
  });
  // A solid block under the foot of the rib, or its first bit and the web's would come out of the wall beside it like splinters.
  const { springing } = vaultHeights(floorsHigh);
  const under = (k: number) => springing + ((rib(FOOT.to) - RIB.deep - springing) * (1 - k)) / (1 - FOOT.to);
  const foot = [FOOT.to, ...bends.filter((k) => k > FOOT.to + 1e-6)];
  foot.slice(1).forEach((q, i) => {
    const p = foot[i];
    for (const side of [1, -1]) {
      const cheek = [at(p, under(p), side * FOOT.half), at(q, under(q), side * FOOT.half), at(q, rib(q), side * FOOT.half), at(p, rib(p), side * FOOT.half)];
      maker.face('Carved stone', (inner === a) === (side > 0) ? cheek.reverse() : cheek);
    }
  });
  const sole = [at(FOOT.to, under(FOOT.to), -FOOT.half), at(1, under(1), -FOOT.half), at(1, under(1), FOOT.half), at(FOOT.to, under(FOOT.to), FOOT.half)];
  maker.face('Carved stone', inner === a ? sole.reverse() : sole);
  const line = half.map(({ k, z }) => ({ at: along(inner.at, outer.at, k), z: base + z }));
  ribAlong(maker, inner === a ? line : line.reverse(), n, { freeEnd: inner === a ? 'end' : 'start', isSeenOver: true });
}

/**
 * Half of a rib along an open edge, the half that is in the cell on its left: its underside and the side that the cell
 * sees. A free end is closed. Its back is closed too where the cell's web is higher and one can see over the rib.
 */
function ribAlong(maker: MeshMaker, line: readonly { at: Point; z: number }[], n: Point, { freeEnd, isSeenOver = false }: { freeEnd?: 'start' | 'end' | 'both'; isSeenOver?: boolean } = {}) {
  const on = ({ at: [x, y], z }: { at: Point; z: number }, into: number, down: number): Place => [x + n[0] * into, y + n[1] * into, z - down];
  const { into, deep } = ALONG;
  line.slice(1).forEach((q, j) => {
    const p = line[j];
    maker.face('Carved stone', [on(p, 0, deep), on(p, into, deep), on(q, into, deep), on(q, 0, deep)]);
    maker.face('Carved stone', [on(q, into, deep), on(p, into, deep), on(p, into, 0), on(q, into, 0)]);
    if (isSeenOver) maker.face('Carved stone', [on(q, 0, 0), on(q, into, 0), on(p, into, 0), on(p, 0, 0)]);
  });
  if (freeEnd === undefined) return;
  for (const which of freeEnd === 'both' ? ['start', 'end'] as const : [freeEnd]) {
    const last = which === 'end' ? line.at(-1)! : line[0];
    const end = [on(last, 0, deep), on(last, 0, 0), on(last, into, 0), on(last, into, deep)];
    maker.face('Carved stone', which === 'end' ? end.reverse() : end);
  }
}

/**
 * A vault over a cell, its floor at `base`. `isOpen` says which edges have no wall under them: those get a rib along
 * them, half in each cell. Over a column, `reachAt` its corner, the ribs and the arches start on the rim of its abacus.
 */
export function vault(maker: MeshMaker, outline: readonly Point[], centre: Point, base: number, floorsHigh: number, isOpen: (edge: number) => OpenEdge, reachAt: ReachAt = NO_REACH) {
  const { crown } = vaultHeights(floorsHigh);
  const corners = vaultCorners(outline, centre, floorsHigh, reachAt);
  const isSmall = outline.length > 5;
  const stops = isSmall ? ARCH_STOPS : archStops(4);
  const rows = isSmall ? [0, 0.5, 1] : [0, 1 / 3, 2 / 3, 1];
  // Where a rib starts on the rim of a column's abacus, the webs on either side of it go along it through its own few
  // places, at the same shares of the way from its rim to the middle however far out the rim is, for none of them to
  // stand clear of it where it springs steeply from the rim. A row of such a web is at one share on each rib beside it.
  // Not beside an octagon, whose webs are as #82 has them.
  const isPushedIn = (i: number) => [i + corners.length - 1, i + 1].some((k) => inLine(corners[k % corners.length].at, corners[(k + 1) % corners.length].at, centre));
  /** Whether the web from corner `i` to the next goes along its ribs through their own places. */
  const hasRim = (i: number) => (corners[i % corners.length].rim > 0 || corners[(i + 1) % corners.length].rim > 0) && !isPushedIn(i % corners.length);
  const onRib = (corner: VaultCorner, share: number) => corner.rim + (1 - corner.rim) * share;
  // Beside an octagon a web keeps its plain rows, with one on the rim of each column's abacus. Where it shares a rib
  // with a web that goes along the ribs, both go along that rib through the same places: each has the other's there.
  const n = corners.length;
  const isSheet = (j: number) => !inLine(corners[j % n].at, corners[(j + 1) % n].at, centre);
  const plainBase = (j: number) => [...rows, ...[corners[j % n], corners[(j + 1) % n]].filter(({ rim }) => rim > 0).map(({ rim }) => rim)];
  /** A corner with a rim between a web that goes along its rib and one beside an octagon. */
  const isBetween = (c: number) => corners[c % n].rim > 0 && [c + n - 1, c].some((j) => isSheet(j) && hasRim(j)) && [c + n - 1, c].some((j) => isSheet(j) && !hasRim(j));
  const shares = [...new Set([...RIM_ROWS, ...corners.flatMap((corner, c) => (isBetween(c) ? [c + n - 1, c].filter((j) => isSheet(j) && !hasRim(j)) : [])
    .flatMap((j) => plainBase(j).filter((k) => k > corner.rim + 1e-9 && k < 1).map((k) => (k - corner.rim) / (1 - corner.rim))))])].sort((p, q) => p - q);
  const plainRows = (j: number) => [...new Set([...plainBase(j), ...[j, j + 1].filter((c) => isBetween(c)).flatMap((c) => shares.map((share) => onRib(corners[c % n], share)))])].sort((p, q) => p - q);
  /** Where a corner's rib is drawn through: the rows of the webs on either side of it. */
  const ribStepsAt = (i: number) => {
    const own = corners[i];
    const [left, right] = [hasRim(i + corners.length - 1), hasRim(i)];
    if (!left && !right) return RIB_STOPS;
    const along = (isRim: boolean, edge: number) => (isRim ? shares.map((share) => onRib(own, share)) : plainRows(edge));
    return [...new Set([...along(left, i + corners.length - 1), ...along(right, i)].filter((k) => k >= own.rim))].sort((p, q) => p - q);
  };

  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length];
    // A side that points straight at the middle is all under one rib. It runs along half a side of the octagon beside it.
    if (inLine(a.at, b.at, centre)) {
      if (isOpen(i)) fillBesideOctagon(maker, a, b, centre, base, floorsHigh);
      return;
    }
    const length = distance(a.at, b.at);
    const middle = along(a.at, b.at, 1 / 2);
    // Level over a column's abacus at either end first, where its rib starts at the springing.
    const [from, to] = [reachAt(a.at), reachAt(b.at)].map((reach) => Math.min(reach, length / 4));
    const line0 = edgeLine(length, floorsHigh, a.foot, b.foot, from, to);
    const edgeAt = (corner: VaultCorner, k: number) => line0(corner === a ? k / 2 : 1 - k / 2);
    /** On the web: `mu` from the edge's middle (0) to a corner (1), and `lambda` from the vault's middle to the edge. */
    const web = (corner: VaultCorner, mu: number, lambda: number): Place => {
      const course = lambda * mu;
      const t = course > 1 - 1e-9 ? 0 : (1 - lambda) / (1 - course);
      return [
        centre[0] + lambda * (middle[0] - centre[0] + mu * (corner.at[0] - middle[0])),
        centre[1] + lambda * (middle[1] - centre[1] + mu * (corner.at[1] - middle[1])),
        base + edgeAt(corner, 1 - course) * (1 - t) + corner.rib(1 - course) * t,
      ];
    };
    // Along the edge from each end to the middle, through the same places as the arch over it, which starts on the rim of
    // a column's abacus there: level out to the rim, and then as the arch goes, for no crack to open between them.
    const { springing: spring } = vaultHeights(floorsHigh);
    // An open edge is gone along through the same places by both cells beside it, whatever their shapes, for the halves
    // of the arch over it to meet.
    const own = isOpen(i) === true ? ARCH_STOPS : stops;
    const fromRim = (corner: VaultCorner, rim: number) => (rim > 1e-6 && corner.foot <= spring + 1e-6 ? [0, ...own.map((k) => rim + (1 - rim) * k)] : [...own]);
    const [stopsA, stopsB] = [fromRim(a, from / (length / 2)), fromRim(b, to / (length / 2))];
    // Each row as a share of the way in from the edge (0) towards the middle along each rib: the plain rows, or the
    // ribs' own places where a rib here starts on a rim, the middle of the edge taking the mean of the two.
    const rowsIn: ((corner: VaultCorner, mu: number) => number)[] = hasRim(i)
      ? [() => 0, ...shares.map((share) => (corner: VaultCorner, mu: number) => mu * onRib(corner, share) + (1 - mu) * (onRib(a, share) + onRib(b, share)) / 2)]
      : plainRows(i).map((inward) => () => inward);
    const sheet = rowsIn.map((inward) => [
      ...stopsB.map((k) => web(b, 1 - k, 1 - inward(b, 1 - k))),
      ...stopsA.slice(0, -1).reverse().map((k) => web(a, 1 - k, 1 - inward(a, 1 - k))),
    ]);
    maker.sheetThrough('Carved stone', sheet);
    // From a pushed-in corner the web rises faster than the rib beside it, and so the first bit of it is seen from behind
    // by whoever stands in the octagon there.
    if (isPushedIn(i)) {
      for (const k of [0, sheet[0].length - 2]) {
        const lifted = [sheet[1][k + 1], sheet[0][k + 1], sheet[0][k]].map(([x, y, z]): Place => [x, y, z + BACK]);
        maker.face('Carved stone', lifted);
      }
    }
    const open = isOpen(i);
    if (open === false) return;
    const n = leftOf(direction(a.at, b.at));
    if (open !== true) {
      // Two cells meet in the middle of this side of an octagon, each with a rib of its own there.
      const { along: half } = besideOctagon(floorsHigh);
      const [first, second] = open;
      if (first) ribAlong(maker, half.map(({ k, z }) => ({ at: along(a.at, b.at, k / 2), z: base + z })), n, { freeEnd: 'end' });
      if (second) ribAlong(maker, half.map(({ k, z }) => ({ at: along(b.at, a.at, k / 2), z: base + z })).reverse(), n, { freeEnd: 'start' });
      return;
    }
    // The agreed arch over an open edge springs from the same height in both cells. Where this cell's web is higher,
    // stone fills the space between.
    const { springing } = vaultHeights(floorsHigh);
    const isRaised = Math.max(a.foot, b.foot) > springing + 1e-6;
    // From the rim of the abacus at each end, where there is a column, to the middle; along the webs' own edge.
    // Where a corner is raised, both cells still agree: the arch springs from the springing at each end, and from the rim
    // of a column's abacus where there is one, whatever the webs beside it do.
    const arch = isRaised ? edgeLine(length, floorsHigh, springing, springing, from, to) : line0;
    const [ua, ub] = [from / length, 1 - to / length];
    const um = (ua + ub) / 2;
    const line = [...own.map((k) => ua + (um - ua) * k), ...own.slice(0, -1).reverse().map((k) => ub - (ub - um) * k)].map((u) => [u, arch(u)]);
    // Where the webs meet the edge, at the same places along it as the arch, for the stone between to fill it square.
    const webLine = line.map(([u]) => [u, line0(u)]);
    const on = ([k, z]: number[], into: number, down: number): Place => {
      const [x, y] = along(a.at, b.at, k);
      return [x + n[0] * into, y + n[1] * into, base + z - down];
    };
    line.slice(1).forEach((q, j) => {
      const p = line[j];
      if (isRaised) maker.face('Carved stone', [on(q, 0, 0), on(p, 0, 0), on(webLine[j], 0, 0), on(webLine[j + 1], 0, 0)]);
    });
    // Closed where it starts on a column's rim.
    const closed = ua > 1e-6 && ub < 1 - 1e-6 ? 'both' : ua > 1e-6 ? 'start' : ub < 1 - 1e-6 ? 'end' : undefined;
    ribAlong(maker, line.map(([k, z]) => ({ at: along(a.at, b.at, k), z: base + z })), n, { isSeenOver: isRaised, freeEnd: closed });
  });

  corners.forEach(({ at, rib, rim }, i) => {
    const d = direction(at, centre);
    const n = leftOf(d);
    const size = distance(at, centre);
    const on = (k: number, side: number, down: number): Place => [at[0] + d[0] * k * size + n[0] * side, at[1] + d[1] * k * size + n[1] * side, base + rib(k) - down];
    // From the rim of the column's abacus, if there is one.
    const steps = ribStepsAt(i);
    steps.slice(1).forEach((q, j) => {
      const p = steps[j];
      const { half, deep } = RIB;
      maker.face('Carved stone', [on(q, -half, deep), on(p, -half, deep), on(p, half, deep), on(q, half, deep)]);
      maker.face('Carved stone', [on(p, half, deep), on(q, half, deep), on(q, half, 0), on(p, half, 0)].reverse());
      maker.face('Carved stone', [on(q, -half, deep), on(p, -half, deep), on(p, -half, 0), on(q, -half, 0)].reverse());
    });
    // Closed where it starts on a column's rim.
    if (rim > 0) {
      const { half, deep } = RIB;
      maker.face('Carved stone', [on(rim, -half, 0), on(rim, half, 0), on(rim, half, deep), on(rim, -half, deep)]);
    }
  });
  // The boss, where the ribs meet.
  const ring = [0, 1, 2, 3, 4, 5].map((i): Place => [centre[0] + 0.12 * Math.cos((i * Math.PI) / 3), centre[1] + 0.12 * Math.sin((i * Math.PI) / 3), base + crown - RIB.deep]);
  const tip: Place = [...centre, base + crown - RIB.deep - 0.07];
  ring.forEach((p, i) => maker.face('Carved stone', [ring[(i + 1) % 6], p, tip]));
}

/** Boards on beams. The beams run along the plan's diagonal `way`, cut to the cell. */
export function timberCeiling(maker: MeshMaker, outline: readonly Point[], centre: Point, height: number, way: Point) {
  maker.level('Plank floor', centre, outline, height, true);
  const n = leftOf(way);
  for (const aside of [-0.43, 0.43]) {
    const on: Point = [centre[0] + n[0] * aside, centre[1] + n[1] * aside];
    const cuts = outline.flatMap((p, i) => {
      const q = outline[(i + 1) % outline.length];
      const [ex, ey] = [q[0] - p[0], q[1] - p[1]];
      const cross = way[0] * ey - way[1] * ex;
      if (Math.abs(cross) < 1e-9) return [];
      const s = ((p[0] - on[0]) * way[1] - (p[1] - on[1]) * way[0]) / cross;
      return s >= 0 && s < 1 ? [((p[0] - on[0]) * ey - (p[1] - on[1]) * ex) / cross] : [];
    }).sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const at = (s: number, side: number, z: number): Place => [on[0] + way[0] * s + n[0] * side, on[1] + way[1] * s + n[1] * side, z];
      const [a, b, half, low] = [cuts[i], cuts[i + 1], 0.06, height - 0.13];
      maker.face('Rough timber', [at(a, half, low), at(b, half, low), at(b, -half, low), at(a, -half, low)]);
      maker.face('Rough timber', [at(b, half, low), at(a, half, low), at(a, half, height), at(b, half, height)]);
      maker.face('Rough timber', [at(a, -half, low), at(b, -half, low), at(b, -half, height), at(a, -half, height)]);
    }
  }
}
