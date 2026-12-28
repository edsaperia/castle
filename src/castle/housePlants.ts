// The one plant that a house's castle has on its outside walls, each with its own way of growing (docs/WEATHERING.md), as
// plain data: roses in fans, creeper in sheets, brambles that arch out from the foot, wisteria on long boughs, honeysuckle in
// ropes with heads, old ivy up to the battlements, and a vine on level arms. `src/materials/housePlants.ts` paints them.
//
// It is what a castle is known by from far off, so it is on every side of it, by the front gate first, and does not ask
// which way is north, as the mixture of other castles does (`wallPlants.ts`).
import { direction } from '../architecture/plan';
import type { Point } from '../grid/grid';
import { houseTile, type HousePlant, type TileOf } from '../materials/housePlants';
import { FLOOR, HALF_WALL, PIER } from './measures';
import { MeshMaker, type Place } from './meshData';
import { wallKey, type OuterWall } from './outerWalls';
import { pointKey } from './storeys';
import { unrolled, type IvyOptions, type PartMaker, type Piece } from './wallPlants';

export interface HousePlantOptions extends Omit<IvyOptions, 'isRuined'> {
  /** The middle of the front gate, in plan. */
  gate: Point;
  /** How likely a plant is before a wall, from 0 to 1. */
  likes(wall: OuterWall): number;
  /** Whether a place on the ground is to be left open, for whoever goes by. */
  isInWay(at: Point): boolean;
}

/** How many plants a castle has at most, how far apart they start, and how far one can go to each side. */
const PLANTS: Readonly<Record<HousePlant, { most: number; apart: number; reach: number }>> = {
  roses: { most: 20, apart: 3, reach: 2.2 },
  creeper: { most: 11, apart: 6, reach: 4.6 },
  brambles: { most: 16, apart: 4, reach: 2.6 },
  wisteria: { most: 12, apart: 6, reach: 4.4 },
  honeysuckle: { most: 16, apart: 4, reach: 2.6 },
  'old ivy': { most: 11, apart: 6, reach: 4 },
  vine: { most: 12, apart: 6, reach: 4.6 },
};
/** Walls so near the front gate have a plant before any other. */
const BY_GATE = 7;
/** The wall nearest the front gate, within reach of `BY_GATE`, that a plant starts from: the first to have one. */
export function wallByGate(walls: ReadonlyMap<string, OuterWall>, gate: Point, mayStart: (wall: OuterWall) => boolean): OuterWall | undefined {
  const far = ({ from, to }: OuterWall) => Math.hypot((from[0] + to[0]) / 2 - gate[0], (from[1] + to[1]) / 2 - gate[1]);
  return [...walls.values()].filter((wall) => wall.floor === 1 && wall.length > 0.9 && far(wall) < BY_GATE && mayStart(wall)).sort((a, b) => far(a) - far(b))[0];
}

/** Leaves are this far out from the wall, before the piers on it, and lie in so many layers over each other. */
const PROUD = { least: PIER - HALF_WALL + 0.02, layer: 0.013, layers: 5 } as const;
/** Of a card, this share of its width and height is leaves that must keep off what is on the wall. */
const FILLED = 0.84;

interface CardOptions { scale?: number; tall?: number; turn?: number; out?: number; lean?: number; isTurned?: boolean }

/** A stretch of wall round a plant's foot, unrolled: `s` goes along it from the foot, to the left as seen from outside, and `z` up. */
class Trellis<P extends HousePlant> {
  readonly maker = new MeshMaker();
  cards = 0;
  readonly foot: Point;

  constructor(private readonly plant: P, readonly first: OuterWall, readonly strip: readonly Piece[], private readonly about: HousePlantOptions, readonly roll: (what: string) => number) {
    this.foot = [(first.from[0] + first.to[0]) / 2, (first.from[1] + first.to[1]) / 2];
  }

  between(what: string, least: number, most: number): number { return least + (most - least) * this.roll(what); }
  private pieceAt(s: number): Piece | undefined { return this.strip.find(({ start, wall }) => s >= start && s <= start + wall.length); }
  private storey(piece: Piece, z: number): OuterWall | undefined {
    return this.about.walls.get(wallKey(Math.max(1, Math.floor(z / FLOOR) + 1), piece.wall.cell, piece.wall.side));
  }

  /** The height of the wall's top, as far as it goes straight up from the ground. */
  topAt(s: number): number {
    const piece = this.pieceAt(s);
    let top = 0;
    for (let floor = 1; piece; floor++) {
      const wall = this.about.walls.get(wallKey(floor, piece.wall.cell, piece.wall.side));
      if (!wall || wall.low > (floor - 1) * FLOOR + 0.01) break;
      top = wall.high;
      if (wall.isTop) break;
    }
    return top;
  }

