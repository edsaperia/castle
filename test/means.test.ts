// What a house can afford (#213, docs/FURNISHINGS.md, *A house's means*): the treasure is worth more than what stands about
// the place, so the campaign's castles go from poor to rich, and in the poorest there is nothing fine at all.
import { describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { designsFor } from '../src/castle/glassSheet';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import type { FurnishingKind, Model } from '../src/castle/furnish';
import { livingOf } from '../src/castle/means';
import { FALLS } from '../src/clatter/kinds';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { nameRooms, type NamedRoom } from '../src/heist/places';
import { MEANS } from '../src/recipe/recipe';
import { castlesInHooks, eachInHooks, type Made } from './helpers/firstCastle';
import { HOMELY_KINDS } from './helpers/workKinds';

/** What nobody in a poor house could pay for. */
const FINE: ReadonlySet<FurnishingKind> = new Set<FurnishingKind>([
  'Landscape painting', 'Portrait painting', 'Suit of armour', 'Weapon rack', 'Weapon', 'Crossed weapons', 'Trophy', 'Shield', 'Banner', 'Globe', 'Bookshelf', 'Tall bookcase', 'Bookcase and ladder', 'Reading table', 'Lectern',
  'Console table', 'Vanity', 'Wardrobe', 'Folding screen', 'Desk', 'Chess table', 'Card table', 'Day bed', 'Four-poster bed', 'Canopy bed', 'Bottle rack', 'High-backed chair',
]);
const CLOTHS: ReadonlySet<FurnishingKind> = new Set<FurnishingKind>(['Large rug', 'Runner', 'Tapestry', 'Stair runner']);

it('goes from poor to rich along the road, and free play asks for nothing', () => {
  expect(CASTLES.map(({ recipe }) => recipe.means)).toEqual(['poor', 'plain', 'comfortable', 'fine', 'fine', 'rich', 'richest']);
  expect(livingOf('any')).toEqual({ instead: {} });
});

it('has something to knock over in place of each thing that it does without', () => {
  for (const means of MEANS) for (const kind of Object.values(livingOf(means).falls ?? {})) expect(FALLS[kind].called).toMatch(/^a /);
  expect(Object.keys(livingOf('poor').falls!).sort()).toEqual(['armour', 'candlestick', 'vase']);
});

it('has small plain panes in a poor house, whatever its seed', () => {
  for (const seed of [1, 2, 3]) expect(new Set(designsFor(seed, 'poor'))).toEqual(new Set(['Plain quarries']));
});

describe('Mousehold, the poorest', () => {
  const COUNT = 3;
  let plans: readonly Made<FloorPlan>[] = [];
  let houses: readonly Made<{ dressed: DressedCastle; names: Map<string, NamedRoom>; in(room?: string): Model[] }>[] = [];
  castlesInHooks(COUNT, { id: 'mousehold' }, (all) => { plans = all; });
  eachInHooks(COUNT, () => plans, (plan) => {
    const dressed = dressCastle(plan);
    const { models, pieces } = dressed.furnishings;
    return { dressed, names: nameRooms(dressed), in: (room?: string) => pieces.filter((piece) => room === undefined || piece.room === room).map(({ model }) => models[model]) };
  }, (all) => { houses = all; });

  it('has nothing fine in any room, nor anything of bright metal, china or velvet', () => {
    for (const { seed, made } of houses) {
      expect([...new Set(made.in().map(({ kind }) => kind).filter((kind) => FINE.has(kind)))], `${seed}`).toEqual([]);
      for (const { kind, furniture } of made.in()) if (furniture) expect(furniture.ware, kind).toBe('humble');
      expect(made.dressed.cloths.hung).toEqual([]);
      expect(made.dressed.cloths.flown.length).toBeGreaterThan(0);
    }
  });

  it('has rugs, runners and hangings, all of undyed yarn, and a runner up every spiral stair', () => {
    for (const { made } of houses) {
      const cloths = made.in().filter(({ kind }) => CLOTHS.has(kind));
      expect(new Set(cloths.map(({ kind }) => kind)).size).toBeGreaterThanOrEqual(3);
      for (const { yarn } of cloths) expect(yarn).toBe('undyed');
      expect(cloths.filter(({ kind }) => kind === 'Stair runner')).toHaveLength(made.dressed.plan.stairs.filter(({ kind }) => kind === 'spiral').length);
    }
  });

  it('has one real bed at most and one book, on its chain, and between them all that a poor house has', () => {
    for (const { made } of houses) {
      const count = (kind: FurnishingKind) => made.in().filter((one) => one.kind === kind).length;
      expect(count('Single bed')).toBeLessThanOrEqual(1);
      expect(count('Chained book')).toBeLessThanOrEqual(1);
      expect(count('Straw bed')).toBeGreaterThan(count('Single bed'));
    }
    const kinds = new Set<string>(houses.flatMap(({ made }) => made.in().map(({ kind }) => kind)));
    for (const kind of [...HOMELY_KINDS, 'Single bed']) expect(kinds, kind).toContain(kind);
  });

  it('is lived in: no hall or larger chamber is empty but for its floor', () => {
    for (const { seed, made } of houses) {
      const large = made.dressed.plan.rooms.filter(({ kind, cells, floor }) => floor > 0 && cells.length >= 4 && ['chamber', 'greatHall', 'gateHall', 'topRoom', 'destinationRoom'].includes(kind));
      const bare = large.filter(({ id }) => made.in(id).filter(({ kind }) => kind !== 'Straw' && !CLOTHS.has(kind)).length < 2).map(({ id }) => id);
      expect(bare.length, `${seed}: ${bare}`).toBeLessThanOrEqual(large.length * 0.15);
    }
  });

  it('has corridors that are known by what hangs in them, and a gate hall not known by armour', () => {
    const called = houses.flatMap(({ made }) => made.dressed.plan.rooms.flatMap((room) => {
      const hangs = made.in(room.id).some(({ kind }) => ['Brooms', 'Herbs', 'Cloaks', 'Drawings'].includes(kind));
      const { name, landmark } = made.names.get(room.id)!;
      if (room.kind === 'gateHall') expect(landmark).toBe('the great gate');
      if (room.kind !== 'corridor') return [];
      if (hangs) expect(name).toMatch(/brooms|onions|cloaks|drawings/);
      return [name];
    }));
    expect(new Set(called.filter((name) => name !== 'corridor')).size).toBeGreaterThanOrEqual(2);
  });
});
