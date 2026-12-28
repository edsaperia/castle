// Where the long shot is put together and shot from at Bearbridge (#276, docs/LONG_SHOT.md): a flat of the castle's own,
// high over the river that runs through it, from whose edge a rope can be pulled tight across the water to a lower roof
// beyond, for the zip line. There is room on it for the lute on its cloth and for Mouse behind it, and the crossbow
// points the way the rope will go. Plain data, in the drawing's coordinates; a generator, so that it can be looked for a
// little at a time.
import type { DressedCastle } from '../../../castle/dressCastle';
import type { Level } from '../../../player/level';
import type { View } from '../../../player/walk';
import { fits } from '../../../play/body';
import { ACROSS, ropeAcross, type Reach, type Strung } from '../../../ropes/stringing';
import { POST } from '../../longshot/measures';
import { metres } from '../../../scale';
import type { BenchPlace } from '../../bench';

/** Looked for on a grid this fine, in grid units, from so high down to so low over the ground; in so many ways from each. */
const GRID = 1;
const HIGHEST = 60;
export const LOWEST = metres(3);
const WAYS = 16;
/**
 * The rope begins so far ahead of where Fox stands, so high; Mouse stands so far behind the lute's middle; what has to be
 * clear round the lute, as much as can be had of each in turn; and how level its floor is to be.
 */
export const ROOF = { ahead: metres(0.6), high: metres(1), stands: metres(0.9), clears: [metres(1.6), metres(1), metres(0.6)], level: metres(0.04) } as const;
/** A place is passed over for another where the floor beside it, both sides together, is clear for less than this in metres: the skis and the line would lie in a wall or over an edge. */
export const LEAST_BESIDE = 0.6;
/** The putting together is no further than this from where Fox shoots, so that a roomy roof is found where a narrow walk is all there is by the edge: Fox carries it there by a cut. */
export const FURTHEST = metres(25);
/** Where the long shot's line is tied on its post: at the board's middle, 0.7 m under the post's top. */
export const TIED = POST.high - metres(0.7);
/**
 * The long shot's rope, ridden down from us all the way over the river to a post on the far side: 35 m to 70 m, as from
 * the battlements; and where a castle has none so long, the longest it has, from Bat's least up to that.
 */
export const LONG_ROPE: Reach = { least: metres(35), most: metres(70), tied: TIED, isRidden: true, step: metres(1) };
const SHORTER_ROPE: Reach = { least: ACROSS.least, most: metres(35), tied: TIED, isRidden: true, step: metres(0.5) };
/** A rope so long as the long one asks shoots in the wind as the rounds have it; a shorter one blows harder by this share. */
export const harderFor = (long: number): number => Math.max(1, LONG_ROPE.least / long);
/** The river runs a unit below the banks, which are at 0. */
const WATER = -0.6;
/** Water is looked for along the way this far out, every 2 m; and a drop just ahead, every half metre. */
const WATER_LOOKS = Array.from({ length: 20 }, (_, k) => metres(2 + k * 2));
const EDGE_LOOKS = Array.from({ length: 5 }, (_, k) => ROOF.ahead + metres(0.5 * k));
/** The far end's post stands on dry ground or higher, never in the river, which runs a unit below the banks at 0. */
export const DRY = -0.2;
/** The eye behind Mouse's shoulder before it comes in. */
const BEHIND = { back: metres(1.4), high: metres(1.45), side: metres(0.35) } as const;

export interface LongShotRoof {
  /** Where the putting together lies, facing the way the rope goes. */
  readonly place: BenchPlace;
  /** The rope the bolt will take across: its higher end is at our edge. */
  readonly rope: Strung;
  /** How long the rope is, from end to end across the level, in grid units. */
  readonly long: number;
  /** Where Fox stands to shoot, at the edge: on the same roof as the place where there is room on it, else near by. */
  readonly shoots: { readonly x: number; readonly y: number; readonly z: number };
  /** How far the floor is clear to each side of the place, for the pieces to lie in sight (`clearBeside`). */
  readonly clear: Clear;
}

