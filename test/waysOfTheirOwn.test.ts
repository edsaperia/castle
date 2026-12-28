// The kinds of ways: from the ask, through what a castle gives, to the plan and its words (docs/WAYS.md; #273).
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { answerCritical } from '../src/floorplan/criticalAnswer';
import type { FloorPlan, Passage } from '../src/floorplan/floorPlan';
import { withPassages as findPassages } from '../src/floorplan/passages';
import { buildNavGraph, type NavGraph } from '../src/guards/navigation';
import type { HeistAsk } from '../src/heist/ask';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { stretchesOf, withPassages } from '../src/heist/route';
import { KINDS_OF, notTheirs } from '../src/heist/ways';
import { criticalRefusals, WAY_KINDS, type CriticalRoute, type PassageKind } from '../src/recipe/criticalRoute';
import { createTopology } from '../src/topology/createTopology';

const none = { nearest: () => undefined, cast: () => undefined } as unknown as Parameters<typeof planFromAnswer>[2];
const STAIRS = ['stairTower', 'straightStair', 'stairwell'];

let made: FloorPlan;
beforeAll(() => { made = planFor(settle({ ...castleNamed('goosemere')!.recipe, crossings: 1, ownWays: 0, machine: 'none' }, 1), 1, true).plan; }, 60_000);

/** The castle with a kind asked for on the first way of one of the crew that has rooms enough, and a passage of it there: from the first room on the way that is no stair to the stop at its end. */
function withOne(who: string, kind: PassageKind, isThere = true): { plan: FloorPlan; to: string; passage: Passage } {
  const { critical } = made;
  const stops = critical!.stops.map(({ asked }) => asked);
  // Not to the first stop of a round, which one goes to from where another has just been; nor from the window, which is chosen as the castle is dressed.
  const isFirst = (id: string) => { const { round } = stops.find((stop) => stop.id === id)!; return stops.find((stop) => stop.round === round)!.id === id && round! > 1; };
  const own = critical!.ways.find((way) => way.given && way.rooms.length >= 4 && stops.some(({ id, who: whose, wayIn }) => id === way.asked.from && whose === who && wayIn !== 'by a window') && !isFirst(way.asked.to))!;
  if (!own.given) throw new Error('no way');
  const rooms = own.rooms.map((id) => made.rooms.find((room) => room.id === id)!);
  const [near, far] = [rooms.find(({ kind: one }) => !STAIRS.includes(one))!, rooms.at(-1)!];
  const spot = (room: typeof near) => ({ room: room.id, floor: room.floor, cell: room.cells[0] });
  const passage: Passage = { id: 'one', kind, called: 'the way of their own', from: spot(near), to: spot(far), line: [[0, 0, near.floor * 2], [1, 1, near.floor * 2]] };
  const asked: CriticalRoute = { ...made.recipe.criticalRoute!, stops: critical!.stops.map((one) => one.asked), ways: critical!.ways.map((one) => (one === own ? { ...one.asked, kinds: [kind] } : one.asked)) };
  const recipe = { ...made.recipe, criticalRoute: asked };
  const bare = { ...made, recipe, passages: isThere ? [passage] : [] };
  return { plan: { ...bare, critical: answerCritical(bare, asked, createTopology(recipe, made.seed), new Map()) }, to: own.asked.to, passage };
}

describe('the kinds of ways', () => {
  it('are each somebody’s, and everybody walks', () => {
    for (const kind of WAY_KINDS) expect(Object.values(KINDS_OF).filter((own) => own.includes(kind))).toHaveLength(kind === 'walked' ? 4 : 1);
  });

  it('are refused where they are none, and told where they are somebody else’s', () => {
    const ask = made.recipe.criticalRoute as HeistAsk;
    const mouse = ask.ways.find(({ from }) => ask.stops.find(({ id }) => id === from)!.who === 'mouse')!;
    const wanting = (kinds: string[]) => ({ ...ask, ways: ask.ways.map((way) => (way === mouse ? { ...way, kinds } : way)) }) as HeistAsk;
    expect(criticalRefusals(wanting(['crawled']))).toEqual([]);
    expect(notTheirs(wanting(['crawled']))).toEqual([]);
    for (const kind of ['walked', 'swum']) expect(criticalRefusals(wanting([kind]))).toEqual([`The critical route's way from "${mouse.from}" to "${mouse.to}" has a stretch that is "${kind}", which is no kind of passage.`]);
    expect(notTheirs(wanting(['over']))).toEqual([`mouse's way from "${mouse.from}" to "${mouse.to}" is to be over, which mouse does not do.`]);
  });

  it('are looked for only where they are asked for', () => {
    const maker = { kind: 'crawled' as const, find: () => { throw new Error('looked'); } };
    const { criticalRoute } = made.recipe;
    const unasked = { ...made, passages: undefined, recipe: { ...made.recipe, criticalRoute: { ...criticalRoute!, ways: criticalRoute!.ways.map((way) => ({ ...way, kinds: undefined })) } } };
    expect(findPassages(unasked, [maker])).toBe(unasked);
    const { plan } = withOne('mouse', 'crawled');
    expect(() => findPassages(plan, [maker])).toThrow('looked');
    expect(findPassages(plan, [{ ...maker, kind: 'over' as unknown as 'crawled' }]).passages).toEqual([]);
  });

  it('leave a castle that has no such passage with the same way, walked, and say so', () => {
    const { plan, to } = withOne('mouse', 'crawled', false);
    const [before, after] = [made, plan].map(({ critical }) => critical!.ways.find(({ asked }) => asked.to === to)!);
    expect(after).toEqual({ ...before, asked: { ...before.asked, kinds: ['crawled'] }, without: [{ kind: 'crawled', why: 'The castle has no such passage.' }] });
  });
});

