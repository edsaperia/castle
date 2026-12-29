// The doorway that is walled up until Dog breaks it (docs/WAYS.md, *The weak wall*): in the plan, in the heist, and in play.
import { anyTurn } from './helpers/anyTurn';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import type { FloorPlan, Opening } from '../src/floorplan/floorPlan';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { routeTo } from '../src/heist/route';
import { roundShut } from '../src/heist/walledUp';
import { withScenes } from '../src/heist/watches';
import { minigameNamed } from '../src/minigames/minigames';
import type { LaidRam } from '../src/minigames/ram/onPage';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';
import { castleNamed } from '../src/campaign/castles';
import type { RecipeRequest } from '../src/recipe/recipe';
import { settle } from '../src/castle/wish';
import { BEEN_HERE, breakWords } from '../src/heist/dogBreaks';
import { beenHere } from '../src/heist/linksInPlay';
import type { Player } from '../src/player/movement';
import { firstCastle } from './helpers/firstCastle';

interface Heist { made: FloorPlan; dressed: DressedCastle; graph: NavGraph; level: Level; plan: Plan; hers: number }
/** The first heist that is so, of the castles of seeds 1 to 40 of Goosemere, with where in it Dog breaks her wall: a hook to each step of each castle, which has a hook's own time. */
function firstHeist(is: (heist: Heist) => boolean, done: (heist: Heist) => void, wish: RecipeRequest = {}) {
  let found: Heist | undefined;
  for (let seed = 1; seed <= 40; seed++) {
    let own: Partial<Heist> | undefined;
    const step = (act: (own: Heist) => void) => beforeAll(() => { if (!found && own) act(own as Heist); });
    beforeAll(() => {
      if (found) return;
      const made = planFor(settle({ ...castleNamed('goosemere')!.recipe, ownWays: 1, ...wish }, seed), seed, true).plan;
      own = made.walledUp && { made };
    });
    step((one) => { one.dressed = dressCastle(one.made); });
    step((one) => { one.graph = buildNavGraph(one.dressed.storeys); one.level = createMeshLevel(castleSolids(one.dressed)); });
    step(({ graph, level }) => { while (!clearJoins(graph, level)(1000)); });
    step((one) => {
      const { dressed, graph, level } = one;
      one.plan = withScenes(planFromAnswer(dressed, graph, level)!.plan, dressed, level, nameRooms(dressed), graph);
      const at = graph.walled!;
      // Her ram at that very doorway: there may be another, where she is sent to open a way (dogBreaks.ts).
      one.hers = one.plan.beats.findIndex(({ game }) => { const place = game?.name === 'ram' ? (game.laid as LaidRam).place : undefined; return place !== undefined && Math.hypot(place.at.x - graph.x[at], place.at.z + graph.y[at]) < 0.01; });
      if (one.hers >= 0 && is(one)) done(found = one);
      own = undefined;
    });
  }
}

let [made, dressed, graph, level, plan, at, hers] = [] as unknown as [FloorPlan, DressedCastle, NavGraph, Level, Plan, number, number];
firstHeist(() => true, (heist) => { ({ made, dressed, graph, level, plan, hers } = heist); at = graph.walled!; });

