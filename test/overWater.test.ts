import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { beforeAll, describe, expect, it } from 'vitest';
import { bothLevels, buildLand, buildStone, DEMO_RECIPE, planFor, terrainFor, type Castle, type Planned, type Stone } from '../src/castle/createCastle';
import type { Point } from '../src/grid/grid';
import { tick } from '../src/player/movement';
import { groundGeometry } from '../src/render/terrainView';
import { openMeshLevel } from '../src/player/meshLevel';
import { heightAt } from '../src/terrain/heightfield';
import { facesOf } from './helpers/castleChecks';
import { looker, lookRound, standCastle, walkEveryRoute } from './helpers/grandChecks';
import { USUAL_RECIPE } from './helpers/usualRecipe';
import { walkTo } from './helpers/walkRoutes';

/** One of each kind of site, with the keep on the far bank in the first and on a great bridge in the second. The bed is this far down. */
const CASES = [['river', 150, false, 2.05], ['gorge', 1, true, 9.05]] as const;

/** Places in the plan: so many cells in from the gate's side, from the channel's middle, and so many along it. */
const CELL = 1.7071;
const placeOf = (a: number, b: number): Point => [((a - b) * CELL) / Math.SQRT2, ((a + b) * CELL) / Math.SQRT2];

describe.each(CASES)('a castle across a %s', (siteKind, seed, keepOnBridge, bed) => {
  let castle: Castle;
  /** How high the land is at a place in the plan. */
  let landAt: (at: Point) => number;
  // Its stone and its land are each made in a hook of their own: together they took over 10 s on CI.
  const recipe = { ...DEMO_RECIPE, siteKind };
  let [planned, stone]: [Planned?, Stone?] = [];
  beforeAll(() => {
    planned = planFor(recipe, seed);
    stone = buildStone(recipe, seed, planned);
  });
  beforeAll(() => {
    const { plan, dressed, level } = stone!;
    const { ground, onLand, start, level: land } = buildLand(recipe, seed, planned);
    castle = { plan, dressed, ground, onLand, start, level: bothLevels(openMeshLevel(level), openMeshLevel(land)) };
    const { terrain, toPlan } = castle.ground;
    const toMap = toPlan.clone().invert();
    landAt = ([x, y]) => {
      const at = new THREE.Vector3(x, 0, -y).applyMatrix4(toMap);
      return heightAt(terrain.field, at.x, -at.z) - at.y;
    };
  }, 60_000);

  it('is walked on its land along every route to the top room', () => {
    expect(castle.plan.channel).toMatchObject({ kind: siteKind, keepOnBridge });
    walkEveryRoute(castle);
  });
  it('has no holes, and draws all that can be seen', () => lookRound(castle));

  it('stands with the water right under its channel, and level banks to either side', () => {
    for (let b = -12; b <= 12; b++) {
      expect(landAt(placeOf(0, b))).toBeLessThan(-bed + 0.6);
      expect(landAt(placeOf(0, b))).toBeGreaterThan(-bed - 0.6);
    }
    for (const id of castle.plan.rooms.filter(({ kind }) => kind === 'courtyard').flatMap(({ cells }) => cells)) expect(Math.abs(landAt(castle.dressed.storeys.cells.get(id)!.centre))).toBeLessThan(0.15);
  });

  it('stands on piers that go down into the bed, just where the plan has them', () => {
    const piers = castle.plan.channel!.bridges.flatMap((bridge) => bridge.piers);
    expect(piers.length).toBeGreaterThan(3);
    for (const [x, y] of piers) {
      // Stone all the way from under the bed to where the vaults spring, 0.3 thick or more.
      const [foot, head] = [landAt([x, y]) - 0.4, (castle.plan.channel!.lowest - 1) * 2 - 2.8];
      for (let z = foot; z < head; z += 0.4) expect(castle.level.nearest(x, -y, z, z + 0.1, 0.5), `at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)} up`).toBeDefined();
    }
  });

  it('is closed underneath: from the water one sees only stone and sky', () => {
    const { tree, owners } = facesOf(castle.dressed);
    const land = new MeshBVH(groundGeometry(castle.ground.terrain).applyMatrix4(castle.ground.toPlan), { indirect: true });
    const ray = new THREE.Ray();
    let [met, backs] = [0, 0];
    const rooms = new Set<string>();
    for (const a of [-1.6, -0.7, 0.4, 1.3]) {
      for (let b = -13.3; b < 13; b += 1.1) {
        const [x, y] = placeOf(a, b);
        const eye = siteKind === 'river' ? -0.8 : -3.5;
        // Not from inside a pier.
        if (castle.level.nearest(x, -y, eye - 0.1, eye + 0.1, 0.5)) continue;
        for (let i = 0; i < 40; i++) {
          const up = (i + 0.5) / 40;
          const [level, turn] = [Math.sqrt(1 - up * up), i * 2.39996];
          ray.origin.set(x, eye, -y);
          ray.direction.set(level * Math.cos(turn), up, level * Math.sin(turn));
          const hit = tree.raycastFirst(ray, THREE.DoubleSide);
          if (!hit) continue;
          const earth = land.raycastFirst(ray, THREE.DoubleSide);
          if (earth && earth.distance < hit.distance) continue;
          met++;
          if (owners[hit.faceIndex!] !== 'outside') rooms.add(owners[hit.faceIndex!]);
          else if (hit.face!.normal.dot(ray.direction) > 1e-4) backs++;
        }
      }
    }
    expect(met).toBeGreaterThan(1000);
    // Through an open door, or bars, one may see a room.
    const { storeys } = castle.dressed;
    const isSeenInto = (id: string) => [...storeys.plan.openings, ...storeys.grilles].some(({ floor, between }) => {
      const [one, other] = between.map((cell) => storeys.at(floor, cell));
      return [[one, other], [other, one]].some(([a, b]) => typeof a === 'object' && a.id === id && (b === undefined || (typeof b === 'object' && b.openToSky)));
    });
    expect([...rooms].filter((id) => !isSeenInto(id))).toEqual([]);
    expect(backs / met).toBeLessThan(0.002);
  });

  it('keeps the player out of the water, from its courts and from the land outside', () => {
    const inwards = [placeOf(1, 0), placeOf(-1, 0)].map(([x, y]) => [x / CELL, y / CELL] as const);
    /** Walks a way for ten seconds. */
    const walk = ([x, y]: Point, [dx, dy]: readonly [number, number]) => {
      let player = { ...castle.start, x, y: 0.05, z: -y, yaw: Math.atan2(-dx, dy) };
      for (let i = 0; i < 600; i++) player = tick(castle.level, player, { right: 0, forward: 1, fast: true });
      return player;
    };
    let tried = 0;
    // The player may wade at a river's edge, but not down to its bed.
    // From cells on the banks beside open water, and from beyond the walls at both ends, as far as the channel runs straight.
    const { storeys } = castle.dressed;
    for (const [side, way] of [[-1, inwards[0]], [1, inwards[1]]] as const) {
      for (let b = -16; b <= 16; b++) {
        const from = placeOf(side * 3.6, b);
        const here = storeys.at(1, storeys.cellAt(...from));
        const beyond = storeys.at(1, storeys.cellAt(...placeOf(side * 2, b)));
        if (beyond !== undefined || (here !== undefined && (here === 'solid' || !here.openToSky))) continue;
        tried++;
        expect(walk(from, way).y, `from ${from.map((v) => v.toFixed(1)).join(', ')}`).toBeGreaterThan(siteKind === 'river' ? -1.9 : -1.6);
      }
    }
    expect(tried).toBeGreaterThan(8);
  });
});

