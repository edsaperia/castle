// Issue #303: the tops of columns meet the vaults over them. For every column in some castles, the feet of the ribs over
// it are on its abacus, at its height; a rib that only passes over it rests on its stilt; and nothing stands inside it.
import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { openEdges, vault, vaultCorners } from '../src/castle/ceilings';
import { abacusReach, GREAT_PILLAR } from '../src/castle/compoundPier';
import { firstPlan, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { FLOOR, vaultHeights } from '../src/castle/measures';
import { MeshMaker } from '../src/castle/meshData';
import { pointKey } from '../src/castle/storeys';
import type { DrawnHead } from '../src/castle/heads';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import type { Point } from '../src/grid/grid';
import { isWideHall } from '../src/castle/vaultBays';
import { settle } from '../src/castle/wish';
import { USUAL_RECIPE } from './helpers/usualRecipe';

/** How deep the ribs are, as the vaults draw them: to a cell's middle, over an open edge, and under a wide vault. */
const DEEP = { rib: 0.075, along: 0.12, wide: 0.09 };

/** What a look from a place meets first among the faces a maker has, as a distance, or null. Places are in plan, with z up. */
function rayCaster(maker: MeshMaker) {
  const meshes = maker.finish();
  const positions = new Float32Array(meshes.reduce((sum, { positions }) => sum + positions.length, 0));
  const index = new Uint32Array(meshes.reduce((sum, { index }) => sum + index.length, 0));
  let [corners, count] = [0, 0];
  for (const mesh of meshes) {
    positions.set(mesh.positions, corners * 3);
    for (let k = 0; k < mesh.index.length; k++) index[count + k] = mesh.index[k] + corners;
    corners += mesh.positions.length / 3;
    count += mesh.index.length;
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)).setIndex(new THREE.BufferAttribute(index, 1));
  const tree = new MeshBVH(geometry);
  const ray = new THREE.Ray();
  return ([x, y, z]: readonly [number, number, number], [dx, dy, dz]: readonly [number, number, number]) => {
    ray.origin.set(x, z, -y);
    ray.direction.set(dx, dz, -dy).normalize();
    return tree.raycastFirst(ray, THREE.DoubleSide)?.distance ?? null;
  };
}

const campaign = (id: string, seed: number): FloorPlan => {
  const { recipe } = CASTLES.find((one) => one.id === id)!;
  return planFor(settle(recipe, seed), seed, true).plan;
};

/** A column whose vault starts on the rim of its abacus, with the vaults of the cells round it by themselves. */
interface AloneOver {
  head: DrawnHead;
  /** What a look from a place meets first in those vaults alone, as a distance. Their springing is at 0. */
  see: ReturnType<typeof rayCaster>;
  /** Each way a rib goes from it: to the middle of each cell, and along each open edge that is not in line with it. */
  ways: number[];
  /** The far ends of the open edges from it, each with an arch over it. */
  edges: Point[];
  /** The middles of the cells round it, each with a rib to it. */
  middles: Point[];
}

/** The vaults of the cells round each column whose vault starts on its rim, as the castle draws them but by themselves,
 * with their springing at 0, so that the column's own head, which is drawn up to the springing, hides nothing. */
