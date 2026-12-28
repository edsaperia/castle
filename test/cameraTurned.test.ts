// Whoever stops and turns on the spot, as strangers do at every door: is the animal in the picture a second later?
import { describe, expect, it } from 'vitest';
import { createFollowCamera, type FollowView } from '../src/player/followCamera';
import { EYE_HEIGHT } from '../src/player/measures';
import { pointsOf } from './helpers/cameraWalk';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

const TICK = 1 / 60;

describe.each([100, 103])('the camera behind one who stops along the ways of the heist of castle %i and turns', (seed) => {
  let castle: HeistCastle;
  heistInHooks(seed, (made) => { castle = made; });

  it('has the animal in the picture a second later, but in a tight corner', () => {
    const { graph, level, plan } = castle;
    // Before the camera looked aside, it was in a third of them that it was not. Every fourth place of each way, turned each way by a quarter.
    const stops = plan.beats.flatMap(({ route }) => pointsOf(graph, route.path, level).filter((_, i) => i % 4 === 1)).slice(0, 60);
    let [tried, missing] = [0, 0];
    for (const [x, y, z] of stops) for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const camera = createFollowCamera(level);
      let seen: FollowView | undefined;
      for (let k = 0; k < 75; k++) seen = camera.follow({ x, y: y + EYE_HEIGHT, z, yaw: turn * Math.min(1, k / 15), pitch: 0 }, TICK);
      tried++;
      if (seen!.isFirstPerson || (seen!.body ?? 1) < 0.5) missing++;
    }
    console.log(`camera turned, castle ${seed}: ${tried} stops, the animal missing or faint in ${((missing / tried) * 100).toFixed(1)}%`);
    expect(tried).toBeGreaterThan(100);
    expect(missing / tried).toBeLessThan(0.15);
  });
});