  place(s: number, z: number, out: number): Place {
    const { wall, start } = this.pieceAt(s) ?? { wall: this.first, start: -this.first.length / 2 };
    const l = s - start;
    return [wall.from[0] + wall.along[0] * l + wall.out[0] * (HALF_WALL + out), wall.from[1] + wall.along[1] * l + wall.out[1] * (HALF_WALL + out), z];
  }

  /** Whether there is bare wall behind so much, with no window, way, banner or lantern in it. */
  isBare(s: number, z: number, wide: number, tall: number): boolean {
    const piece = this.pieceAt(s);
    if (!piece) return false;
    const { wall } = piece;
    const [low, high] = [z - tall / 2, z + tall / 2];
    if (low < -0.35 || high > this.topAt(s) - 0.06) return false;
    // Round a corner that goes in, it would be in the next wall.
    const [left, right] = [s - wide / 2, s + wide / 2];
    for (const other of this.strip) {
      if (other.start + other.wall.length <= left || other.start >= right) continue;
      const isStraight = wall.along[0] * other.wall.along[0] + wall.along[1] * other.wall.along[1] > 0.99;
      if (!isStraight) continue;
      for (const height of [low, high]) {
        const own = this.storey(other, height);
        if (!own) return false;
        if (own.holes.some((hole) => right > other.start + hole.from && left < other.start + hole.to && high > hole.low && low < hole.high)) return false;
      }
    }
    // Past the strip's end nothing is known of the wall.
    if (left < this.strip[0].start - 0.12 || right > this.strip.at(-1)!.start + this.strip.at(-1)!.wall.length + 0.12) return false;
    const [x, y] = this.place(s, z, 0);
    return this.about.clear.every(({ at, radius }) => Math.max(0, Math.hypot(at[0] - x, at[1] - y) - wide / 2) ** 2 + Math.max(0, Math.abs(at[2] - z) - tall / 2) ** 2 > radius ** 2)
      && [-1, 0, 1].every((up) => !this.about.isOverBanner([x, y, z + (up * tall) / 3], Math.max(wide / 2, tall / 6)));
  }

  /** Puts a picture on the wall, its middle at a place, whatever is behind it. `turn` is anticlockwise as seen from outside, and `lean` is how far its top stands out. */
  put(tile: TileOf<P>, s: number, z: number, { scale = 1, tall = scale, turn = 0, out = this.layer(), lean = 0, isTurned = false }: CardOptions = {}) {
    const { size: [w, h], box: [u, v, wide, high] } = houseTile(this.plant, tile);
    const piece = this.pieceAt(s);
    if (!piece) return;
    const { along, out: away } = piece.wall;
    const at = this.place(s, z, out);
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const corner = (x: number, y: number): Place => {
      const [l, up, forward] = [(x * w * scale * cos - y * h * tall * sin) / 2, (x * w * scale * sin + y * h * tall * cos) / 2, y > 0 ? lean : 0];
      return [at[0] - along[0] * l + away[0] * forward, at[1] - along[1] * l + away[1] * forward, at[2] + up];
    };
    const [left, right] = isTurned ? [u + wide, u] : [u, u + wide];
    this.maker.picture('Climbers', [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], (k) => [[left, v], [right, v], [right, v + high], [left, v + high]][k] as [number, number]);
    this.cards++;
  }