describe('the wall that Dog breaks', () => {
  it('is one doorway of the plan, between two rooms with no other from one to the other, and no passage any more', () => {
    const { floor, between } = made.walledUp!;
    const [a, b] = between.map((cell) => made.rooms.find((room) => room.floor === floor && room.cells.includes(cell))!);
    expect(a).not.toBe(b);
    expect(made.openings.filter((one) => one.floor === floor && one.between.some((cell) => a.cells.includes(cell)) && one.between.some((cell) => b.cells.includes(cell)))).toEqual([made.walledUp]);
    expect(made.passages!.filter(({ kind }) => kind === 'forced')).toEqual([]);
    expect(made.critical!.ways.flatMap((way) => (way.given ? way.stretches ?? [] : [])).filter(({ kind }) => kind === 'forced')).toEqual([]);
  });

  it('is gone round by whoever comes before her, and by her first of all, who rams it there', () => {
    expect(plan.beats.slice(0, hers).filter(({ route }) => route.path.includes(at))).toEqual([]);
    const { who, route, game } = plan.beats[hers];
    expect(who).toBe('dachshund');
    expect(route.path).toContain(at);
    const { place } = game!.laid as LaidRam;
    expect(Math.hypot(place.at.x - graph.x[at], -place.at.z - graph.y[at])).toBeLessThan(0.01);
    expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
  });

  it('is no way for as long as it stands, which the directions go round, and is one for everybody after', () => {
    const { laid, name } = plan.beats[hers].game!;
    const wall = minigameNamed(name)!.stand!(laid, { dressed, level } as never)!;
    const shut = wall.shut();
    expect(shut).toHaveLength(1);
    const { path } = plan.beats[hers].route;
    const i = path.indexOf(at);
    const [before, beyond] = [path[i - 1], path[i + 1]];
    const open = roundShut(graph, []);
    const direct = routeTo(open, before, [beyond])!;
    expect(direct.path).toEqual([before, at, beyond]);
    const round = routeTo(roundShut(graph, shut), before, [beyond]);
    // The graph as it is made has it walled up too, for whoever asks the way of nobody.
    expect(routeTo(graph, before, [beyond])?.path).toEqual(round?.path);
    // 30 m or more, where there is a way round at all.
    if (round) expect(round.length).toBeGreaterThan(15);
    wall.open!();
    expect(routeTo(roundShut(graph, wall.shut()), before, [beyond])!.path).toEqual(direct.path);
  });
});

describe('a doorway that is walled up', () => {
  /** The leaves that hang at the doorway which `made` has walled up, in a castle dressed for a plan. */
  const leavesAt = ({ floor, edge: [[ax, ay], [bx, by]] }: Opening, own: FloorPlan) => dressCastle(own).doors.pieces.filter(({ at: [x, y, z] }) => Math.abs(z - (floor - 1) * 2) < 0.5 && Math.hypot(x - (ax + bx) / 2, y - (ay + by) / 2) < 0.75);
  let own: FloorPlan;
  beforeAll(() => { own = firstCastle('goosemere', { ownWays: 1 }, (one) => one.walledUp !== undefined && leavesAt(one.walledUp, { ...one, walledUp: undefined }).length > 0); }, 60_000);
  let leaves: ReturnType<typeof leavesAt>;
  // Dressed once more, in a hook's time and not a test's.
  beforeAll(() => { leaves = leavesAt(own.walledUp!, own); });
  it('has no door in it, where any other doorway there would', () => {
    expect(leaves).toEqual([]);
  });
});

describe('whoever comes through after her', () => {
  const next = ({ plan: { beats }, graph: { walled }, hers: by }: Heist) => beats.findIndex(({ who, kind, route }, i) => i > by && who !== 'dachshund' && kind !== 'out' && route.path.includes(walled!));
  let heist: Heist;
  // Where walks are short each keeps by the last, and hardly anybody has to come by there.
  firstHeist((one) => next(one) >= 0, (one) => { heist = one; }, { shortWalks: 0 });
  it('is told on the plan that it is her doing, and there that she has been', () => {
    const need = next(heist);
    const { beats, doors = [] } = heist.plan;
    const { who, route: { path } } = beats[need];
    expect(beats[heist.hers].links).toContainEqual(expect.objectContaining({ kind: 'door', for: who, beat: need, words: anyTurn((turn) => breakWords(who, 'stones', turn)) }));
    const door = doors.find(({ lock, by }) => lock === 'ram' && by === heist.hers)!;
    expect(door.for).toBe(need);
    // Before it, in the room that they come from.
    const before = path[path.indexOf(heist.graph.walled!) - 1];
    expect(door.other).toBe(heist.graph.room[before]);
    const [x, y, z] = door.at;
    expect(beenHere({ plan: heist.plan, clock: { beat: need } } as unknown as Parameters<typeof beenHere>[0], { x: x + 0.1, y: z, z: -y } as Player, door.other)).toBe(BEEN_HERE);
    expect(checkPlan(heist.plan, heist.dressed, heist.graph, heist.level)).toEqual([]);
  });
});

it('is in no castle whose heist asks for no ways of their own', () => {
  expect(firstCastle('goosemere', { ownWays: 0 }, () => true).walledUp).toBeUndefined();
});