/** How far the floor is clear to the left and to the right of the place's middle, in metres, as far as `CLEAR.most`. */
export interface Clear { readonly left: number; readonly right: number }
/**
 * The floor beside the place is looked along from its middle, every 5 cm, at so many depths from before the lute to
 * beyond it (in metres along the way it faces, where the pieces may lie), and as far as so many metres; it is clear where
 * it is level and nothing stands on it up to 1.2 m, which the eye from above would see the far side of.
 */
export const CLEAR = { step: 0.05, depths: [-1.1, -0.85, -0.6, -0.35, -0.1, 0.15, 0.4, 0.65], most: 3 } as const;

/** How far the floor is clear on each side of a place: the least at any of its depths (#382: on Bearbridge 6's roof a ski and the line lay in a wall). */
export function clearBeside(level: Pick<Level, 'surfaceBelow' | 'nearest'>, { at, right, away }: Pick<BenchPlace, 'at' | 'right' | 'away'>): Clear {
  const isClear = (x: number, z: number) => {
    const under = level.surfaceBelow(x, z, at.y + metres(0.4), at.y - metres(0.4));
    return under !== undefined && Math.abs(under - at.y) <= ROOF.level && !level.nearest(x, z, at.y + metres(0.06), at.y + metres(1.2), metres(CLEAR.step));
  };
  const along = (side: number) => Math.min(...CLEAR.depths.map((depth) => {
    let far = 0;
    while (far < CLEAR.most && isClear(at.x + metres(away.x * depth + right.x * side * (far + CLEAR.step)), at.z + metres(away.z * depth + right.z * side * (far + CLEAR.step)))) far += CLEAR.step;
    return far;
  }));
  return { left: along(-1), right: along(1) };
}

const looking = (from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }): View => ({ ...from, yaw: Math.atan2(from.x - to.x, from.z - to.z), pitch: Math.atan2(to.y - from.y, Math.hypot(to.x - from.x, to.z - from.z)) });

/**
 * A roof from which the rope goes over the river, falling from our end: the first found, from the highest edges first,
 * that has room for the putting together near it; the seed says which way round each edge is looked along first.
 * Undefined where the castle has no river through it or no such roof.
 */