  /** The same, if there is bare wall behind all its leaves. */
  hang(tile: TileOf<P>, s: number, z: number, options: CardOptions = {}): boolean {
    const { scale = 1, tall = scale, turn = 0 } = options;
    const { size: [w, h] } = houseTile(this.plant, tile);
    const [cos, sin] = [Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))];
    // A long one that leans is looked at in parts, for the box round it is mostly empty.
    const parts = sin > 0.2 && h * tall > w * scale * 1.6 ? 5 : 1;
    for (let k = 0; k < parts; k++) {
      const far = ((k + 0.5) / parts - 0.5) * h * tall * FILLED;
      const [wide, high] = [(w * scale * cos + (h * tall * sin) / parts) * FILLED, ((h * tall * cos) / parts + w * scale * sin) * FILLED];
      // Seen from outside, `s` goes to the left.
      if (!this.isBare(s + far * Math.sin(turn), z + far * Math.cos(turn), parts > 1 ? wide * 0.8 : wide, high)) return false;
    }
    this.put(tile, s, z, options);
    return true;
  }

  layer(): number { return PROUD.least + PROUD.layer * (this.cards % PROUD.layers); }

  /** Whether a place is right before a window of any wall: a corner of the strip's can stand before one that is not in it. */
  private isBeforeWindow([x, y, z]: Place): boolean {
    return [...this.about.walls.values()].some(({ from, along, holes }) => holes.some((hole) => {
      const middle = (hole.from + hole.to) / 2;
      return z > hole.low && z < hole.high && Math.hypot(x - from[0] - along[0] * middle, y - from[1] - along[1] * middle) < (hole.to - hole.from) / 2;
    }));
  }

  /** Leaves round the piers on corners that stand out, where `is` says how likely they are: every so far up, or at one height. */
  roundCorners(tile: (z: number) => TileOf<P>, every: number | undefined, scale: number, is: (s: number, z: number) => number, heightAt?: (s: number) => number) {
    this.strip.forEach(({ wall, start }, k) => {
      const next = this.strip[k + 1];
      if (!next || wall.along[0] * next.wall.along[1] - wall.along[1] * next.wall.along[0] > -0.1) return;
      const out = direction([0, 0], [wall.out[0] + next.wall.out[0], wall.out[1] + next.wall.out[1]]);
      const end = start + wall.length;
      const { size: [w, h] } = houseTile(this.plant, tile(0));
      const highest = Math.min(this.topAt(end - 0.05), this.topAt(end + 0.05)) - (h * scale) / 2;
      for (let z = heightAt?.(end) ?? every! / 2; z < highest; z += every ?? Infinity) {
        // A window close by has its clear edge here, too.
        if ([end - 0.12, end + 0.12].some((s) => !this.isBare(s, z, 0.2, h * scale * 0.8))) continue;
        const at: Place = [wall.to[0] + out[0] * (PIER + 0.04), wall.to[1] + out[1] * (PIER + 0.04), z];
        if (this.roll(`corner ${k} ${z.toFixed(2)}`) > is(end, z) || this.about.clear.some((one) => Math.hypot(one.at[0] - at[0], one.at[1] - at[1], one.at[2] - z) < one.radius + 0.2) || this.about.isOverBanner(at, 0.3) || this.isBeforeWindow(at)) continue;
        const { box: [u, v, wide, high] } = houseTile(this.plant, tile(z));
        const corner = (x: number, y: number): Place => [at[0] + (out[1] * -x * w * scale) / 2, at[1] - (out[0] * -x * w * scale) / 2, z + (y * h * scale) / 2];
        this.maker.picture('Climbers', [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)], (i) => [[u, v], [u + wide, v], [u + wide, v + high], [u, v + high]][i] as [number, number]);
        this.cards++;
      }
    });
  }

  /** A ribbon of one picture's length through some places, clear of the wall, which is seen from both sides. Each place has its half width's way. */
  ribbon(tile: TileOf<P>, line: readonly { at: Place; half: Place }[]) {
    const { box: [u, v, wide, high] } = houseTile(this.plant, tile);
    const edge = ({ at, half }: { at: Place; half: Place }, side: number): Place => [at[0] + half[0] * side, at[1] + half[1] * side, at[2] + half[2] * side];
    for (let k = 0; k + 1 < line.length; k++) {
      const [low, up] = [v + (high * k) / (line.length - 1), v + (high * (k + 1)) / (line.length - 1)];
      this.maker.picture('Climbers', [edge(line[k], -1), edge(line[k], 1), edge(line[k + 1], 1), edge(line[k + 1], -1)], (i) => [[u, low], [u + wide, low], [u + wide, up], [u, up]][i] as [number, number]);
      this.cards++;
    }
  }
}

type Grower<P extends HousePlant> = (on: Trellis<P>, about: HousePlantOptions) => void;

