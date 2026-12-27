// The castle on its terrain. Everything of the castle's is in the plan's coordinates, and the land is brought to them:
// turned so that the front gate has the easiest way up to it, and made level under the walls.
import * as THREE from 'three';
import { CHANNEL_ANGLE } from '../floorplan/channel';
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import type { Sky } from '../sky/sky';
import type { Direction } from '../sky/sun';
import { blur } from '../terrain/cover';
import { heightAt, positionOf, slopes, valueAt } from '../terrain/heightfield';
import { smoothstep } from '../terrain/noise';
import { fromChannel } from '../terrain/site';
import type { Terrain } from '../terrain/terrain';
import { carryOn, layApproach, onRoad, type Approach, type Lie } from './approach';
import { chanceOf } from './chance';
import { isKept, layGrounds, type Grounds } from './grounds';
import { entrancesOf, groundFall, inFrame, isUnderEntrance, levelPlaces, moatDepth, moatOf, MOAT_REACHES, MOAT_WATER, outerStone, outOfFrame, startOut } from './entrances';
import type { Storeys } from './storeys';

export interface CastleGround {
  /** The land, quite level under the castle. In the map's own coordinates. */
  terrain: Terrain;
  /** How far the plan is turned on the map, anticlockwise, in radians. */
  turn: number;
  /** From the map's drawing coordinates to the plan's. */
  toPlan: THREE.Matrix4;
  /** The road up to the front gate, where there is one. */
  approach: Approach | null;
  /** The lawns and garden plots round the castle. None with a plain gate. */
  grounds: Grounds | null;
}

/** A moat looks so many times deeper than it is, for still water full of weed. */
const STILL_WATER = 5;

/** The ground lies this far under the castle's floors, so that the two never show through each other. */
export const SUNK = 0.02;
const WAYS = 48;
/** Ground this near to the castle's cells is level; it runs out to its own height by the second distance. */
const LEVEL_WITHIN = 2.6;
const OWN_BEYOND = 7;
/** Before each gate it is level for this far. */
const FORECOURT = 9;

const turned = ([x, y]: Point, angle: number): Point => {
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return [x * cos - y * sin, x * sin + y * cos];
};

/** How hard each way out from the castle is, by its angle on the map: how steep its ground is, and how wet. */
function hardnessOf({ field, site, lakeOf, lakes, riverDepth }: Terrain): (angle: number) => number {
  const depth = Float32Array.from(lakeOf, (lake, i) => (lake >= 0 ? lakes[lake].level - field.heights[i] : riverDepth[i]));
  return (angle) => {
    let [score, last] = [0, heightAt(field, site.x + Math.cos(angle) * 20, site.y + Math.sin(angle) * 20)];
    for (let t = 22; t <= 80; t += 2) {
      const [x, y] = [site.x + Math.cos(angle) * t, site.y + Math.sin(angle) * t];
      const height = heightAt(field, x, y);
      // What is near the gate matters most.
      score += (Math.max(0, Math.abs(height - last) / 2 - 0.25) + (valueAt(field, depth, x, y) > 0.3 ? 1.5 : 0)) * (90 - t);
      last = height;
    }
    return score;
  };
}

/** Of the ways out from the castle, the one with the gentlest and driest ground: that is where its gate should face. */
export function easiestWay(terrain: Terrain, ways = Array.from({ length: WAYS }, (_, way) => (way / WAYS) * 2 * Math.PI)): number {
  const hardness = hardnessOf(terrain);
  let best = { angle: 0, score: Infinity };
  for (const angle of ways) {
    const score = hardness(angle);
    if (score < best.score) best = { angle, score };
  }
  return best.angle;
}

/** Every plan's front gate faces this way, along its diagonal. */
const GATE_FACES = -(3 / 4) * Math.PI;

/**
 * How far a plan is turned on a terrain, for its front gate to face the easiest way. Across a river or a gorge there are
 * only two ways to lay the plan's channel along the land's own: with the gate on one bank, or on the other.
 */
