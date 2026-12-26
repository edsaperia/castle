import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle } from '../src/castle/dressCastle';
import { isIndoors } from '../src/castle/storeys';
import { createGuards, type Guards } from '../src/guards/guards';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { planPatrols, type Patrol } from '../src/guards/patrols';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, type Player } from '../src/player/movement';
import { TARGETS } from '../src/prototypes/hits';
import { GUARDS } from '../src/guards/tuning';

let graph: NavGraph;
let patrols: Patrol[];
let level: Level;
let isInside: (x: number, y: number, z: number) => boolean;
beforeAll(() => {
  const plan = firstPlan(DEMO_RECIPE, 1);
  const dressed = dressCastle(plan);
  const flat = new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2).translate(0, -0.02, 0);
  level = createMeshLevel([flat, ...castleSolids(dressed)]);
  graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  patrols = planPatrols(graph, plan.gate, plan.seed);
  isInside = (x, y, z) => isIndoors(dressed.storeys.at(Math.floor(y / 2 + 0.2) + 1, dressed.storeys.cellAt(x, -z)));
}, 60_000);

/** Far out on the land, where no guard goes. */
const AWAY = placePlayer(80, 0, 80);
const run = (guards: Guards, player: Player, seconds: number) => {
  let caught = false;
  for (let k = 0; k < seconds * 10; k++) caught = guards.advance(0.1, player).caught || caught;
  return caught;
};