/** Fans: canes from one foot, spread as a hand is, and sprays up both sides of a door and over it. */
const roses: Grower<'roses'> = (on) => {
  const { first, roll } = on;
  const door = first.holes.find(({ low, from, to }) => low < 0.1 && to - from < 1.2);
  const cane = (k: number) => (['cane a', 'cane b', 'cane c'] as const)[k % 3];
  const fan = (foot: number, turns: readonly number[], size: number) => turns.forEach((turn, k) => {
    // The longest go up, and each is as long as the wall lets it be.
    const long = size * (1 - 0.22 * (Math.abs(turn) / 1.3) ** 2) * on.between(`long ${foot} ${k}`, 0.9, 1.1);
    for (const scale of [1, 0.8, 0.62, 0.46]) {
      const far = (1.9 * long * scale) / 2;
      if (on.hang(cane(k + Math.floor(roll('first') * 3)), foot + Math.sin(turn) * far, 0.06 + 0.14 * Math.abs(Math.sin(turn)) + Math.cos(turn) * far, { scale: 0.72 + 0.34 * scale * long, tall: long * scale, turn, isTurned: roll(`turned ${foot} ${k}`) < 0.5, out: PROUD.least + 0.012 * (k % 4) })) break;
    }
  });
  if (door) {
    const [middle, half, spring] = [(door.from + door.to) / 2 - first.length / 2, (door.to - door.from) / 2 + 0.12, 0.8];
    const steps = 9;
    for (const side of [-1, 1]) {
      for (let i = 0; i < steps; i++) {
        const up = i / (steps - 1);
        const turn = Math.max(0, up - 0.45) / 0.55;
        const [s, z] = [middle + side * half * Math.cos((turn * Math.PI) / 2), up <= 0.45 ? 0.14 + (up / 0.45) * (spring - 0.14) : spring + (door.high + 0.08 - spring) * Math.sin((turn * Math.PI) / 2)];
        on.put(i % 2 ? 'spray a' : 'spray b', s, z, { scale: on.between(`spray ${side} ${i}`, 0.62, 0.86), turn: 6.3 * roll(`turn ${side} ${i}`), out: PROUD.least + 0.008 * (i % 3) });
      }
      // And a fan away from it.
      fan(middle + side * (half + 0.12), [0.15, 0.55, 0.95, 1.3].map((turn) => turn * side), 0.9);
    }
    return;
  }
  fan(0, [-1.28, 1.28, -0.94, 0.94, -0.6, 0.6, -0.28, 0.28, 0], on.between('size', 1.05, 1.5));
};

/** Flat sheets that cover a wall from side to side, cut round its windows, with a ragged edge and runners over it. */
const creeper: Grower<'creeper'> = (on) => {
  const { roll } = on;
  const [half, a, b] = [on.between('wide', 2.9, 4.4), 6.3 * roll('a'), 6.3 * roll('b')];
  const top = on.topAt(0);
  const highest = Math.min(top, on.between('high', 2.6, 6.4));
  /** How far it has got up the wall at a place. */
  const reach = (s: number) => {
    const across = 1 - (Math.abs(s) / half) ** 3;
    return across <= 0 ? 0 : highest * (0.62 * across + 0.2 * across * Math.sin(s * 1.7 + a) + 0.18 * across * Math.sin(s * 3.9 + b)) + 0.35;
  };
  const step = 0.54;
  for (const { wall, start } of on.strip) {
    const columns = Math.max(1, Math.round(wall.length / step));
    for (let i = 0; i < columns; i++) {
      const s = start + ((i + 0.5) / columns) * wall.length;
      const up = reach(s);
      const own = `${i} ${start.toFixed(2)}`;
      let last = 0;
      for (let j = 0; (j + 0.5) * step < up; j++) {
        const z = (j + 0.62) * step + (j > 0 ? on.between(`z ${own} ${j}`, -0.14, 0.14) : 0);
        const isEdge = z + step * 1.3 > Math.min(up, reach(s - step), reach(s + step));
        const wide = (wall.length / columns) * 1.36 / 0.8;
        const options = { scale: wide, tall: on.between(`tall ${own} ${j}`, 0.88, 1.12), turn: on.between(`turn ${own} ${j}`, -0.16, 0.16) * (isEdge ? 3 : 1), isTurned: roll(`turned ${own} ${j}`) < 0.5 };
        const tile = isEdge ? 'edge' : roll(`tile ${own} ${j}`) < 0.5 ? 'sheet a' : 'sheet b';
        if (on.hang(tile, s, z, options)) { last = z; continue; }
        // By a window, in small pieces.
        const small = [[-1, -1], [1, -1], [-1, 1], [1, 1]].filter(([x, y]) => on.hang('edge', s + (x * wall.length) / columns / 4, z + y * 0.15, { scale: wide * 0.55, tall: 0.5, isTurned: x > 0 }));
        // It goes round a window or a slit, and never by a tuft of its own over it.
        if (small.length < 2) break;
      }
      if (last > 0 && roll(`runner ${own}`) < 0.35) on.hang('runner', s + on.between(`runner at ${own}`, -0.15, 0.15), last + 0.5, { scale: 0.9, tall: 0.75, turn: on.between(`runner turn ${own}`, -0.7, 0.7) });
    }
  }
  on.roundCorners((z) => (Math.round(z * 10) % 2 ? 'sheet a' : 'sheet b'), 0.5, 0.72, (s, z) => (z < reach(s) - 0.2 ? 1 : 0));
};

