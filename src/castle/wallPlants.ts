// What grows on the castle's outside walls (docs/WEATHERING.md), as plain data. A plant is grown along its wall as if that
// were unrolled, round corners and up from storey to storey, and leaves out windows and ways.
//
// Which way is north is known only once the castle stands on its land, which is made on another thread. So more plants are
// grown than are shown, and each says how shady a wall it needs (`showsAt`).
import { direction } from '../architecture/plan';
import type { Point } from '../grid/grid';
import { flowerBox, type FlowerTile } from '../materials/flowers';
import { climberBox, type ClimberTile } from '../materials/climbers';
import type { HousePlant } from '../materials/housePlants';
import { FLOOR, HALF_WALL, PIER } from './measures';
import { MeshMaker, type CastleMaterial, type MeshData, type Place } from './meshData';
import type { HungCloth } from './cloths';
import { wallKey, type OuterWall, type WallBox } from './outerWalls';
import { pointKey } from './storeys';

/** A stretch of one of the meshes' index. */
export interface Stretch { mesh: number; from: number; to: number }

/** Something on the walls that can be drawn or left out by itself. */
export interface WallPart {
  kind: 'ivy' | 'wisteria' | 'roses' | 'streaks' | `${HousePlant} of the house`;
  /** The way its wall faces, in plan. */
  out: Point;
  /** It is shown where the wall is this shady, from the first to the second: -1 is a wall that faces south, and 1 one that faces north. */
  shade: readonly [least: number, most: number];
  /** A ball round it: its middle and radius, in the drawing's coordinates. */
  ball: readonly [x: number, y: number, z: number, radius: number];
  parts: Stretch[];
}

/** All that is on the walls: one mesh for each material, and which part of it is whose. */
export interface OnWalls { meshes: MeshData[]; parts: WallPart[] }

/** Whether a part is shown, for the way to the north in the castle's own plan. */
export function showsAt({ out, shade: [least, most] }: Pick<WallPart, 'out' | 'shade'>, north: Point): boolean {
  const own = out[0] * north[0] + out[1] * north[1];
  return own >= least && own <= most;
}

/** Collects parts into one mesh for each material. */
export class PartMaker {
  private readonly made: { part: Omit<WallPart, 'ball' | 'parts'>; meshes: MeshData[] }[] = [];

  add(part: Omit<WallPart, 'ball' | 'parts'>, maker: MeshMaker) {
    const meshes = maker.finish();
    if (meshes.length > 0) this.made.push({ part, meshes });
  }

  finish(): OnWalls {
    const materials = [...new Set(this.made.flatMap(({ meshes }) => meshes.map(({ material }) => material)))];
    const joined = materials.map((material) => join(material, this.made.flatMap(({ meshes }) => meshes.filter((mesh) => mesh.material === material))));
    const reached = materials.map(() => 0);
    return {
      meshes: joined,
      parts: this.made.map(({ part, meshes }) => ({
        ...part, ball: ballRound(meshes),
        parts: meshes.map(({ material, index }) => {
          const mesh = materials.indexOf(material);
          const from = reached[mesh];
          return { mesh, from, to: (reached[mesh] += index.length) };
        }),
      })),
    };
  }
}

function join(material: CastleMaterial, meshes: readonly MeshData[]): MeshData {
  const corners = meshes.reduce((sum, { positions }) => sum + positions.length / 3, 0);
  const all: MeshData = {
    material, positions: new Float32Array(corners * 3), normals: new Int8Array(corners * 4), uvs: new Float32Array(corners * 2), light: new Uint8Array(corners * 4),
    index: new Uint32Array(meshes.reduce((sum, { index }) => sum + index.length, 0)),
  };
  let [first, at] = [0, 0];
  for (const { positions, normals, uvs, light, index } of meshes) {
    all.positions.set(positions, first * 3);
    all.normals.set(normals, first * 4);
    all.uvs.set(uvs, first * 2);
    all.light.set(light, first * 4);
    for (let i = 0; i < index.length; i++) all.index[at + i] = index[i] + first;
    first += positions.length / 3;
    at += index.length;
  }
  return all;
}

