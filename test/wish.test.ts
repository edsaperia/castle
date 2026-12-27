import { describe, expect, it } from 'vitest';
import { readAddress, wishAfter, writeAddress } from '../src/castle/address';
import { choicesFor, goneWithout, refusalsFor, settle, type Wish } from '../src/castle/wish';
import { readRecipe, type RecipeRequest } from '../src/recipe/recipe';

const SYMMETRIES = ['none', 'mirror', 'axisMirror', 'halfTurn', 'quarterTurn', 'twoMirrors', 'fourMirrors', 'eightfold'] as const;
const WALLS = ['square', 'octagonal', 'irregular', 'concentric'] as const;
const SEEDS = Array.from({ length: 1200 }, (_, seed) => seed);

/** How large a share of some castles is of each kind. */
function sharesOf<T>(all: readonly T[], kindOf: (one: T) => string, weightOf: (one: T) => number = () => 1): Record<string, number> {
  const shares: Record<string, number> = {};
  const total = all.reduce((sum, one) => sum + weightOf(one), 0);
  for (const one of all) shares[kindOf(one)] = (shares[kindOf(one)] ?? 0) + weightOf(one) / total;
  return shares;
}
const expectShares = (shares: Record<string, number>, expected: Record<string, number>, digits: number) => {
  expect(Object.keys(shares).sort()).toEqual(Object.keys(expected).sort());
  for (const [kind, share] of Object.entries(expected)) expect(shares[kind], kind).toBeCloseTo(share, digits);
};
const evenly = (kinds: readonly string[]) => Object.fromEntries(kinds.map((kind) => [kind, 1 / kinds.length]));

describe('a castle for which nothing is asked', () => {
  it('has each symmetry as often as any other, each wall as often as any other, and water under one in four', () => {
    const choices = choicesFor({});
    expectShares(sharesOf(choices, ({ recipe }) => recipe.symmetry, ({ share }) => share), evenly(SYMMETRIES), 4);
    expectShares(sharesOf(choices, ({ recipe }) => recipe.curtainWall, ({ share }) => share), evenly(WALLS), 4);
    expectShares(sharesOf(choices, ({ siteKind }) => siteKind, ({ share }) => share), { river: 1 / 8, gorge: 1 / 8, valley: 3 / 4 }, 6);
  });

  it('is rolled from its seed in those shares', () => {
    const rolled = SEEDS.map((seed) => settle({}, seed));
    const near = (shares: Record<string, number>, kinds: readonly string[], within: number) => {
      expect(Object.keys(shares).sort()).toEqual([...kinds].sort());
      for (const kind of kinds) expect(Math.abs(shares[kind] - 1 / kinds.length), kind).toBeLessThan(within);
    };
    // Three standard deviations of 1,200 rolls: 0.029 at one in eight, and 0.0375 at one in four.
    near(sharesOf(rolled, ({ symmetry }) => symmetry), SYMMETRIES, 0.029);
    near(sharesOf(rolled, ({ curtainWall }) => curtainWall), WALLS, 0.0375);
    const water = sharesOf(rolled, ({ siteKind }) => siteKind);
    expect(Math.abs(water.river - 1 / 8)).toBeLessThan(0.029);
    expect(Math.abs(water.gorge - 1 / 8)).toBeLessThan(0.029);
    expect(SEEDS.slice(0, 40).map((seed) => settle({}, seed))).toEqual(rolled.slice(0, 40));
  });

  it('can always be read, and has magic 2 but between four mirrors in two rings, where nothing grand fits', () => {
    const choices = choicesFor({});
    // River: 2 symmetries by 3 walls. Gorge: 4 by 3. Valley: 7 by 4, and eightfold with 2.
    expect(choices).toHaveLength(6 + 12 + 30);
    for (const { recipe } of choices) {
      expect(readRecipe(recipe)).toMatchObject({ ok: true });
      expect(recipe.magic).toBe(recipe.symmetry === 'fourMirrors' && recipe.curtainWall === 'concentric' ? 0 : 2);
    }
  });

  it('has all that the page asks for, but for what has no place beside its symmetry and wall', () => {
    const without = (symmetry: (typeof SYMMETRIES)[number], curtainWall: (typeof WALLS)[number]) => goneWithout({ symmetry, curtainWall }).join(' ');
    for (const wall of ['square', 'octagonal', 'irregular'] as const) {
      for (const symmetry of ['none', 'mirror', 'axisMirror', 'halfTurn'] as const) expect(without(symmetry, wall)).toBe('');
      expect(without('twoMirrors', wall)).toBe('descents');
      expect(without('quarterTurn', wall)).toBe('descents stairwells');
    }
    expect([without('none', 'concentric'), without('halfTurn', 'concentric')]).toEqual(['', '']);
    expect([without('mirror', 'concentric'), without('axisMirror', 'concentric')]).toEqual(['descents', 'descents']);
    expect(without('twoMirrors', 'concentric')).toBe('descents stairwells roomSizes');
    expect(without('quarterTurn', 'concentric')).toBe('descents stairwells');
    expect([without('eightfold', 'octagonal'), without('eightfold', 'concentric')]).toEqual(['descents stairwells', 'descents stairwells']);
    expect(without('fourMirrors', 'octagonal')).toBe('descents stairwells');
    expect(without('fourMirrors', 'square')).toBe('descents stairwells roomSizes');
    expect(without('fourMirrors', 'irregular')).toBe('descents stairwells roomSizes greatTowers');
    expect(without('fourMirrors', 'concentric')).toBe('descents stairwells greatArches greatTowers magic');
  });
});

