import { shutByLinks } from '../src/heist/linksInPlay';
import { beforeAll, describe, expect, it } from 'vitest';
import { pathLength } from '../src/guards/navigation';
import type { CrewName } from '../src/heist/ask';
import { kindOf } from '../src/heist/beats';
import { COUNTDOWN, goesOnWith } from '../src/heist/countdown';
import { leastFor, LOCKED, onwardSeconds, seekLockedUp, springSeconds, withBackup, type LockedAsk, type LockedUp } from '../src/heist/lockedUp';
import { HEIST } from '../src/heist/measures';
import type { NamedRoom } from '../src/heist/places';
import { crewAfter, type Plan } from '../src/heist/plan';
import { crewDeeds, endOf } from '../src/heist/rounds';
import { routeTo } from '../src/heist/route';
import { everyGoal, goalOf } from '../src/heist/scenes/goals';
import { progressOf } from '../src/heist/scenes/progress';
import { createSlips } from '../src/heist/slips';
import { caughtWords, doneWords } from '../src/heist/scenes/words';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

const lockedIn = (asked: LockedAsk): LockedUp | undefined => {
  const seeking = seekLockedUp(asked);
  for (;;) {
    const { done, value } = seeking.next();
    if (done) return value ?? undefined;
  }
};

describe.each([103, 104, 111])('somebody locked up in castle %i', (seed) => {
  let [castle, asked, locked, plan] = [] as unknown as [HeistCastle, LockedAsk, LockedUp, Plan];
  /** The beat they are caught in: not the first, so that there is something before it. */
  const at = 2;
  heistInHooks(seed, (own) => { castle = own; });
  beforeAll(() => {
    const { graph, dressed, level, names } = castle;
    const broken = castle.plan.beats[at];
    const from = broken.route.path[broken.route.path.length >> 1];
    const others = new Map<CrewName, number>(castle.plan.starts!.map(({ who, node }) => [who, node]));
    asked = { graph, dressed, level, names, caught: broken.who, from, others, round: 1, seed, full: new Set(), broken, times: 1 };
    locked = lockedIn(asked)!;
    plan = withBackup(castle.plan, at, locked.beat, routeTo(graph, locked.beat.friend!.node, [broken.route.path.at(-1)!])!);
  }, 60_000);

  it('is taken to a cell by a real way, and sprung by the nearest of the others, who begins a short way before the jail', () => {
    const { graph, dressed } = castle;
    const { caught, springer, route, beat, cell } = locked;
    expect(caught).toBe(asked.caught);
    expect(springer).not.toBe(caught);
    for (const { path } of [route, beat.route]) path.slice(1).forEach((id, i) => expect(graph.next[path[i]]).toContain(id));
    expect(route.path[0]).toBe(asked.from);
    expect(beat.route.path.at(-1)).toBe(route.path.at(-1));
    expect(beat).toMatchObject({ kind: 'spring', who: springer, round: asked.broken.round, isBackup: true, where: { room: dressed.dungeon!.places.room }, friend: { who: caught, cell, node: route.path.at(-1) } });
    const jail = graph.room.flatMap((room, id) => (room === dressed.dungeon!.places.room && graph.next[id].length ? [id] : []));
    const far = (who: CrewName) => routeTo(graph, asked.others.get(who)!, jail)!.length;
    for (const who of asked.others.keys()) if (who !== caught) expect(far(springer)).toBeLessThanOrEqual(far(who));
    const whole = routeTo(graph, asked.others.get(springer)!, [beat.friend!.node])!;
    expect([...whole.path, ...route.path]).toContain(beat.route.path[0]);
    expect(pathLength(graph, beat.route.path)).toBeGreaterThanOrEqual(LOCKED.from - 1e-6);
    expect(graph.room[beat.route.path[0]]).not.toBe(dressed.dungeon!.places.room);
  });

  it('is come to from further off by one who is in the jail already, behind the guard', () => {
    const { graph } = castle;
    const inJail = lockedIn({ ...asked, others: new Map([[locked.springer, locked.beat.friend!.node]]) })!;
    expect(inJail.route.path).toContain(inJail.beat.route.path[0]);
    expect(pathLength(graph, inJail.beat.route.path)).toBeGreaterThanOrEqual(LOCKED.from - 1e-6);
  });

  it('goes round a door that is still barred, if there is a way round it', () => {
    const { graph } = castle;
    const ways = [...locked.route.path, ...locked.beat.route.path].filter((id) => graph.kind[id] === 'way');
    expect(ways.length).toBeGreaterThan(0);
    for (const one of ways) {
      const barred = new Set([one]);
      const other = lockedIn({ ...asked, barred });
      expect(other).toBeDefined();
      for (const { path } of [other!.route, other!.beat.route]) if (path.includes(one)) expect(routeTo(graph, path[0], [path.at(-1)!], barred, true)).toBeUndefined();
    }
  });

  it('cannot be where every cell is full, or nobody is there to come, and is in one that nobody else is in', () => {
    const cells = castle.dressed.dungeon!.places.cells.map((_, i) => i);
    expect(lockedIn({ ...asked, full: new Set(cells) })).toBeUndefined();
    expect(lockedIn({ ...asked, others: new Map([[asked.caught, asked.from]]) })).toBeUndefined();
    for (const one of cells) {
      const other = lockedIn({ ...asked, full: new Set([one]) });
      if (cells.length > 1) expect(other!.cell).not.toBe(one);
    }
    expect(lockedIn(asked)).toEqual(locked);
  });

  it('is one beat more in the plan, after which the beat that was broken off goes on from the jail', () => {
    const before = castle.plan;
    expect(plan.beats).toHaveLength(before.beats.length + 1);
    expect(plan.beats[at]).toBe(locked.beat);
    expect(plan.beats[at + 1].who).toBe(locked.caught);
    expect(plan.beats[at + 1].item).toEqual(before.beats[at].item);
    expect(plan.beats[at + 1].game).toBeUndefined();
    expect(plan.beats[at + 1].route.path[0]).toBe(locked.beat.friend!.node);
    expect(plan.beats.slice(at + 2).map(({ words }) => words)).toEqual(before.beats.slice(at + 1).map(({ words }) => words));
    for (const { by } of plan.places ?? []) for (const { who, beat } of by) expect(plan.beats[beat].who).toBe(who);
    expect(before.beats.some(({ isBackup }) => isBackup)).toBe(false);
  });

  it('leaves the crew as they were: all of them go home, and the plan’s own friend is still the one who joined', () => {
    for (let done = 0; done <= plan.beats.length; done++) expect(crewAfter(plan, done)).toEqual(castle.plan.crew);
    expect(new Set(endOf(plan, plan.beats.length, [], 'prize', 3).escapes.map(({ who }) => who))).toEqual(new Set(castle.plan.crew));
    const deeds = crewDeeds(plan, plan.beats.length, []);
    expect(deeds.join(' ')).toMatch(/ let our \w+ out of the dungeon/);
    expect(deeds.join(' ')).not.toContain('still in the dungeon');
  });

  it('costs time, but never so much that a quick player has not enough for it', () => {
    const { beat } = locked;
    expect(springSeconds(beat)).toBeLessThan(beat.target * COUNTDOWN.give);
    expect(springSeconds(beat)).toBeGreaterThan(5);
    expect(leastFor(beat)).toBeGreaterThanOrEqual(Math.floor(beat.target));
    for (const further of [0, 10, 60]) expect(onwardSeconds(further)).toBeLessThanOrEqual(further / HEIST.pace);
  });

  it('is told on the plan: the pawn that is fetched to its cell, and then that they are back', () => {
    const { graph, names } = castle;
    const extent = { left: -9, right: 9, low: -9, top: 9 };
    const spot = () => ({ x: 0, y: 0, z: 0 });
    const told = progressOf(plan, at, graph, spot, extent, undefined, { isSeen: true, caught: { who: locked.caught, at: { x: 1, z: 1 }, to: { x: 2, z: 2 }, isNew: true } });
    expect(told.caught).toMatchObject({ who: locked.caught, isNew: true });
    expect(told.next?.who).toBe(locked.springer);
    expect(progressOf(plan, at + 1, graph, spot, extent).sprung).toBe(locked.caught);
    expect(doneWords(plan, at, names)).toMatch(/ (is|am) with (us|you again)\.$/);
    // What whoever comes is there for; of himself Fox says "me".
    const errand = (caught: CrewName) => goalOf({ ...plan, beats: plan.beats.map((beat, i) => (i === at ? { ...beat, who: 'bat', friend: { ...beat.friend!, who: caught } } : beat)) }, at, names).words;
    expect(errand('mouse')).toMatch(/ (?:the|our) bat(?: friend)? will spring (?:the|our) mouse from the dungeon\.$/);
    expect(errand('fox')).toMatch(/ (?:the|our) bat(?: friend)? will spring me from the dungeon\.$/);
    expect(everyGoal([], [])).toEqual(expect.arrayContaining([errand('mouse'), errand('fox')]));
    expect(everyGoal([], []).filter((line) => /springs? old fox/.test(line))).toEqual([]);
  });
});

