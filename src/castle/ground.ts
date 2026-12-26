// The castle on its terrain. Everything of the castle's is in the plan's coordinates, and the land is brought to them:
// turned so that the front gate has the easiest way up to it, and made level under the walls.
import * as THREE from 'three';
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import type { Sky } from '../sky/sky';
import type { Direction } from '../sky/sun';
import { blur } from '../terrain/cover';
import { heightAt, positionOf, slopes, valueAt } from '../terrain/heightfield';
import { smoothstep } from '../terrain/noise';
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

/** Of the ways out from the castle, the one with the gentlest and driest ground: that is where its gate should face. */
export function easiestWay({ field, site, lakeOf, lakes, riverDepth }: Terrain): number {
  const depth = Float32Array.from(lakeOf, (lake, i) => (lake >= 0 ? lakes[lake].level - field.heights[i] : riverDepth[i]));
  let best = { angle: 0, score: Infinity };
  for (let way = 0; way < WAYS; way++) {
    const angle = (way / WAYS) * 2 * Math.PI;
    let [score, last] = [0, heightAt(field, site.x + Math.cos(angle) * 20, site.y + Math.sin(angle) * 20)];
    for (let t = 22; t <= 80; t += 2) {
      const [x, y] = [site.x + Math.cos(angle) * t, site.y + Math.sin(angle) * t];
      const height = heightAt(field, x, y);
      // What is near the gate matters most.
      score += (Math.max(0, Math.abs(height - last) / 2 - 0.25) + (valueAt(field, depth, x, y) > 0.3 ? 1.5 : 0)) * (90 - t);
      last = height;
    }
    if (score < best.score) best = { angle, score };
  }
  return best.angle;
}

/** Every plan's front gate faces this way, along its diagonal. */
const GATE_FACES = -(3 / 4) * Math.PI;

/** How far a plan is turned on a terrain, for its front gate to face the easiest way. */
export const turnFor = (terrain: Terrain): number => easiestWay(terrain) - GATE_FACES;