function ballRound(meshes: readonly MeshData[]): WallPart['ball'] {
  const [low, high] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const { positions } of meshes) positions.forEach((value, i) => { low[i % 3] = Math.min(low[i % 3], value); high[i % 3] = Math.max(high[i % 3], value); });
  const [x, y, z] = low.map((value, k) => (value + high[k]) / 2);
  return [x, y, z, Math.hypot(high[0] - x, high[1] - y, high[2] - z)];
}

/** One wall of a strip that is unrolled from a plant's foot: its ends are so far along the strip. */
export interface Piece { wall: OuterWall; start: number }

/** The walls to both sides of the middle of one, as far as `reach`, on the ground's storey. */
export function unrolled(middle: OuterWall, reach: number, from: ReadonlyMap<string, readonly OuterWall[]>, to: ReadonlyMap<string, readonly OuterWall[]>): Piece[] {
  const strip: Piece[] = [{ wall: middle, start: -middle.length / 2 }];
  const turnOf = ([ax, ay]: Point, [bx, by]: Point) => Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
  for (let last = strip[0]; last.start + last.wall.length < reach;) {
    // The open side is on the left, so the next wall round is the one that turns most to the left.
    const next = [...(from.get(pointKey(last.wall.to)) ?? [])].sort((a, b) => turnOf(last.wall.along, b.along) - turnOf(last.wall.along, a.along))[0];
    if (!next || strip.some(({ wall }) => wall === next)) break;
    strip.push(last = { wall: next, start: last.start + last.wall.length });
  }
  for (let first = strip[0]; first.start > -reach;) {
    const next = [...(to.get(pointKey(first.wall.from)) ?? [])].sort((a, b) => turnOf(b.along, first.wall.along) - turnOf(a.along, first.wall.along))[0];
    if (!next || strip.some(({ wall }) => wall === next)) break;
    strip.unshift(first = { wall: next, start: first.start - next.length });
  }
  return strip;
}

/** About how far apart clusters are, and how wide each is. */
const APART = 0.24;
const CLUSTER = { least: 0.42, more: 0.24 };
/** Plants start at least this far from each other. */
const PLANTS_APART = 5;
/** The share of walls on the ground where a plant might start, before the way it faces is asked. */
const TRIED = 0.3;
/** However large the castle, no more than this. About half of them are shown. */
const MOST = 14;
/** Leaves stand out from the wall by this much, and up to so much more. */
const PROUD = { least: 0.03, more: 0.06 };
/** Out past the ledge at the top of a wall. */
const OVER_LEDGE = 0.075;

export interface IvyOptions {
  walls: ReadonlyMap<string, OuterWall>;
  chance(name: string): number;
  /** Whether a plant may start before a wall: on the ground, and not in a way. */
  mayStart(wall: OuterWall): boolean;
  /** Whether what stood over a wall is a ruin. */
  isRuined(wall: OuterWall): boolean;
  /** Places on the walls to keep clear besides their holes, such as torches: where, and how far round. */
  clear: readonly { at: Place; radius: number }[];
  /** Whether leaves that reach so far round a place would lie over a banner. */
  isOverBanner(at: Place, reach: number): boolean;
}

/** Grows ivy, and gives the places it starts from. */
export function growIvy({ walls, chance, mayStart, isRuined, clear, isOverBanner }: IvyOptions, into: PartMaker): Point[] {
  const [from, to] = [new Map<string, OuterWall[]>(), new Map<string, OuterWall[]>()];
  const onGround = [...walls.values()].filter(({ floor }) => floor === 1);
  for (const wall of onGround) {
    from.set(pointKey(wall.from), [...(from.get(pointKey(wall.from)) ?? []), wall]);
    to.set(pointKey(wall.to), [...(to.get(pointKey(wall.to)) ?? []), wall]);
  }
  const started: Point[] = [];
  const tries = onGround.filter((wall) => wall.length > 0.9 && mayStart(wall))
    .map((wall) => ({ wall, roll: chance(`ivy ${wall.cell} ${wall.side}`) * (isRuined(wall) ? 0.35 : 1) }))
    .filter(({ roll }) => roll < TRIED).sort((a, b) => a.roll - b.roll);
  for (const { wall } of tries) {
    if (started.length >= MOST) break;
    const foot: Point = [(wall.from[0] + wall.to[0]) / 2, (wall.from[1] + wall.to[1]) / 2];
    if (started.some(([x, y]) => Math.hypot(x - foot[0], y - foot[1]) < PLANTS_APART)) continue;
    started.push(foot);
    const roll = (what: string) => chance(`ivy ${what} ${wall.cell} ${wall.side}`);
    const maker = new MeshMaker();
    growOne(maker, wall, unrolled(wall, 4, from, to), walls, roll, isRuined(wall), clear, isOverBanner);
    // On one that faces north nearly every plant is shown, and on one that faces south about one in five.
    into.add({ kind: 'ivy', out: wall.out, shade: [1.6 * roll('shade') - 1.15, Infinity] }, maker);
  }
  return started;
}

