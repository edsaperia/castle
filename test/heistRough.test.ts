import { beforeAll, describe, expect, it } from 'vitest';
import type { GamePlace, HeistGame } from '../src/heist/games/game';
import { HEIST_GAMES } from '../src/heist/games/list';
import { shot } from '../src/heist/games/shot';
import { placeGames, placeRough, type RoughAsked } from '../src/heist/games';
import { triedOn } from '../src/heist/tried';
import type { CrewMember, Plan } from '../src/heist/plan';
import { MINIGAMES } from '../src/minigames/minigames';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

const all = <Found>(search: Generator<void, Found>): Found => {
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
  }
};
/** One that will do in any room of whoever's it is, or only where it is told. */
const made = (name: string, who?: CrewMember, fits: (room: string) => boolean = () => true): HeistGame => ({
  name: name as HeistGame['name'], who, isRough: true, harder: [[1], [2], [3]],
  *place(_, { room }): Generator<void, GamePlace | undefined> { yield; return fits(room) ? { par: 10, task: 'Try it.', laid: { room } } : undefined; },
});

describe('the rough ones in a heist', () => {
  let castle: HeistCastle;
  let [bare, settled] = [] as unknown as [Plan, Plan];
  heistInHooks(3, (own) => { castle = own; });
  beforeAll(() => { bare = castle.plan; settled = all(placeGames(bare, castle.dressed, castle.level, castle.names)); });
  const rough = (asked: RoughAsked, from = settled) => all(placeRough(from, bare, castle.dressed, castle.level, castle.names, asked));
  const had = ({ beats }: Plan) => beats.flatMap(({ game, who, round }) => (game?.isRough ? [{ name: game.name as string, who, round }] : []));

  it('are in beats of whoever they are, one in a round at most, and none twice', () => {
    const plan = rough({ games: [shot, made('a', 'mouse'), made('b', 'fox'), made('c', 'dachshund'), made('d', 'bat'), made('e')] });
    const own = had(plan);
    expect(own.length).toBeGreaterThan(1);
    expect(new Set(own.map(({ round }) => round)).size).toBe(own.length);
    expect(new Set(own.map(({ name }) => name)).size).toBe(own.length);
    const whose: Record<string, string> = { a: 'mouse', b: 'fox', c: 'dachshund', d: 'bat' };
    for (const { name, who } of own) if (whose[name]) expect(who).toBe(whose[name]);
  });

  it('are where they are best, if some of their places are better, and else in the first', () => {
    const rooms = bare.beats.filter(({ who, kind }) => who === 'mouse' && kind !== 'out').flatMap(({ route, where }) => [...new Set([...route.through, where.room])]);
    const [first, best] = [rooms[0], rooms.at(-1)!];
    expect(first).not.toBe(best);
    const picky = (better: string | undefined): HeistGame => ({ ...made('a', 'mouse'), hasBetter: true, *place(_, { room }) { yield; return { par: 10, task: 'Try it.', laid: { room }, ...(room === better && { isWorthMore: true as const }) }; } });
    const roomOf = (game: HeistGame) => rough({ games: [game] }, bare).beats.find((beat) => beat.game?.name as string === 'a')!.game!.room;
    expect(roomOf(picky(best))).toBe(best);
    expect(roomOf(picky(undefined))).toBe(roomOf(made('a', 'mouse')));
  });

  it('leave what is there already as it was, and give their beats their own time', () => {
    const plan = rough({ games: [shot, made('e')] });
    plan.beats.forEach((beat, i) => {
      if (!beat.game?.isRough) return expect(beat).toEqual(settled.beats[i]);
      expect(settled.beats[i].game).toBeUndefined();
      expect(beat.target).toBe(bare.beats[i].target + 10);
      expect([...beat.route.through, beat.where.room]).toContain(beat.game.room);
      expect(beat.game.laid).toEqual({ room: beat.game.room });
    });
    expect(had(plan).length).toBeGreaterThan(0);
  });

  it('have the least seen first', () => {
    const games = [shot, made('often'), made('never'), made('once')];
    expect(had(rough({ games, seen: { often: 5, once: 1 } })).slice(0, 1).map(({ name }) => name)).toEqual(['never']);
    expect(had(rough({ games: [shot, made('often'), made('once')], seen: { often: 5, once: 1 } }))[0].name).toBe('once');
  });

  it('are one at least, in place of another minigame where that is the only room for any', () => {
    const full = { ...settled, beats: settled.beats.map((beat) => (beat.kind === 'out' ? beat : { ...beat, game: beat.game ?? { name: 'shot' as const, round: 1 as const, seed: 1, room: 'elsewhere' } })) };
    const plan = rough({ games: [shot, made('e')] }, full);
    expect(had(plan)).toHaveLength(1);
    // Its beat's time is its own walk and the new one's: nothing is left of the one that was there.
    const i = plan.beats.findIndex(({ game }) => game?.isRough);
    expect(plan.beats[i].target).toBe(bare.beats[i].target + 10);
  });

  it('are none where nothing fits, and the plan is as it was; and one that goes wrong is left out', () => {
    const broken: HeistGame = { ...made('broken'), *place() { yield; throw new Error('rough'); } };
    expect(rough({ games: [shot, made('nowhere', undefined, () => false), broken] })).toEqual(settled);
    expect(had(rough({ games: [broken, made('whole')], seen: { whole: 9 } })).map(({ name }) => name)).toEqual(['whole']);
  });

  it('have the one that is asked for by name, though it is seen most, and even a settled one', () => {
    const games = [shot, made('a'), made('b'), made('c'), made('wanted', 'bat')];
    expect(had(rough({ games, wants: 'wanted', seen: { wanted: 99 } })).map(({ name }) => name)).toContain('wanted');
    expect(rough({ wants: 'shot' }).beats.some(({ game }) => game?.name === 'shot')).toBe(true);
  });

  it('are the same again for the same plan', () => {
    const asked = { games: [shot, made('a'), made('b', 'mouse')] };
    expect(rough(asked)).toEqual(rough(asked));
  });
});