describe('what is asked for', () => {
  it('is kept, and the symmetry and wall are ones that go with it', () => {
    for (const seed of SEEDS.slice(0, 60)) {
      // One route goes down only where another is left beside the stairwell, and three paths go with no turn.
      expect(['none', 'mirror', 'axisMirror', 'halfTurn']).toContain(settle({ descents: 1, stairwells: 1 }, seed).symmetry);
      expect(['none', 'mirror']).toContain(settle({ pathsToTopRoom: 3 }, seed).symmetry);
      expect(['octagonal', 'concentric']).toContain(settle({ scales: 2 }, seed).curtainWall);
      expect(settle({ symmetry: 'eightfold' }, seed)).toMatchObject({ symmetry: 'eightfold', siteKind: 'valley' });
      expect(settle({ curtainWall: 'concentric' }, seed)).toMatchObject({ curtainWall: 'concentric', siteKind: 'valley' });
      expect(settle({ siteKind: 'river' }, seed)).toMatchObject({ siteKind: 'river' });
      expect(settle({ symmetry: 'quarterTurn', curtainWall: 'square', stairwells: 1 }, seed)).toMatchObject({ stairwells: 1, descents: 0 });
    }
    expectShares(sharesOf(choicesFor({ siteKind: 'crag' }), ({ recipe }) => recipe.symmetry, ({ share }) => share), evenly(SYMMETRIES), 4);
  });

  it('takes the magic with it if nothing is left for magic to work on', () => {
    expect(settle({ symmetry: 'none', curtainWall: 'square', greatArches: 0, greatTowers: 0, stairwells: 0 }, 1)).toMatchObject({ magic: 0, descents: 1 });
  });

  it('is refused with the reason if no castle can be like that', () => {
    expect(refusalsFor({})).toEqual([]);
    expect(refusalsFor({ pathsToTopRoom: 3 })).toEqual([]);
    expect(refusalsFor({ floors: 1 }).join()).toContain('A castle needs at least 2 floors');
    expect(refusalsFor({ symmetry: 'quarterTurn', pathsToTopRoom: 3 })).toEqual([expect.stringContaining('A quarter turn moves each path on to the next in fours')]);
    expect(refusalsFor({ symmetry: 'eightfold', pathsToTopRoom: 3 })).toEqual([expect.stringContaining('An eightfold castle repeats each path in fours')]);
    expect(refusalsFor({ symmetry: 'frogs' } as unknown as Wish)).toEqual([expect.stringContaining('This recipe asks for "frogs"')]);
    const settled = settle({ symmetry: 'quarterTurn', pathsToTopRoom: 3 }, 1);
    expect(settled).toMatchObject({ symmetry: 'quarterTurn', pathsToTopRoom: 3 });
    expect(readRecipe(settled).ok).toBe(false);
  });
});

