// Scenes that came to nothing are left out of the plan once the minigames are placed (src/heist/leftOut.ts).
import { describe, expect, it } from 'vitest';
import { castleSolids, type Planned } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { buildNavGraph, clearJoins } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import type { Guide } from '../src/heist/guide';
import { withoutEmpty } from '../src/heist/leftOut';
import { isEmptyScene } from '../src/heist/sets';
import { marksOf, nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { withScenes } from '../src/heist/watches';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';
import { firstCastleInHooks } from './helpers/firstCastle';

interface Told { dressed: DressedCastle; guide: Guide & { graph: NonNullable<Guide['graph']> }; level: Level; whole: Plan; left: Plan }
const toldOf = ({ plan, dressed: own }: Planned): Told => {
  const dressed = own ?? dressCastle(plan);
  const graph = buildNavGraph(dressed.storeys);
  const level = createMeshLevel(castleSolids(dressed));
  while (!clearJoins(graph, level)(1000));
  const names = nameRooms(dressed);
  const whole = withScenes(planFromAnswer(dressed, graph, level)!.plan, dressed, level, names, graph);
  const guide = { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, whole.signs) };
  return { dressed, guide, level, whole, left: withoutEmpty(whole, guide) };
};
const goneOf = ({ whole, left }: Pick<Told, 'whole' | 'left'>) => whole.beats.filter(({ where, who, kind }) => !left.beats.some((beat) => beat.where.room === where.room && beat.who === who && beat.kind === kind));

describe('a scene that came to nothing, off the way of whoever is next', () => {
  /** Whether it is only for a minigame that one stays: with none in the plan it goes. */
  const isForGame = ({ whole, guide }: Told) => {
    const bare = { ...whole, beats: whole.beats.map(({ game, ...beat }) => beat) };
    const kept = withoutEmpty(bare, guide);
    return goneOf({ whole: bare, left: kept }).some((beat) => { const was = whole.beats[bare.beats.indexOf(beat)]; return isEmptyScene(was) && !was.game; });
  };
  let stays: Told;
  // Mostly one lies on the way and can go: some 1 castle in 14 has one that has to stay. The search ends at the first.
  firstCastleInHooks({ what: 'one that stays', id: ['owlscar', 'goosemere', 'bearbridge'], among: 60, has: (planned) => {
    const told = toldOf(planned);
    return told.left.beats.length === told.whole.beats.length && isForGame(told) ? told : undefined;
  } }, (found) => { stays = found; });

  it('stays, where they would miss their minigame without it', () => {
    expect(stays.left).toBe(stays.whole);
    const { graph } = stays.guide;
    for (const { game, route } of stays.left.beats) if (game) expect(route.path.some((id) => graph.room[id] === game.room)).toBe(true);
  });
});

describe('a plan with a scene that came to nothing', () => {
  let told: Told;
  let { dressed, guide, level, whole, left } = {} as Told;
  const gone = () => goneOf(told);
  // Of a plan where the same one goes to the same room twice it could not be said here which of the two is gone.
  firstCastleInHooks({ what: 'one that is left out', id: 'belfry-crag', has: (planned) => {
    const own = toldOf(planned);
    const count = own.whole.beats.length - own.left.beats.length;
    return count > 0 && goneOf(own).length === count ? own : undefined;
  } }, (found) => { told = found; ({ dressed, guide, level, whole, left } = found); });

  it('has it no more, and every other that it had, in the same order', () => {
    expect(gone()).toHaveLength(whole.beats.length - left.beats.length);
    for (const { kind, game, item } of gone()) expect([kind, game, item]).toEqual(['walk', undefined, undefined]);
    expect(left.beats.map(({ where }) => where.room)).toEqual(whole.beats.filter((beat) => !gone().includes(beat)).map(({ where }) => where.room));
  });
  it('is still one that holds, with every minigame on the way of its scene', () => {
    expect(checkPlan(left, dressed, guide.graph, level)).toEqual([]);
    expect(left.beats.map(({ game }) => game?.name)).toEqual(whole.beats.filter((beat) => !gone().includes(beat)).map(({ game }) => game?.name));
    for (const { game, route } of left.beats) if (game) expect(route.path.some((id) => guide.graph.room[id] === game.room)).toBe(true);
  });
  it('has as many rounds, and is the same when asked again', () => {
    expect([...new Set(left.beats.map(({ round }) => round))]).toEqual([...new Set(whole.beats.map(({ round }) => round))]);
    expect(withoutEmpty(left, guide)).toBe(left);
  });
});
