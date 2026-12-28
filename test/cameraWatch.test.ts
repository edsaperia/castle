// The camera past the guards, as somebody walks through the scenes by the way that was found (#327's players put it first):
// it keeps the guard and the way out in view, and does not jump. `npm run camerawatch` looks at nine castles.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { castleSolids } from '../src/castle/createCastle';
import { createSnuffed } from '../src/castle/snuffed';
import { evading } from '../src/minigames/evade/onPage';
import { watchIn } from '../src/minigames/evade/place';
import { createMeshLevel } from '../src/player/meshLevel';
import { watchFigures, watchScene, type Shown } from './helpers/cameraWatch';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

const seeds = process.env.SEEDS ? process.env.SEEDS.split(',').map(Number) : [21];
const all: Shown[][] = [];
/** What each scene's first look has in it. */
const looks: string[] = [];

describe.each(seeds)('the camera past the guards in castle %i', (seed) => {
  let castle: HeistCastle;
  const own: Shown[][] = [];
  heistInHooks(seed, (made) => { castle = made; });
  for (const round of [1, 2, 3] as const) beforeAll(() => {
    const watch = watchIn(castle.dressed.storeys, castle.level, round, seed);
    if (!watch) return;
    const scene = evading({ ...castle, snuffed: createSnuffed(), plan: castle.dressed.plan, onLand: {} } as unknown as Parameters<typeof evading>[0], watch);
    looks.push(watch.glance.hasGuard ? (watch.glance.from === undefined ? 'both' : 'him first') : 'the way out');
    own.push(watchScene(scene, castle.level));
    scene.dispose();
    console.log(`camera watch, castle ${seed}, round ${round}, ${watch.room}: ${JSON.stringify(watchFigures(own.at(-1)!))}`);
  }, 60_000);
  beforeAll(() => { all.push(...own); });

  it('is asked of the very level that is walked, less its open door leaves', () => {
    const [{ level }, whole] = [castle, createMeshLevel(castleSolids(castle.dressed))];
    let asked = 0;
    for (let x = -20; x <= 20; x += 2) for (let z = -20; z <= 20; z += 2) for (const { hinge, run, length, wall, base } of level.pieces!.leavesNear(x, z)) {
      const [px, pz] = [0, 1].map((k) => hinge[k] + run[k] * length * 0.5 - wall[k] * 0.2);
      expect(level.nearest(px, pz, base + 0.3, base + 0.6, 0.3)?.distance).toBe(whole.nearest(px, pz, base + 0.3, base + 0.6, 0.3)!.distance);
      if ((level.pastLeaves!.nearest(px, pz, base + 0.3, base + 0.6, 0.3)?.distance ?? 1) > whole.nearest(px, pz, base + 0.3, base + 0.6, 0.3)!.distance) asked++;
    }
    expect(asked).toBeGreaterThan(20);
  });
});

afterAll(() => console.log(`camera watch, castles ${seeds.join(', ')}: ${JSON.stringify(watchFigures(all.flat()))}`));

describe('the camera past the guards, in all of them', () => {
  it('begins with a look that has a guard in it, but for a scene in ten', () => {
    console.log(`camera watch, first looks: ${JSON.stringify(looks)}`);
    expect(looks.filter((one) => one === 'the way out').length).toBeLessThanOrEqual(Math.ceil(looks.length / 10));
  });

  it('has the guard in the picture whom the player sees: hidden by the animal in under 2% of pictures, by stone in under 15%', () => {
    const figures = watchFigures(all.flat());
    expect(figures.withGuard).toBeGreaterThan(1000 * seeds.length);
    expect(figures.guardBehindAnimal).toBeLessThan(2);
    expect(figures.guardBehindStone).toBeLessThan(15);
  });

  it('jumps by more than half a metre less than once in half a minute', () => {
    const { farJumps, pictures } = watchFigures(all.flat());
    expect(farJumps).toBeLessThan(pictures / 1800);
  });
});