it('the words of it speak of the crew, as a plan does, and Fox of himself', () => {
  expect([caughtWords('bat'), caughtWords('fox')]).toEqual(['They have our bat.', 'They have me.']);
  const act = (who: CrewName, by: 'keys' | 'lock' | 'snatch', door?: string) => kindOf('spring').act({} as NamedRoom, undefined, { who, cell: 0, by, node: 0 }, door);
  expect(act('bat', 'lock', 'on your left')).toBe('our mouse picks the lock on the bat’s door, on your left');
  expect(act('fox', 'lock')).toBe('our mouse picks the lock on my door');
  expect(act('dachshund', 'snatch')).toBe('the bat flies for the keys, and then the dog’s door');
  expect(act('fox', 'snatch')).toBe('the bat flies for the keys, and then my door');
  expect([act('fox', 'keys'), act('fox', 'keys', 'behind you')]).toEqual(['the keys first, and then my door', 'we have the keys. Now my door, behind you']);
  expect(act('mouse', 'keys')).toBe('the keys first, and then the mouse’s door');
});

it('what is kept of the slips by a beat’s number still belongs to that beat once one is put in before it', () => {
  const slips = createSlips();
  for (const [beat, x] of [[0, 1], [1, 2], [2, 3]]) slips.walk(beat, { x, z: 0 });
  slips.note(0, 'missed');
  slips.note(2, 'loud');
  slips.putIn(1);
  expect([0, 1, 2, 3].map((beat) => slips.walked(beat).map(({ x }) => x))).toEqual([[1], [], [2], [3]]);
  expect([0, 1, 2, 3].map((beat) => slips.nthOf(beat))).toEqual([1, undefined, undefined, 2]);
  // And why, with it.
  expect([0, 1, 2, 3].map((beat) => slips.whyOf(beat))).toEqual(['missed', undefined, undefined, 'loud']);
  expect(slips.now()).toBe(3);
});

