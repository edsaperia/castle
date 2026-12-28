// The high bridge that a heist asks for on Fox's way, after Bat's first scene (docs/WAYS.md): in the ask, on the paths, and in a castle.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed, CASTLES } from '../src/campaign/castles';
import { planFor, type Planned } from '../src/castle/createCastle';
import { askedMachines } from '../src/castle/drawnBridges';
import { dressCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { heistRecipe } from '../src/heist/writeAsk';
import { readRecipe } from '../src/recipe/recipe';
import { createTopology } from '../src/topology/createTopology';

const recipeOf = (name: string, seed: number, highBridges: number) => heistRecipe(settle({ ...castleNamed(name)!.recipe, highBridges }, seed), seed);
const topologyOf = (name: string, seed: number, highBridges: number) => {
  const reading = readRecipe(recipeOf(name, seed, highBridges));
  if (!reading.ok) throw new Error(reading.refusals.join(' '));
  return createTopology(reading.recipe, seed);
};
const LARGE = ['goosemere', 'bearbridge', 'owlscar', 'foxhall'];

describe('a high bridge asked for by a heist', () => {
  it('is wished for on Fox’s ways that come after a scene of Bat’s, and asked for in Owlscar and no other castle', () => {
    for (const name of LARGE) {
      for (let seed = 1; seed <= 12; seed++) {
        const { stops, ways } = recipeOf(name, seed, 1).criticalRoute!;
        const bat = stops.findIndex(({ who, wayIn }) => who === 'bat' && !wayIn);
        for (const { to, hasBridge } of ways) {
          const at = stops.findIndex(({ id }) => id === to);
          expect(hasBridge === true, `${name} ${seed}, ${to}`).toBe(stops[at].who === 'fox' && bat >= 0 && at > bat && (stops[at] as { playedBy?: string }).playedBy === undefined);
        }
      }
    }
    expect(CASTLES.filter(({ recipe }) => recipe.highBridges).map(({ id }) => id)).toEqual(['owlscar']);
  });

  it('changes nothing else of the ask or of the paths', () => {
    for (const name of LARGE) for (const seed of [1, 2, 3]) {
      const [asked, not] = [1, 0].map((highBridges) => recipeOf(name, seed, highBridges).criticalRoute!);
      expect({ ...asked, ways: asked.ways.map(({ hasBridge: _, ...way }) => way) }).toEqual(not);
      const { overAir, ...topology } = topologyOf(name, seed, 1);
      expect(topology).toEqual(topologyOf(name, seed, 0));
      const fox = topology.crew!.find(({ who }) => who === 'fox')!;
      for (const { path, places } of overAir ?? []) {
        expect(path).toBe(fox.path);
        for (const id of places) expect(topology.paths[path]).toContain(id);
      }
    }
  });

  describe('in Owlscar 1', () => {
    let plan: FloorPlan;
    beforeAll(() => { plan = planFor(settle(castleNamed('owlscar')!.recipe, 1), 1, true).plan; }, 60_000);
    it('is on the way that wished for it, and that way does without its ledge', () => {
      const way = plan.critical!.ways.find(({ asked }) => asked.hasBridge)!;
      if (!way.given) throw new Error(way.why);
      const bridges = way.rooms.filter((id) => plan.rooms.find((room) => room.id === id)!.kind === 'bridge');
      expect(bridges.length).toBeGreaterThan(0);
      expect(new Set(way.rooms).size).toBe(way.rooms.length);
      expect(way.passed).toBeLessThanOrEqual(way.asked.mostRooms);
      expect(way.stretches).toBeUndefined();
    });
  });

  describe('in Goosemere 3, where it would leave no place for the waterworks', () => {
    let made: Planned;
    beforeAll(() => { made = planFor(settle({ ...castleNamed('goosemere')!.recipe, highBridges: 1 }, 3), 3, true); }, 60_000);
    it('is given up for those', () => {
      expect(askedMachines(made.dressed ?? dressCastle(made.plan)).map(({ name }) => name)).toEqual(['waterworks']);
      expect(made.plan.critical!.ways.some(({ asked }) => asked.hasBridge)).toBe(false);
    });
  });
});