/** A thicket along the foot of a wall, with canes that arch out of it and come down again. */
const brambles: Grower<'brambles'> = (on, { isInWay }) => {
  const { roll } = on;
  const half = on.between('wide', 1.5, 2.6);
  for (let s = -half; s <= half; s += 0.62) {
    const own = s.toFixed(1);
    const size = (1 - 0.4 * (Math.abs(s) / half) ** 2) * on.between(`size ${own}`, 0.85, 1.25);
    const tile = roll(`tile ${own}`) < 0.5 ? 'thicket a' : 'thicket b';
    on.hang(tile, s, 0.46 * size - 0.04, { scale: size, isTurned: roll(`turned ${own}`) < 0.5, out: PROUD.least });
    // And before it, lower, leaning on the first.
    const out = on.between(`out ${own}`, 0.22, 0.4);
    const [x, y] = on.place(s + 0.3, 0, out + 0.1);
    if (!isInWay([x, y]) && on.isBare(s + 0.3, 0.4, 0.9, 0.7)) on.put(tile, s + 0.3, 0.3 * size - 0.05, { scale: 0.9 * size, tall: 0.68 * size, out, lean: -0.16 });
  }
  const canes = Math.round(half * 6);
  for (let k = 0; k < canes; k++) {
    const own = (what: string) => roll(`cane ${k} ${what}`);
    const from = ((k + own('at')) / canes - 0.5) * 2 * half;
    // Along the wall to one side or the other, and out from it by more or less.
    const side = own('side') < 0.5 ? -1 : 1;
    const [along, away, high] = [side * (0.55 + 1.05 * own('along')), 0.12 + 0.72 * own('away') ** 1.5, 0.75 + 0.85 * own('high')];
    if (!on.isBare(from + along / 2, high / 2, Math.abs(along) + 0.1, high)) continue;
    const line = Array.from({ length: 6 }, (_, i) => {
      const t = i / 5;
      const s = from + along * t;
      const [x, y] = on.place(s, 0, 0.06 + away * t);
      return { s, x, y, z: 4 * high * t * (1 - 0.88 * t) * (1 / (1.14)) };
    });
    if (line.some(({ x, y }) => isInWay([x, y])) || !on.isBare(from + along, 0.2, 0.1, 0.2)) continue;
    const { out } = on.first;
    on.ribbon(k % 2 ? 'cane a' : 'cane b', line.map(({ x, y, z }, i) => {
      const [p, q] = [line[Math.max(0, i - 1)], line[Math.min(5, i + 1)]];
      const [flat, up] = [Math.hypot(q.x - p.x, q.y - p.y), q.z - p.z];
      const long = Math.hypot(flat, up) || 1;
      const [dx, dy] = [(q.x - p.x) / (flat || 1), (q.y - p.y) / (flat || 1)];
      // Its leaves are seen from before the wall, and a little from above.
      const wide = 0.17;
      return { at: [x, y, z + 0.02] as Place, half: [((-dx * up) / long) * wide - out[0] * 0.05, ((-dy * up) / long) * wide - out[1] * 0.05, (flat / long) * wide + 0.02] as Place };
    }));
  }
};

/** Level or waving arms along a wall at a height, as far as there is bare wall for them, and whether there was enough. */
function arms<P extends HousePlant>(on: Trellis<P>, tiles: readonly [TileOf<P>, TileOf<P>], half: number, step: number, heightAt: (s: number) => number, options: (own: string, s: number) => CardOptions, isTried = false): number {
  let count = 0;
  for (let i = -Math.floor(half / step); i <= half / step; i++) {
    const own = `${heightAt(0).toFixed(1)} ${i}`;
    const s = i * step;
    const card = { ...options(own, s), isTurned: on.roll(`turned ${own}`) < 0.5, out: PROUD.least + 0.012 + 0.014 * (((i % 3) + 3) % 3) };
    const { size: [w, h] } = houseTile('wisteria', 'bough a');
    if (isTried ? on.isBare(s, heightAt(s), w * FILLED * (card.scale ?? 1), h * FILLED * (card.tall ?? card.scale ?? 1)) : on.hang(tiles[on.roll(`tile ${own}`) < 0.5 ? 0 : 1], s, heightAt(s), card)) count++;
  }
  // Round the corners that stand out, too.
  if (!isTried) on.roundCorners(() => tiles[0], undefined, 0.6, (s) => (Math.abs(s) < half ? 1 : 0), heightAt);
  return count;
}