describe('the list', () => {
  it('has only minigames that there are, each once, with rounds to ask for in every round of a heist', () => {
    expect(new Set(HEIST_GAMES.map(({ name }) => name)).size).toBe(HEIST_GAMES.length);
    for (const { name, harder } of HEIST_GAMES) {
      expect(MINIGAMES.some((one) => one.name === name), name).toBe(true);
      expect(harder.length).toBeGreaterThan(0);
      for (const rounds of harder) expect(rounds.length).toBeGreaterThan(0);
    }
  });
});

describe('what is tried on a device', () => {
  const store = (kept?: string) => { let now = kept ?? null; return { getItem: () => now, setItem: (_: string, value: string) => { now = value; } }; };

  it('is counted by name, and a store that holds nonsense, or none, counts from nothing', () => {
    const own = store();
    triedOn('', own).count('swoop');
    triedOn('', own).count('swoop');
    expect(triedOn('', own).seen()).toEqual({ swoop: 2 });
    for (const bad of ['{', '[]', '3', '{"swoop":"often"}']) expect(triedOn('', store(bad)).seen()).toEqual({});
    expect(triedOn('', { getItem: () => { throw new Error('private'); }, setItem: () => { throw new Error('private'); } }).seen()).toEqual({});
  });

  it('goes on to another castle where one has no place, but not for ever', () => {
    const went: string[] = [];
    let search = '?heist&try=swoop&seed=4';
    expect(triedOn(search).wants).toBe('swoop');
    while (went.length < 50 && triedOn(search, store(), (next) => { went.push(next); search = next; }).another());
    expect(went.length).toBe(6);
    expect(went[0]).toContain('seed=5');
    expect(went[0]).toContain('try=swoop');
  });
});
