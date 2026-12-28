import { beforeAll, describe, expect, it } from 'vitest';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';
import { playEvade } from './helpers/playEvade';
import { parOf, startBonk } from '../src/minigames/bonk/bonk';
import { lengthOf } from '../src/minigames/bonk/lead';
import { playPatiently } from '../src/minigames/bonk/patience';
import { leastLength } from '../src/minigames/bonk/place';
import { byTheScarf, ledOff } from '../src/minigames/evade/caught';
import { startEvade } from '../src/minigames/evade/evade';
import { watchIn } from '../src/minigames/evade/place';
import { EVADE } from '../src/minigames/evade/measures';
import { nabbed, saysNow } from '../src/minigames/evade/words';
import type { CrewName } from '../src/heist/ask';
import { placesToTake, RESCUE, rescuedSeconds, rescueSeconds, seekRescue, shareOf, type Asked, type Rescue } from '../src/heist/capture';
import { HEIST } from '../src/heist/measures';
import { called, type NamedRoom } from '../src/heist/places';
import { routeTo } from '../src/heist/route';

const rescueOf = (castle: HeistCastle, asked: Asked): Rescue | undefined => {
  const seeking = seekRescue(castle.graph, castle.level, asked);
  for (;;) {
    const { done, value } = seeking.next();
    if (done) return value ?? undefined;
  }
};

describe.each([103, 104, 111])('somebody caught in castle %i', (seed) => {
  let [castle, rescue, asked] = [] as unknown as [HeistCastle, Rescue, Asked];
  heistInHooks(seed, (own) => { castle = own; });
  beforeAll(() => {
    const { graph, plan, dressed } = castle;
    const others = new Map<CrewName, number>(plan.starts!.map(({ who, node }) => [who, node]));
    const [{ who }] = plan.beats;
    asked = { caught: who, from: others.get(who)!, to: placesToTake(graph, dressed.dungeon?.places.room, -1, seed), others, round: 1, seed };
    rescue = rescueOf(castle, asked)!;
  }, 60_000);

  it('is led off along a real way, by which one of the others is near enough to come up behind and bonk him', () => {
    const { graph, level } = castle;
    expect(rescue).toBeDefined();
    expect(rescue.rescuer).not.toBe(rescue.caught);
    expect(rescue.route.path[0]).toBe(asked.from);
    rescue.route.path.slice(1).forEach((id, i) => expect(graph.next[rescue.route.path[i]]).toContain(id));
    expect(lengthOf(rescue.lead.way)).toBeGreaterThanOrEqual(leastLength(1) - 0.01);
    expect(playPatiently(startBonk(rescue.lead, level)).isFreed).toBe(true);
    const [first, last] = [rescue.lead.way[0], rescue.lead.way.at(-1)!].map((at) => shareOf(graph, rescue.route, at));
    expect(first).toBeLessThan(last);
  });

  it('is come for by whoever is nearest, if they are near enough at all', () => {
    const { graph } = castle;
    const { path } = rescue.route;
    // One stands where he sets off from with them, one at the far end of his way.
    const [near, far] = [path[0], path.at(-1)!];
    const others = (one: CrewName, other: CrewName) => new Map([[one, far], [other, near]]);
    const [a, b] = (['fox', 'mouse', 'bat', 'dachshund'] as const).filter((who) => who !== asked.caught);
    const toLead = (from: number) => Math.min(...path.filter((id) => Math.hypot(graph.x[id] - rescue.lead.way[0].x, graph.y[id] + rescue.lead.way[0].z) < 1.5).map((id) => routeTo(graph, from, [id])!.length));
    const nearer = (one: CrewName, other: CrewName) => (toLead(far) < toLead(near) ? one : other);
    expect(rescueOf(castle, { ...asked, others: others(a, b) })?.rescuer).toBe(nearer(a, b));
    expect(rescueOf(castle, { ...asked, others: others(b, a) })?.rescuer).toBe(nearer(b, a));
    expect(routeTo(graph, asked.others.get(rescue.rescuer)!, [path[0]])!.length).toBeLessThan(RESCUE.near + toLead(near) + 3);
  });

  it('is the same each time, and nobody comes who is not there', () => {
    expect(rescueOf(castle, asked)).toEqual(rescue);
    expect(rescueOf(castle, { ...asked, others: new Map([[asked.caught, asked.from]]) })).toBeUndefined();
  });

  it('costs time: the countdown is given less than it takes, however quick or far', () => {
    const begins = rescueSeconds(rescue);
    expect(begins).toBeGreaterThan(10);
    expect(begins).toBeLessThan(parOf(rescue.lead) * 0.7);
    for (const took of [18, 30, 80]) for (const further of [0, 10, 60]) {
      expect(begins + rescuedSeconds(rescue, took, further)).toBeLessThan(took + further / HEIST.pace);
      expect(rescuedSeconds(rescue, took, further + 10)).toBeGreaterThanOrEqual(rescuedSeconds(rescue, took, further));
    }
    expect(rescuedSeconds(rescue, 40, 60)).toBeGreaterThan(20);
  });

  it('is held up, and then the scene is over, where somebody can come; and put back as before where nobody can', () => {
    const { dressed: { storeys }, level } = castle;
    const watch = watchIn(storeys, level, 1, seed)!;
    // By the way that was found, but at a time when he is looking.
    const runs = [ledOff, byTheScarf].map((onCaught) => {
      for (let late = 1; late < watch.period; late += 1) {
        const run = startEvade(watch, level, onCaught);
        const said = new Set<string | undefined>();
        const tick = run.tick;
        run.tick = (seconds, stick) => { tick(seconds, stick); said.add(saysNow(run, 'mouse')); };
        if (playEvade(run, late).timesCaught) return { run, said };
      }
      throw new Error('never caught');
    });
    const [taken, back] = runs;
    expect(taken.run.result).toMatchObject({ isTaken: true, lost: 0, mistakes: 1 });
    expect(taken.run.time - taken.run.happenings.at(-1)!.at).toBeCloseTo(EVADE.takenFor, 1);
    expect([...taken.said]).toContain('Oh dear. Our mouse has been nabbed.');
    expect([nabbed('fox'), nabbed(undefined)]).toEqual(['Oh dear. I have been nabbed.', 'Oh dear. One of us has been nabbed.']);
    expect([...back.said]).not.toContain('Oh dear. Our mouse has been nabbed.');
    expect(back.run.result?.isTaken).toBeUndefined();
    expect(back.run.happenings.map(({ kind }) => kind)).toContain('put back');
  });
});

it('a place that begins with a vowel is "an" one', () => {
  const stairwell = { name: 'open stairwell', short: 'open stairwell', isOnly: false, isOnlyShort: false } as NamedRoom;
  expect([called(stairwell), called(stairwell, true), called({ ...stairwell, isOnly: true })]).toEqual(['an open stairwell', 'an open stairwell', 'the open stairwell']);
});
