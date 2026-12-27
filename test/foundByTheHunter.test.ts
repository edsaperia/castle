// Faults that the fault hunter found (docs/HUNTER.md) and that are mended, each in a castle that had it.
import { beforeAll, describe, expect, it } from 'vitest';
import { buildLand, buildStone, planFor, type Outdoors, type Planned, type Stone } from '../src/castle/createCastle';
import { settle } from '../src/castle/wish';
import { putTogether } from '../tools/hunt/hunt';
import { propOverlapFindings } from '../tools/hunt/props';
import { floatingFindings } from '../tools/hunt/stone';

describe.each([['a moat', 15839], ['a porch', 39596]])('a castle with %s, of seed %i', (_, seed) => {
  const recipe = settle({}, seed);
  let planned: Planned;
  let stone: Stone;
  let land: Outdoors;
  beforeAll(() => { planned = planFor(recipe, seed); });
  beforeAll(() => { stone = buildStone(recipe, seed, planned); });
  beforeAll(() => { land = buildLand(recipe, seed, planned); });

  it('has no fallen stones in the air over the low ground', () => {
    const { landAt } = putTogether(stone, land);
    // The walls' own stone alone, of which fallen stones are, for speed. Each is a block of ten faces.
    const { dressed } = stone;
    const walls = { ...dressed, rooms: new Map(), outside: dressed.outside.map((meshes) => meshes.filter(({ material }) => material === 'Ashlar wall')) };
    const found = floatingFindings({ plan: stone.plan, dressed: walls }, landAt).filter(({ detail, at }) => detail.startsWith('10 faces') && at[2] < 0.3);
    // In centimetres from anything else. A stone may lie a hand’s breadth over a slope.
    expect(found.filter(({ size }) => size > 10)).toEqual([]);
  });
});

describe('a heist’s castle, of seed 134624', () => {
  const recipe = settle({}, 134624);
  let planned: Planned;
  let stone: Stone;
  beforeAll(() => { planned = planFor(recipe, 134624, true); });
  beforeAll(() => { stone = buildStone(recipe, 134624, planned); });
  it('has no suit of armour in another by a corner of its hall', () => expect(propOverlapFindings({ plan: stone.plan, dressed: stone.dressed })).toEqual([]));
});
