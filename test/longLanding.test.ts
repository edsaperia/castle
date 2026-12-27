// An open stairwell whose lowest landing is a cell of a longer corridor: the fault hunter found that such a castle could not
// be made at all (docs/HUNTER.md).
import { beforeAll, describe, expect, it } from 'vitest';
import { planFor, type Planned } from '../src/castle/createCastle';
import { withOpenWells } from '../src/castle/wells';
import { settle } from '../src/castle/wish';
import { standInHooks } from './helpers/castleInHooks';
import { lookRound, walkEveryRoute, type Standing } from './helpers/grandChecks';

describe('the castle of seed 372198, two of whose landings are parts of corridors', () => {
  const recipe = { ...settle({ siteKind: 'coast' }, 372194), entrance: 'plain' } as const;
  let planned: Planned;
  let castle: Standing;
  beforeAll(() => { planned = planFor(recipe, 372198); });
  standInHooks(recipe, 372198, (made) => { castle = made; });

  it('has its landings in the stairwell and the rest of the corridors as they were, with an arch between', () => {
    const { plan } = planned;
    const long = plan.stairwells.map(({ landings: [cell], from }) => plan.rooms.find((room) => room.floor === from && room.cells.includes(cell))!);
    expect(long.map(({ cells }) => cells.length)).toEqual([3, 3]);
    const joined = withOpenWells(plan);
    plan.stairwells.forEach(({ landings: [cell], from }, i) => {
      const at = (own: string) => joined.rooms.filter(({ floor, floorsHigh, cells }) => floor <= from && from < floor + floorsHigh && cells.includes(own)).map(({ id, kind }) => [id, kind]);
      expect(at(cell)).toEqual([[expect.any(String), 'stairwell']]);
      const rest = long[i].cells.filter((own) => own !== cell);
      for (const own of rest) expect(at(own)).toEqual([[long[i].id, 'corridor']]);
      const kinds = joined.openings.filter(({ floor, between }) => floor === from && between.includes(cell) && between.some((own) => rest.includes(own))).map(({ kind }) => kind);
      expect(kinds.length).toBeGreaterThan(0);
      expect(new Set(kinds)).toEqual(new Set(['arcade']));
    });
  });

  it('can be walked along every route', () => walkEveryRoute(castle));

  it('has no holes, and draws all that can be seen', () => lookRound(castle));
});