export function turnFor(terrain: Terrain): number {
  const { channel } = terrain.site;
  if (!channel) return easiestWay(terrain) - GATE_FACES;
  const across = channel.angle - CHANNEL_ANGLE + GATE_FACES;
  return easiestWay(terrain, [across, across + Math.PI]) - GATE_FACES;
}

/** The land round a moat is level this much further out, for its far bank to stand as high as its near one. */
const PAST_MOAT = 0.8;
/** A moat runs out before it comes to a river or a gorge: it is gone this near to the bank, and whole so much further away. */
const MOAT_ENDS = { short: 1, over: 4 };
/** From a cell's middle to about where its walls stand. */
const CELL_REACH = 1.1;
/** The road's bed is this wide either side of its middle, and runs out to the land's own height by the second distance.
 * It is sunk a little under the paving, but not at the gate's end, where the land is level: that comes over so many treads. */
const BED = { flat: 2.4, out: 5.5, sunk: 0.06, over: 5 };
/** The grass beside a road is worn away, from here to here. */
const WORN = [1.3, 2.5] as const;
/** No tree stands nearer than this to the castle's stone or its moat, nor than the second to the road. */
const CLEAR_OF_TREES = 3;
const BESIDE_ROAD = 2.1;
/** The road past its first bend keeps this far from the castle, or from its moat, and the lawns this far. */
const ROAD_OFF = 2.5;
const LAWN_OFF = 1.6;
/** The land is eased over so many of its points to each side, from this near to the castle or its moat to this far off. */
const EASED = { over: 5, from: 0.5, whole: 3, last: 12, to: 18 };
/** A lake that would stand over ground levelled for the castle is let down to this far under it. */
const BANK = 0.25;
/** Where the road goes over water, its bed is this far over the surface. */
const CAUSEWAY = 0.2;
/** A stream over the road is no deeper than this. */
const FORD = 0.3;
/** Nor this near to the line from the end of the road's first bend to the gate. */
const IN_VIEW = 5;

