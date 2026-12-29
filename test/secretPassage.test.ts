// The secret passage (docs/UNDERGROUND.md): from a cellar out under the walls to a hidden mouth on the land, walked both ways
// by the player's own movement, in castles on their own land.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { beforeAll, describe, expect, it } from 'vitest';
import { bothLevels, buildLand, buildStone, planFor, terrainFor, type Outdoors, type Planned, type Stone } from '../src/castle/createCastle';
import { dressCastle } from '../src/castle/dressCastle';
import { passageLand } from '../src/castle/features/secretPassage';
import { floorOf, insideOf, passagePits, type SecretPassage } from '../src/castle/secretPassage';
import { isInPit, PITS_MAP } from '../src/castle/pits';
import { sightlinesOf } from '../src/castle/sight';
import { Storeys } from '../src/castle/storeys';
import { settle } from '../src/castle/wish';
import { dachshundByPassage } from '../src/heist/scenes/escapes';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import type { Point } from '../src/grid/grid';
import { BODY_HEIGHT, BODY_RADIUS, EYE_HEIGHT, STEP_HEIGHT } from '../src/player/measures';
import type { Level } from '../src/player/level';
import { openMeshLevel } from '../src/player/meshLevel';
import { placePlayer } from '../src/player/movement';
import { planInHooks } from './helpers/castleInHooks';
import { walkTo, type Waypoint } from './helpers/walkRoutes';