function growOne(maker: MeshMaker, first: OuterWall, strip: readonly Piece[], walls: ReadonlyMap<string, OuterWall>, roll: (what: string) => number, isRuined: boolean, clear: IvyOptions['clear'], isOverBanner: IvyOptions['isOverBanner']) {
  let top = 1;
  while (walls.has(wallKey(top + 1, first.cell, first.side))) top++;
  const highest = isRuined ? top * FLOOR + 0.6 : Math.min(top * FLOOR + 0.3, 2 + 6.5 * roll('high') ** 1.6);
  const wide = 1 + 1.7 * roll('wide');
  const lean = (roll('lean') - 0.5) * 0.35;
  const [a, b, c] = [roll('a'), roll('b'), roll('c')].map((value) => value * 2 * Math.PI);
  /** How thickly it grows at a place: most at its foot, and in tongues that thin as they rise. */
  const thickness = (s: number, z: number) => {
    const half = wide * (0.95 - 0.5 * (z / highest)) * (0.85 + 0.25 * Math.sin(z * 1.9 + a) + 0.12 * Math.sin(z * 4.7 + b));
    const reach = highest * (0.78 + 0.16 * Math.sin(s * 3.1 + b) + 0.1 * Math.sin(s * 7.3 + c));
    const [across, up] = [1 - Math.abs(s - lean * z) / half, 1 - z / reach];
    return across <= 0 || up <= 0 ? 0 : Math.min(1, across * 3.2) * Math.min(1, up * 3) * (1 - 0.3 * (z / highest));
  };
  let count = 0;
  const card = (at: Place, along: Point, out: Point, size: number, turn: number, tile: ClimberTile, tall = size) => {
    if (clear.some((one) => Math.hypot(one.at[0] - at[0], one.at[1] - at[1], one.at[2] - at[2]) < one.radius) || isOverBanner(at, size * 0.38)) return;
    const [u, v, w, h] = climberBox(tile);
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    // Seen from before the wall, `along` runs from right to left. The foot of a cluster hangs a little further out.
    const corner = (x: number, y: number): Place => {
      const [l, z] = [(x * size * cos - y * tall * sin) / 2, (x * size * sin + y * tall * cos) / 2];
      const lift = y < 0 ? 0.025 : 0;
      return [at[0] - along[0] * l + out[0] * lift, at[1] - along[1] * l + out[1] * lift, at[2] + z];
    };
    maker.picture('Climbers', [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], (k) => [[u, v], [u + w, v], [u + w, v + h], [u, v + h]][k] as [number, number]);
    count++;
  };
  const isClear = (holes: readonly WallBox[], along: number, z: number, half: number) => holes.every((hole) => along + half < hole.from || along - half > hole.to || z + half < hole.low || z - half > hole.high);

  strip.forEach(({ wall: ground, start }, k) => {
    for (let floor = 1; floor <= top + 1; floor++) {
      const wall = walls.get(wallKey(floor, ground.cell, ground.side));
      if (!wall || wall.low > (floor - 1) * FLOOR + 0.01) break;
      const [columns, rows] = [Math.max(1, Math.round(wall.length / APART)), Math.round(FLOOR / APART)];
      for (let i = 0; i < columns; i++) {
        for (let j = 0; j < rows; j++) {
          const own = `${k} ${floor} ${i} ${j}`;
          const along = ((i + 0.5 + (roll(`x ${own}`) - 0.5) * 0.9) / columns) * wall.length;
          const z = (floor - 1) * FLOOR + ((j + 0.5 + (roll(`z ${own}`) - 0.5) * 0.9) / rows) * FLOOR;
          const thick = thickness(start + along, z);
          if (thick < 0.05 || roll(`there ${own}`) > thick) continue;
          const size = CLUSTER.least + CLUSTER.more * roll(`size ${own}`);
          if (!isClear(wall.holes, along, z, size * 0.36) || z > wall.high - 0.12) continue;
          const out = HALF_WALL + PROUD.least + PROUD.more * roll(`out ${own}`);
          const at: Place = [wall.from[0] + wall.along[0] * along + wall.out[0] * out, wall.from[1] + wall.along[1] * along + wall.out[1] * out, z];
          card(at, wall.along, wall.out, size, (roll(`turn ${own}`) - 0.5) * 1.5, thick > 0.55 ? 'full' : roll(`tile ${own}`) < 0.6 ? 'loose' : 'trailing');
        }
        // Over the ledge at the top of the wall.
        const along = ((i + 0.5) / columns) * wall.length;
        if (wall.isTop && roll(`over ${k} ${i}`) < thickness(start + along, wall.high - 0.1) * 1.6) {
          const out = HALF_WALL + OVER_LEDGE;
          card([wall.from[0] + wall.along[0] * along + wall.out[0] * out, wall.from[1] + wall.along[1] * along + wall.out[1] * out, wall.high - 0.02], wall.along, wall.out, 0.42, (roll(`over turn ${k} ${i}`) - 0.5) * 0.8, 'loose');
        }
      }
      if (wall.isTop) break;
    }
    // Round the pier on a corner that stands out.
    const next = strip[k + 1];
    if (!next || ground.along[0] * next.wall.along[1] - ground.along[1] * next.wall.along[0] > -0.1) return;
    const end = start + ground.length;
    const out = direction([0, 0], [ground.out[0] + next.wall.out[0], ground.out[1] + next.wall.out[1]]);
    const along: Point = [out[1], -out[0]];
    for (let j = 0; ; j++) {
      const z = 0.12 + j * 0.2;
      const floor = Math.floor(z / FLOOR) + 1;
      const sides = [ground, next.wall].map((one) => walls.get(wallKey(floor, one.cell, one.side)));
      if (z > highest || sides.some((one) => !one || z > one.high - 0.2 || one.low > z)) break;
      if (roll(`corner ${k} ${j}`) > thickness(end, z) * 1.2) continue;
      const far = PIER + 0.035;
      card([ground.to[0] + out[0] * far, ground.to[1] + out[1] * far, z], along, out, 0.36, (roll(`corner turn ${k} ${j}`) - 0.5) * 1.2, 'full');
    }
  });
  // The old stems it all comes from.
  const size = 0.9;
  if (count > 0 && isClear(first.holes, first.length / 2, 0.5, 0.3)) {
    const out = HALF_WALL + 0.02;
    card([first.from[0] + first.along[0] * first.length / 2 + first.out[0] * out, first.from[1] + first.along[1] * first.length / 2 + first.out[1] * out, 0.55], first.along, first.out, size, 0, 'stems', 1.25);
  }
}

