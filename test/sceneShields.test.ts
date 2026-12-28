// The shields by the ways out of scenes past the guards (src/heist/watches.ts, `placeShields`): by the rule of all signs,
// one by the right way out and another by a wrong one, or none.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { marksOf, nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { areUnlike } from '../src/heist/signColours';
import { placeShields, withScenes } from '../src/heist/watches';
import { besideOf } from '../src/minigames/evade/words';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';

describe.each([['belfry-crag', 1], ['goosemere', 2], ['owlscar', 6]] as const)('past the guards in %s, seed %i', (id, seed) => {
  let [dressed, level, graph, before, plan] = [] as unknown as [DressedCastle, Level, NavGraph, Plan, Plan];
  beforeAll(() => { dressed = dressCastle(planFor(settle({ ...castleNamed(id)!.recipe, ...(id === 'goosemere' && { machine: 'none' }) }, seed), seed, true).plan); }, 60_000);
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); }, 60_000);
  beforeAll(() => {
    graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
    before = planFromAnswer(dressed, graph, level)!.plan;
  }, 60_000);
  beforeAll(() => { plan = withScenes(before, dressed, level, nameRooms(dressed), graph); }, 60_000);

  /** The scenes that have more ways out than the right one and the way in, with the shields in their rooms. */
  const scenes = () => plan.beats.flatMap(({ game }) => (game?.watch ? [{ ...game.watch, signs: plan.signs!.filter(({ room }) => room === game.watch!.room) }] : [])).filter(({ signs }) => signs.length);

  it('has a shield by the way out and one by a wrong way, unlike each other, and the words name the right one', () => {
    expect(scenes().length).toBeGreaterThan(0);
    for (const { signs, exit, ...watch } of scenes()) {
      const isRight = ({ door }: (typeof signs)[number]) => Math.hypot(door.x - exit.x, door.y + exit.z) < 1;
      const right = signs.find(isRight)!;
      expect(signs.some((sign) => !isRight(sign))).toBe(true);
      signs.forEach((a, i) => signs.slice(i + 1).forEach((b) => expect(areUnlike(a.colour, b.colour)).toBe(true)));
      expect(besideOf({ exit, ...watch }, marksOf(dressed, plan.signs).get(watch.room)!.filter(({ words }) => words))).toBe(`the ${right.colour} shield`);
    }
  });

  it('keeps every sign that hung before, and hangs no more when asked again', () => {
    expect(plan.signs!.slice(0, before.signs!.length)).toEqual(before.signs);
    // In the others the fork had its shields already, for the words alone could not tell it plainly.
    if (id === 'owlscar') expect(plan.signs!.length).toBeGreaterThan(before.signs!.length);
    const again = placeShields(plan, dressed, level, nameRooms(dressed), graph);
    let told = again.next();
    while (!told.done) told = again.next();
    expect(told.value).toBe(plan);
  });

  it('tells the ways by them', () => {
    const colours = scenes().map(({ signs, exit }) => signs.find(({ door }) => Math.hypot(door.x - exit.x, door.y + exit.z) < 1)!.colour);
    for (const colour of colours) expect(plan.beats.some(({ stages }) => stages?.some(({ words }) => words.includes(`the ${colour} shield`)))).toBe(true);
  });
});