/** The land round a moat is level this much further out, for its far bank to stand as high as its near one. */
const PAST_MOAT = 0.8;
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
  const inPlan = (i: number): Point => {
    const column = i % field.size;
    return turned([positionOf(field, column) - site.x, positionOf(field, (i - column) / field.size) - site.y], -turn);
  };
  heights.forEach((height, i) => {
    const column = i % field.size;
    const [x, y] = [positionOf(field, column) - site.x, positionOf(field, (i - column) / field.size) - site.y];
    if (Math.abs(x) > reach || Math.abs(y) > reach) return;
    const [px, py] = turned([x, y], -turn);
    let toStone = Infinity;
    for (const [mx, my] of stone) toStone = Math.min(toStone, (px - mx) ** 2 + (py - my) ** 2);
    let nearest = toStone;
    for (const [mx, my] of middles) nearest = Math.min(nearest, (px - mx) ** 2 + (py - my) ** 2);
    apart.set(i, Math.sqrt(nearest) - LEVEL_WITHIN - further);
    const own = smoothstep(LEVEL_WITHIN + further, OWN_BEYOND + further, Math.sqrt(nearest));
    heights[i] = level * (1 - own) + height * own - groundFall(plan, px, py);
    if (outer.length === 0 && !hasGrounds) return;
    let away = Math.sqrt(toStone) - CELL_REACH;
    for (const [[mx, my], radius] of outer) away = Math.min(away, Math.hypot(px - mx, py - my) - radius);
    awayFrom.set(i, away);
    if (!moat) return;
    const depth = moatDepth(plan, moat, away, px, py);
    if (depth <= 0) return;
    // Off the edge of a rock there is nothing to cut.
    heights[i] = Math.min(heights[i], level - depth);
    if (!moat.isWet) return;
    const water = level + MOAT_WATER - heights[i];
    if (terrain.lakeOf[i] < 0 && riverDepth[i] === 0 && water > 0) [riverDepth[i], murk[i]] = [water, water * STILL_WATER];
    moisture[i] = Math.max(moisture[i], 0.6);
  });

  // The land of the grounds is eased: its hollows filled and its humps taken off, but for what is steep or by the water.
  if (hasGrounds) {
    const smooth = blur(heights, field.size, EASED.over);
    const wet = blur(Float32Array.from(heights, (_, i) => (terrain.lakeOf[i] >= 0 || terrain.riverDepth[i] > 0 ? 1 : 0)), field.size, 2);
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
  const lie: Lie = {
    heightAt: (x, y) => heightAt(levelled, ...(toField([x, y]) as [number, number])) - level,
    isWet: (x, y) => { const i = nearestTo(...(toField([x, y]) as [number, number])); return terrain.lakeOf[i] >= 0 || riverDepth[i] > 0; },
  };
  const bend = layApproach(plan, lie);
  const inMap = (field.size / 2) * field.spacing - 8;
  const awayAt = (x: number, y: number) => awayFrom.get(nearestTo(...(toField([x, y]) as [number, number]))) ?? Infinity;
  const pastMoat = moat ? MOAT_REACHES : 0;
  const approach = bend && carryOn(bend, {
    ...lie,
    isOpen: (x, y) => awayAt(x, y) > pastMoat + ROAD_OFF && toField([x, y]).every((v) => Math.abs(v) < inMap) && !isUnderEntrance(plan, x, y, ROAD_OFF),
    trees: terrain.trees.map((tree) => turned([tree.x - site.x, tree.y - site.y], -turn)),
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
      const cut = moat ? moatDepth(plan, moat, awayFrom.get(i) ?? Infinity, px, py) : 0;
      const share = (1 - smoothstep(BED.flat, BED.out, road.away)) * Math.max(0, 1 - cut / 0.25);
      heights[i] = height * (1 - share) + (level + road.height - BED.sunk * Math.min(1, road.along / BED.over)) * share;
    });
  }
  const isPlain = !approach;
  /** From the end of the first bend one sees the gate's towers. */
  const [foot, gate] = [approach?.path[approach.posts].at, entrancesOf(plan)[0].at];
  const isInView = (x: number, y: number) => {
    const [ex, ey] = [gate[0] - foot![0], gate[1] - foot![1]];
    const share = Math.min(1, Math.max(-0.2, ((x - foot![0]) * ex + (y - foot![1]) * ey) / (ex * ex + ey * ey)));
    return Math.hypot(x - foot![0] - ex * share, y - foot![1] - ey * share) < IN_VIEW;
  };
  const furthest = Math.max(reach * 1.5, ...(approach?.path.map(({ at: [x, y] }) => Math.hypot(x, y) + BED.out + 1) ?? []));
  let trees = terrain.trees.flatMap((tree) => {
    if (Math.hypot(tree.x - site.x, tree.y - site.y) >= furthest) return [tree];
    const [x, y] = turned([tree.x - site.x, tree.y - site.y], -turn);
    if (!isPlain && (isInView(x, y) || onRoad(approach, x, y).away < BESIDE_ROAD || (moat ? awayFrom.get(nearestTo(tree.x, tree.y)) ?? Infinity : Infinity) < MOAT_REACHES + CLEAR_OF_TREES || isUnderEntrance(plan, x, y, CLEAR_OF_TREES))) return [];
    return [{ ...tree, ground: heightAt(levelled, tree.x, tree.y) }];
  });
  let grounds: Grounds | null = null;
  if (approach) {
    const [front] = entrancesOf(plan);
    const placed = trees.map((tree) => inFrame(front, ...(turned([tree.x - site.x, tree.y - site.y], -turn) as [number, number])));
    const railed = [...storeys.cells.values()].filter(({ id }) => isLevel.has(id)).map(({ centre }) => centre);
    grounds = layGrounds({
      heightAt: (u, v) => lie.heightAt(...(outOfFrame(front, u, v) as [number, number])),
      isClear(u, v) {
        const [x, y] = outOfFrame(front, u, v);
        // The castle's nearest stone is known only to within a square of the land.
        if (awayAt(x, y) < pastMoat + (moat ? 0.8 : LAWN_OFF) || isUnderEntrance(plan, x, y, 0.4) || lie.isWet(x, y)) return false;
        const i = nearestTo(...(toField([x, y]) as [number, number]));
        // Nor on a beach.
        const beside = [2, -2, 2 * field.size, -2 * field.size].map((step) => terrain.lakes[terrain.lakeOf[i + step]]).find((lake) => lake);
        if (beside && heights[i] - beside.level < 0.8) return false;
        return terrain.snow[i] < 0.1 && !railed.some(([cx, cy]) => Math.hypot(cx - x, cy - y) < LAWN_OFF);
      },
      fromRoad: (u, v) => onRoad(approach, ...(outOfFrame(front, u, v) as [number, number])).away,
      trees: placed,
    }, inFrame(front, 0, 0), chanceOf(plan.seed));
    trees = trees.filter((_, i) => !isKept(grounds!, ...(placed[i] as [number, number])));
  }
  // The map's drawing has z = -y, so a turn by `turn` in plan is the same turn about the drawing's upright.
  const toMap = new THREE.Matrix4().makeRotationY(turn).setPosition(site.x, level + SUNK, -site.y);
  const shaped = isPlain ? {} : { slope: slopes(levelled), riverDepth, moisture, bare, murk };
  return { terrain: { ...terrain, field: levelled, trees, ...shaped }, turn, toPlan: toMap.invert(), approach, grounds };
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
