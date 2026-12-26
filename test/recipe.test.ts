import { describe, expect, it } from 'vitest';
import { readRecipe, type RecipeRequest } from '../src/recipe/recipe';

const refusals = (request: object) => {
  const reading = readRecipe(request as RecipeRequest);
  return reading.ok ? 'accepted' : reading.refusals;
};

describe('the castle recipe', () => {
  it('fills in what is left out', () => {
    expect(readRecipe({})).toEqual({
      ok: true,
      recipe: { floors: 4, otherDestinationRooms: 4, pathsToTopRoom: 3, symmetry: 'none', siteKind: 'valley' },
    });
    expect(readRecipe({ floors: 2, symmetry: 'mirror' })).toEqual({
      ok: true,
      recipe: { floors: 2, otherDestinationRooms: 4, pathsToTopRoom: 3, symmetry: 'mirror', siteKind: 'valley' },
    });
  });

  it('reads a recipe saved before there were site kinds as a castle in a valley', () => {
    const saved = JSON.parse('{"floors":5,"otherDestinationRooms":3,"pathsToTopRoom":2,"symmetry":"mirror"}') as RecipeRequest;
    expect(readRecipe(saved)).toEqual({
      ok: true,
      recipe: { floors: 5, otherDestinationRooms: 3, pathsToTopRoom: 2, symmetry: 'mirror', siteKind: 'valley' },
    });
  });

  it.each(['valley', 'crag', 'coast'] as const)('accepts a castle on the site kind %s', (siteKind) => {
    const reading = readRecipe({ siteKind });
    expect(reading.ok && reading.recipe.siteKind).toBe(siteKind);
  });

  it('accepts the smallest and the largest castle', () => {
    expect(refusals({ floors: 2, otherDestinationRooms: 0, pathsToTopRoom: 1 })).toBe('accepted');
    expect(refusals({ floors: 12, otherDestinationRooms: 24, pathsToTopRoom: 8 })).toBe('accepted');
  });

  it.each([
    [{ floors: 1 }, 'A castle needs at least 2 floors, so that the top room is above the entrance. This recipe asks for 1.'],
    [{ floors: 13 }, 'The generator makes at most 12 floors for now. This recipe asks for 13.'],
    [{ floors: 2.5 }, 'The number of floors must be a whole number. This recipe asks for 2.5.'],
    [{ floors: Number.NaN }, 'The number of floors must be a whole number.'],
    [{ floors: '3' }, 'The number of floors must be a whole number.'],
    [{ pathsToTopRoom: 0 }, 'A castle needs at least 1 path to the top room, or nobody could reach it. This recipe asks for 0.'],
    [{ pathsToTopRoom: 9 }, 'The generator makes at most 8 paths to the top room for now. This recipe asks for 9.'],
    [{ otherDestinationRooms: -1 }, 'A castle cannot have fewer than 0 other destination rooms. This recipe asks for -1.'],
    [{ otherDestinationRooms: 25 }, 'The generator makes at most 24 other destination rooms for now. This recipe asks for 25.'],
    [{ symmetry: 'threefold' }, 'The symmetry must be "none" or "mirror". This recipe asks for "threefold".'],
    [{ siteKind: 'island' }, 'The site kind must be "valley", "crag" or "coast". This recipe asks for "island".'],
    [{ towers: 4 }, 'A castle recipe has no property called "towers".'],
  ])('refuses %j and says why', (request, reason) => {
    expect(refusals(request)).toEqual([reason]);
  });

  it('gives every reason at once', () => {
    expect(refusals({ floors: 1, pathsToTopRoom: 0 })).toEqual([
      'A castle needs at least 2 floors, so that the top room is above the entrance. This recipe asks for 1.',
      'A castle needs at least 1 path to the top room, or nobody could reach it. This recipe asks for 0.',
    ]);
  });
});