describe.each([['fox', 'crept', 'Creep round by'], ['fox', 'balanced', 'Balance along'], ['fox', 'climbed', 'Climb'], ['mouse', 'crawled', 'Crawl in at'], ['dachshund', 'forced', 'Break through'], ['bat', 'over', 'Go over by']] as const)('a way of %s’s with a stretch that is %s', (who, kind, words) => {
  let plan: FloorPlan, to: string, passage: Passage, dressed: DressedCastle, graph: NavGraph, told: NonNullable<ReturnType<typeof planFromAnswer>>;
  beforeAll(() => { ({ plan, to, passage } = withOne(who, kind)); }, 60_000);
  beforeAll(() => { dressed = dressCastle(plan); }, 60_000);
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); told = planFromAnswer(dressed, graph, none)!; }, 60_000);

  it('is given by the passage, and passes no more than it was asked to', () => {
    const way = plan.critical!.ways.find(({ asked }) => asked.to === to)!;
    if (!way.given) throw new Error(way.why);
    expect(way.stretches).toEqual([{ kind, passage: 'one', after: way.rooms.indexOf(passage.from.room) }]);
    expect(way.rooms[way.stretches![0].after + 1]).toBe(passage.to.room);
    expect(way.passed).toBeLessThanOrEqual(way.asked.mostRooms);
    expect(way.without).toBeUndefined();
  });

  it('is nobody’s to walk but by going by it', () => {
    const { places, ends } = graph.passages![0];
    expect(places.every((id) => graph.next[id].length === 0)).toBe(true);
    expect(graph.next.some((next) => next.some((id) => places.includes(id)))).toBe(false);
    expect(withPassages(graph, ['one']).next[ends[0]]).toContain(places[0]);
  });

  it('is in the plan, stretch by stretch, and told in words of its own', () => {
    const beat = told.plan.beats.find(({ route }) => route.stretches)!;
    expect(beat.who).toBe(who);
    const stretches = stretchesOf(beat.route);
    expect(stretches.filter((one) => one.passage).map((one) => one.kind)).toEqual([kind]);
    expect(stretches.filter((one) => !one.passage).every((one) => one.kind === 'walked')).toBe(true);
    expect(beat.stages.filter((stage) => stage.words.includes(`We ${words.toLowerCase()} the way of their own `))).toHaveLength(1);
    expect(beat.words.toLowerCase()).toContain(`${words.toLowerCase()} the way of their own`);
    expect(checkPlan(told.plan, dressed, graph)).toEqual([]);
  });

  it('is said to be wrong by the check, if it is not theirs or there is no such passage', () => {
    const i = told.plan.beats.findIndex(({ route }) => route.stretches);
    const withStretch = (change: object) => ({ ...told.plan, beats: told.plan.beats.map((beat, k) => (k === i ? { ...beat, route: { ...beat.route, stretches: beat.route.stretches!.map((one) => (one.passage ? { ...one, ...change } : one)) } } : beat)) });
    const other = kind === 'over' ? 'forced' : 'over';
    expect(checkPlan(withStretch({ kind: other }), dressed, graph).some((one) => one.endsWith(`a stretch of its way is ${other}, which ${who} does not do`))).toBe(true);
    expect(checkPlan(withStretch({ passage: 'none' }), dressed, graph).some((one) => one.endsWith(`there is no passage none that is ${kind}`))).toBe(true);
  });
});
