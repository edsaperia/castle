// Where Dog can be sent to break a way open for somebody else (src/heist/dogBreaks.ts).
import { beforeAll, describe, expect, it } from 'vitest';
import { BREAK, breakWords, everyBreakLine, findBreak, type Break } from '../src/heist/dogBreaks';
import { pathLength } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { doorFact, withLinks } from '../src/heist/links';
import { clearOf, marksOf } from '../src/heist/places';
import { stand } from '../src/minigames/ram/onPage';
import type { LaidRam } from '../src/minigames/ram/onPage';
import { firstHeistInHooks, type HeistCastle } from './helpers/heistCastles';

const linkedIn = (castle: HeistCastle) => { const { plan, graph, dressed, names } = castle; return withLinks(plan, { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, plan.signs) }, dressed.doors, clearOf(dressed), undefined, castle); };
function breakIn({ plan, graph, dressed, level }: HeistCastle, not?: ReadonlySet<number>): Break | undefined {
  const search = findBreak(plan, graph, dressed, level, not);
  let step = search.next();
  while (!step.done) step = search.next();
  return step.value;
}

/** Two castles where she is sent; one where she could be, and it is left to another; and one where every such doorway is too far. */
const kinds = { sent: [], left: [], none: [] } as { sent: HeistCastle[]; left: HeistCastle[]; none: HeistCastle[] };
const KEPT = { sent: 2, left: 1, none: 1 } as const;
firstHeistInHooks({ what: 'after which two castles where Dog is sent to break a way, one where it is left to another and one with none have all been found', among: 60, has: (castle) => {
  const kind = !breakIn(castle) ? 'none' : linkedIn(castle).beats.some((beat) => beat.kind === 'break') ? 'sent' : 'left';
  if (kinds[kind].length < KEPT[kind]) kinds[kind].push(castle);
  return kinds.sent.length === KEPT.sent && kinds.left.length && kinds.none.length ? true : undefined;
} }, () => undefined);

describe.each([['sent', 0, true, true], ['sent', 1, true, true], ['left', 0, true, false], ['none', 0, false, false]] as const)('Dog in the heist of a castle where she is: %s %i', (kind, nth, canBeSent, isChosen) => {
  let castle: HeistCastle;
  beforeAll(() => { castle = kinds[kind][nth]; });
  it(canBeSent ? 'is sent to a doorway that another goes through later, and nobody before' : 'is sent nowhere', () => {
    const { plan, graph } = castle;
    const found = breakIn(castle);
    expect(found !== undefined).toBe(canBeSent);
    if (!found) return;
    const { route, need, from, to, laid } = found;
    const way = route.path.at(-2)!;
    // Its doorway is the one the ram is laid at, between those two rooms.
    expect(Math.hypot(graph.x[way] - laid.place.at.x, graph.y[way] + laid.place.at.z)).toBeLessThan(0.05);
    expect([graph.room[route.path.at(-3)!], graph.room[route.path.at(-1)!]]).toEqual([from, to]);
    // They come to it from her side, so what she breaks open is before them.
    const theirs = plan.beats[need].route.path;
    const k = theirs.indexOf(way);
    expect([graph.room[theirs[k - 1]], graph.room[theirs[k + 1]]]).toEqual([from, to]);
    expect(plan.beats[need].who).not.toBe('dachshund');
    for (const before of plan.beats.slice(0, need)) expect(before.route.path).not.toContain(way);
    // She goes through it once, and has no longer a walk than that before it.
    expect(route.path.filter((id) => id === way)).toHaveLength(1);
    expect(route.length).toBeLessThanOrEqual(BREAK.walks);
    // And they come to it soon after their scene begins.
    expect(pathLength(graph, theirs.slice(0, k + 1))).toBeLessThanOrEqual(BREAK.soon);
    // Told not that one, she is sent to another, or to none.
    expect(breakIn(castle, new Set([way]))?.route.path.at(-2)).not.toBe(way);
  });

  it(isChosen ? 'opens the way in the plan, which is solid until she is through and open to whoever comes after' : 'leaves it to another', () => {
    const { plan, graph, dressed, level } = castle;
    const linked = linkedIn(castle);
    expect(checkPlan(linked, dressed, graph, level).map(String)).toEqual([]);
    const at = linked.beats.findIndex(({ kind }) => kind === 'break');
    expect(at >= 0).toBe(isChosen);
    if (at < 0) return;
    const [own, after] = [linked.beats[at], linked.beats[at + 1]];
    const door = linked.doors!.find(({ lock }) => lock === 'ram')!;
    expect(door).toMatchObject({ by: at, for: at + 1, room: own.where.room, other: own.game!.room });
    expect(own).toMatchObject({ who: 'dachshund', leaves: [doorFact(door)], game: { name: 'ram' } });
    expect(after.needs).toContain(doorFact(door));
    // They come to it soon in the whole plan, too: a link put in after hers may send them elsewhere first.
    const { path } = after.route;
    const k = path.findIndex((id) => graph.kind[id] === 'way' && Math.hypot(graph.x[id] - door.at[0], graph.y[id] - door.at[1]) < 0.01);
    expect(pathLength(graph, path.slice(0, k + 1))).toBeLessThanOrEqual(BREAK.soon);
    expect(own.links![0].words).toMatch(/^(?:The|Our) dog(?: friend)? .* so that (I|(?:the|our) (?:mouse|bat|dog)(?: friend)?) can come through\.$/);
    // Nobody with fewer scenes than hers could have been left out, of Mouse at least.
    const does = (who: string) => plan.beats.filter((beat) => beat.who === who && beat.kind !== 'out').length;
    expect(does('dachshund')).toBeLessThanOrEqual(does('mouse'));
    // It is where the plan has the door, and shut to all until she is through.
    const [shut] = stand(own.game!.laid as LaidRam).shut();
    expect(Math.hypot(shut.at[0] - door.at[0], shut.at[1] - door.at[1])).toBeLessThan(0.05);
    expect(Math.abs(shut.out[0] * door.out[0] + shut.out[1] * door.out[1])).toBeCloseTo(1, 3);
    // Whatever names a beat by its place has moved on with it: the crew's shared places are still theirs.
    for (const { by } of linked.places ?? []) for (const { who, beat } of by) if (beat !== undefined) expect(linked.beats[beat]?.who).toBe(who);
  });
});

it('is hers first where the heist asks for ways of their own, though another has had as little to do', () => {
  const [castle] = kinds.left;
  const recipe = castle.dressed.storeys.plan.recipe as { ownWays: number };
  const before = recipe.ownWays;
  recipe.ownWays = 1;
  const { doors, beats } = linkedIn(castle);
  recipe.ownWays = before;
  const door = doors?.find(({ lock }) => lock === 'ram');
  // Or, if every one of them would be come to late, still another's.
  if (door) expect(beats[door.by].who).toBe('dachshund');
  expect(door ?? doors?.[0]).toBeDefined();
});

it('is told by Fox, who is I', () => {
  expect(breakWords('fox', 'stones')).toBe('The dog breaks through a wall, so that I can come through.');
  expect(breakWords('mouse', 'door')).toBe('The dog shoulders a door open, so that our mouse can come through.');
  // Each of the six in three ways, and that she has been there.
  expect(new Set(everyBreakLine()).size).toBe(19);
});