/** The page's own castles, whose passages end in each way there is. */
describe.each([
  ['comes out of a hillside', 28, 'hillside'], ['comes up by a hatch', 10, 'hatch'], ['goes down under a moat', 24, 'hillside'],
  ['is on a river', 19, 'hatch'], ['has fallen in', 22, 'fallen'],
] as const)('a secret passage that %s, of seed %i', (_, seed, mouth) => {
  const recipe = settle({}, seed);
  let planned: Planned;
  let stone: Stone;
  let land: Outdoors;
  let passage: SecretPassage;
  let level: Level;
  // Planned, dressed and built each in its own time: a slow machine took over a hook's ten seconds for the last two together.
  planInHooks(recipe, seed, false, (own) => { planned = own; });
  beforeAll(() => { planned = { ...planned, dressed: planned.dressed ?? dressCastle(planned.plan) }; });
  beforeAll(() => { stone = buildStone(recipe, seed, planned); });
  beforeAll(() => { land = buildLand(recipe, seed, planned); });
  beforeAll(() => {
    passage = land.onLand['secret passage']!;
    level = bothLevels(openMeshLevel(stone.level), openMeshLevel(land.level));
  });
  /** A place in it: so far from the cellar's wall, and to the right of its middle. */
  const at = (along: number, aside = 0): Point => [passage.from[0] + passage.out[0] * along + passage.out[1] * aside, passage.from[1] + passage.out[1] * along - passage.out[0] * aside];

  it('leaves from the wall of a room below the ground, and is no way of the plan', () => {
    const { room, cell, beyond, clearAt } = planned.plan.underground!.wayUnder!;
    expect(planned.plan.rooms.find(({ id }) => id === room)).toMatchObject({ floor: 0 });
    expect(planned.plan.openings.some(({ floor, between }) => floor === 0 && between.includes(cell) && between.includes(beyond))).toBe(false);
    expect(passage.mouth).toBe(mouth);
    if (mouth !== 'fallen') expect(passage.roofed).toBeGreaterThan(clearAt);
  });

  it('is walked from the cellar out to the wood and back', () => {
    const inside = insideOf(passage);
    const reach = mouth === 'fallen' ? passage.end - 1.6 : passage.end + 0.8;
    const out: Waypoint[] = Array.from({ length: Math.floor(reach / 0.5) + 1 }, (_, i) => ({ at: at(i * 0.5), height: NaN, name: `${i * 0.5} along the passage` }));
    const start = placePlayer(inside[0], -1.95, -inside[1], 0);
    const { player } = walkTo(level, start, out);
    // On the ground now, as high as that lies.
    if (mouth !== 'fallen') expect(player.y).toBeCloseTo(passageLand(land.ground, planned.plan).heightAt(player.x, -player.z), 1);
    walkTo(level, player, [...out.reverse(), { at: inside, height: -2, name: 'the cellar' }]);
  });

  it('is how the dachshund gets away in a heist, unless it has fallen in: up its steps, seen from the head’s coming out to the end', () => {
    const outside = { level, passage, gate: { x: 0, z: 0 }, trees: [], extent: { left: 0, right: 0, low: 0, top: 0 }, isWet: () => false };
    const escape = dachshundByPassage(outside);
    expect(escape === undefined).toBe(mouth === 'fallen');
    if (!escape) return;
    const { at, camera, seconds } = escape;
    const [first, last] = [at(0).body, at(seconds).body];
    expect(last.y - first.y).toBeGreaterThan(0.3);
    // On the floor all the way, and at the end on the ground beyond the mouth.
    for (let time = 0; time <= seconds; time += 0.1) {
      const { x, y, z } = at(time).body;
      // Two pieces of ground may meet just under it, with nothing between: then a hair to the side.
      const floor = level.surfaceBelow(x, z, y + 0.35, y - 0.35) ?? level.surfaceBelow(x + 0.01, z + 0.01, y + 0.35, y - 0.35) ?? NaN;
      expect(Math.abs(floor - y), `at ${time.toFixed(1)} s`).toBeLessThan(0.17);
      const eye = camera(time);
      expect(level.nearest(eye.x, eye.z, eye.y - 0.05, eye.y + 0.05, 0.05), `the camera at ${time.toFixed(1)} s`).toBeUndefined();
    }
    const along = (last.x - passage.from[0]) * passage.out[0] + (-last.z - passage.from[1]) * passage.out[1];
    expect(along).toBeGreaterThan(passage.end + 0.5);
  });

  it('has head room all the way, and is only wide enough for one', () => {
    for (let along = 0.3; along < passage.roofed - (mouth === 'fallen' ? 1.4 : 0.05); along += 0.1) {
      const [x, y] = at(along);
      const floor = floorOf(passage, along);
      expect(level.nearest(x, -y, floor + STEP_HEIGHT + 0.01, floor + BODY_HEIGHT, BODY_RADIUS), `${along}`).toBeUndefined();
      expect(level.nearest(x, -y, floor + STEP_HEIGHT + 0.01, floor + BODY_HEIGHT, 0.5), `${along}`).toBeDefined();
    }
  });

  it('is closed all round: whoever looks about in it sees stone, or out at its two ends', () => {
    const corners: number[] = [];
    for (const { positions, index, material } of land.stone) if (material !== 'Ledge plants') for (const i of index) corners.push(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
    const tree = new MeshBVH(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners), 3)));
    const ray = new THREE.Ray();
    let looks = 0;
    for (let along = 0.7; along < passage.roofed - (mouth === 'fallen' ? 1.4 : 0.7); along += 0.9) {
      const [x, y] = at(along);
      for (let i = 0; i < 700; i++) {
        const up = 1 - (2 * (i + 0.5)) / 700;
        const [level2, turn] = [Math.sqrt(1 - up * up), i * 2.39996];
        const [dx, dy] = [level2 * Math.cos(turn), level2 * Math.sin(turn)];
        ray.origin.set(x, floorOf(passage, along) + EYE_HEIGHT, -y);
        ray.direction.set(dx, up, -dy);
        looks++;
        const hit = tree.raycastFirst(ray, THREE.DoubleSide);
        if (hit && hit.face!.normal.dot(ray.direction) < 1e-4) continue;
        // Out at an end, along it: into the cellar, or up the open steps.
        const way = dx * passage.out[0] + dy * passage.out[1];
        const [gone, rise] = way < 0 ? [along / -way, up] : [(passage.roofed - along) / way, up];
        const aside = Math.abs(dx * passage.out[1] - dy * passage.out[0]) * gone;
        expect([aside < 0.36, Math.abs(rise * gone) < 2.6], `${along}, ${turn}, ${up}`).toEqual([true, true]);
      }
    }
    expect(looks).toBeGreaterThan(700);
  });

  it('shows stone to whoever looks into its mouth from any side, and never through to under the land', () => {
    if (mouth === 'fallen') return;
    const { roofed, end } = passage;
    const heightAt = ([x, y]: Point) => passageLand(land.ground, planned.plan).heightAt(x, y);
    const corners: number[] = [];
    for (const { positions, index, material } of land.stone) if (material !== 'Ledge plants') for (const i of index) corners.push(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]);
    const tree = new MeshBVH(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners), 3)));
    // The hole is drawn from a map, so its edge can lie half a point of that map further out.
    const [hole] = passagePits(passage);
    const past = PITS_MAP.across / PITS_MAP.points / 2;
    const alongs = hole.map(([x, y]) => (x - passage.from[0]) * passage.out[0] + (y - passage.from[1]) * passage.out[1]);
    const wide = Math.hypot(hole[1][0] - hole[2][0], hole[1][1] - hole[2][1]) / 2 + past;
    const [first, last] = [Math.min(...alongs) - past, Math.max(...alongs) + past];
    const through: string[] = [];
    let looks = 0;
    for (let turn = 0; turn < 12; turn++) {
      const eyeAt = at((roofed + end) / 2 + 2.5 * Math.cos((turn * Math.PI) / 6), 2.5 * Math.sin((turn * Math.PI) / 6));
      const eye = new THREE.Vector3(eyeAt[0], heightAt(eyeAt) + EYE_HEIGHT, -eyeAt[1]);
      for (let i = 0; i <= 40; i++) for (let k = 0; k <= 16; k++) {
        const [along, aside] = [first + ((last - first) * i) / 40, wide * (k / 8 - 1)];
        const target = at(along, aside);
        const ray = new THREE.Ray(eye, new THREE.Vector3(target[0], heightAt(target), -target[1]).sub(eye).normalize());
        const hit = tree.raycastFirst(ray, THREE.DoubleSide);
        looks++;
        // In at the end of its roof, one looks along the tunnel.
        const straight = ray.direction.x * passage.out[0] - ray.direction.z * passage.out[1];
        const roofAt = straight < 0 ? ray.at(((eye.x - passage.from[0]) * passage.out[0] + (-eye.z - passage.from[1]) * passage.out[1] - roofed) / -straight, new THREE.Vector3()) : undefined;
        const floor = floorOf(passage, roofed);
        if (roofAt && Math.abs((roofAt.x - passage.from[0]) * passage.out[1] - (-roofAt.z - passage.from[1]) * passage.out[0]) < 0.32 && roofAt.y > floor - 0.1 && roofAt.y < floor + 1.4 && (!hit || hit.point.distanceTo(eye) > roofAt.distanceTo(eye) - 1e-3)) continue;
        if (!hit || hit.distance > 8 || hit.face!.normal.dot(ray.direction) > -1e-6) through.push(`from ${turn}: ${along.toFixed(2)} along, ${aside.toFixed(2)} aside`);
      }
    }
    expect(looks).toBeGreaterThan(8000);
    expect(through).toEqual([]);
  });

  it('has the ground over it everywhere, but for a hole over its open steps', () => {
    const { heightAt } = passageLand(land.ground, planned.plan);
    for (let along = 0.2; along < passage.roofed - 0.1; along += 0.2) for (const aside of [-0.4, 0, 0.4]) expect(heightAt(...at(along, aside)) - floorOf(passage, along)).toBeGreaterThan(1);
    const pits = passagePits(passage);
    expect(pits).toHaveLength(mouth === 'fallen' ? 0 : 1);
    if (mouth !== 'fallen') expect([isInPit(pits, ...at((passage.roofed + passage.end) / 2)), isInPit(pits, ...at(passage.end + 0.2)), isInPit(pits, ...at(passage.roofed, 0.6))]).toEqual([true, false, false]);
  });

  it('is drawn from the cellar, and the cellar from it', () => {
    const { room, cell } = planned.plan.underground!.wayUnder!;
    const sight = sightlinesOf(stone.dressed);
    const [x, y] = stone.dressed.storeys.cells.get(cell)!.centre;
    expect(sight.from(x, y, -2).outside).toBe(true);
    expect(sight.from(...at(1), -2).rooms.has(room)).toBe(true);
  });
});