export function* findLongShotRoof({ dressed, level }: { dressed: Pick<DressedCastle, 'storeys'>; level: Level }, seed: number): Generator<void, LongShotRoof | undefined> {
  const { storeys } = dressed;
  const { radius } = storeys.plan.footprint;
  // A castle with no river through it has nothing to look for.
  if (![...storeys.cells.keys()].some((cell) => storeys.isOverChannel(cell))) return undefined;
  const wayOf = (k: number) => ({ x: Math.cos((k * 2 * Math.PI) / WAYS), z: Math.sin((k * 2 * Math.PI) / WAYS) });
  /** Water below: the river where it runs through the castle, or where the ground is lower than the banks beyond it. */
  const watered = new Map<string, boolean>();
  const isWater = (x: number, z: number) => {
    const key = `${Math.round(x)} ${Math.round(z)}`;
    let is = watered.get(key);
    if (is === undefined) watered.set(key, is = storeys.isOverChannel(storeys.cellAt(x, -z)) || (level.surfaceBelow(x, z, 40, -60) ?? 0) < WATER);
    return is;
  };
  /** An edge, that way: the roof falls away 3 m or more just ahead, as a rope needs at once. */
  const isEdge = (x: number, y: number, z: number, away: { x: number; z: number }) => EDGE_LOOKS.some((out) => level.surfaceBelow(x + away.x * out, z + away.z * out, y - metres(0.1), y - ACROSS.drop) === undefined);
  // Every place that one can stand on, over the ground, and room for the lute near it.
  const roofs: { x: number; y: number; z: number }[] = [];
  for (let x = -radius; x <= radius; x += GRID) {
    for (let z = -radius; z <= radius; z += GRID) {
      const y = level.surfaceBelow(x, z, HIGHEST, LOWEST);
      if (y !== undefined && fits(level, { x, y, z })) roofs.push({ x, y, z });
    }
  }
  const isLevel = (x: number, z: number, y: number) => {
    const under = level.surfaceBelow(x, z, y + metres(0.4), y - metres(0.4));
    return under !== undefined && Math.abs(under - y) <= ROOF.level;
  };
  const roomAt = (x: number, y: number, z: number, k: number, clear: number): BenchPlace | undefined => {
    const away = wayOf(k);
    const right = { x: -away.z, z: away.x };
    const at = { x, y, z };
    const stand = { x: x - away.x * ROOF.stands, y, z: z - away.z * ROOF.stands, yaw: Math.atan2(-away.x, -away.z) };
    const round = [at, stand, { x: x + right.x * clear, z: z + right.z * clear }, { x: x - right.x * clear, z: z - right.z * clear }, { x: x + away.x * clear, z: z + away.z * clear }];
    if (!round.every((one) => isLevel(one.x, one.z, y)) || level.nearest(x, z, y + metres(0.06), y + metres(1.2), clear) || !fits(level, stand)) return undefined;
    const head = { x: stand.x - away.x * BEHIND.back + right.x * BEHIND.side, y: y + BEHIND.high, z: stand.z - away.z * BEHIND.back + right.z * BEHIND.side };
    return { room: '', at, right, away, stand, over: { x, y: y + metres(1.7), z, yaw: stand.yaw, pitch: 0.001 - Math.PI / 2 }, behind: looking(head, at) };
  };
  /**
   * The nearest room for the lute and Mouse, the roomiest first, for the cloth with the pieces on it is some 4 m across: on
   * the same roof if there is room on it, else on the nearest roof that has room, from which Fox carries it up. Facing the
   * way the rope goes if there is room for that; else as near that as there is, as along a narrow walk, and Fox turns it
   * to shoot. Where the pieces have clear floor beside it, unless no place near has.
   */
  const placeBy = (x: number, y: number, z: number, k: number): BenchPlace | undefined => {
    const isSame = (one: { y: number }) => Math.abs(one.y - y) <= ROOF.level;
    const near = roofs.filter((one) => Math.hypot(one.x - x, one.z - z) <= FURTHEST)
      .sort((a, b) => Number(!isSame(a)) - Number(!isSame(b)) || Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    const turns = Array.from({ length: WAYS }, (_, d) => (k + (d % 2 ? (d + 1) / 2 : -d / 2) + WAYS) % WAYS);
    let narrow: BenchPlace | undefined;
    for (const clear of ROOF.clears) for (const same of [true, false]) for (const turn of turns) for (const one of near) {
      if (isSame(one) !== same) continue;
      const place = roomAt(one.x, one.y, one.z, turn, clear);
      if (!place) continue;
      const beside = clearBeside(level, place);
      if (beside.left + beside.right >= LEAST_BESIDE) return place;
      narrow ??= place;
    }
    return narrow;
  };
  // The highest first: a rope ridden down a long way is most often found from high up. As long as the long shot asks if
  // there is one, and else the longest there is.
  const spots = [...roofs].sort((a, b) => b.y - a.y);
  const first = Math.abs(Math.round(seed)) % WAYS;
  for (const reach of [LONG_ROPE, SHORTER_ROPE]) {
    let best: LongShotRoof | undefined;
    for (const { x, y, z } of spots) {
      yield;
      for (let d = 0; d < WAYS; d++) {
        const k = (first + d) % WAYS;
        const away = wayOf(k);
        // Only from an edge, with water within the rope's first stretch.
        if (!isEdge(x, y, z, away) || !WATER_LOOKS.some((out) => isWater(x + away.x * out, z + away.z * out))) continue;
        const rope = ropeAcross(level, { x, y, z }, { x: x + away.x * ROOF.ahead, y: y + ROOF.high, z: z + away.z * ROOF.ahead }, { x: away.x, y: 0, z: away.z }, { ...reach, over: isWater });
        if (!rope) continue;
        const [high, low] = rope.ends.map(({ at: end }) => end);
        // Its far end on dry ground or higher, never in the river.
        if (low.y - TIED < DRY) continue;
        const long = Math.hypot(high.x - low.x, high.z - low.z);
        if (best && long <= best.long) continue;
        const place = placeBy(x, y, z, k);
        if (!place) continue;
        // Long enough: the first such will do. Shorter, the longest of all.
        if (reach === LONG_ROPE) return { place, rope, long, shoots: { x, y, z }, clear: clearBeside(level, place) };
        best = { place, rope, long, shoots: { x, y, z }, clear: clearBeside(level, place) };
      }
    }
    if (best) return best;
  }
  return undefined;
}