/** Trained up from the ground, then along the wall both ways on boughs that dip and climb, with all its flowers hanging. */
const wisteria: Grower<'wisteria'> = (on) => {
  const { roll } = on;
  const half = on.between('wide', 2.6, 4.2);
  const wave = (middle: number) => (s: number) => middle + 0.16 * Math.sin(s * 1.5 + 6 * roll('dip')) + 0.05 * Math.sin(s * 4);
  const card = (own: string, s: number): CardOptions => ({ scale: on.between(`wide ${own}`, 0.8, 0.98), tall: on.between(`tall ${own}`, 0.82, 1.12) * (1 - 0.3 * (Math.abs(s) / half) ** 2), turn: on.between(`turn ${own}`, -0.08, 0.08) });
  const best = [1.45, 1.7, 2].map((height) => ({ height, count: arms(on, ['bough a', 'bough b'], half, 0.44, wave(height), card, true) })).sort((a, b) => b.count - a.count)[0];
  if (best.count < 5) return;
  if (!riseTo(on, 'trunk', -0.05, best.height + 0.3, 0.95, [0, 0.25, -0.25])) return;
  arms(on, ['bough a', 'bough b'], half, 0.44, wave(best.height), card);
  let top = best.height;
  // More boughs over the first, each a little shorter.
  for (const over of [1.35, 2.75]) {
    const height = best.height + over;
    const wide = half * (over < 2 ? on.between('second', 0.6, 0.95) : on.between('third', 0.3, 0.7));
    if (height + 0.75 > on.topAt(0) || over > 2 && roll('has third') < 0.4) break;
    if (arms(on, ['bough a', 'bough b'], wide, 0.44, wave(height), card, true) < 3 || !riseTo(on, 'trunk', top + 0.2, height + 0.3, 0.65, ALONG_ARM)) break;
    arms(on, ['bough a', 'bough b'], wide, 0.44, wave(height), card);
    top = height;
  }
};

/** One stem from a height up to another, in lengths of its picture: as near the foot as there is bare wall for all of it. Whether there was. */
function riseTo<P extends HousePlant>(on: Trellis<P>, tile: TileOf<P>, from: number, to: number, wide: number, places: readonly number[]): boolean {
  const { size: [across, long] } = houseTile('vine', 'trunk');
  const lengths = Math.max(1, Math.round((to - from) / long));
  const each = (to - from) / lengths;
  const heights = Array.from({ length: lengths }, (_, k) => from + (k + 0.5) * each);
  const s = places.find((place) => heights.every((z) => on.isBare(place, z, across * wide * 0.7, each * 0.9)));
  if (s === undefined) return false;
  heights.forEach((z, k) => on.put(tile, s, z, { scale: wide * (1 - (0.25 * k) / lengths), tall: (each * 1.03) / long, out: PROUD.least, isTurned: k % 2 === 1 }));
  return true;
}
/** Where a stem may go on up from an arm. */
const ALONG_ARM = [0, 0.5, -0.5, 0.9, -0.9, 1.3, -1.3, 1.8, -1.8];