it('whatever tells of a later beat by its number means the same one once the backup is put in, and the scene they were caught in is behind them', () => {
  const beat = (words: string, more: object = {}) => ({ words, who: 'fox', kind: 'walk', route: { path: [], length: 0, through: [] }, ...more });
  const before = {
    beats: [beat('a', { links: [{ kind: 'door', beat: 2 }, { kind: 'key', beat: 0 }] }), beat('b', { game: { name: 'evade', room: 'hall' } }), beat('c')],
    doors: [{ by: 0, for: 1 }, { by: 1, for: 2 }],
    keys: [{ door: 1, hands: [{ who: 'fox', beat: 0 }, { who: 'mouse', beat: 1 }, { who: 'bat', beat: 2 }] }],
    darks: [{ room: 'hall', by: 0, for: 2 }, { room: 'cellar', by: 1, for: 2 }],
    windows: [{ room: 'loft', by: 1, for: 2 }],
    rope: { bridge: 'bridge 1', by: 0, for: 2 },
    places: [{ id: 'p1', by: [{ who: 'fox', beat: 0 }, { who: 'fox', beat: 2 }], overlooked: { who: 'bat', room: 'loft', beat: 2 } }],
  } as unknown as Plan;
  const { beats, places, doors, keys, darks, windows, rope } = withBackup(before, 1, beat('sprung') as unknown as LockedUp['beat'], { path: [7], length: 1, through: [] });
  expect(beats.map(({ words }) => words)).toEqual(['a', 'sprung', 'b', 'c']);
  expect(beats[0].links!.map((link) => link.beat)).toEqual([3, 0]);
  expect(places![0].by.map((one) => one.beat)).toEqual([0, 3]);
  expect(doors!.map((door) => [door.by, door.for])).toEqual([[0, 2], [2, 3]]);
  expect(keys![0].hands.map((one) => one.beat)).toEqual([0, 2, 3]);
  expect(darks!.map((one) => [one.by, one.for])).toEqual([[0, 3], [2, 3]]);
  expect([rope!.by, rope!.for]).toEqual([0, 3]);
  expect(windows!.map((one) => [one.by, one.for])).toEqual([[2, 3]]);
  expect(places![0].overlooked!.beat).toBe(3);
  expect(beats[2].game).toBeUndefined();
  expect(beats[2].route.path).toEqual([7]);
});