describe('guards in the castle', () => {
  it('walk their rounds, through their posts, standing on the floors', () => {
    const guards = createGuards({ graph, patrols, level, isInside, daylight: 1 });
    const visited = patrols.map(() => new Set<number>());
    for (let second = 0; second < 400; second++) {
      run(guards, AWAY, 1);
      guards.bodies.forEach((body, i) => {
        expect(body.state).toBe('patrolling');
        // The feet are on something, a floor or a step.
        expect(level.surfaceBelow(body.x, body.z, body.y + 0.05, body.y - 0.05), `guard ${i} at ${body.x}, ${body.y}, ${body.z}`).toBeDefined();
        patrols[i].posts.forEach((post) => {
          const id = patrols[i].loop[post];
          if (Math.hypot(body.x - graph.x[id], body.z + graph.y[id]) < 0.3) visited[i].add(post);
        });
      });
    }
    // A round is at most 32 + 64 + 32 units long, as its posts are chosen: at 0.55 a second, 233 s, and 7.5 s at its
    // posts. In 400 s each guard has been round once at least, and stood at every post.
    visited.forEach((posts, i) => expect(posts.size, `guard ${i}`).toBe(patrols[i].posts.length));
  });

  /** A place of a guard's round a few places ahead of it, on its floor, that it sees from where it stands. */
  function ahead(guards: Guards, i: number): Player {
    const body = guards.bodies[i];
    const { loop } = patrols[i];
    const near = loop.reduce((best, id, k) => (Math.hypot(graph.x[id] - body.x, graph.y[id] + body.z) < Math.hypot(graph.x[loop[best]] - body.x, graph.y[loop[best]] + body.z) ? k : best), 0);
    for (let k = 2; k < 6; k++) {
      const id = loop[(near + k) % loop.length];
      if (graph.height[id] === body.y && Math.hypot(graph.x[id] - body.x, graph.y[id] + body.z) > 1.2) return placePlayer(graph.x[id], body.y, -graph.y[id]);
    }
    throw new Error('nowhere ahead');
  }

  it('spot a player who stands in front of them in daylight, and catch them', () => {
    const guards = createGuards({ graph, patrols, level, isInside, daylight: 1 });
    run(guards, AWAY, 3);
    // Whichever guard has someone ahead on its own floor.
    const i = patrols.findIndex((_, k) => { try { ahead(guards, k); return true; } catch { return false; } });
    expect(i).toBeGreaterThanOrEqual(0);
    const player = { ...ahead(guards, i), standing: true };
    let seconds = 0;
    let caught = false;
    const states = new Set<string>();
    while (!caught && seconds < 20) {
      caught = run(guards, player, 0.1);
      states.add(guards.bodies[i].state);
      seconds += 0.1;
    }
    expect(caught, guards.describe()).toBe(true);
    expect(states.has('chasing')).toBe(true);
    // Unsure before it is sure: it looked, then came.
    expect(states.has('suspicious')).toBe(true);
  });

  it('grow sure of a crouched player more slowly than of one who stands', () => {
    /** How sure, from the same place ahead of the same guard, after a third of a second. */
    const sureAfter = (isCrouched: boolean) => {
      const guards = createGuards({ graph, patrols, level, isInside, daylight: 1 });
      run(guards, AWAY, 3);
      const i = patrols.findIndex((_, k) => guards.spotAhead(k) !== undefined);
      const spot = guards.spotAhead(i)!;
      // `crouching` comes with the fox (PR #74); the guards read it if it is there.
      const player = { ...placePlayer(spot.x, spot.y, spot.z), standing: true, crouching: isCrouched };
      run(guards, player, 0.3);
      return guards.bodies[i].awareness;
    };
    const [standing, crouched] = [sureAfter(false), sureAfter(true)];
    expect(standing).toBeGreaterThan(0);
    expect(crouched).toBeGreaterThan(0);
    expect(crouched).toBeLessThan(standing * 0.9);
  });

  it('lose a player who gets away, search, and go back to their rounds', () => {
    const guards = createGuards({ graph, patrols, level, isInside, daylight: 1 });
    run(guards, AWAY, 3);
    const i = patrols.findIndex((_, k) => { try { ahead(guards, k); return true; } catch { return false; } });
    const player = { ...ahead(guards, i), standing: true };
    let seconds = 0;
    while (guards.bodies[i].state !== 'chasing' && seconds < 10) {
      run(guards, player, 0.1);
      seconds += 0.1;
    }
    expect(guards.bodies[i].state).toBe('chasing');
    // Gone: far away, out of sight and hearing.
    const states: string[] = [];
    for (let k = 0; k < 600; k++) {
      run(guards, AWAY, 0.1);
      if (states.at(-1) !== guards.bodies[i].state) states.push(guards.bodies[i].state);
    }
    expect(states).toEqual(['chasing', 'searching', 'returning', 'patrolling']);
  });

  it('fall when a bolt hits them, and get up searching', () => {
    const guards = createGuards({ graph, patrols, level, isInside, daylight: 1 });
    run(guards, AWAY, 1);
    const stop = guards.targets.map((target) => TARGETS.add(target));
    const body = guards.bodies[0];
    // From 3 units off, level with its chest, straight at it.
    const from = { x: body.x + 3, y: body.y + 0.6, z: body.z };
    const hit = TARGETS.shoot({ from, way: { x: -1, y: 0, z: 0 } }, 50);
    expect(hit).toBeCloseTo(3 - 0.15, 6);
    run(guards, AWAY, 0.2);
    expect(guards.bodies[0].state).toBe('stunned');
    run(guards, AWAY, 2);
    expect(guards.bodies[0].down).toBe(1);
    // Down, it is harder to hit over: a bolt at chest height now flies over it.
    expect(TARGETS.shoot({ from, way: { x: -1, y: 0, z: 0 } }, 50)).toBeUndefined();
    run(guards, AWAY, 4.5);
    expect(guards.bodies[0].state).toBe('searching');
    for (const own of stop) own();
  });
});

describe('guards’ speed', () => {
  // A phone has 16 ms for a picture; the guards may have a sixteenth of it.
  it('six guards, all awake and one beside a running player, take under 1 ms a picture on average [timed]', () => {
    // Every guard within sight and hearing of a player who runs about among them: the most they have to do.
    const near = createGuards({ graph, patrols, level, isInside, daylight: 1 }).bodies[0];
    const runner = { ...placePlayer(near.x + 1, near.y, near.z + 1), vx: 1.75, standing: true };
    const awake = { ...GUARDS, awakeReach: 1000 };
    const busy = createGuards({ graph, patrols, level, isInside, daylight: 1 }, awake);
    const began = performance.now();
    for (let k = 0; k < 600; k++) busy.advance(1 / 60, runner);
    const each = (performance.now() - began) / 600;
    console.log(`guards: ${each.toFixed(3)} ms a picture, ${patrols.length} guards`);
    expect(patrols).toHaveLength(6);
    expect(each).toBeLessThan(1);
  });
});