/** `alsoLevel` is more cells, on the land, to be level like those of the castle. */
export function layGround(terrain: Terrain, plan: FloorPlan, storeys: Storeys, alsoLevel: readonly string[] = []): CastleGround {
  const { field, site } = terrain;
  const turn = turnFor(terrain);
  const isLevel = new Set(alsoLevel);
  const stone: Point[] = [...storeys.cells.values()].filter(({ id }) => storeys.isInside(id)).map(({ centre }) => centre);
  /** Besides the castle's own cells. */
  const middles: Point[] = [...storeys.cells.values()].filter(({ id }) => !storeys.isInside(id) && isLevel.has(id)).map(({ centre }) => centre);
  for (const { inward, edge: [p, q] } of plan.gates) {
    for (let out = 1; out <= Math.max(FORECOURT, startOut(plan) + 1); out++) middles.push([(p[0] + q[0]) / 2 - inward[0] * out, (p[1] + q[1]) / 2 - inward[1] * out]);
  }
  middles.push(...levelPlaces(plan));
  const moat = moatOf(plan);
  const outer = outerStone(plan);
  const hasGrounds = entrancesOf(plan)[0].kind !== 'plain';
  const further = moat?.isRound ? MOAT_REACHES + PAST_MOAT - (LEVEL_WITHIN - CELL_REACH) : 0;

  const heights = field.heights.slice();
  const [riverDepth, moisture] = [terrain.riverDepth.slice(), terrain.moisture.slice()];
  const [bare, murk] = [new Float32Array(heights.length), new Float32Array(heights.length)];
  /** How far each place is from the castle's stone, where that matters. */
  const awayFrom = new Map<number, number>();
  /** And from the land that is kept quite level for it. */
  const apart = new Map<number, number>();
  const reach = plan.footprint.radius + OWN_BEYOND + further + 4 + (outer.length > 0 ? 8 : 0);
  const level = site.height;
  // Before a porch the ground is lower than the castle's, and a moat is cut: a lake beside them must not run in over them.
  const lakes = terrain.lakes.map((lake) => ({ ...lake }));
  const letDown = (i: number, to: number) => {
    const lake = lakes[terrain.lakeOf[i]];
    if (lake && !lake.isSea) lake.level = Math.min(lake.level, to);
  };
  const inPlan = (i: number): Point => {
    const column = i % field.size;
    return turned([positionOf(field, column) - site.x, positionOf(field, (i - column) / field.size) - site.y], -turn);
  };
  const moatAt = (i: number, away: number, px: number, py: number) => {
    if (!moat) return 0;
    const depth = moatDepth(plan, moat, away, px, py);
    if (!site.channel || depth === 0) return depth;
    const column = i % field.size;
    const toBank = fromChannel(site, positionOf(field, column), positionOf(field, (i - column) / field.size)) - site.channel.halfWidth;
    return depth * Math.min(1, Math.max(0, (toBank - MOAT_ENDS.short) / MOAT_ENDS.over));
  };
  heights.forEach((height, i) => {
    const column = i % field.size;
    const [x, y] = [positionOf(field, column) - site.x, positionOf(field, (i - column) / field.size) - site.y];
    if (Math.abs(x) > reach || Math.abs(y) > reach) return;
    // A river or a gorge runs on under the castle as it was.
    if (fromChannel(site, x + site.x, y + site.y) < (site.channel?.halfWidth ?? 0)) return;
    const [px, py] = turned([x, y], -turn);
    let toStone = Infinity;
    for (const [mx, my] of stone) toStone = Math.min(toStone, (px - mx) ** 2 + (py - my) ** 2);
    let nearest = toStone;
    for (const [mx, my] of middles) nearest = Math.min(nearest, (px - mx) ** 2 + (py - my) ** 2);
    apart.set(i, Math.sqrt(nearest) - LEVEL_WITHIN - further);
    const own = smoothstep(LEVEL_WITHIN + further, OWN_BEYOND + further, Math.sqrt(nearest));
    heights[i] = level * (1 - own) + height * own - groundFall(plan, px, py);
    if (apart.get(i)! <= 0) letDown(i, heights[i] - BANK);
    if (outer.length === 0 && !hasGrounds) return;
    let away = Math.sqrt(toStone) - CELL_REACH;
    for (const [[mx, my], radius] of outer) away = Math.min(away, Math.hypot(px - mx, py - my) - radius);
    awayFrom.set(i, away);
    const depth = moatAt(i, away, px, py);
    if (depth <= 0) return;
    // Off the edge of a rock there is nothing to cut.
    heights[i] = Math.min(heights[i], level - depth);
    if (!moat?.isWet) return letDown(i, heights[i] - BANK);
    letDown(i, level + MOAT_WATER);
    const water = level + MOAT_WATER - heights[i];
    if (terrain.lakeOf[i] < 0 && riverDepth[i] === 0 && water > 0) [riverDepth[i], murk[i]] = [water, water * STILL_WATER];
    moisture[i] = Math.max(moisture[i], 0.6);
  });

  // The land of the grounds is eased: its hollows filled and its humps taken off, but for what is steep or by the water.
  if (hasGrounds) {
    const isInChannel = (i: number) => {
      if (!site.channel) return false;
      const column = i % field.size;
      return fromChannel(site, positionOf(field, column), positionOf(field, (i - column) / field.size)) < site.channel.halfWidth;
    };
    const smooth = blur(heights, field.size, EASED.over);
    const wet = blur(Float32Array.from(heights, (_, i) => (terrain.lakeOf[i] >= 0 || terrain.riverDepth[i] > 0 || isInChannel(i) ? 1 : 0)), field.size, 2);
    for (const [i, away] of awayFrom) {
      const past = away - (moat ? MOAT_REACHES : 0);
      const share = smoothstep(EASED.from, EASED.whole, past) * (1 - smoothstep(EASED.last, EASED.to, past)) * (1 - smoothstep(reach - 8, reach - 1, Math.hypot(...inPlan(i)))) * (1 - smoothstep(0.5, 0.9, terrain.slope[i])) * smoothstep(0, 3, apart.get(i)!) * (wet[i] > 0 ? 0 : 1);
      heights[i] += (smooth[i] - heights[i]) * share;
    }
  }

  const levelled = { ...field, heights };
  const toField = ([x, y]: Point): Point => { const [mx, my] = turned([x, y], turn); return [mx + site.x, my + site.y]; };
  const nearestTo = (x: number, y: number) => {
    const [column, row] = [x, y].map((v) => Math.min(field.size - 1, Math.max(0, Math.round(v / field.spacing + (field.size - 1) / 2))));
    return row * field.size + column;
  };
  const depthAt = (i: number) => (terrain.lakeOf[i] >= 0 ? lakes[terrain.lakeOf[i]].level - heights[i] : riverDepth[i]);
  const lie: Lie = {
    heightAt: (x, y) => heightAt(levelled, ...(toField([x, y]) as [number, number])) - level,
    isWet: (x, y) => depthAt(nearestTo(...(toField([x, y]) as [number, number]))) > 0,
  };
  /** The land for a road to lie on: over water it is a causeway. */
  const roadbed: Lie = {
    ...lie,
    heightAt(x, y) {
      const [mx, my] = toField([x, y]);
      const [column, row] = [mx, my].map((v) => Math.min(field.size - 2, Math.max(0, Math.floor(v / field.spacing + (field.size - 1) / 2))));
      const corner = row * field.size + column;
      const water = Math.max(...[corner, corner + 1, corner + field.size, corner + field.size + 1].map((i) => (depthAt(i) > 0 ? heights[i] + depthAt(i) : -Infinity)));
      return Math.max(lie.heightAt(x, y), water - level + CAUSEWAY);
    },
  };
  const bend = layApproach(plan, roadbed);
  const inMap = (field.size / 2) * field.spacing - 8;
  const awayAt = (x: number, y: number) => awayFrom.get(nearestTo(...(toField([x, y]) as [number, number]))) ?? Infinity;
  const pastMoat = moat ? MOAT_REACHES : 0;
  /** Whether a place is over a river or a gorge, or this near to its bank. */
  const isOver = (x: number, y: number, margin: number) => {
    if (!site.channel) return false;
    const [mx, my] = toField([x, y]);
    return fromChannel(site, mx, my) < site.channel.halfWidth + margin;
  };
  /** From the end of the first bend one sees the gate's towers. */
  const [foot, gate] = [bend?.path.at(-1)!.at, entrancesOf(plan)[0].at];
  const isInView = (x: number, y: number) => {
    const [ex, ey] = [gate[0] - foot![0], gate[1] - foot![1]];
    const share = Math.min(1, Math.max(-0.2, ((x - foot![0]) * ex + (y - foot![1]) * ey) / (ex * ex + ey * ey)));
    return Math.hypot(x - foot![0] - ex * share, y - foot![1] - ey * share) < IN_VIEW;
  };
  /** Whether a tree at a place in the plan is cut down, for the castle and the view of it. */
  const isFelled = (x: number, y: number) => isInView(x, y) || awayAt(x, y) < (moat ? MOAT_REACHES + CLEAR_OF_TREES : 0) || isUnderEntrance(plan, x, y, CLEAR_OF_TREES);
  const approach = bend && carryOn(bend, {
    ...roadbed,
    isOpen: (x, y) => awayAt(x, y) > pastMoat + ROAD_OFF && toField([x, y]).every((v) => Math.abs(v) < inMap) && !isUnderEntrance(plan, x, y, ROAD_OFF) && !isOver(x, y, ROAD_OFF),
    trees: terrain.trees.map((tree) => turned([tree.x - site.x, tree.y - site.y], -turn)).filter(([x, y]) => !isFelled(x, y)),
  });
  if (approach) {
    const places = approach.path.map(({ at }) => toField(at as Point));
    const [low, high] = [0, 1].map((k) => places.map((at) => at[k])).reduce<[number[], number[]]>(([least, most], all) => [[...least, Math.min(...all)], [...most, Math.max(...all)]], [[], []]);
    heights.forEach((height, i) => {
      const column = i % field.size;
      const [x, y] = [positionOf(field, column), positionOf(field, (i - column) / field.size)];
      if (x < low[0] - BED.out || x > high[0] + BED.out || y < low[1] - BED.out || y > high[1] + BED.out) return;
      const [px, py] = inPlan(i);
      const road = onRoad(approach, px, py);
      bare[i] = 1 - smoothstep(WORN[0], WORN[1], road.away);
      const cut = moatAt(i, awayFrom.get(i) ?? Infinity, px, py);
      const share = (1 - smoothstep(BED.flat, BED.out, road.away)) * Math.max(0, 1 - cut / 0.25);
      heights[i] = height * (1 - share) + (level + road.height - BED.sunk * Math.min(1, road.along / BED.over)) * share;
      if (cut > 0) return;
      // A stream is shallower by what a causeway fills of it, and is a ford where the road could not climb over it in time.
      if (riverDepth[i] > 0) riverDepth[i] = Math.max(0, riverDepth[i] - Math.max(0, heights[i] - height));
      if (road.away > BED.flat) return;
      riverDepth[i] = Math.min(riverDepth[i], FORD);
      // Nor could it always climb over a lake, so soon after the low ground before a porch.
      letDown(i, heights[i] - BANK / 2);
    });
  }
  const isPlain = !approach;
  const furthest = Math.max(reach * 1.5, ...(approach?.path.map(({ at: [x, y] }) => Math.hypot(x, y) + BED.out + 1) ?? []));
  let trees = terrain.trees.flatMap((tree) => {
    if (Math.hypot(tree.x - site.x, tree.y - site.y) >= furthest) return [tree];
    const [x, y] = turned([tree.x - site.x, tree.y - site.y], -turn);
    if (!isPlain && (onRoad(approach, x, y).away < BESIDE_ROAD || isFelled(x, y))) return [];
    return [{ ...tree, ground: heightAt(levelled, tree.x, tree.y) }];
  });
  let grounds: Grounds | null = null;
  if (approach) {
    const [front] = entrancesOf(plan);
    const placed = trees.map((tree) => inFrame(front, ...(turned([tree.x - site.x, tree.y - site.y], -turn) as [number, number])));
    const railed = [...storeys.cells.values()].filter(({ id }) => isLevel.has(id)).map(({ centre }) => centre);
    const groundAt = (u: number, v: number) => lie.heightAt(...(outOfFrame(front, u, v) as [number, number]));
    const chance = chanceOf(plan.seed);
    grounds = layGrounds({
      heightAt: groundAt,
      isClear(u, v) {
        const [x, y] = outOfFrame(front, u, v);
        // The castle's nearest stone is known only to within a square of the land.
        if (awayAt(x, y) < pastMoat + (moat ? 0.8 : LAWN_OFF) || isUnderEntrance(plan, x, y, 0.4) || lie.isWet(x, y) || isOver(x, y, LAWN_OFF)) return false;
        const i = nearestTo(...(toField([x, y]) as [number, number]));
        // Nor on a beach.
        const beside = [2, -2, 2 * field.size, -2 * field.size].map((step) => lakes[terrain.lakeOf[i + step]]).find((lake) => lake);
        if (beside && heights[i] - beside.level < 0.8) return false;
        return terrain.snow[i] < 0.1 && !railed.some(([cx, cy]) => Math.hypot(cx - x, cy - y) < LAWN_OFF);
      },
      fromRoad: (u, v) => onRoad(approach, ...(outOfFrame(front, u, v) as [number, number])).away,
      trees: placed,
    }, inFrame(front, 0, 0), chance);
    trees = trees.filter((_, i) => !isKept(grounds!, ...(placed[i] as [number, number])));
  }
  // The map's drawing has z = -y, so a turn by `turn` in plan is the same turn about the drawing's upright.
  const toMap = new THREE.Matrix4().makeRotationY(turn).setPosition(site.x, level + SUNK, -site.y);
  const shaped = isPlain ? {} : { slope: slopes(levelled), riverDepth, moisture, bare, murk };
  return { terrain: { ...terrain, lakes, field: levelled, trees, ...shaped }, turn, toPlan: toMap.invert(), approach, grounds };
}

