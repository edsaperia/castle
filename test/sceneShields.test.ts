// The shields by the ways out of scenes past the guards (src/heist/watches.ts, `placeShields`): by the rule of all signs,
// one by the right way out and another by a wrong one, or none.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { castleSolids } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { marksOf, nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { areUnlike } from '../src/heist/signColours';
import { placeShields, withScenes } from '../src/heist/watches';
import { besideOf } from '../src/minigames/evade/words';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { firstCastleInHooks } from './helpers/firstCastle';

interface Guarded { dressed: DressedCastle; level: Level; graph: NavGraph; before: Plan; plan: Plan }
/** The scenes that shields were hung for, with those of their rooms. A room with only the way's own, from before, has none for the scene. */
const scenesOf = ({ before, plan }: Pick<Guarded, 'before' | 'plan'>) => plan.beats.flatMap(({ game }) => (game?.watch ? [{ ...game.watch, signs: plan.signs!.filter(({ room }) => room === game.watch!.room) }] : [])).filter(({ room }) => plan.signs!.slice(before.signs!.length).some((one) => one.room === room));

/** The shield by the way out, which another door can stand close to. */
const rightOf = (signs: NonNullable<Plan['signs']>, { x, z }: { x: number; z: number }) => signs.reduce((best, one) => (Math.hypot(one.door.x - x, one.door.y + z) < Math.hypot(best.door.x - x, best.door.y + z) ? one : best));

describe('past the guards, in the first three castles that have a scene with shields', () => {
  let castles: readonly Guarded[];
  firstCastleInHooks({ what: 'a scene past the guards with more than one way out, and a shield hung for it', id: ['belfry-crag', 'goosemere', 'owlscar'], least: 3, among: 45, has: ({ plan: made, dressed: own }): Guarded | undefined => {
    const dressed = own ?? dressCastle(made);
    const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
    const graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
    const before = planFromAnswer(dressed, graph, level)!.plan;
    const plan = withScenes(before, dressed, level, nameRooms(dressed), graph);
    return scenesOf({ before, plan }).length ? { dressed, level, graph, before, plan } : undefined;
  } }, (_, __, all) => { castles = all; });

  it('has a shield by the way out and one by a wrong way, unlike each other, and the words name the right one', () => {
    for (const { dressed, before, plan } of castles) for (const { signs, exit, ...watch } of scenesOf({ before, plan })) {
      const right = rightOf(signs, exit);
      expect(Math.hypot(right.door.x - exit.x, right.door.y + exit.z)).toBeLessThan(1);
      expect(signs.length).toBeGreaterThan(1);
      signs.forEach((a, i) => signs.slice(i + 1).forEach((b) => expect(areUnlike(a.colour, b.colour)).toBe(true)));
      expect(besideOf({ exit, ...watch }, marksOf(dressed, plan.signs).get(watch.room)!.filter(({ words }) => words))).toBe(`the ${right.colour} shield`);
    }
  });

  it('keeps every sign that hung before, and hangs no more when asked again', () => {
    for (const { dressed, level, graph, before, plan } of castles) {
      expect(plan.signs!.slice(0, before.signs!.length)).toEqual(before.signs);
      const again = placeShields(plan, dressed, level, nameRooms(dressed), graph);
      let told = again.next();
      while (!told.done) told = again.next();
      expect(told.value).toBe(plan);
    }
  });

  it('tells the ways by them', () => {
    for (const { before, plan } of castles) {
      const colours = scenesOf({ before, plan }).map(({ signs, exit }) => rightOf(signs, exit).colour);
      for (const colour of colours) expect(plan.beats.some(({ stages }) => stages?.some(({ words }) => words.includes(`the ${colour} shield`)))).toBe(true);
    }
  });
});