it('caught by the guard on the stairs, only he is behind them, and what they came for is still to be played', () => {
  const [mends, sprung] = [{ kind: 'mend', game: { name: 'cogs' }, onStairs: { room: 'stair' } }, { kind: 'spring' }] as unknown as Plan['beats'];
  const beatsWith = (isOnStairs?: boolean) => withBackup({ beats: [mends] } as unknown as Plan, 0, sprung as LockedUp['beat'], { path: [7], length: 1, through: [] }, isOnStairs).beats;
  expect(beatsWith(true)[1]).toMatchObject({ kind: 'mend', game: { name: 'cogs' } });
  expect(beatsWith(true)[1].onStairs).toBeUndefined();
  expect(beatsWith()[1].game).toBeUndefined();
  expect(beatsWith()[1].onStairs).toBeDefined();
});

it('the doors that links keep shut are the same ones in the same order once the backup is put in, with one that Dog is to ram between them', () => {
  const beat = (more: object = {}) => ({ words: '', who: 'fox', kind: 'walk', route: { path: [], length: 0, through: [] }, ...more });
  const before = { beats: [beat(), beat(), beat(), beat()], doors: [{ room: 'a', by: 0, for: 1 }, { room: 'b', by: 1, for: 2, lock: 'ram' }, { room: 'c', by: 2, for: 3, lock: 'key' }] } as unknown as Plan;
  const after = withBackup(before, 1, beat() as unknown as LockedUp['beat'], { path: [7], length: 1, through: [] });
  expect(shutByLinks(before).map(({ room }) => room)).toEqual(['a', 'c']);
  expect(shutByLinks(after).map(({ room, by, for: need }) => [room, by, need])).toEqual([['a', 0, 2], ['c', 3, 4]]);
});

it('nobody goes on with more time than they were caught with, nor with less than their way needs', () => {
  expect(goesOnWith(123, 96, 60)).toBe(96);
  expect(goesOnWith(80, 96, 60)).toBe(80);
  expect(goesOnWith(40, 96, 60)).toBe(60);
  expect(goesOnWith(40, 20, 60)).toBe(60);
});