/** Beside a gorge, squares of ground steeper than this are out of bounds: whoever fell in could never climb out. */
const CLIFF = 1.6;
/** So far from the castle's middle it is the land's own river again. */
const CLIFFS_WITHIN = 60;
/** This near to the channel's middle, ground far under the castle's is the gorge's bed. Elsewhere it is a hillside, to be walked on. */
const BED_WITHIN = 14;
/** The road is never shut off, nor the squares of ground it goes over: their corners are no further than this from its middle. */
const ROAD_FREE = 3.6;

/**
 * The land as the player's bounds have it, across a river or a gorge. A gorge's cliffs are shut off like deep water. Under
 * the castle nothing is, for there its own walls keep the player in, also where a lake reaches in under it.
 */
export function boundsOf({ terrain, turn, approach }: Pick<CastleGround, 'terrain' | 'turn' | 'approach'>, storeys: Storeys): Terrain {
  const { field, site, riverDepth } = terrain;
  if (!site.channel) return terrain;
  const lakeOf = terrain.lakeOf.slice();
  const { size, spacing, heights } = field;
  const shut = riverDepth.slice();
  const within = new Set(storeys.plan.channel?.cells);
  for (let i = 0; i < heights.length; i++) {
    const column = i % size;
    const row = (i - column) / size;
    if (column === 0 || row === 0 || column === size - 1 || row === size - 1) continue;
    const [x, y] = [positionOf(field, column) - site.x, positionOf(field, row) - site.y];
    if (Math.hypot(x, y) > CLIFFS_WITHIN) continue;
    const [px, py] = turned([x, y], -turn);
    const cell = storeys.cellAt(px, py);
    if (storeys.isInside(cell) || cell !== undefined && within.has(cell)) {
      [shut[i], lakeOf[i]] = [0, -1];
      continue;
    }
    if (terrain.siteKind !== 'gorge') continue;
    const steepest = Math.max(...[1, -1, size, -size].map((step) => heights[i] - heights[i + step])) / spacing;
    const below = site.height - heights[i];
    if (approach && onRoad(approach, px, py).away < ROAD_FREE) continue;
    const isBed = below > 4 && fromChannel(site, x + site.x, y + site.y) < BED_WITHIN;
    if (below > 1 && (steepest > CLIFF || isBed)) shut[i] = Math.max(shut[i], 1);
  }
  return { ...terrain, riverDepth: shut, lakeOf };
}

/** A sky as it stands over the turned castle. */
export function turnSky(sky: Sky, turn: number): Sky {
  const seen = ({ x, y, z }: Direction): Direction => {
    const [px, py] = turned([x, y], -turn);
    return { x: px, y: py, z };
  };
  return {
    ...sky,
    sun: { ...sky.sun, direction: seen(sky.sun.direction) },
    moon: { ...sky.moon, direction: seen(sky.moon.direction) },
    direct: { ...sky.direct, direction: seen(sky.direct.direction) },
  };
}
