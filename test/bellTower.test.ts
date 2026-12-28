// The bell tower seen as somebody sets out for it (src/heist/scenes/bellTower.ts): when it is shown, and that the picture
// comes down it through open air, in castles as Belfry Crag has them.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids } from '../src/castle/createCastle';
import { type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { buildNavGraph } from '../src/guards/navigation';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { downTheTower, towerOf, type Tower } from '../src/heist/scenes/bellTower';
import type { Shot } from '../src/heist/scenes/shots';
import { timelineOf } from '../src/heist/scenes/timeline';
import { heistRecipe } from '../src/heist/writeAsk';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';
import { dressedInHooks } from './helpers/castleInHooks';

it('comes between the castle from above and whoever is going there, and not when they are late or fly in', () => {
  const parts = (more: object) => timelineOf({ hasThing: false, isLate: false, hasBells: true, ...more }).pieces.map(({ part }) => part);
  expect(parts({})).toEqual(['closing', 'plan', 'down', 'above', 'bells', 'opening']);
  expect(parts({ isStill: true })).toEqual(['closing', 'plan', 'bells', 'opening']);
  expect(parts({ isLate: true })).not.toContain('bells');
  expect(parts({ isFlown: true })).not.toContain('bells');
  expect(parts({ hasBells: false })).not.toContain('bells');
});

describe.each([1, 2, 3])('down the bell tower of Belfry Crag %i', (seed) => {
  let [dressed, level, tower, shot] = [] as unknown as [DressedCastle, Level, Tower, Shot];
  dressedInHooks(heistRecipe(settle(castleNamed('belfry-crag')!.recipe, seed), seed), seed, true, (own) => { dressed = own; });
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); });
  beforeAll(() => {
    const graph = buildNavGraph(dressed.storeys);
    const { plan } = planFromAnswer(dressed, graph, level)!;
    const beat = plan.beats.find(({ where }) => where.room === dressed.bells!.room)!;
    tower = towerOf(dressed.bells!, beat, graph);
    shot = downTheTower(level, tower);
  });

  it('stays in the tower, clear of its stone and of its bells', () => {
    for (let share = 0; share <= 1.0001; share += 0.05) {
      const { x, y, z } = shot(share);
      expect(level.nearest(x, z, y - 0.05, y + 0.05, 0.08), `at ${share.toFixed(2)}`).toBeUndefined();
      expect(y).toBeLessThan(tower.under);
      expect(dressed.storeys.at(1 + Math.floor(tower.thing.y / 2), dressed.storeys.cellAt(x, -z))).toMatchObject({ id: dressed.bells!.room });
    }
  });
  it('begins looking up at the bells, and ends looking down at what is to be had', () => {
    const [first, last] = [shot(0), shot(1)];
    expect(first.pitch).toBeGreaterThan(0.6);
    expect(first.y - last.y).toBeGreaterThan(2);
    const [dx, dy, dz] = [tower.thing.x - last.x, tower.thing.y - last.y, tower.thing.z - last.z];
    const long = Math.hypot(dx, dy, dz);
    // Straight at it, and near enough to see it: 6 m. It lies among the things on a desk, so the air 40 cm over it is what has to be clear.
    const ahead = [-Math.sin(last.yaw) * Math.cos(last.pitch), Math.sin(last.pitch), -Math.cos(last.yaw) * Math.cos(last.pitch)];
    expect((dx * ahead[0] + dy * ahead[1] + dz * ahead[2]) / long).toBeGreaterThan(0.98);
    expect(long).toBeLessThan(3);
    const over = Math.hypot(dx, dy + 0.2, dz);
    expect(level.cast!(last.x, last.y, last.z, dx / over, (dy + 0.2) / over, dz / over, over)).toBeUndefined();
  });
});