/** Wisteria: the most on a castle, how far its boughs reach each way, and how far apart plants are. */
const WISTERIA = { most: 6, least: 2, more: 2.2, apart: 7, fromIvy: 3.6 };
/** Its boughs run along a wall at one of these heights. Its flowers hang from them. */
const BOUGHS = [1.62, 1.95, 2.3];

export interface WisteriaOptions extends Omit<IvyOptions, 'isRuined'> {
  /** How likely it is on a wall, from 0 to 1. */
  likes(wall: OuterWall): number;
  ivy: readonly Point[];
}

/** Trains wisteria along walls that get the sun: up from the ground, then to both sides. Gives places all along its boughs. */
export function growWisteria({ walls, chance, mayStart, likes, clear, isOverBanner, ivy }: WisteriaOptions, into: PartMaker): Point[] {
  const [from, to] = [new Map<string, OuterWall[]>(), new Map<string, OuterWall[]>()];
  const onGround = [...walls.values()].filter(({ floor }) => floor === 1);
  for (const wall of onGround) {
    from.set(pointKey(wall.from), [...(from.get(pointKey(wall.from)) ?? []), wall]);
    to.set(pointKey(wall.to), [...(to.get(pointKey(wall.to)) ?? []), wall]);
  }
  const started: Point[] = [];
  const along: Point[] = [];
  const tries = onGround.filter((wall) => wall.length > 0.9 && mayStart(wall))
    .map((wall) => ({ wall, roll: chance(`wisteria ${wall.cell} ${wall.side}`) / Math.max(1e-6, likes(wall)) })).filter(({ roll }) => roll < 1).sort((a, b) => a.roll - b.roll);
  for (const { wall } of tries) {
    if (started.length >= WISTERIA.most) break;
    const foot: Point = [(wall.from[0] + wall.to[0]) / 2, (wall.from[1] + wall.to[1]) / 2];
    const isNear = (far: number) => ([x, y]: Point) => Math.hypot(x - foot[0], y - foot[1]) < far;
    if (started.some(isNear(WISTERIA.apart)) || ivy.some(isNear(WISTERIA.fromIvy))) continue;
    const roll = (what: string) => chance(`wisteria ${what} ${wall.cell} ${wall.side}`);
    // It stops at a corner, as a gardener would tie it.
    const strip = unrolled(wall, 4, from, to);
    const own = strip.findIndex((piece) => piece.wall === wall);
    const isStraight = (piece: Piece) => piece.wall.along[0] * wall.along[0] + piece.wall.along[1] * wall.along[1] > 0.99;
    let [first, last] = [own, own];
    while (first > 0 && isStraight(strip[first - 1])) first--;
    while (last < strip.length - 1 && isStraight(strip[last + 1])) last++;
    const reach = WISTERIA.least + WISTERIA.more * roll('reach');
    const [low, high] = [Math.max(-reach, strip[first].start + 0.3), Math.min(reach, strip[last].start + strip[last].wall.length - 0.3)];
    const placeAt = (s: number, z: number, out: number): Place => [foot[0] + wall.along[0] * s + wall.out[0] * (HALF_WALL + out), foot[1] + wall.along[1] * s + wall.out[1] * (HALF_WALL + out), z];
    /** Whether a hanging spray fits at a place: bare wall behind all of it, or no more of a window than its clear edge. */
    const fits = (s: number, z: number, wide: number, tall: number) => {
      const ground = strip.slice(first, last + 1).find((piece) => s >= piece.start && s <= piece.start + piece.wall.length);
      if (!ground) return false;
      return [z - tall / 2, z + tall / 2].every((height) => {
        const own = walls.get(wallKey(Math.max(1, Math.floor(height / FLOOR) + 1), ground.wall.cell, ground.wall.side));
        return own !== undefined && height > own.low && height < own.high - (own.isTop ? 0.15 : 0);
      }) && strip.slice(first, last + 1).every(({ wall: { cell, side }, start }) => [1, 2].every((floor) => (walls.get(wallKey(floor, cell, side))?.holes ?? [])
        .every((hole) => s + wide / 2 < start + hole.from || s - wide / 2 > start + hole.to || z + tall / 2 < hole.low || z - tall / 2 > hole.high)))
        && clear.every((one) => { const [x, y] = placeAt(s, z, 0); return Math.hypot(one.at[0] - x, one.at[1] - y, one.at[2] - z) > one.radius + wide / 3; })
        && [-tall / 3, 0, tall / 3].every((up) => !isOverBanner(placeAt(s, z + up, 0), wide * 0.4));
    };
    const sprays = (bough: number, far: number, tier: number) => {
      const found: { s: number; z: number; wide: number; tall: number }[] = [];
      for (let i = Math.ceil((low * far + 0.3) / 0.29); i * 0.29 <= high * far - 0.3; i++) {
        const own = (what: string) => roll(`${what} ${tier} ${i}`);
        const s = i * 0.29 + (own('along') - 0.5) * 0.16;
        const share = Math.abs(s) / reach;
        const [wide, tall] = [(0.66 + 0.24 * own('wide')) * (1 - 0.25 * share), (0.66 + 0.34 * own('tall')) * (1 - 0.35 * share)];
        // It dips and climbs on its way.
        const z = bough - tall * 0.3 + 0.1 * Math.sin(s * 1.9 + roll('dip') * 6) + 0.12 * (own('up') - 0.5);
        if (fits(s, z, wide * 0.8, tall * 0.85)) found.push({ s, z, wide, tall });
      }
      return found;
    };
    const [best] = BOUGHS.map((height) => ({ height, found: sprays(height, 1, 0) })).sort((a, b) => b.found.length - a.found.length);
    if (best.found.length < 6 || !best.found.some(({ s }) => Math.abs(s) < 0.4)) continue;
    // Shorter boughs over and under the first.
    best.found.push(...sprays(best.height + 0.5, 0.3 + 0.4 * roll('over'), 1), ...sprays(best.height - 0.42, 0.2 + 0.3 * roll('under'), 2));
    const maker = new MeshMaker();
    const sheet = (tile: ClimberTile, s: number, z: number, wide: number, tall: number, out: number, isTurned = false) => {
      const [u, v, w, h] = climberBox(tile);
      const [left, right] = isTurned ? [u + w, u] : [u, u + w];
      const corner = (x: number, y: number) => placeAt(s + (x * wide) / 2, z + (y * tall) / 2, out);
      maker.picture('Climbers', [corner(1, -1), corner(-1, -1), corner(-1, 1), corner(1, 1)], (k) => [[left, v], [right, v], [right, v + h], [left, v + h]][k] as [number, number]);
    };
    sheet('wisteria trunk', 0, best.height / 2 - 0.02, 0.27, best.height + 0.08, 0.02);
    best.found.forEach(({ s, z, wide, tall }, i) => sheet('wisteria', s, z, wide, tall, 0.045 + 0.014 * (i % 3), roll(`turned ${i}`) < 0.5));
    started.push(foot);
    along.push(...best.found.map(({ s, z }): Point => { const [x, y] = placeAt(s, z, 0); return [x, y]; }));
    into.add({ kind: 'wisteria', out: wall.out, shade: [-Infinity, 0.6 - 0.9 * roll('shade')] }, maker);
  }
  return along;
}

