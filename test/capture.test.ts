import { beforeAll, describe, expect, it } from 'vitest';
import { firstHeistInHooks, type HeistCastle } from './helpers/heistCastles';
import { playEvade } from './helpers/playEvade';
import { parOf, startBonk } from '../src/minigames/bonk/bonk';
import { lengthOf } from '../src/minigames/bonk/lead';
import { playPatiently } from '../src/minigames/bonk/patience';
import { leastLength } from '../src/minigames/bonk/place';
import { byTheScarf, ledOff } from '../src/minigames/evade/caught';
import { startEvade } from '../src/minigames/evade/evade';
import { watchIn, type Watch } from '../src/minigames/evade/place';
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

interface Caught { castle: HeistCastle; asked: Asked; rescue: Rescue; watch: Watch }
/** For each of them, how far along his whole way the guard is come up behind, and how far he is by the end of that. */
const shares: number[][] = [];
let caught: readonly Caught[];
firstHeistInHooks({ what: 'one of the crew near enough to spring whoever is caught first', least: 3, has: (castle, seed): Caught | undefined => {
  const { graph, plan, dressed } = castle;
  const others = new Map<CrewName, number>(plan.starts!.map(({ who, node }) => [who, node]));
  const [{ who }] = plan.beats;
  const asked = { caught: who, from: others.get(who)!, to: placesToTake(graph, dressed.dungeon?.places.room, -1, seed), others, round: 1, seed } as const;
  const rescue = rescueOf(castle, asked);
  const watch = rescue && watchIn(dressed.storeys, castle.level, 1, seed);
  return watch && { castle, asked, rescue, watch };
} }, (_, __, all) => { caught = all; });

describe.each([0, 1, 2])('somebody caught in a castle, the one %i after the first where they can be sprung', (nth) => {
  let { castle, rescue, asked, watch } = {} as Caught;
  beforeAll(() => { ({ castle, rescue, asked, watch } = caught[nth]); });
  let runs: { run: ReturnType<typeof startEvade>; said: Set<string | undefined> }[];
  beforeAll(() => {
    const { level } = castle;
    // By the way that was found, but at a time when he is looking.
    runs = [ledOff, byTheScarf].map((onCaught) => {
      for (let late = 1; late < watch.period; late += 1) {
        const run = startEvade(watch, level, onCaught);
        const said = new Set<string | undefined>();
        const tick = run.tick;
        run.tick = (seconds, stick) => { tick(seconds, stick); said.add(saysNow(run, 'mouse')); };
        if (playEvade(run, late).timesCaught) return { run, said };
      }
      throw new Error('never caught');
    });
  }, 60_000);

  it('is led off along a real way, by which one of the others is near enough to come up behind and bonk him', () => {
    const { graph, level } = castle;
    expect(rescue.rescuer).not.toBe(rescue.caught);
    expect(rescue.route.path[0]).toBe(asked.from);
    rescue.route.path.slice(1).forEach((id, i) => expect(graph.next[rescue.route.path[i]]).toContain(id));
    expect(lengthOf(rescue.lead.way)).toBeGreaterThanOrEqual(leastLength(1) - 0.01);
    expect(playPatiently(startBonk(rescue.lead, level)).isFreed).toBe(true);
    shares.push([rescue.lead.way[0], rescue.lead.way.at(-1)!].map((at) => shareOf(graph, rescue.route, at)));
  });

  it('is come for by whoever is nearest, if they are near enough at all', () => {
    const { graph } = castle;
    /** Whoever comes is the nearest of them to where the guard is come up behind, along his way; and near enough. */
    const isNearest = (one: Rescue, others: ReadonlyMap<CrewName, number>) => {
      const at = one.lead.way[0];
      const far = (id: number) => Math.hypot(graph.x[id] - at.x, graph.y[id] + at.z) + 3 * Math.abs((Number.isNaN(graph.height[id]) ? at.y : graph.height[id]) - at.y);
      const start = one.route.path.reduce((best, id) => (far(id) < far(best) ? id : best));
      const lengths = new Map([...others].filter(([who]) => who !== one.caught).map(([who, from]) => [who, routeTo(graph, from, [start])?.length ?? Infinity]));
      expect(lengths.get(one.rescuer)).toBe(Math.min(...lengths.values()));
      expect(lengths.get(one.rescuer)!).toBeLessThanOrEqual(RESCUE.near);
    };
    isNearest(rescue, asked.others);
    // One stands where he sets off from with them, one at the far end of his way: and then the other way about.
    const { path } = rescue.route;
    const [a, b] = (['fox', 'mouse', 'bat', 'dachshund'] as const).filter((who) => who !== asked.caught);
    const found = [[a, b], [b, a]].flatMap(([one, other]) => {
      const others = new Map([[one, path.at(-1)!], [other, path[0]]]);
      const own = rescueOf(castle, { ...asked, others });
      if (own) isNearest(own, others);
      return own ? [own.rescuer] : [];
    });
    expect(found.length).toBeGreaterThan(0);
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

// His way may go by one place twice, and then a place on it does not say how far he has come.
it('they are further along his way as they go, in most castles', () => expect(shares.filter(([first, last]) => first < last).length, shares.join(' ')).toBeGreaterThanOrEqual(2));

it('a place that begins with a vowel is "an" one', () => {
  const stairwell = { name: 'open stairwell', short: 'open stairwell', isOnly: false, isOnlyShort: false } as NamedRoom;
  expect([called(stairwell), called(stairwell, true), called({ ...stairwell, isOnly: true })]).toEqual(['an open stairwell', 'an open stairwell', 'the open stairwell']);
});
