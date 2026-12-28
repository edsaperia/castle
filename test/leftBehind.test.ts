// What Goosemere's geese have left behind while they are out on the lake (`leaveBehind` in src/castle/furnish.ts): breakfast laid
// for them, and their slippers in a row by a door, where a heist's crew comes by.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor, type Planned } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import type { Furnishing } from '../src/castle/furnish';
import { GEESE } from '../src/castle/geese';
import { settle } from '../src/castle/wish';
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

describe('a castle whose household is not out', () => {
  let castle: DressedCastle;
  dressedInHooks({ ...settle(goosemere, 1), household: 'any' }, 1, false, (own) => { castle = own; });
  it('has neither', () => {
    expect(castle.furnishings.models.some(({ kind, breakfasts }) => kind === 'Slippers' || breakfasts)).toBe(false);
  });
});
