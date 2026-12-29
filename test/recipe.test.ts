import { describe, expect, it } from 'vitest';
import { readRecipe, type RecipeRequest } from '../src/recipe/recipe';

/** What a recipe that says nothing about grand things asks for: none of them. One to a line, so that each change edits its own. */
const NOTHING_GRAND = {
  ground: 'any',
  house: 'none',
  size: 24,
  rounds: 3,
  watches: 3,
  crossings: 0,
  overlooks: 0,
  shortWalks: 0,
  ownWays: 0,
  highBridges: 0,
  freesFirst: 0,
  wetCellar: 0,
  loot: 'chance',
  hoard: 'mixed',
  means: 'any',
  keptIn: 'dungeon',
  frees: null,
  climbingTower: 'none',
  grandFeature: 'none',
  machine: 'none',
  strongroom: 'none',
  household: 'any',
  roomSizes: 'usual',
  chapel: 'any',
  greatTowers: 0,
  towerRise: 2,
  stairwells: 0,
  descents: 0,
  greatArches: 0,
  scales: 1,
  magic: 0,
  walkways: 'none',
  cloisters: 0,
  buttresses: 'none',
  floorsBelow: 0,
  criticalRoute: null,
};

const refusals = (request: object) => {
  const reading = readRecipe(request as RecipeRequest);
  return reading.ok ? 'accepted' : reading.refusals;
};

