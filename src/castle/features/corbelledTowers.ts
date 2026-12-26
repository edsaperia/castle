// Great towers that stand on another's stem by magic: the corbels under what hangs out over it.
import { H } from '../../grid/grid';
import { feature, type Vault } from '../feature';
import { corbelFacets } from '../greatVaults';
import { FLOOR } from '../measures';
import { isBuilt } from '../storeys';
import { rowsOf } from '../vaultBays';

export const corbelledTowers = feature({
  name: 'corbelled towers',

  vaults({ storeys }) {
    const { plan } = storeys;
    const found: Vault[] = [];
    for (const tower of plan.towers) {
      if (!tower.standsOn) continue;
      const floor = tower.from - 1;
      const { rows, as, bs } = rowsOf(storeys, tower.stem);
      const base = (floor - 1) * FLOOR;
      const facets = corbelFacets(rows, as, bs, Math.SQRT2 * H, base + 0.35, base + FLOOR - 0.12);
      // Now and then the plan leaves out a corner that nothing could reach.
      found.push({ floor, cells: tower.cells.filter((id) => !isBuilt(storeys.at(floor, id)) && isBuilt(storeys.at(tower.from, id))), facets });
    }
    return found;
  },
});
