// The great prize that jingles is walked out by whoever has it (docs/heist/prizes.md, *Out with it*): along the way out that the
// castle gave them, on by those of the house who sleep by it, for some ten to twenty seconds.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { doesJingle, outWords, withCarriedOut } from '../src/heist/carryOut';
import type { Guide } from '../src/heist/guide';
import { marksOf, nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { wholePlan } from '../src/heist/wholePlan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { WALK_SPEED } from '../src/player/measures';
import { metres } from '../src/scale';
import { planInHooks } from './helpers/castleInHooks';

describe.each([['belfry-crag', 'Jewelled bell', 1], ['belfry-crag', 'Jewelled bell', 2], ['foxhall', 'Crown', 1]] as const)('out of %s with the %s, %i', (id, kind, seed) => {
  let [dressed, level, graph, plan, guide] = [] as unknown as [DressedCastle, Level, NavGraph, Plan, Guide];
  planInHooks(settle(castleNamed(id)!.recipe, seed), seed, true, (own) => { dressed = own.dressed ?? dressCastle(own.plan); });
  beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); });
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); });
  beforeAll(() => { plan = wholePlan(dressed, level, graph)!.plan; guide = { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed, plan.signs) }; });
  const from = (at: number) => withCarriedOut(plan, guide, at, dressed.sleepers.asleep);

  it('goes on after the last scene, as the same one of the crew, on foot into another room', () => {
    const last = plan.beats.at(-1)!;
    expect(last.item?.kind).toBe(kind);
    expect(doesJingle(kind, dressed)).toBe(true);
    const { beats } = from(last.route.path.at(-1)!);
    expect(beats.slice(0, -1)).toEqual(plan.beats);
    const out = beats.at(-1)!;
    expect(out).toMatchObject({ kind: 'out', who: last.who });
    expect(out.where.room).not.toBe(last.where.room);
    // Where it ends one can stand, and is in that room.
    const end = out.route.path.at(-1)!;
    expect([graph.kind[end], graph.room[end]]).toEqual(['cell', out.where.room]);
    out.route.path.slice(1).forEach((id, i) => expect(graph.next[out.route.path[i]]).toContain(id));
    // Ten to twenty seconds of it, or a little more, at a walk.
    const seconds = out.route.length / WALK_SPEED;
    expect(seconds).toBeGreaterThan(5);
    expect(out.route.length).toBeLessThan(metres(50));
    expect(out.stages!.length).toBeGreaterThan(0);
  });

  it('starts from wherever in that room they stand, though a table shuts them off from its way out', () => {
    const { room } = plan.beats.at(-1)!.where;
    const cells = graph.room.flatMap((one, at) => (one === room && graph.kind[at] === 'cell' ? [at] : []));
    for (const at of cells) expect(from(at).beats.length).toBe(plan.beats.length + 1);
  });
});

it('is no other prize’s: only what hung over somebody asleep, and rings or clinks', () => {
  const [hung, stood] = [{ crown: [0, 0, 0, 'hung'] }, { crown: [0, 0, 0] }] as unknown as Pick<DressedCastle, 'crown'>[];
  expect([doesJingle('Crown', hung), doesJingle('Crown', stood), doesJingle('Goblet' as never, hung), doesJingle(undefined, hung)]).toEqual([true, false, false, false]);
});

it('is told by whether it rang', () => {
  expect([outWords('Crown', false), outWords('Jewelled bell', false)]).toEqual(['And out, without a clink.', 'And out, without a ring.']);
  expect(outWords('Crown', true)).toBe(outWords('Jewelled bell', true));
});