describe('the address of a castle whose seed chose its symmetry and wall', () => {
  it('names them, and leads back to the same castle', () => {
    for (const seed of SEEDS.slice(0, 80)) {
      const recipe = settle({}, seed);
      // The castle can be that of a seed after it, if its own has no plan.
      for (const own of [seed, seed + 1]) {
        const address = writeAddress('', recipe, own);
        expect(new URLSearchParams(address).get('symmetry')).toBe(recipe.symmetry);
        expect(new URLSearchParams(address).get('wall')).toBe(recipe.curtainWall);
        const { recipe: wish, seed: read } = readAddress(`?${address}`);
        expect(read).toBe(own);
        expect(settle(wish, own)).toEqual(recipe);
      }
    }
  });

  it('says no more than it must', () => {
    const recipe = settle({ symmetry: 'halfTurn', curtainWall: 'square', siteKind: 'valley' }, 1);
    // Seed 1 stands in a valley anyway, and seed 5 over a gorge.
    expect(writeAddress('', recipe, 1)).toBe('symmetry=halfTurn&wall=square&seed=1');
    expect(writeAddress('', recipe, 5)).toBe('symmetry=halfTurn&wall=square&site=valley&seed=5');
  });

  it('keeps what was asked for and would otherwise give way', () => {
    const wish: Wish = { symmetry: 'mirror', curtainWall: 'concentric', descents: 1 };
    expect(writeAddress('', settle(wish, 1), 1)).toBe('descents=1&symmetry=mirror&wall=concentric&seed=1');
  });
});

describe('the castles after the one an address opened', () => {
  it('have a symmetry and a wall of their own after a link to one castle, and keep the rest of what it names', () => {
    expect(wishAfter(readAddress('?floors=5&symmetry=eightfold&wall=octagonal&seed=12'))).toEqual({ floors: 5 });
  });

  it('are all as an address asks that names no seed', () => {
    expect(wishAfter(readAddress('?floors=5&symmetry=eightfold&wall=octagonal'))).toEqual({ floors: 5, symmetry: 'eightfold', curtainWall: 'octagonal' });
  });
});

describe('an address from before the seed chose', () => {
  const ALL = 'floors=6&paths=4&rooms=8&arches=2&towers=2&rise=2&wells=1&descents=1&scales=1&magic=0&cloisters=1&degree=full&wall=square&sizes=large&walkways=some&buttresses=some&entrance=any';
  /** As the page settled it then. */
  const THEN: RecipeRequest = {
    floors: 6, pathsToTopRoom: 4, otherDestinationRooms: 8, greatArches: 2, greatTowers: 2, towerRise: 2, stairwells: 1, descents: 1, scales: 1, magic: 0, cloisters: 1,
    symmetryDegree: 'full', curtainWall: 'square', roomSizes: 'large', chapel: 'any', walkways: 'some', buttresses: 'some', entrance: 'any', floorsBelow: 0,
  };

  it('gives the same castle if it names everything', () => {
    // The seeds up to 40 that were across water, recorded from the page as it was (commit c4fbba9).
    const water: Record<number, string> = { 5: 'gorge', 14: 'river', 19: 'river', 32: 'river', 34: 'river' };
    for (let seed = 1; seed <= 40; seed++) {
      const { recipe } = readAddress(`?${ALL}&symmetry=none&seed=${seed}`);
      expect(settle(recipe, seed)).toEqual({ ...THEN, symmetry: 'none', siteKind: water[seed] ?? 'valley' });
      // A half turn cannot stand over a river, so there it stands in the valley.
      const turned = readAddress(`?${ALL}&symmetry=halfTurn&seed=${seed}`).recipe;
      expect(settle(turned, seed)).toEqual({ ...THEN, symmetry: 'halfTurn', siteKind: seed === 5 ? 'gorge' : 'valley' });
    }
  });

  it('and one that names its rooms’ sizes has no long chapel and nothing below the ground unless it says so, but the form’s has', () => {
    expect(settle(readAddress('?sizes=grand').recipe, 3).floorsBelow).toBe(0);
    expect(settle(readAddress('?sizes=grand&below=2').recipe, 3).floorsBelow).toBe(2);
    expect(settle({ roomSizes: 'grand' }, 3).floorsBelow).toBe(1);
    expect(settle(readAddress('?sizes=grand').recipe, 3).chapel).toBe('any');
    expect(settle(readAddress('?sizes=grand&chapel=long').recipe, 3).chapel).toBe('long');
    expect(settle({ roomSizes: 'grand' }, 3).chapel).toBe('long');
    // The address of the form's castle leads back to it.
    expect(settle(readAddress(writeAddress('', settle({ roomSizes: 'grand' }, 3), 3)).recipe, 3)).toEqual(settle({ roomSizes: 'grand' }, 3));
  });

  it('gives another castle if it names a seed alone', () => {
    expect(settle(readAddress('?seed=12').recipe, 12)).toMatchObject({ magic: 2, symmetry: 'eightfold' });
  });
});