/** The most rose bushes trained up a castle's walls, how far apart they start, and how far from ivy. */
const ROSES = { most: 12, apart: 2.6, fromIvy: 2.2, wide: 0.72 };

export interface RoseOptions extends Omit<IvyOptions, 'isRuined'> {
  /** How likely roses are on a wall, from 0 to 1. */
  likes(wall: OuterWall): number;
  /** Where ivy starts. */
  ivy: readonly Point[];
}

/** Trains climbing roses up walls that get the sun, and up both sides of a door and over it. */
export function growRoses({ walls, chance, mayStart, likes, clear, isOverBanner, ivy }: RoseOptions, into: PartMaker): void {
  const started: Point[] = [];
  const isDoor = ({ low, from, to }: WallBox) => low < 0.1 && to - from < 1.2;
  const tries = [...walls.values()].filter((wall) => wall.floor === 1 && wall.length > 0.9 && (mayStart(wall) || wall.holes.some(isDoor)))
    .map((wall) => ({ wall, roll: chance(`roses ${wall.cell} ${wall.side}`) / Math.max(1e-6, likes(wall)) })).filter(({ roll }) => roll < 1).sort((a, b) => a.roll - b.roll);
  for (const { wall } of tries) {
    if (started.length >= ROSES.most) break;
    const { from, to, length, along, out, holes } = wall;
    const foot: Point = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    const isNear = (far: number) => ([x, y]: Point) => Math.hypot(x - foot[0], y - foot[1]) < far;
    if (started.some(isNear(ROSES.apart)) || ivy.some(isNear(ROSES.fromIvy))) continue;
    const roll = (what: string) => chance(`roses ${what} ${wall.cell} ${wall.side}`);
    const maker = new MeshMaker();
    /** A picture of roses, upright on the wall, from `near` to `far` along it. */
    const sheet = (tile: FlowerTile, near: number, far: number, low: number, high: number, proud: number) => {
      const [middle, off] = [(near + far) / 2, HALF_WALL + proud];
      const at = (l: number, z: number): Place => [from[0] + along[0] * l + out[0] * off, from[1] + along[1] * l + out[1] * off, z];
      if (clear.some((one) => one.at[2] > low - one.radius && one.at[2] < high + one.radius && Math.hypot(one.at[0] - at(middle, 0)[0], one.at[1] - at(middle, 0)[1]) < one.radius + (far - near) / 2)) return;
      const [u, v, w, h] = flowerBox(tile);
      maker.picture('Flowers', [at(far, low), at(near, low), at(near, high), at(far, high)], (k) => [[u, v], [u + w, v], [u + w, v + h], [u, v + h]][k] as [number, number]);
    };
    const door = holes.find(isDoor);
    if (door) {
      // Small sprays, up from the ground on both sides of it and along its arch: whole on one side, and as far as they have got on the other.
      const [middle, half, spring] = [(door.from + door.to) / 2, (door.to - door.from) / 2 + 0.1, 0.8];
      const steps = 8;
      const reach = [steps, 2 + Math.floor(roll('other side') * (steps - 2))];
      const isTurned = roll('turned') < 0.5;
      for (const [k, side] of [isTurned ? 1 : -1, isTurned ? -1 : 1].entries()) {
        for (let i = 0; i < reach[k]; i++) {
          const up = i / (steps - 1);
          const turn = Math.max(0, up - 0.45) / 0.55;
          const [at, z] = [middle + side * half * Math.cos((turn * Math.PI) / 2), up <= 0.45 ? 0.14 + (up / 0.45) * (spring - 0.14) : spring + (door.high + 0.06 - spring) * Math.sin((turn * Math.PI) / 2)];
          const size = 0.34 + 0.12 * roll(`spray ${k} ${i}`);
          sheet(i % 3 === 2 ? 'pink roses' : 'climbing roses', at - size / 2, at + size / 2, z - size / 2, Math.min(wall.high - 0.17, z + size * 0.6), 0.075 + 0.008 * ((i + k) % 3));
        }
      }
    } else {
      const count = Math.max(1, Math.round((length - 0.2) / ROSES.wide));
      for (let k = 0; k < count; k++) {
        const middle = ((k + 0.5) / count) * length;
        const half = (length / count) * 0.62;
        // Up to the sill of any window over it, and in no other way of one.
        const over = Math.min(...holes.filter((hole) => hole.from < middle + half * 0.8 && hole.to > middle - half * 0.8).map(({ low }) => low));
        if ([0.4, 1.2].some((z) => isOverBanner([from[0] + along[0] * middle, from[1] + along[1] * middle, z], half))) continue;
        const high = Math.min(1 + 1.3 * roll(`tall ${k}`), over + 0.06, wall.high - 0.2);
        if (high > 0.5) sheet('climbing roses', Math.max(0.02, middle - half), Math.min(length - 0.02, middle + half), -0.04, high, 0.028 + k * 0.012);
      }
    }
    started.push(foot);
    // On a wall that faces south nearly all are shown, and to the north none.
    into.add({ kind: 'roses', out, shade: [-Infinity, 0.55 - 1.3 * roll('shade')] }, maker);
  }
}

/** A banner on an outside wall: the middle of its top on the wall's face, the way it faces, and its size. */
export type Hanging = Pick<HungCloth, 'room' | 'at' | 'facing' | 'width' | 'height'>;

/** Whether a round of leaves at a place on a wall would lie over a banner. */
export function overBanner(hung: readonly Hanging[]): (at: Place, reach: number) => boolean {
  const outside = hung.filter(({ room }) => room === null).map((one) => ({ ...one, out: [Math.cos(one.facing), Math.sin(one.facing)] }));
  return ([x, y, z], reach) => outside.some(({ at, out, width, height }) => {
    const [dx, dy] = [x - at[0], y - at[1]];
    return Math.abs(dx * out[0] + dy * out[1]) < 0.3 && Math.abs(dy * out[0] - dx * out[1]) < width / 2 + reach && z > at[2] - height - reach && z < at[2] + reach + 0.05;
  });
}
