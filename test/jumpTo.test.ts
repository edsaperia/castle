// Where a jump gets one anywhere (src/player/jumpTo.ts): there its button comes up in a heist, and nowhere else.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { settle } from '../src/castle/wish';
import { buildNavGraph, type NavGraph } from '../src/guards/navigation';
import { jumpTo } from '../src/player/jumpTo';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer } from '../src/player/movement';
import type { Level } from '../src/player/level';
import { standInHooks } from './helpers/castleInHooks';

/** A box from one corner to the other; y is up. One unit is 2 m, and a player at the middle faces -z. */
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const floor = box(-20, -0.1, -20, 20, 0, 20);
const me = { ...placePlayer(0, 0, 0), standing: true };
const from = (...solids: THREE.BufferGeometry[]) => jumpTo(createMeshLevel(solids), me);

describe('where a jump gets one', () => {
  it('is up on to what is too high to step on and no higher than a jump goes', () => {
    expect(from(floor, box(-1, 0, -2, 1, 0.3, -0.5))).toMatchObject({ x: expect.closeTo(0), y: expect.closeTo(0.3) });
    expect(from(floor, box(-1, 0, -2, 1, 0.15, -0.5))).toBeUndefined();
    expect(from(floor, box(-1, 0, -2, 1, 0.6, -0.5))).toBeUndefined();
  });

  it('is over a low wall, and over a gap', () => {
    expect(from(floor, box(-3, 0, -0.6, 3, 0.35, -0.5))).toBeDefined();
    expect(from(box(-20, -0.1, -0.15, 20, 0, 20), box(-20, -0.1, -20, 20, 0, -0.95))).toBeDefined();
    // Too wide for it, or with nothing on the far side.
    expect(from(box(-20, -0.1, -0.15, 20, 0, 20), box(-20, -0.1, -20, 20, 0, -2))).toBeUndefined();
    expect(from(box(-20, -0.1, -0.15, 20, 0, 20))).toBeUndefined();
  });

  it('is nowhere on a bare floor, at a wall, up or down a stair, from the air or in a crouch', () => {
    expect(from(floor)).toBeUndefined();
    expect(from(floor, box(-3, 0, -2, 3, 3, -0.5))).toBeUndefined();
    const stair = Array.from({ length: 12 }, (_, i) => box(-1, 0, -0.5 - i * 0.15, 1, (i + 1) * 0.1, -0.35 - i * 0.15));
    expect(from(floor, ...stair)).toBeUndefined();
    const table = createMeshLevel([floor, box(-1, 0, -2, 1, 0.3, -0.5)]);
    expect(jumpTo(table, me)).toBeDefined();
    expect(jumpTo(table, { ...me, standing: false })).toBeUndefined();
    expect(jumpTo(table, { ...me, crouching: true })).toBeUndefined();
    expect(jumpTo(table, me, Math.PI)).toBeUndefined();
  });
});

describe('on the ways of a castle', () => {
  let [level, graph] = [] as unknown as [Level, NavGraph];
  const recipe = settle(castleNamed('goosemere')!.recipe, 3);
  standInHooks(recipe, 3, (castle) => { [level, graph] = [castle.level, buildNavGraph(castle.dressed.storeys)]; });
  let [asked, found, slowest] = [0, 0, 0];
  beforeAll(() => {
    // From place to place, facing the way one goes.
    for (let id = 0; id < graph.x.length && asked < 600; id += 7) for (const to of graph.next[id].slice(0, 2)) {
      const height = graph.height[id];
      if (Number.isNaN(height)) continue;
      const [dx, dz] = [graph.x[to] - graph.x[id], -(graph.y[to] - graph.y[id])];
      const began = performance.now();
      if (jumpTo(level, { ...placePlayer(graph.x[id], height, -graph.y[id], Math.atan2(-dx, -dz)), standing: true })) found++;
      slowest = Math.max(slowest, performance.now() - began);
      asked++;
    }
    console.info(`${found} of ${asked}, the slowest ${slowest.toFixed(1)} ms`);
  });

  it('it comes up seldom, for nobody has to jump there', () => {
    expect(asked).toBeGreaterThan(300);
    expect(found / asked).toBeLessThan(0.05);
  });
});