describe('the road to a castle across a gorge', () => {
  it('is never shut off, though the hillside falls away beside it', () => {
    // Here the road's foot is more than 6 m below the gate.
    const { ground, level, start } = buildLand({ ...DEMO_RECIPE, siteKind: 'gorge' }, 3154);
    const { path } = ground.approach!;
    expect(Math.min(...path.map(({ height }) => height))).toBeLessThan(-3);
    walkTo(openMeshLevel(level), start, path.map(({ at }, i) => ({ at, height: NaN, name: `place ${i} of the road` })).reverse());
  });
});

describe('a moat beside a river', () => {
  it.each([150, 2])('runs out before the bank, so that its water never stands over the river: seed %i', (seed) => {
    const recipe = { ...USUAL_RECIPE, siteKind: 'river', entrance: 'moat' } as const;
    const planned = planFor(recipe, seed);
    const { field: { size, heights }, riverDepth } = buildLand(recipe, seed, planned).ground.terrain;
    const river = terrainFor(recipe, planned.plan.seed).riverDepth;
    let [cut, highest] = [0, 0];
    heights.forEach((height, i) => {
      if (river[i] > 0 || riverDepth[i] === 0) return;
      cut++;
      // How far the moat's water stands over the river's, wherever they meet.
      for (const next of [i - 1, i + 1, i - size, i + size]) if (river[next] > 0) highest = Math.max(highest, height + riverDepth[i] - heights[next] - river[next]);
    });
    expect(highest).toBe(0);
    expect(cut).toBeGreaterThan(20);
  });
});

describe('stones fallen from a broken tower', () => {
  let castle: ReturnType<typeof standCastle>;
  beforeAll(() => { castle = standCastle({ siteKind: 'river' }, 1); });

  it('do not hang over the water', () => {
    // Here the tower over the river has lost its spire.
    const { storeys } = castle.dressed;
    const see = looker(castle);
    let looks = 0;
    for (const { id, centre: [x, y] } of storeys.cells.values()) {
      if (!storeys.isOverChannel(id) || storeys.isInside(id) || castle.plan.channel!.cells.includes(id)) continue;
      for (let dx = -0.6; dx <= 0.6; dx += 0.15) for (let dy = -0.6; dy <= 0.6; dy += 0.15) {
        // Clear of the walls themselves, and of the piers under them.
        if ([0, 1, 2, 3, 4, 5, 6, 7].some((i) => storeys.isInside(storeys.cellAt(x + dx + Math.cos((i * Math.PI) / 4) * 0.55, y + dy + Math.sin((i * Math.PI) / 4) * 0.55)))) continue;
        looks++;
        expect(see([x + dx, y + dy, 1.5], [0, 0, -1]), `over ${id}`).toBeNull();
      }
    }
    expect(looks).toBeGreaterThan(500);
  });
});
