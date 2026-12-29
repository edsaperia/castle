// What a household that is out has left behind (`layBreakfast` and `standByDoor` in src/castle/furnish.ts), where a heist's crew
// comes by: Goosemere's geese, on the lake, a breakfast laid for them and their slippers in a row by a door; Houndsmoor's
// hounds, out hunting, a breakfast half eaten and a rack with no boots on it.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor, type Planned } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import type { Furnishing } from '../src/castle/furnish';
import { GEESE } from '../src/castle/geese';
import { settle } from '../src/castle/wish';
import { PAIRS, RACK, rackFor, rackOf } from '../src/bootsFitting';
import { huntTracesOf, waysOf, waysWithout } from '../src/castle/winterSeen';
import { metres } from '../src/scale';
import { rowOfSlippers } from '../src/slippersFitting';
import { dressedInHooks } from './helpers/castleInHooks';

const goosemere = castleNamed('goosemere')!.recipe;

describe.each([1, 5, 8, 12, 14, 20])('what is left behind in Goosemere, seed %i', (seed) => {
  let planned: Planned;
  let castle: DressedCastle;
  let left: { breakfasts: Furnishing[]; slippers: Furnishing[] };
  beforeAll(() => { planned = planFor(settle(goosemere, seed), seed, true); });
  beforeAll(() => {
    castle = planned.dressed ?? dressCastle(planned.plan);
    const { models, pieces } = castle.furnishings;
    left = { breakfasts: pieces.filter(({ model }) => models[model].breakfasts), slippers: pieces.filter(({ model }) => models[model].kind === 'Slippers') };
  });
  const passed = (room: string) => planned.plan.critical!.ways.filter((way) => way.given && way.rooms.includes(room)).length;

  it('is one breakfast and one row of slippers, for as many as are out', () => {
    const { models } = castle.furnishings;
    expect(left.breakfasts.map(({ model }) => models[model].breakfasts)).toEqual([GEESE.tall.length]);
    expect(left.slippers.map(({ model }) => models[model].version)).toEqual([GEESE.tall.length]);
  });

  it('is where the crew goes by', () => {
    expect(passed(left.breakfasts[0].room)).toBeGreaterThan(0);
    expect(passed(left.slippers[0].room)).toBeGreaterThan(0);
  });

  it('has the slippers on the ground floor with nothing solid on them', () => {
    const [{ at: [x, y, z], room, facing }] = left.slippers;
    expect(z).toBe(0);
    const [along, out] = [[-Math.sin(facing), Math.cos(facing)], [Math.cos(facing), Math.sin(facing)]];
    for (const other of castle.furnishings.pieces) {
      if (other.room !== room || !other.block) continue;
      const [dx, dy] = [other.at[0] - x, other.at[1] - y];
      const isOn = Math.abs(dx * along[0] + dy * along[1]) < rowOfSlippers(GEESE.tall.length) / 2 && Math.abs(dx * out[0] + dy * out[1]) < 0.3;
      expect(isOn).toBe(false);
    }
  });
});

describe('what is left behind in Houndsmoor', () => {
  const { recipe, sky } = castleNamed('houndsmoor')!;
  const made = new Map<number, { planned: Planned; castle: DressedCastle }>();
  const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  for (const seed of SEEDS) beforeAll(() => { const planned = planFor(settle(recipe, seed), seed, true); made.set(seed, { planned, castle: planned.dressed ?? dressCastle(planned.plan) }); }, 60_000);
  const found = (seed: number) => {
    const { planned, castle: { furnishings: { models, pieces }, storeys } } = made.get(seed)!;
    const passed = (room: string | null) => planned.plan.critical!.ways.filter((way) => way.given && way.rooms.includes(room!)).length;
    return { models, passed, pieces, storeys, left: pieces.filter(({ model }) => models[model].isLeft), racks: pieces.filter(({ model }) => models[model].kind === 'Boot rack') };
  };

  it('is by day, for hounds hunt by day', () => { expect([recipe.household, sky.time]).toEqual(['out hunting', 'morning']); });
  it('is one breakfast in every castle, half eaten, in a hall that somebody goes through', () => {
    for (const seed of SEEDS) {
      const { models, passed, left } = found(seed);
      expect(left.map(({ model }) => models[model].breakfasts), `seed ${seed}`).toEqual([PAIRS[0]]);
      expect(passed(left[0].room), `seed ${seed}`).toBeGreaterThan(0);
    }
  });
  it('is seen on nearly every way that a heist goes: a table left, or a rack that boots or spears are gone from', () => {
    const all = SEEDS.flatMap((seed) => waysOf(found(seed).storeys.plan));
    const without = SEEDS.flatMap((seed) => waysWithout(found(seed).storeys, huntTracesOf(made.get(seed)!.castle.furnishings)));
    expect(without.length / all.length).toBeLessThan(0.08);
    // The table and one rack by a door are on far fewer: a stranger in castle 7 went by neither.
    const few = SEEDS.flatMap((seed) => { const { left, racks, storeys } = found(seed); return waysWithout(storeys, [...left, ...racks.slice(0, 1)]); });
    expect(few.length).toBeGreaterThan(without.length * 4);
  });
  it('has its racks solid, on nobody else’s place, and never the same thing left at two of them running', () => {
    for (const seed of SEEDS) {
      const { racks, models, pieces } = found(seed);
      expect(racks.length, `seed ${seed}`).toBeGreaterThan(0);
      expect(racks.length).toBeLessThanOrEqual(6);
      const left = racks.map(({ model }) => rackOf(models[model].version!).left);
      left.slice(1).forEach((one, i) => expect(one).not.toBe(left[i]));
      for (const rack of racks) {
        const { width, version } = models[rack.model];
        const { pairs } = rackOf(version!);
        expect(PAIRS).toContain(pairs);
        expect(width).toBeCloseTo(rackFor(pairs), 6);
        expect(rack.block).toMatchObject({ width, height: metres(RACK.high) });
        const [cos, sin] = [Math.cos(rack.facing), Math.sin(rack.facing)];
        for (const other of pieces) if (other !== rack && other.room === rack.room && other.block && Math.abs(other.at[2] - rack.at[2]) < 0.1) {
          const [dx, dy] = [other.at[0] - rack.at[0], other.at[1] - rack.at[1]];
          expect(Math.abs(dy * cos - dx * sin) < width / 2 && Math.abs(dx * cos + dy * sin) < metres(RACK.deep), `seed ${seed} ${models[other.model].kind}`).toBe(false);
        }
      }
    }
  });
  it('has every weapon rack bare but for one weapon', () => {
    for (const seed of SEEDS) { const { models, pieces } = found(seed); expect(pieces.every(({ model }) => models[model].kind !== 'Weapon rack' || models[model].isEmpty)).toBe(true); }
  });
});

describe('a castle whose household is not out', () => {
  let castle: DressedCastle;
  dressedInHooks({ ...settle(goosemere, 1), household: 'any' }, 1, false, (own) => { castle = own; });
  it('has neither', () => {
    expect(castle.furnishings.models.some(({ kind, breakfasts }) => kind === 'Slippers' || kind === 'Boot rack' || breakfasts)).toBe(false);
  });
});