describe('the castle recipe', () => {
  it('fills in what is left out', () => {
    expect(readRecipe({})).toEqual({
      ok: true,
      recipe: { floors: 4, otherDestinationRooms: 4, pathsToTopRoom: 3, symmetry: 'none', symmetryDegree: 'full', curtainWall: 'square', siteKind: 'valley', entrance: 'plain', ...NOTHING_GRAND },
    });
    expect(readRecipe({ floors: 2, symmetry: 'mirror' })).toEqual({
      ok: true,
      recipe: { floors: 2, otherDestinationRooms: 4, pathsToTopRoom: 3, symmetry: 'mirror', symmetryDegree: 'full', curtainWall: 'square', siteKind: 'valley', entrance: 'plain', ...NOTHING_GRAND },
    });
  });

  it('reads a recipe saved before there were site kinds as a castle in a valley', () => {
    const saved = JSON.parse('{"floors":5,"otherDestinationRooms":3,"pathsToTopRoom":2,"symmetry":"mirror"}') as RecipeRequest;
    expect(readRecipe(saved)).toEqual({
      ok: true,
      recipe: { floors: 5, otherDestinationRooms: 3, pathsToTopRoom: 2, symmetry: 'mirror', symmetryDegree: 'full', curtainWall: 'square', siteKind: 'valley', entrance: 'plain', ...NOTHING_GRAND },
    });
  });

  it.each(['valley', 'crag', 'coast'] as const)('accepts a castle on the site kind %s', (siteKind) => {
    const reading = readRecipe({ siteKind });
    expect(reading.ok && reading.recipe.siteKind).toBe(siteKind);
  });

  it('has a plain gate unless it asks for more, so that recipes saved before there were entrances mean what they did', () => {
    const reading = readRecipe({ floors: 5 });
    expect(reading.ok && reading.recipe.entrance).toBe('plain');
    for (const entrance of ['plain', 'gatehouse', 'moat', 'barbican', 'porch', 'any'] as const) expect(refusals({ entrance })).toBe('accepted');
  });

  it('accepts the smallest and the largest castle', () => {
    expect(refusals({ floors: 2, otherDestinationRooms: 0, pathsToTopRoom: 1 })).toBe('accepted');
    expect(refusals({ floors: 12, otherDestinationRooms: 24, pathsToTopRoom: 8 })).toBe('accepted');
  });

  it.each([
    [{ size: 13 }, 'A castle needs at least 14 units from its middle to its edge, or it has no space for its rooms. This recipe asks for 13.'],
    [{ size: 33 }, 'The generator makes at most 32 units from its middle to its edge for now. This recipe asks for 33.'],
    [{ size: 15, curtainWall: 'octagonal' }, 'An eight-sided wall needs a castle that reaches at least 16 units from its middle. This recipe asks for 15.'],
    [{ size: 18, siteKind: 'river' }, 'A river needs a castle that reaches at least 19 units from its middle. This recipe asks for 18.'],
    [{ rounds: 0 }, 'A heist has at least 1 round. This recipe asks for 0.'],
    [{ watches: -1 }, 'A heist can’t have fewer than no scenes past the guards. This recipe asks for -1.'],
    [{ shortWalks: 13 }, 'The generator makes at most 12 heists of short walks for now. This recipe asks for 13.'],
    [{ overlooks: -1 }, 'Fox can’t look down into fewer than no rooms. This recipe asks for -1.'],
    [{ overlooks: 2 }, 'The generator makes at most 1 rooms where the crew cross that Fox looks down into for now. This recipe asks for 2.'],
    [{ crossings: -1 }, 'A heist can’t have fewer than no rooms where the crew’s ways cross. This recipe asks for -1.'],
    [{ crossings: 3 }, 'The generator makes at most 2 rooms where the crew’s ways cross for now. This recipe asks for 3.'],
    [{ watches: 4 }, 'The generator makes at most 3 scenes past the guards for now. This recipe asks for 4.'],
    [{ rounds: 4 }, 'The generator makes at most 3 rounds for now. This recipe asks for 4.'],
    [{ floors: 1 }, 'A castle needs at least 2 floors, so that the top room is above the entrance. This recipe asks for 1.'],
    [{ floors: 13 }, 'The generator makes at most 12 floors for now. This recipe asks for 13.'],
    [{ floors: 2.5 }, 'The number of floors must be a whole number. This recipe asks for 2.5.'],
    [{ floors: Number.NaN }, 'The number of floors must be a whole number.'],
    [{ floors: '3' }, 'The number of floors must be a whole number.'],
    [{ pathsToTopRoom: 0 }, 'A castle needs at least 1 path to the top room, or nobody could reach it. This recipe asks for 0.'],
    [{ pathsToTopRoom: 9 }, 'The generator makes at most 8 paths to the top room for now. This recipe asks for 9.'],
    [{ otherDestinationRooms: -1 }, 'A castle cannot have fewer than 0 other destination rooms. This recipe asks for -1.'],
    [{ otherDestinationRooms: 25 }, 'The generator makes at most 24 other destination rooms for now. This recipe asks for 25.'],
    [{ symmetry: 'threefold' }, 'The symmetry must be "none", "mirror", "axisMirror", "halfTurn", "quarterTurn", "twoMirrors", "fourMirrors" or "eightfold". This recipe asks for "threefold".'],
    [{ symmetryDegree: 'half' }, 'The degree of symmetry must be "outline", "routes", "core", "nearly" or "full". This recipe asks for "half".'],
    [{ curtainWall: 'round' }, 'The curtain wall must be "square", "octagonal", "irregular" or "concentric". This recipe asks for "round".'],
    [{ siteKind: 'island' }, 'The site kind must be "valley", "crag", "coast", "river" or "gorge". This recipe asks for "island".'],
    [{ entrance: 'tunnel' }, 'The entrance must be "plain", "gatehouse", "moat", "barbican", "porch" or "any". This recipe asks for "tunnel".'],
    [{ buttresses: 'few' }, 'The buttresses must be "none", "some" or "many". This recipe asks for "few".'],
    [{ chapel: 'large' }, 'The chapel must be "any" or "long". This recipe asks for "large".'],
    [{ towers: 4 }, 'A castle recipe has no property called "towers".'],
  ])('refuses %j and says why', (request, reason) => {
    expect(refusals(request)).toEqual([reason]);
  });

  it('reads a recipe saved before there were degrees and wall shapes as a wholly symmetric castle with a square wall', () => {
    const saved = JSON.parse('{"floors":5,"otherDestinationRooms":3,"pathsToTopRoom":2,"symmetry":"mirror","siteKind":"crag"}') as RecipeRequest;
    const reading = readRecipe(saved);
    expect(reading.ok && [reading.recipe.symmetryDegree, reading.recipe.curtainWall]).toEqual(['full', 'square']);
  });

  /** The numbers of paths, from 1 to 8, that a kind of symmetry can have. */
  it.each([
    ['none', [1, 2, 3, 4, 5, 6, 7, 8]],
    ['mirror', [1, 2, 3, 4, 5, 6, 7, 8]],
    ['axisMirror', [2, 4, 6, 8]],
    ['halfTurn', [2, 4, 6, 8]],
    ['quarterTurn', [4, 8]],
    ['twoMirrors', [2, 4, 6, 8]],
    ['fourMirrors', [4, 8]],
    ['eightfold', [4, 8]],
  ] as const)('accepts the symmetry %s with %j paths', (symmetry, possible) => {
    const accepted = (symmetryDegree: 'full' | 'outline') =>
      [1, 2, 3, 4, 5, 6, 7, 8].filter((pathsToTopRoom) => refusals({ symmetry, symmetryDegree, pathsToTopRoom, curtainWall: 'octagonal' }) === 'accepted');
    expect(accepted('full')).toEqual(possible);
    // With only the outline symmetric, the paths are free.
    expect(accepted('outline')).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it.each([
    [{ symmetry: 'axisMirror', pathsToTopRoom: 3 }, 'A mirror across an axis needs an even number of paths, because the grid has no corridor along its axes for a middle one. This recipe asks for 3.'],
    [{ symmetry: 'halfTurn', pathsToTopRoom: 3 }, 'A half turn swaps the paths in pairs, so it needs an even number of them. This recipe asks for 3.'],
    [{ symmetry: 'quarterTurn', pathsToTopRoom: 6 }, 'A quarter turn moves each path on to the next in fours, so the number of paths must be 4 or 8. This recipe asks for 6.'],
    [{ symmetry: 'twoMirrors', pathsToTopRoom: 5 }, 'Two mirrors give each path an image across the castle, so they need an even number of paths. This recipe asks for 5.'],
    [{ symmetry: 'eightfold', curtainWall: 'octagonal', pathsToTopRoom: 6 }, 'An eightfold castle repeats each path in fours, so the number of paths must be 4 or 8. This recipe asks for 6.'],
    [{ symmetry: 'eightfold', pathsToTopRoom: 4 }, 'An eightfold castle needs an eight-sided curtain wall: "octagonal" or "concentric". This recipe asks for "square".'],
    [{ symmetry: 'eightfold', symmetryDegree: 'outline', curtainWall: 'irregular' }, 'An eightfold castle needs an eight-sided curtain wall: "octagonal" or "concentric". This recipe asks for "irregular".'],
    [{ symmetry: 'fourMirrors', pathsToTopRoom: 2 }, 'Four mirrors repeat each path in fours or eights, so the number of paths must be 4 or 8. This recipe asks for 2.'],
    [{ symmetry: 'halfTurn', pathsToTopRoom: 2, floors: 2, otherDestinationRooms: 3 },
      'With this symmetry other destination rooms come in pairs, except one in the middle of each floor between the first and the last. This recipe asks for 3, which would need 1 there, and has no such floor.'],
    [{ symmetry: 'quarterTurn', pathsToTopRoom: 4, floors: 3, otherDestinationRooms: 6 },
      'With this symmetry other destination rooms come in fours, except one in the middle of each floor between the first and the last. This recipe asks for 6, which would need 2 there, and has 1 such floor.'],
    [{ symmetry: 'fourMirrors', pathsToTopRoom: 4, floors: 4, otherDestinationRooms: 7 },
      'With this symmetry other destination rooms come in fours, except one in the middle of each floor between the first and the last. This recipe asks for 7, which would need 3 there, and has 2 such floors.'],
  ])('refuses the impossible symmetry in %j and says why', (request, reason) => {
    expect(refusals(request)).toEqual([reason]);
  });

  it.each([
    [{ greatTowers: 9 }, 'The generator makes at most 8 great towers for now. This recipe asks for 9.'],
    [{ towerRise: 0 }, 'A great tower rises at least 1 storey over the rest of the castle. This recipe asks for 0.'],
    [{ greatArches: -1 }, 'A castle cannot have fewer than 0 great arches. This recipe asks for -1.'],
    [{ scales: 4, curtainWall: 'octagonal' }, 'The generator makes at most 3 scales for now. This recipe asks for 4.'],
    [{ magic: 1.5 }, 'The number of steps of magic must be a whole number. This recipe asks for 1.5.'],
    [{ roomSizes: 'huge' }, 'The room sizes must be "usual", "large" or "grand". This recipe asks for "huge".'],
    [{ stairwells: 1, floors: 2 }, 'An open stairwell climbs at least 3 floors. This recipe has 2.'],
    [{ greatArches: 1, floors: 3 }, 'Great arches carry rooms over at least 2 floors of open space, so a castle needs at least 4 floors for them. This recipe has 3.'],
    [{ stairwells: 2, pathsToTopRoom: 1 }, 'Each open stairwell is one path’s way up, and only 1 path of this recipe can have one. It asks for 2.'],
    [{ stairwells: 1, pathsToTopRoom: 1, symmetry: 'mirror' }, 'An open stairwell needs a path that does not run along a mirror line, and this recipe has none.'],
    [{ stairwells: 1, pathsToTopRoom: 4, symmetry: 'fourMirrors' }, 'An open stairwell needs a path that does not run along a mirror line, and this recipe has none.'],
    [{ scales: 2 }, 'The shape that repeats at several scales has eight sides, so the curtain wall must be "octagonal" or "concentric". This recipe asks for "square".'],
    [{ scales: 3, curtainWall: 'concentric', symmetry: 'halfTurn', pathsToTopRoom: 2 }, 'Inside two rings there is no space for great towers round a keep in the very middle. A castle with this symmetry can repeat its shape at 3 scales only within one wall, "octagonal".'],
    [{ scales: 3, curtainWall: 'octagonal', symmetry: 'fourMirrors', pathsToTopRoom: 4 }, 'Between four mirrors there is no space for eight-sided great towers, so the shape can repeat at 2 scales at most. This recipe asks for 3.'],
    [{ descents: -1 }, 'A route cannot go down fewer than 0 times. This recipe asks for -1.'],
    [{ descents: 4, floors: 8 }, 'The generator makes at most 3 times a route goes down for now. This recipe asks for 4.'],
    [{ descents: 1, floors: 3 }, 'A route can go down once from each floor between the second and the top one, so going down once needs at least 4 floors. This recipe has 3.'],
    [{ descents: 3, floors: 5 }, 'A route can go down once from each floor between the second and the top one, so going down 3 times needs at least 6 floors. This recipe has 5.'],
    [{ descents: 1, pathsToTopRoom: 1, symmetry: 'mirror' }, 'A path along a mirror line cannot turn aside to go down, and this recipe has no other.'],
    [{ descents: 1, stairwells: 2, pathsToTopRoom: 2 }, 'A path that climbs by an open stairwell does not go down again, so at least one path must be left without. This recipe gives a stairwell to all of them.'],
    [{ magic: 1 }, 'Magic holds up what could not stand by itself, so it needs great arches, open stairwells or great towers to work on.'],
    [{ siteKind: 'river', floors: 2 }, 'A castle crosses a river on its second floor or higher, and has its top room above that, so it needs at least 3 floors. This recipe has 2.'],
    [{ siteKind: 'gorge', curtainWall: 'concentric' }, 'A gorge would cut the bailey between two rings in half, with no way across, so the curtain wall must be a single one. This recipe asks for "concentric".'],
    [{ siteKind: 'river', symmetry: 'halfTurn', pathsToTopRoom: 2 }, 'A castle with this symmetry has a hall at ground level from gate to gate, right where the river runs. It can stand over a gorge, or have a symmetric outline only.'],
    [{ siteKind: 'gorge', symmetry: 'quarterTurn', pathsToTopRoom: 4 }, 'A gorge runs straight through the castle, which no quarter turn or slanting mirror leaves where it is. With this symmetry, only the outline can be symmetric there.'],
  ])('refuses the grand thing in %j and says why', (request, reason) => {
    expect(refusals(request)).toEqual([reason]);
  });

  it('gives every reason at once', () => {
    expect(refusals({ floors: 1, pathsToTopRoom: 0 })).toEqual([
      'A castle needs at least 2 floors, so that the top room is above the entrance. This recipe asks for 1.',
      'A castle needs at least 1 path to the top room, or nobody could reach it. This recipe asks for 0.',
    ]);
  });
});