describe('a mouth among trees, of seed 32', () => {
  const recipe = settle({}, 32);
  let land: Outdoors;
  let planned: Planned;
  beforeAll(() => { planned = planFor(recipe, 32); });
  beforeAll(() => { land = buildLand(recipe, 32, planned); });

  it('has no tree standing in the way out of it, though trees grew there', () => {
    const { from, out, roofed, end } = land.onLand['secret passage']!;
    const inTheWay = (trees: readonly { x: number; y: number }[]) => trees.filter(({ x, y }) => {
      const at = new THREE.Vector3(x, 0, -y).applyMatrix4(land.ground.toPlan);
      const [dx, dy] = [at.x - from[0], -at.z - from[1]];
      const along = dx * out[0] + dy * out[1];
      return along > roofed && along < end + 1 && Math.abs(dx * out[1] - dy * out[0]) < 1;
    }).length;
    expect(inTheWay(terrainFor(recipe, planned.plan.seed).trees)).toBeGreaterThan(0);
    expect(inTheWay(land.ground.terrain.trees)).toBe(0);
  });
});

describe('the page’s castles', () => {
  const plans: FloorPlan[] = [];
  // A few in each hook, for each to have a hook's own time.
  for (const seeds of [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16]]) beforeAll(() => { for (const seed of seeds) plans.push(planFor(settle(seed % 2 ? {} : { floorsBelow: 2 }, seed), seed).plan); });

  it('nearly all have a passage where they have rooms below, and none comes up by a gate', () => {
    const dug = plans.filter(({ rooms }) => rooms.some(({ floor, kind }) => floor === 0 && ['cellar', 'storeRoom', 'crypt'].includes(kind)));
    const ways = dug.flatMap((plan) => (plan.underground!.wayUnder ? [{ plan, way: plan.underground!.wayUnder }] : []));
    expect(dug.length).toBeGreaterThan(8);
    expect(ways.length).toBeGreaterThan(dug.length * 0.7);
    for (const { plan, way } of ways) {
      // Its line, and its walls to each side, go through nothing that is dug.
      const storeys = new Storeys(plan);
      for (let along = 0.2; along < way.clearAt + 6; along += 0.2) for (const aside of [-0.45, 0, 0.45]) {
        const [x, y] = [0, 1].map((k) => (way.edge[0][k] + way.edge[1][k]) / 2 + way.out[k] * along + [way.out[1], -way.out[0]][k] * aside);
        const cell = storeys.cellAt(x, y);
        expect([0, -1].map((floor) => typeof storeys.at(floor, cell) === 'object')).toEqual([false, false]);
        expect(cell !== undefined && storeys.sunken.has(cell)).toBe(false);
      }
      const [mx, my] = [0, 1].map((k) => (way.edge[0][k] + way.edge[1][k]) / 2 + way.out[k] * (way.clearAt + 4));
      for (const { edge: [p, q] } of plan.gates) expect(Math.hypot((p[0] + q[0]) / 2 - mx, (p[1] + q[1]) / 2 - my)).toBeGreaterThan(7);
    }
  });
});