function vaultsAlone({ storeys, heads }: DressedCastle): AloneOver[] {
  const reachOf = new Map(heads.map(({ room, floor, at, vaultReach }) => [`${room} ${floor} ${pointKey(at)}`, vaultReach ?? 0]));
  return heads.filter(({ vaultReach }) => (vaultReach ?? 0) > 0).map((head) => {
    const room = storeys.plan.rooms.find(({ id }) => id === head.room)!;
    const floorsHigh = head.floor - room.floor + 1;
    const { springing } = vaultHeights(floorsHigh);
    const maker = new MeshMaker();
    const [ways, edges, middles]: [number[], Point[], Point[]] = [[], [], []];
    for (const id of room.cells) {
      const { cell, sides, centre } = storeys.cells.get(id)!;
      if (!cell.outline.some((p) => pointKey(p) === pointKey(head.at))) continue;
      const isOpen = openEdges(cell.outline, sides, (beyond) => storeys.at(head.floor, beyond) === room);
      vault(maker, cell.outline, centre, -springing, floorsHigh, isOpen, (at) => reachOf.get(`${room.id} ${head.floor} ${pointKey(at)}`) ?? 0);
      ways.push(Math.atan2(centre[1] - head.at[1], centre[0] - head.at[0]));
      middles.push(centre);
      cell.outline.forEach((p, i) => {
        const q = cell.outline[(i + 1) % cell.outline.length];
        const [from, to] = pointKey(p) === pointKey(head.at) ? [p, q] : pointKey(q) === pointKey(head.at) ? [q, p] : [];
        const open = isOpen(i);
        if (!from || !to || !(typeof open === 'boolean' ? open : open[from === p ? 0 : 1]) || Math.abs((q[0] - p[0]) * (centre[1] - p[1]) - (q[1] - p[1]) * (centre[0] - p[0])) < 1e-6) return;
        ways.push(Math.atan2(to[1] - from[1], to[0] - from[0]));
        if (open === true) edges.push(to);
      });
    }
    return { head, see: rayCaster(maker), ways, edges, middles };
  });
}

const CASES: [string, () => FloorPlan][] = [
  ['Houndsmoor, seed 1', () => campaign('houndsmoor', 1)],
  ['Foxhall, seed 1', () => campaign('foxhall', 1)],
  ['a grand castle with great arches, seed 3', () => firstPlan({ ...USUAL_RECIPE, greatArches: 2, roomSizes: 'grand' }, 3)],
];

