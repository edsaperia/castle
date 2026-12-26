// The castle on its terrain. Everything of the castle's is in the plan's coordinates, and the land is brought to them:
// turned so that the front gate has the easiest way up to it, and made level under the walls.
import * as THREE from 'three';
import { CHANNEL_ANGLE } from '../floorplan/channel';
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import type { Sky } from '../sky/sky';
import type { Direction } from '../sky/sun';
import { heightAt, positionOf, valueAt } from '../terrain/heightfield';
import { smoothstep } from '../terrain/noise';
import { fromChannel } from '../terrain/site';
import type { Terrain } from '../terrain/terrain';
import { groundFall, startOut } from './entrances';
import type { Storeys } from './storeys';

export interface CastleGround {
  /** The land, quite level under the castle. In the map's own coordinates. */
  terrain: Terrain;
  /** How far the plan is turned on the map, anticlockwise, in radians. */
  turn: number;
  /** From the map's drawing coordinates to the plan's. */
  toPlan: THREE.Matrix4;
}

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

/** `alsoLevel` is more cells, on the land, to be level like those of the castle. */
export function layGround(terrain: Terrain, plan: FloorPlan, storeys: Storeys, alsoLevel: readonly string[] = []): CastleGround {
  const { field, site } = terrain;
  const turn = turnFor(terrain);
  const isLevel = new Set(alsoLevel);
  const middles: Point[] = [...storeys.cells.values()].filter(({ id }) => storeys.isInside(id) || isLevel.has(id)).map(({ centre }) => centre);
  for (const { inward, edge: [p, q] } of plan.gates) {
    for (let out = 1; out <= Math.max(FORECOURT, startOut(plan) + 1); out++) middles.push([(p[0] + q[0]) / 2 - inward[0] * out, (p[1] + q[1]) / 2 - inward[1] * out]);
  }

  const heights = field.heights.slice();
  const reach = plan.footprint.radius + OWN_BEYOND + 4;
  const level = site.height;
  heights.forEach((height, i) => {
    const column = i % field.size;
    const [x, y] = [positionOf(field, column) - site.x, positionOf(field, (i - column) / field.size) - site.y];
    if (Math.abs(x) > reach || Math.abs(y) > reach) return;
    // A river or a gorge runs on under the castle as it was.
    if (fromChannel(site, x + site.x, y + site.y) < (site.channel?.halfWidth ?? 0)) return;
    const [px, py] = turned([x, y], -turn);
    let nearest = Infinity;
    for (const [mx, my] of middles) nearest = Math.min(nearest, (px - mx) ** 2 + (py - my) ** 2);
    const own = smoothstep(LEVEL_WITHIN, OWN_BEYOND, Math.sqrt(nearest));
    heights[i] = level * (1 - own) + height * own - groundFall(plan, px, py);
  });
  const levelled = { ...field, heights };
  const trees = terrain.trees.map((tree) => (Math.hypot(tree.x - site.x, tree.y - site.y) < reach * 1.5
    ? { ...tree, ground: heightAt(levelled, tree.x, tree.y) } : tree));
  // The map's drawing has z = -y, so a turn by `turn` in plan is the same turn about the drawing's upright.
  const toMap = new THREE.Matrix4().makeRotationY(turn).setPosition(site.x, level + SUNK, -site.y);
  return { terrain: { ...terrain, field: levelled, trees }, turn, toPlan: toMap.invert() };
}

/** Beside a gorge, squares of ground steeper than this are out of bounds: whoever fell in could never climb out. */
const CLIFF = 1.6;
/** So far from the castle's middle it is the land's own river again. */
const CLIFFS_WITHIN = 60;

/**
 * The land as the player's bounds have it, across a river or a gorge. A gorge's cliffs are shut off like deep water. Under
 * the castle nothing is, for there its own walls keep the player in.
 */
export function boundsOf({ terrain, turn }: Pick<CastleGround, 'terrain' | 'turn'>, storeys: Storeys): Terrain {
  const { field, site, riverDepth } = terrain;
  if (!site.channel) return terrain;
  const { size, spacing, heights } = field;
  const shut = riverDepth.slice();
  const within = new Set(storeys.plan.channel?.cells);
  for (let i = 0; i < heights.length; i++) {
    const column = i % size;
    const row = (i - column) / size;
    if (column === 0 || row === 0 || column === size - 1 || row === size - 1) continue;
    const [x, y] = [positionOf(field, column) - site.x, positionOf(field, row) - site.y];
    if (Math.hypot(x, y) > CLIFFS_WITHIN) continue;
    const cell = storeys.cellAt(...turned([x, y], -turn));
    if (storeys.isInside(cell) || cell !== undefined && within.has(cell)) {
      shut[i] = 0;
      continue;
    }
    if (terrain.siteKind !== 'gorge') continue;
    const steepest = Math.max(...[1, -1, size, -size].map((step) => heights[i] - heights[i + step])) / spacing;
    const below = site.height - heights[i];
    if (below > 1 && (steepest > CLIFF || below > 4)) shut[i] = Math.max(shut[i], 1);
  }
  return { ...terrain, riverDepth: shut };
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
