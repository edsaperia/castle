// Where the friend is freed first (the recipe's `freesFirst`, Mousehold's), the first round is that alone: over the wall, to
// the jail, the keys and her door, with no minigame on its way but the jail's own (#161, X241).
import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES, castleNamed } from '../src/campaign/castles';
import { placeBetween } from '../src/heist/between';
import { isKeptClear, placeGames, placeRough } from '../src/heist/games';
import type { GamePlace, HeistGame } from '../src/heist/games/game';
import { LINK_KINDS, withLinks } from '../src/heist/links';
import { clearOf, marksOf } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { firstHeistInHooks, heistInHooks, type HeistCastle } from './helpers/heistCastles';

const all = <Found>(search: Generator<unknown, Found>): Found => {
  for (;;) {
    const { done, value } = search.next();
    if (done) return value as Found;
  }
};
/** One that will do in any room, for anybody: settled, or being tried. */
const anywhere = (name: string, isRough: boolean): HeistGame => ({
  name: name as HeistGame['name'], isRough, harder: [[1], [2], [3]],
  *place(_, { room }): Generator<void, GamePlace | undefined> { yield; return { par: 10, task: 'Try it.', laid: { room } }; },
});

describe('a heist whose friend is freed first', () => {
  let castle: HeistCastle;
  heistInHooks(1, (own) => { castle = own; }, castleNamed('mousehold')!.recipe);
  let placed: Plan;
  beforeAll(() => {
    const games = [anywhere('a', false), anywhere('b', true), anywhere('c', true), anywhere('d', true)];
    const settled = all(placeGames(castle.plan, castle.dressed, castle.level, castle.names, games));
    const between = all(placeBetween(settled, castle.dressed, castle.level, castle.names, castle.graph, { games }));
    placed = all(placeRough(between, castle.plan, castle.dressed, castle.level, castle.names, { games, graph: castle.graph }));
  });

  it('is only Mousehold of the campaign', () => {
    expect(CASTLES.filter(({ recipe }) => recipe.freesFirst === 1).map(({ id }) => id)).toEqual(['mousehold']);
  });

  it('has the jail alone in its first round, and the rest in the next', () => {
    const rounds = castle.plan.beats.map(({ round, friend, item }) => [round, friend !== undefined, item !== undefined]);
    expect(rounds.filter(([round]) => round === 1).some(([, isFriend]) => isFriend)).toBe(true);
    expect(rounds.filter(([round]) => round === 1).every(([, , hasItem]) => !hasItem)).toBe(true);
    expect(rounds.filter(([round]) => round === 2).filter(([, , hasItem]) => hasItem).length).toBeGreaterThanOrEqual(2);
  });

  it('has no minigame on the way to the jail, though every other scene would take one', () => {
    expect(castle.plan.beats.some((beat) => isKeptClear(castle.dressed, beat))).toBe(true);
    expect(placed.beats.filter((beat) => isKeptClear(castle.dressed, beat)).map(({ game }) => game?.name)).toEqual(placed.beats.filter((beat) => isKeptClear(castle.dressed, beat)).map(() => undefined));
    expect(placed.beats.filter((beat) => beat.round === 2 && beat.game).length).toBeGreaterThan(0);
  });

});

describe('the links of a heist whose friend is freed first', () => {
  /** Of each of Mousehold's castles, the first round's beats once every link that it can have is in (play.ts): what each does and needs. */
  let firsts: readonly { kind: string; links: number; needs: number }[][];
  firstHeistInHooks({ what: 'a heist of Mousehold', id: 'mousehold', least: 6, among: 6, has: ({ plan, graph, dressed, names, level }) => {
    const linked = withLinks(plan, { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, plan.signs) }, dressed.doors, clearOf(dressed, level), undefined, { dressed, level });
    return linked.beats.filter(({ round }) => round === 1).map(({ kind, links = [], needs }) => ({ kind, links: links.length, needs: needs.length }));
  } }, (_, __, all) => { firsts = all; });

  // Without it, a door that Fox passes on his way down was unbarred for our mouse in six castles of fourteen, and a new player lost two tries to it (#161).
  it('has none done in the first round, nor needed there: no barred door, key or window on the way to the jail', () => {
    for (const first of firsts) {
      expect(first.filter(({ links, needs }) => links + needs > 0)).toEqual([]);
      expect(first.some(({ kind }) => LINK_KINDS.has(kind))).toBe(false);
    }
  });
});
