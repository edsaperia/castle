// Issue #303: the tops of columns meet the vaults over them. For every column in some castles, the feet of the ribs over
// it are on its abacus, at its height; a rib that only passes over it rests on its stilt; and nothing stands inside it.
import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { openEdges, vaultCorners } from '../src/castle/ceilings';
import { abacusReach, GREAT_PILLAR } from '../src/castle/compoundPier';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { FLOOR, vaultHeights } from '../src/castle/measures';
import { pointKey } from '../src/castle/storeys';
import { isWideHall } from '../src/castle/vaultBays';
import { settle } from '../src/castle/wish';
import { standCastle } from './helpers/grandChecks';

/** How deep the ribs are, as the vaults draw them: to a cell's middle, over an open edge, and under a wide vault. */
const DEEP = { rib: 0.075, along: 0.12, wide: 0.09 };

const campaign = (id: string, seed: number): DressedCastle => {
  const { recipe } = CASTLES.find((one) => one.id === id)!;
  return dressCastle(planFor(settle(recipe, seed), seed, true).plan);
};

const CASES: [string, () => DressedCastle][] = [
  ['Houndsmoor, seed 1', () => campaign('houndsmoor', 1)],
  ['Foxhall, seed 1', () => campaign('foxhall', 1)],
  ['a grand castle with great arches, seed 3', () => standCastle({ greatArches: 2, roomSizes: 'grand' }, 3).dressed],
];

describe.each(CASES)('the columns of %s', (_, make) => {
  let castle: DressedCastle;
  beforeAll(() => { castle = make(); }, 120_000);

  it('have the ribs of the cells’ own vaults start on their abaci, or on a stilt where a rib only passes over', () => {
    const { storeys, heads } = castle;
    let [feet, passing] = [0, 0];
    const cellHeads = heads.filter(({ room }) => !isWideHall(storeys.plan, storeys.plan.rooms.find(({ id }) => id === room)!));
    expect(cellHeads.length).toBeGreaterThan(10);
    for (const head of cellHeads) {
      const room = storeys.plan.rooms.find(({ id }) => id === head.room)!;
      const { floor } = head;
      const floorsHigh = floor - room.floor + 1;
      const base = (floor - 1) * FLOOR;
      const { springing } = vaultHeights(floorsHigh);
      const [own, blocks]: [number[], number[]] = [[], []];
      for (const id of room.cells) {
        const { cell, sides, centre } = storeys.cells.get(id)!;
        const i = cell.outline.findIndex((p) => pointKey(p) === pointKey(head.at));
        if (i < 0) continue;
        const corner = vaultCorners(cell.outline, centre, floorsHigh)[i];
        // The rib to the cell's middle: one that starts higher than the springing only passes over.
        if (corner.foot > springing + 1e-6) {
          passing++;
          expect(head.stilt, `the stilt of ${head.room} at ${pointKey(head.at)}`).toBeCloseTo(base + corner.foot - DEEP.rib, 6);
        } else own.push(base + corner.foot - DEEP.rib);
        const isOpen = openEdges(cell.outline, sides, (beyond) => storeys.at(floor, beyond) === room);
        const n = cell.outline.length;
        for (const [edge, half] of [[i, 0], [(i + n - 1) % n, 1]] as const) {
          const open = isOpen(edge);
          if (!(typeof open === 'boolean' ? open : open[half])) continue;
          // A side that points straight at the cell's middle has no arch over it, but a block under the rib beside it, from the springing.
          const [p, q] = [cell.outline[edge], cell.outline[(edge + 1) % n]];
          const inLine = Math.abs((q[0] - p[0]) * (centre[1] - p[1]) - (q[1] - p[1]) * (centre[0] - p[0])) < 1e-6;
          if (inLine) blocks.push(base + springing);
          else own.push(base + springing - DEEP.along);
        }
      }
      for (const under of blocks) {
        // It rests on the springer.
        expect(head.springer, `the block over ${head.room} at ${pointKey(head.at)}`).toBeGreaterThanOrEqual(under - 1e-6);
        expect(under).toBeGreaterThanOrEqual(head.abacus);
      }
      for (const under of own) {
        feet++;
        const where = `a rib's foot over ${head.room} at ${pointKey(head.at)}`;
        // Nothing stands inside the capital, and nothing starts in the air over it.
        expect(head.abacus, where).toBeLessThanOrEqual(under + 1e-6);
        expect(under - head.abacus, where).toBeLessThanOrEqual(DEEP.along - DEEP.rib + 1e-6);
        expect(head.springer, where).toBeGreaterThanOrEqual(under);
      }
    }
    expect(feet).toBeGreaterThan(40);
    if (passing === 0) expect(cellHeads.every(({ stilt }) => stilt === undefined)).toBe(true);
  });

  it('have the ribs of the wide vaults start on their abaci, over their shafts', () => {
    const wide = castle['wide halls'];
    const responds = new Set(wide.responds.map(({ room, at }) => `${room} ${pointKey(at)}`));
    const heads = [
      ...wide.pillars.map(({ room, at, top, springer }) => ({ room, at, reach: abacusReach(GREAT_PILLAR), abacus: top, springer })),
      ...castle.heads.filter(({ room, at }) => responds.has(`${room} ${pointKey(at)}`)),
    ];
    let feet = 0;
    for (const head of heads) {
      for (const { line, room } of wide.ribs) {
        if (room !== head.room) continue;
        for (const [x, y, z] of [line[0], line.at(-1)!]) {
          const away = Math.hypot(x - head.at[0], y - head.at[1]);
          if (away > 0.5) continue;
          feet++;
          const where = `a wide rib's foot by ${head.room} at ${pointKey(head.at)}`;
          // Over the abacus, its underside on it, its top no higher than the springer.
          expect(away, where).toBeLessThanOrEqual(head.reach);
          expect(z - DEEP.wide, where).toBeCloseTo(head.abacus, 6);
          expect(z, where).toBeLessThanOrEqual(head.springer + 1e-6);
        }
      }
    }
    if (heads.length) expect(feet).toBeGreaterThan(0);
  });

  it('have the ribs under the great arches start on their pillars’ abaci, free or against a wall', () => {
    const { pillars, ribs } = castle['great arches'];
    let feet = 0;
    for (const head of pillars) {
      for (const { line, arch } of ribs) {
        if (arch !== head.arch) continue;
        for (const [x, y, z] of [line[0], line.at(-1)!]) {
          const away = Math.hypot(x - head.at[0], y - head.at[1]);
          if (away > 0.5) continue;
          feet++;
          const where = `a great arch's rib's foot by ${pointKey(head.at)}`;
          expect(away, where).toBeLessThanOrEqual(head.reach);
          expect(z - DEEP.wide, where).toBeCloseTo(head.abacus, 6);
          expect(z, where).toBeLessThanOrEqual(head.springer + 1e-6);
        }
      }
    }
    if (castle.plan.arches.some(({ over }) => over !== 'hall')) expect(feet).toBeGreaterThan(0);
  });
});
