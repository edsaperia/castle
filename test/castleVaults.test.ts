import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { Sightlines } from '../src/castle/sight';
import { isIndoors } from '../src/castle/storeys';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import type { Point } from '../src/grid/grid';
import { createMeshLevel } from '../src/player/meshLevel';
import type { RecipeRequest } from '../src/recipe/recipe';
import { facesOf } from './helpers/castleChecks';
import { standInHooks } from './helpers/castleInHooks';
import { lookRound, walkEveryRoute, type Standing } from './helpers/grandChecks';
import { USUAL_RECIPE } from './helpers/usualRecipe';

/** Ed's castle of 2026-12-26, "Vaulting that doesn't connect properly", and others with octagons among their cells. */
const CASES: [string, RecipeRequest, number][] = [['Ed’s', DEMO_RECIPE, 427942], ['the one the fault hunter first found it in', DEMO_RECIPE, 1], ['the demo’s', DEMO_RECIPE, 2], ['a usual one', USUAL_RECIPE, 7], ['a mirrored one', { ...USUAL_RECIPE, symmetry: 'mirror' }, 11]];

/** A place where the side of an octagon is split between two cells, with one or both open to it. */
interface Junction { room: string; floor: number; middle: Point; way: Point; from: Point[] }

function junctionsOf({ storeys }: DressedCastle): Junction[] {
  const found: Junction[] = [];
  for (const room of storeys.plan.rooms) {
    if (!isIndoors(room)) continue;
    for (const id of room.cells) {
      const { sides, cell: { outline }, centre } = storeys.cells.get(id)!;
      if (outline.length !== 8) continue;
      const floor = storeys.topFloorOf(room, id);
      sides.forEach((side, i) => {
        const next = sides[(i + 1) % sides.length];
        if (side.length > 0.51 || next.length > 0.51 || outline.some(([x, y]) => Math.hypot(x - side.to[0], y - side.to[1]) < 1e-6)) return;
        const open = [side, next].flatMap(({ beyond }) => (beyond !== undefined && storeys.at(floor, beyond) === room ? [storeys.cells.get(beyond)!.centre] : []));
        if (open.length === 0) return;
        const way: Point = [(side.to[0] - side.from[0]) / side.length, (side.to[1] - side.from[1]) / side.length];
        found.push({ room: room.id, floor, middle: side.to, way, from: [centre, ...open] });
      });
    }
  }
  return found;
}

describe.each(CASES)('the vaults between an octagon and the cells beside it: %s', (_, recipe, seed) => {
  let castle: DressedCastle;
  let junctions: Junction[];
  let level: ReturnType<typeof createMeshLevel>;
  let plan: FloorPlan;
  beforeAll(() => { plan = firstPlan(recipe, seed); });
  beforeAll(() => { castle = dressCastle(plan); });
  beforeAll(() => {
    // Enough of them, and all where Ed stood and where the hunter looked.
    const all = junctionsOf(castle);
    const every = Math.ceil(all.length / 24);
    junctions = all.filter(({ room }, i) => i % every === 0 || seed === 427942 && room === 'corridor-64' || seed === 1 && room === 'chamber-44');
  });
  beforeAll(() => { level = createMeshLevel(castleSolids(castle)); });

  it('meet without a gap, and no rib or web of them is seen from behind', () => {
    const { tree } = facesOf(castle);
    const ray = new THREE.Ray();
    const sightlines = new Sightlines(castle.storeys);
    let looks = 0;
    const wrong: string[] = [];
    for (const { room, floor, middle, way, from } of junctions) {
      const feet = (floor - 1) * 2;
      // From near the middle of each cell, and from closer by. Never quite in the plane of the octagon's side, where one
      // would look along the seams.
      const eyes = from.flatMap(([x, y]): Point[] => [0, 0.45].flatMap((share) => [-0.25, 0.25].map((aside): Point => [x + (middle[0] - x) * share + way[0] * aside - way[1] * 0.11, y + (middle[1] - y) * share + way[1] * aside + way[0] * 0.11])))
        .filter(([x, y]) => level.nearest(x, -y, feet + 0.2, feet + 0.8, 0.12) === undefined);
      for (const [x, y] of eyes) {
        const seesOut = sightlines.from(x, y, feet).outside;
        for (let along = -0.56; along < 0.6; along += 0.04) {
          for (let up = 0.95; up < 1.75; up += 0.05) {
            const to = [middle[0] + way[0] * along, middle[1] + way[1] * along, feet + up];
            ray.origin.set(x, feet + 0.85, -y);
            ray.direction.set(to[0] - x, to[2] - feet - 0.85, y - to[1]).normalize();
            looks++;
            const hit = tree.raycastFirst(ray, THREE.DoubleSide);
            // A sheet of stone seen from both sides has two faces in one place, and either is found first.
            const isBehind = hit && hit.face!.normal.dot(ray.direction) > 1e-3
              && !tree.raycast(ray, THREE.DoubleSide).some(({ distance, face }) => distance < hit.distance + 1e-3 && face!.normal.dot(ray.direction) < 0);
            const isNear = hit && Math.hypot(hit.point.x - middle[0], hit.point.z + middle[1]) < 1.2;
            if (!hit && !seesOut || isBehind && isNear) wrong.push(`${hit ? 'behind' : 'gap'} in ${room} from ${x.toFixed(2)}, ${y.toFixed(2)} at ${(hit?.point ?? new THREE.Vector3(to[0], to[2], -to[1])).toArray().map((v) => v.toFixed(2))}`);
          }
        }
      }
    }
    expect(looks).toBeGreaterThan(5_000);
    expect(wrong.length, wrong.slice(0, 12).join('\n')).toBe(0);
  });
});

/** Both have a great hall that does not fill all of its vault's bays: in one, a rib hung across an open stairwell. */
describe.each([['the demo’s', DEMO_RECIPE, 9], ['one across a gorge', { ...DEMO_RECIPE, siteKind: 'gorge', symmetry: 'mirror' }, 35]] as [string, RecipeRequest, number][])('the ribs of a wide hall in %s castle', (_, recipe, seed) => {
  let castle: Standing;
  standInHooks({ ...recipe, entrance: 'gatehouse' }, seed, (made) => { castle = made; });

  it('end at the hall’s own walls', () => {
    const { storeys, 'wide halls': { ribs } } = castle.dressed;
    const cellsOf = new Map(storeys.plan.rooms.map(({ id, cells }) => [id, new Set(cells)]));
    const out: string[] = [];
    for (const { room, line } of ribs) {
      line.slice(1).forEach((q, i) => {
        const [x, y] = [(line[i][0] + q[0]) / 2, (line[i][1] + q[1]) / 2];
        // Along the wall's own middle it is in neither room.
        if (![[-1, -1], [-1, 1], [1, -1], [1, 1]].some(([a, b]) => cellsOf.get(room)!.has(storeys.cellAt(x + a * 0.03, y + b * 0.03)!))) out.push(`${room} at ${x.toFixed(2)},${y.toFixed(2)}`);
      });
    }
    expect(ribs.length).toBeGreaterThan(5);
    expect(out).toEqual([]);
  });

  it('are in nobody’s way, and are seen from no other room', () => {
    walkEveryRoute(castle);
    lookRound(castle);
  }, 60_000);
});
