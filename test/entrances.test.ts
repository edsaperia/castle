import { beforeAll, describe, expect, it } from 'vitest';
import { firstPlan } from '../src/castle/createCastle';
import { entrancesOf, groundFall, inFrame, isUnderEntrance, moatDepth, moatOf, outOfFrame, wayOut, type Entrance } from '../src/castle/entrances';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { completeCells } from '../src/grid/grid';
import type { RecipeRequest } from '../src/recipe/recipe';
import { USUAL_RECIPE } from './helpers/usualRecipe';

const plans: Record<string, FloorPlan> = {};
beforeAll(() => {
  const make = (name: string, recipe: RecipeRequest, seed: number) => { plans[name] = firstPlan({ ...USUAL_RECIPE, ...recipe }, seed); };
  make('gatehouse', { entrance: 'gatehouse' }, 1);
  make('fourGatehouses', { entrance: 'gatehouse', curtainWall: 'concentric', symmetry: 'eightfold' }, 1);
  make('porch', { entrance: 'porch' }, 2);
  make('twoPorches', { entrance: 'porch', curtainWall: 'octagonal', symmetry: 'halfTurn' }, 1);
  make('plain', { entrance: 'plain' }, 1);
  make('low', { entrance: 'gatehouse', floors: 2, pathsToTopRoom: 1, otherDestinationRooms: 0 }, 5);
});
const middle = ([p, q]: readonly [readonly [number, number], readonly [number, number]]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as const;

describe('the entrances of a castle', () => {
  it('are one to a gate, in the gates’ order, each in a frame that starts at its gate and looks straight out', () => {
    for (const plan of Object.values(plans)) {
      const entrances = entrancesOf(plan);
      expect(entrances).toHaveLength(plan.gates.length);
      entrances.forEach((entrance, i) => {
        const { edge, inward } = plan.gates[i];
        const [x, y] = middle(edge);
        expect(outOfFrame(entrance, 0, 0)).toEqual([expect.closeTo(x, 9), expect.closeTo(y, 9)]);
        // Three units straight out is three units against the way in.
        const [ox, oy] = outOfFrame(entrance, 0, 3);
        expect([(ox - x) / 3, (oy - y) / 3]).toEqual([expect.closeTo(-inward[0], 9), expect.closeTo(-inward[1], 9)]);
        // Seen from over it, along and out turn anticlockwise, as x and y do, and there and back again is the same place.
        const [ax, ay] = outOfFrame(entrance, 1, 0);
        expect((ax - x) * (oy - y) - (ay - y) * (ox - x)).toBeCloseTo(3, 9);
        expect(inFrame(entrance, ...outOfFrame(entrance, 1.25, -2.5))).toEqual([expect.closeTo(1.25, 9), expect.closeTo(-2.5, 9)]);
      });
    }
  });

  it('are of the kind that the recipe asks for, and the front one is the grandest', () => {
    expect(entrancesOf(plans.plain).map(({ kind }) => kind)).toEqual(['plain']);
    expect(entrancesOf(plans.gatehouse).map(({ kind, isFront }) => [kind, isFront])).toEqual([['gatehouse', true]]);
    expect(entrancesOf(plans.fourGatehouses).map(({ kind, isFront }) => [kind, isFront])).toEqual([['gatehouse', true], ['gatehouse', false], ['gatehouse', false], ['gatehouse', false]]);
    expect(entrancesOf(plans.twoPorches).map(({ kind, isFront }) => [kind, isFront])).toEqual([['porch', true], ['porch', false]]);
    const height = (entrance: Entrance) => (entrance.gatehouse ? entrance.gatehouse.drums.top : entrance.porch!.apex);
    for (const name of ['fourGatehouses', 'twoPorches']) {
      const [front, ...others] = entrancesOf(plans[name]).map(height);
      for (const other of others) expect(other).toBeLessThan(front);
    }
  });

  it('stand a gatehouse’s towers forward of the wall, clear of the passage between them and of the castle behind', () => {
    for (const name of ['gatehouse', 'fourGatehouses', 'low']) {
      const plan = plans[name];
      const cells = completeCells(plan.floors[0].cuts);
      const built = new Set([...plan.floors[0].solid, ...plan.rooms.flatMap((room) => (room.floor === 1 ? room.cells : []))]);
      for (const entrance of entrancesOf(plan)) {
        const { passage, drums, body } = entrance.gatehouse!;
        // The player is 0.25 wide and 0.875 high. A cart needs 1.6: 3.2 m.
        expect(passage.halfWidth * 2).toBeGreaterThanOrEqual(1.6);
        expect(drums.aside - drums.foot).toBeGreaterThanOrEqual(passage.halfWidth);
        expect(drums.out).toBeGreaterThan(drums.foot);
        expect(drums.top).toBeGreaterThan(body.top + 0.9);
        expect(body.top).toBeGreaterThan(passage.top + 0.3);
        // No corner of a cell that is built on lies within a tower.
        for (const cell of cells.filter(({ id }) => built.has(id))) {
          for (const corner of cell.outline) {
            const [u, v] = inFrame(entrance, ...corner);
            expect(Math.hypot(Math.abs(u) - drums.aside, v - drums.out), `${name} ${cell.id}`).toBeGreaterThan(drums.foot + 0.3);
          }
        }
      }
    }
  });

  it('are chosen by the seed with `any`: porches for a good share of castles, but none on a crag or behind two rings', () => {
    const kindsOf = (recipe: RecipeRequest) => {
      const [own] = [firstPlan({ ...USUAL_RECIPE, entrance: 'any', ...recipe }, 3)];
      return Array.from({ length: 200 }, (_, seed) => entrancesOf({ ...own, seed })[0].kind);
    };
    const share = (kinds: readonly string[], kind: string) => kinds.filter((one) => one === kind).length / kinds.length;
    const [plain, mirrored, crag] = [kindsOf({}), kindsOf({ symmetry: 'halfTurn' }), kindsOf({ siteKind: 'crag' })];
    for (const kinds of [plain, mirrored, crag]) expect(share(kinds, 'plain')).toBe(0);
    expect(share(plain, 'porch')).toBeGreaterThan(0.15);
    expect(share(plain, 'porch')).toBeLessThan(0.4);
    // A castle laid out round its middle reads as a palace more often.
    expect(share(mirrored, 'porch')).toBeGreaterThan(share(plain, 'porch'));
    expect(share(crag, 'porch')).toBe(0);
    // Of the gatehouses, four in ten have a barbican, four a moat alone, and two neither.
    const onCrag = firstPlan({ ...USUAL_RECIPE, entrance: 'any', siteKind: 'crag' }, 3);
    const outworks = Array.from({ length: 300 }, (_, seed) => entrancesOf({ ...onCrag, seed })[0]);
    const part = (holds: (one: Entrance) => boolean) => outworks.filter(holds).length / 300;
    expect(Math.abs(part(({ barbican }) => barbican !== undefined) - 0.4)).toBeLessThan(0.09);
    expect(part(({ bridge }) => bridge === undefined)).toBeGreaterThan(0.12);
    expect(part(({ bridge }) => bridge === undefined)).toBeLessThan(0.28);
  });
});

describe('a moat and a barbican', () => {
  const asked = (plan: FloorPlan, entrance: 'moat' | 'barbican') => ({ ...plan, recipe: { ...plan.recipe, entrance } });

  it('are before a gatehouse, with a bridge at every gate, and the barbican at the front one only', () => {
    const [moat, barbican] = (['moat', 'barbican'] as const).map((entrance) => entrancesOf(asked(plans.fourGatehouses, entrance)));
    for (const all of [moat, barbican]) expect(all.map(({ kind, bridge }) => [kind, bridge !== undefined])).toEqual(Array(4).fill(['gatehouse', true]));
    expect(moat.some((one) => one.barbican)).toBe(false);
    expect(barbican.map((one) => one.barbican !== undefined)).toEqual([true, false, false, false]);
  });

  it('have a drawbridge that spans the water between its landing and the towers, and a bridge past the far bank', () => {
    const plan = asked(plans.gatehouse, 'moat');
    const [{ bridge, gatehouse }] = entrancesOf(plan);
    // The moat is 6.4 out from the front arch at most. The drawbridge is 2.9 long: 5.8 m.
    expect(bridge!.from).toBe(gatehouse!.passage.length);
    expect(bridge!.lands - bridge!.from).toBeCloseTo(2.9, 9);
    expect(bridge!.to).toBeGreaterThan(gatehouse!.passage.length + 6.4);
  });

  it('have the barbican’s gate in its side, so that nobody comes straight at the drawbridge', () => {
    const plan = asked(plans.gatehouse, 'barbican');
    const { side, gateOut, halfWidth, from, to } = entrancesOf(plan)[0].barbican!;
    const { places, heading } = wayOut(plan);
    expect(heading).toEqual([side, 0]);
    expect(places.at(-1)![1]).toBe(gateOut);
    expect(places.at(-1)![0] * side).toBeGreaterThan(halfWidth);
    expect(gateOut - 1.2).toBeGreaterThan(from + 0.95);
    expect(gateOut + 1.2).toBeLessThan(to - 0.95);
  });

  it('are wet all round on open land, and dry before the front alone on a rock', () => {
    const plan = asked(plans.gatehouse, 'moat');
    const crag = { ...plan, recipe: { ...plan.recipe, siteKind: 'crag' as const } };
    expect(moatOf(plan)).toEqual({ isWet: true, isRound: true });
    expect(moatOf(crag)).toEqual({ isWet: false, isRound: false });
    expect(moatOf(plans.gatehouse)).toBeNull();
    const [entrance] = entrancesOf(plan);
    const [front, behind] = [outOfFrame(entrance, 8, 3), outOfFrame(entrance, 8, -30)];
    // By how far from the stone: none at its foot or past 6.4, and 1 deep in the middle, or 2.1 on rock.
    const depths = (one: FloorPlan, at: readonly [number, number]) => [0.2, 3.3, 6.5].map((away) => moatDepth(one, moatOf(one)!, away, ...at));
    expect(depths(plan, front)).toEqual([0, 1, 0]);
    expect(depths(plan, behind)).toEqual([0, 1, 0]);
    expect(depths(crag, front)).toEqual([0, 2.1, 0]);
    expect(depths(crag, behind)).toEqual([0, 0, 0]);
  });
});

describe('the ground at an entrance', () => {
  it('falls before a porch by as much as its steps climb, and nowhere before a gatehouse', () => {
    const [porch] = entrancesOf(plans.porch);
    const { steps, landing } = porch.porch!;
    // No step is higher than the player can take, 0.2.
    expect(steps.riser).toBeLessThanOrEqual(0.17);
    const climb = steps.count * steps.riser;
    expect(climb).toBeGreaterThan(1.2);
    const foot = landing + steps.count * steps.tread;
    const fallAt = (u: number, v: number) => groundFall(plans.porch, ...outOfFrame(porch, u, v));
    expect(fallAt(0, 0.3)).toBe(0);
    expect(fallAt(0, foot + 1)).toBeCloseTo(climb, 6);
    expect(fallAt(0, foot + 30)).toBe(0);
    expect(fallAt(30, foot + 1)).toBe(0);
    // Under the steps the ground is lower than they are, all the way.
    for (let i = 0; i < steps.count; i++) {
      const [near, far] = [landing + i * steps.tread, landing + (i + 1) * steps.tread];
      const top = -(i + 1) * steps.riser;
      for (const v of [near, far]) if (v < foot - 0.01) expect(-fallAt(0, v), `step ${i}`).toBeLessThan(top + 0.001);
    }
    expect(groundFall(plans.gatehouse, ...outOfFrame(entrancesOf(plans.gatehouse)[0], 0, 6))).toBe(0);
  });

  it('has no grass where an entrance stands', () => {
    const [entrance] = entrancesOf(plans.gatehouse);
    const { drums, passage } = entrance.gatehouse!;
    const isUnder = (u: number, v: number) => isUnderEntrance(plans.gatehouse, ...outOfFrame(entrance, u, v), 0);
    expect(isUnder(0, passage.length / 2)).toBe(true);
    expect(isUnder(drums.aside, drums.out)).toBe(true);
    expect(isUnder(-drums.aside, drums.out + drums.foot - 0.05)).toBe(true);
    expect(isUnder(0, passage.length + 2)).toBe(false);
    expect(isUnder(drums.aside + drums.foot + 0.1, drums.out)).toBe(false);
    expect(isUnderEntrance(plans.plain, ...outOfFrame(entrancesOf(plans.plain)[0], 0, 1), 0)).toBe(false);
  });
});