describe.each(CASES)('the columns of %s', (_, make) => {
  // Made in hooks, a step in each, as castleInHooks makes a castle: its plan, and its stone.
  let [plan, castle, alone] = [] as unknown as [FloorPlan, DressedCastle, AloneOver[]];
  beforeAll(() => { plan = make(); });
  beforeAll(() => { castle = dressCastle(plan); });
  beforeAll(() => { alone = vaultsAlone(castle); });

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

  it('have the vault start from the rim of the abacus, as wide as it at its foot and no narrower above', () => {
    expect(alone.length).toBeGreaterThan(10);
    let looks = 0;
    for (const { head, see, ways } of alone) {
      // How far from the column's axis the stone of the vault is, at a height over the springing, a way from it.
      const width = (angle: number, z: number) => {
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        // Looked for a hair to each side of the way, for a look straight along the seam where two webs meet can slip through it.
        return Math.min(...[-0.002, 0.002].map((side) => {
          const hit = see([head.at[0] + c * 0.8 - s * side, head.at[1] + s * 0.8 + c * side, z], [-c, -s, 0]);
          return hit === null ? 0 : 0.8 - hit;
        }));
      };
      for (const angle of ways) {
        const where = (z: number) => `the vault over ${head.room} at ${pointKey(head.at)}, ${Math.round((angle * 180) / Math.PI)}°, ${z.toFixed(2)} over its springing`;
        // At its foot, just over the ribs' undersides, which lie on the abacus: as wide as the abacus, or nearly.
        const foot = width(angle, -DEEP.rib + 0.01);
        expect(foot, where(-DEEP.rib + 0.01)).toBeGreaterThanOrEqual(0.85 * head.vaultReach!);
        // And no narrower above it.
        for (const z of [0.03, 0.1, 0.2, 0.3]) expect(width(angle, z), where(z)).toBeGreaterThanOrEqual(foot - 0.01);
        looks++;
      }
    }
    expect(looks).toBeGreaterThan(40);
  });

  it('leave no crack beside a column whose vault starts on its rim, between the arch over an open edge and the webs', () => {
    const through: string[] = [];
    let looks = 0;
    for (const { head, see, edges } of alone) {
      for (const to of edges) {
        const [ex, ey] = [to[0] - head.at[0], to[1] - head.at[1]];
        const length = Math.hypot(ex, ey);
        const [dx, dy] = [ex / length, ey / length];
        // Across the edge, from each side, at the arch over it just above its underside: from just past the rim to well
        // up its curve, where it springs steeply.
        for (let out = head.vaultReach! + 0.005; out < head.vaultReach! + 0.3; out += 0.03) {
          const [px, py] = [head.at[0] + dx * out, head.at[1] + dy * out];
          const under = see([px, py, -0.3], [0, 0, 1]);
          if (under === null) continue;
          // And the web on each side meets the arch no lower than its underside, or one would see between them.
          for (const side of [-1, 1]) {
            const [wx, wy] = [px - dy * side * 0.085, py + dx * side * 0.085];
            const web = see([wx, wy, under + 0.7], [0, 0, -1]);
            if ((web === null || under + 0.7 - web < under - 0.3 - 0.005) && through.length < 20) through.push(`${head.room} at ${pointKey(head.at)}, ${out.toFixed(3)} along the edge to ${pointKey(to)}: the web on side ${side} at ${web === null ? 'nothing' : (under + 0.7 - web).toFixed(3)}, under the arch's underside at ${(under - 0.3).toFixed(3)}`);
          }
          for (const side of [-1, 1]) {
            const from: [number, number, number] = [px - dy * side * 0.5, py + dx * side * 0.5, -0.3];
            for (const into of [0.01, 0.04, 0.1]) {
              const way: [number, number, number] = [dy * side * 0.5, -dx * side * 0.5, under + into];
              const far = Math.hypot(...way);
              const hit = see(from, way);
              // Stone before the edge, or within the width of the arch's rib past it.
              if ((hit === null || hit > far + 0.08) && through.length < 20) through.push(`${head.room} at ${pointKey(head.at)}, ${out.toFixed(3)} along the edge to ${pointKey(to)}, ${into} over the arch's underside, from side ${side}: ${hit?.toFixed(3)} for ${far.toFixed(3)}`);
              looks++;
            }
          }
        }
      }
    }
    expect(through).toEqual([]);
  });

  it('leave no crack beside a column whose vault starts on its rim, between the ribs to the cells’ middles and the webs', () => {
    const through: string[] = [];
    let looks = 0;
    for (const { head, see, middles } of alone) {
      for (const middle of middles) {
        const [ex, ey] = [middle[0] - head.at[0], middle[1] - head.at[1]];
        const length = Math.hypot(ex, ey);
        const [dx, dy] = [ex / length, ey / length];
        // From each side, at the rib just above its underside and on up past its top, where the webs meet it: from just
        // past the rim to half way to the middle.
        for (let out = head.vaultReach! + 0.005; out < length / 2; out += 0.03) {
          const [px, py] = [head.at[0] + dx * out, head.at[1] + dy * out];
          const under = see([px, py, -0.3], [0, 0, 1]);
          if (under === null) continue;
          // Steeply from near by, and nearly level from further off, as one sees it across the room.
          for (const [side, off, below] of [-1, 1].flatMap((side) => [[side, 0.5, 0.3], [side, 1.2, 0.25]])) {
            const from: [number, number, number] = [px - dy * side * off, py + dx * side * off, under - 0.3 - below];
            for (const into of [0.02, 0.06, 0.1]) {
              const way: [number, number, number] = [dy * side * off, -dx * side * off, below + into];
              const far = Math.hypot(...way);
              const hit = see(from, way);
              // Stone before the rib's middle, or within its half width past it, and a hair.
              if ((hit === null || hit > far + 0.05) && through.length < 20) through.push(`${head.room} at ${pointKey(head.at)}, ${out.toFixed(3)} along the rib to ${pointKey(middle)}, ${into} over its underside, from side ${side}: ${hit?.toFixed(3)} for ${far.toFixed(3)}`);
              looks++;
            }
          }
        }
      }
    }
    expect(through).toEqual([]);
    expect(looks).toBeGreaterThan(1000);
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