/** Ropes wound round each other, up and across the wall, each to a shaggy head of flowers. */
const honeysuckle: Grower<'honeysuckle'> = (on) => {
  const { roll } = on;
  const rope = ([s0, z0]: Point, [s1, z1]: Point, thick: number): boolean => {
    const far = Math.hypot(s1 - s0, z1 - z0);
    const lengths = Math.max(1, Math.round(far / 0.62));
    const [sag, turn] = [0.12 * far, Math.atan2(s1 - s0, z1 - z0)];
    const at = (t: number): Point => [s0 + (s1 - s0) * t, z0 + (z1 - z0) * t - (Math.abs(s1 - s0) > 0.5 ? sag * Math.sin(Math.PI * t) : 0)];
    const cards = Array.from({ length: lengths }, (_, k) => { const [[a, b], [c, d]] = [at(k / lengths), at((k + 1) / lengths)]; return { s: (a + c) / 2, z: (b + d) / 2, long: Math.hypot(c - a, d - b), turn: Math.atan2(c - a, d - b) }; });
    if (!cards.every(({ s, z, long }) => on.isBare(s, z, 0.2, Math.max(0.1, long * 0.7 * Math.abs(Math.cos(turn)))))) return false;
    for (const card of cards) on.put('rope', card.s, card.z, { scale: thick, tall: (card.long * 1.12) / 1.1, turn: card.turn, out: PROUD.least });
    return true;
  };
  const head = ([s, z]: Point, size: number, own: string) => {
    let count = 0;
    for (const [k, [x, y, scale]] of ([[0, 0, 1], [-0.42, -0.12, 0.8], [0.42, -0.1, 0.8], [0, 0.34, 0.78], [-0.2, -0.36, 0.7], [0.24, -0.34, 0.7]] as const).entries()) {
      // It bulges from the wall, most in its middle.
      if (on.hang(k % 2 ? 'head a' : 'head b', s + x * size, z + y * size, { scale: scale * size, turn: 6.3 * roll(`head ${own} ${k}`), out: k === 0 ? 0.2 : PROUD.least + 0.02 * k, lean: 0.05 })) count++;
    }
    for (const k of [-1, 0, 1]) on.hang('trail', s + k * 0.36 * size, z - (0.74 + 0.16 * roll(`trail ${own} ${k}`)) * size, { scale: 0.9 * size, isTurned: k > 0, out: 0.13, lean: 0.06 });
    return count > 0;
  };
  const top = Math.min(on.topAt(0) - 0.75, on.between('high', 1.9, 4.2));
  // As high as it finds a clear way to.
  const main = [top, top - 0.6, top - 1.2, 1.9, 1.5].filter((z) => z > 1.2).find((z) => on.isBare(0, z, 0.8, 0.8) && rope([0, -0.05], [0.12 * Math.sin(6 * roll('sway')), z], 1.05));
  if (main === undefined) return;
  head([0, main], on.between('size', 0.95, 1.2), 'main');
  for (const side of [-1, 1]) {
    const own = `side ${side}`;
    const low = 0.35 + 0.3 * main * roll(`${own} from`);
    for (const far of [1.15 + 1.1 * roll(`${own} far`), 1.1]) {
      const to: Point = [side * far, Math.min(main - 0.35, low + 0.9 + 0.8 * roll(`${own} up`))];
      if (on.isBare(to[0], to[1], 0.7, 0.7) && rope([0, low], to, 0.8) && head(to, on.between(`${own} size`, 0.68, 0.92), own)) break;
    }
  }
};

/** Dark and thick, on stems like a tree's, wider as it goes up, and over the wall's top among the battlements. */
const oldIvy: Grower<'old ivy'> = (on) => {
  const { roll } = on;
  const top = on.topAt(0);
  const goesOver = top <= 3.2 * FLOOR;
  const highest = goesOver ? top : top * on.between('high', 0.55, 0.8);
  const [half, a, b] = [on.between('wide', 1.9, 3.3), 6.3 * roll('a'), 6.3 * roll('b')];
  /** How far it goes to each side at a height: little at its foot, where there are only stems, and most at the top. */
  const halfAt = (z: number) => half * (0.36 + 0.64 * Math.min(1, z / highest) ** 0.8) * (0.86 + 0.16 * Math.sin(z * 2.1 + a) + 0.1 * Math.sin(z * 5 + b));
  const step = 0.42;
  for (const { wall, start } of on.strip) {
    const columns = Math.max(1, Math.round(wall.length / step));
    for (let i = 0; i < columns; i++) {
      const s = start + ((i + 0.5) / columns) * wall.length;
      for (let j = 0; (j + 0.5) * step < Math.min(highest, on.topAt(s)); j++) {
        const own = `${i} ${j} ${start.toFixed(2)}`;
        const [at, z] = [s + on.between(`s ${own}`, -0.1, 0.1), (j + 0.5) * step + on.between(`z ${own}`, -0.1, 0.1)];
        const share = Math.abs(at) / halfAt(z);
        // Its foot is bare in the middle, where its stems are.
        if (share > 1.08 || z < 0.75 && Math.abs(at) < 0.5 && roll(`foot ${own}`) < 0.8) continue;
        const options = { scale: on.between(`size ${own}`, 0.88, 1.1), turn: on.between(`turn ${own}`, -0.3, 0.3), isTurned: roll(`turned ${own}`) < 0.5, out: PROUD.least + 0.06 * roll(`out ${own}`), lean: 0.03 };
        const tile = share > 0.8 ? 'loose' : roll(`tile ${own}`) < 0.5 ? 'mass a' : 'mass b';
        if (!on.hang(tile, at, z, options)) for (const x of [-1, 1]) on.hang('loose', at + x * 0.16, z, { ...options, scale: 0.52 });
      }
      // Bushes at the top, before the battlements.
      const isTop = Math.abs(on.topAt(s) - top) < 0.01;
      if (goesOver && isTop && Math.abs(s) < halfAt(top) * 1.1) {
        const own = `${i} ${start.toFixed(2)}`;
        if (on.isBare(s, top - 0.34, 0.5, 0.4)) on.put('crown', s, top + on.between(`crown ${own}`, -0.08, 0.16), { scale: on.between(`crown size ${own}`, 0.8, 1.08), out: 0.14 + 0.04 * (i % 2), lean: 0.04, isTurned: i % 2 === 1 });
      }
    }
  }
  on.roundCorners((z) => (Math.round(z * 10) % 2 ? 'mass a' : 'mass b'), 0.42, 0.85, (s, z) => (Math.abs(s) < halfAt(z) && z < highest ? 1 : 0));
  // Its stems part as they go up.
  for (const [k, turn] of [0, -0.32, 0.36].entries()) on.hang('trunk', Math.sin(turn) * 0.62, 0.64, { scale: k === 0 ? 1.15 : 0.7, tall: k === 0 ? 1.05 : 0.95, turn, out: PROUD.least + 0.008 * k });
};

