// The wide vaults of high halls, from pier to pier with no columns between: their compound pillars and their ribs.
import type { Point } from '../../grid/grid';
import { compoundPier, GREAT_PILLAR, shaftReach, shaftsIn, shaftStyleOf, WALL_PILLAR, WIDE_SHAFTS, type PillarShaft } from '../compoundPier';
import { feature, type Vault } from '../feature';
import { vaultFacets } from '../greatVaults';
import { FLOOR } from '../measures';
import { pointKey } from '../storeys';
import { isWideHall, shapeOfHall } from '../vaultBays';
import { drawRib, hallPillars, vaultRibs, wideHead, type VaultRib } from '../vaultRibs';

/** A wide hall's free pillar: where it stands, from its foot to the top of its abacus, the top of the springer on that, and its shafts. */
export interface HallPillar { room: string; at: Point; foot: number; top: number; springer: number; shafts: readonly PillarShaft[] }

declare module '../feature' {
  interface Made { 'wide halls': { pillars: HallPillar[]; responds: { room: string; at: Point }[]; ribs: (VaultRib & { room: string })[] } }
}

export const wideHalls = feature({
  name: 'wide halls',

  vaults({ storeys }) {
    const { plan } = storeys;
    const found: Vault[] = [];
    for (const room of plan.rooms) {
      if (!isWideHall(plan, room)) continue;
      const { rows, bays, springing, top, widest } = shapeOfHall(plan, storeys, room);
      const facets = bays.flatMap(({ a, b, isEnd }) => vaultFacets(rows, a, b, isEnd, springing, top, widest));
      found.push({ floor: room.floor + room.floorsHigh - 1, cells: room.cells, facets });
    }
    return found;
  },

  make(castle) {
    const { storeys } = castle;
    const pillars: HallPillar[] = [];
    const ribs: (VaultRib & { room: string })[] = [];
    const responds: { room: string; at: Point }[] = [];
    for (const room of storeys.plan.rooms) {
      if (!isWideHall(storeys.plan, room)) continue;
      const { piers, springing, rows, bays } = shapeOfHall(storeys.plan, storeys, room);
      const foot = (room.floor - 1) * FLOOR - storeys.dropOf(room);
      const maker = castle.inRoom(room.id);
      const style = shaftStyleOf(room, castle.chance);
      // Under the feet of the ribs, which start on its shafts at the springing.
      const head = wideHead(springing);
      for (const at of piers) {
        const shafts = shaftsIn({ from: 0, to: 2 * Math.PI }, WIDE_SHAFTS, head.abacus - foot);
        compoundPier(maker, { at, from: 0, to: 2 * Math.PI }, GREAT_PILLAR, { base: foot, hasFoot: true, head: head.abacus - foot, springer: head.springer - foot }, shafts, style);
        pillars.push({ room: room.id, at, foot, top: head.abacus, springer: head.springer, shafts });
      }
      const facets = castle.undersideAt(room.floor + room.floorsHigh - 1, room.cells[0]) ?? [];
      const own = new Set(room.cells);
      const { wall } = hallPillars(storeys.plan, storeys, room);
      responds.push(...wall.map((at) => ({ room: room.id, at })));
      const cores = new Map([...piers.map((at) => [pointKey(at), shaftReach(GREAT_PILLAR)] as const), ...wall.map((at) => [pointKey(at), shaftReach(WALL_PILLAR)] as const)]);
      for (const rib of vaultRibs(rows, bays, facets, springing, (at) => own.has(storeys.cellAt(...at) ?? ''), (at) => cores.get(pointKey(at)))) {
        drawRib(maker, rib);
        ribs.push({ ...rib, room: room.id });
      }
    }
    return { pillars, responds, ribs };
  },
});