/** One thick trunk, with level arms along the wall, one over the other and bare stone between. */
const vine: Grower<'vine'> = (on) => {
  const half = on.between('wide', 2.8, 4.4);
  const card = (own: string, s: number): CardOptions => ({ scale: 1.04, tall: on.between(`tall ${own}`, 0.86, 1.04) * (1 - 0.2 * (Math.abs(s) / half) ** 2) });
  const at = (height: number) => () => height;
  let top = 0;
  for (let floor = 1; floor <= 3; floor++) {
    // Under the ledge between the storeys, or a little lower if there are windows there.
    const wide = half * (1 - 0.18 * (floor - 1)) * on.between(`wide ${floor}`, 0.85, 1);
    const heights = [1.62, 1.4, 1.2].map((up) => (floor - 1) * FLOOR + up).filter((height) => height + 0.5 < on.topAt(0));
    const [best] = heights.map((height) => ({ height, count: arms(on, ['arm a', 'arm b'], wide, 0.86, at(height), card, true) })).sort((a, b) => b.count - a.count);
    if (!best || best.count < 3 || !riseTo(on, 'trunk', floor === 1 ? -0.05 : top + 0.15, best.height + 0.2, floor === 1 ? 1.15 : 0.7, floor === 1 ? [0, 0.25, -0.25] : ALONG_ARM)) return;
    arms(on, ['arm a', 'arm b'], wide, 0.86, at(best.height), card);
    top = best.height;
  }
};

const GROWERS: { readonly [P in HousePlant]: Grower<P> } = { roses, creeper, brambles, wisteria, honeysuckle, 'old ivy': oldIvy, vine };

/** Grows a house's plant on its castle's walls: by the front gate first, and then all round. */
export function growHousePlant(plant: HousePlant, about: HousePlantOptions, into: PartMaker): void {
  const { walls, chance, mayStart, likes, gate } = about;
  const [from, to] = [new Map<string, OuterWall[]>(), new Map<string, OuterWall[]>()];
  const onGround = [...walls.values()].filter(({ floor }) => floor === 1);
  for (const wall of onGround) {
    from.set(pointKey(wall.from), [...(from.get(pointKey(wall.from)) ?? []), wall]);
    to.set(pointKey(wall.to), [...(to.get(pointKey(wall.to)) ?? []), wall]);
  }
  const { most, apart, reach } = PLANTS[plant];
  const isDoor = (wall: OuterWall) => wall.holes.some((hole) => hole.low < 0.1 && hole.to - hole.from < 1.2);
  const middleOf = (wall: OuterWall): Point => [(wall.from[0] + wall.to[0]) / 2, (wall.from[1] + wall.to[1]) / 2];
  const tries = onGround.filter((wall) => wall.length > 0.9 && (mayStart(wall) || plant === 'roses' && isDoor(wall)))
    .map((wall) => {
      const far = Math.hypot(middleOf(wall)[0] - gate[0], middleOf(wall)[1] - gate[1]);
      const liked = likes(wall);
      return { wall, roll: liked === 1 && far < BY_GATE ? far / BY_GATE - 1 : chance(`house plant ${wall.cell} ${wall.side}`) / Math.max(1e-6, liked) };
    }).filter(({ roll }) => roll < 1).sort((a, b) => a.roll - b.roll);
  const started: Point[] = [];
  for (const { wall } of tries) {
    if (started.length >= most) break;
    const foot = middleOf(wall);
    if (started.some(([x, y]) => Math.hypot(x - foot[0], y - foot[1]) < apart)) continue;
    const on = new Trellis(plant, wall, unrolled(wall, reach + 0.6, from, to), about, (what) => chance(`house plant ${what} ${wall.cell} ${wall.side}`));
    (GROWERS[plant] as Grower<HousePlant>)(on, about);
    if (on.cards < 4) continue;
    started.push(foot);
    into.add({ kind: `${plant} of the house`, out: wall.out, shade: [-Infinity, Infinity] }, on.maker);
  }
}
