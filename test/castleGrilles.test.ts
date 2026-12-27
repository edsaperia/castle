import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { OUTDOORS } from '../src/castle/doors';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { Sightlines, type Sight } from '../src/castle/sight';
import type { Grille } from '../src/castle/storeys';
import type { FloorPlan, Room } from '../src/floorplan/floorPlan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, tick } from '../src/player/movement';
import { each, facesOf } from './helpers/castleChecks';
import { flatLand } from './helpers/grandChecks';
import { USUAL_RECIPE } from './helpers/usualRecipe';

/** In grid units of 2 m. */
interface Looked { plan: DressedCastle['plan']; dressed: DressedCastle; level: Level; tree: ReturnType<typeof facesOf>['tree']; owners: string[]; sightlines: Sightlines }
const castles: Looked[] = [];
const dressings: DressedCastle[] = [];
for (const [recipe, seed] of [[DEMO_RECIPE, 1], [DEMO_RECIPE, 12], [{ ...USUAL_RECIPE, floors: 4, symmetry: 'mirror' }, 7]] as const) {
  let plan: FloorPlan;
  beforeAll(() => { plan = firstPlan(recipe, seed); });
  beforeAll(() => { dressings.push(dressCastle(plan)); });
  beforeAll(() => {
    const dressed = dressings.at(-1)!;
    // The courts' ground is the land's, which is level there.
    castles.push({ plan: dressed.plan, dressed, level: createMeshLevel([flatLand(), ...castleSolids(dressed)]), ...facesOf(dressed), sightlines: new Sightlines(dressed.storeys) });
  });
}

/** Both sides of a grille: the space there, and a place so far `out` from the middle of the wall and `along` it. */
function sidesOf({ dressed: { storeys } }: Looked, { floor, between, edge: [p, q] }: Grille) {
  const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const [ex, ey] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
  return between.map((cell) => {
    const [cx, cy] = storeys.cells.get(cell)!.centre;
    const way = (cx - (p[0] + q[0]) / 2) * -ey + (cy - (p[1] + q[1]) / 2) * ex > 0 ? 1 : -1;
    const at = (out: number, along = 0) => [(p[0] + q[0]) / 2 - ey * way * out + ex * along, (p[1] + q[1]) / 2 + ex * way * out + ey * along] as const;
    return { cell, room: storeys.at(floor, cell) as Room, at, base: (floor - 1) * 2 };
  });
}
/** Half of what is clear at the height of the eye: ways are 1.24, 0.86 or, for railings, 1.207 wide. */
const halfOf = ({ way }: Grille) => (way === 'greatGrille' ? 0.62 : way === 'grille' ? 0.43 : 0.6);
/** Some railings stand on a wall 0.4 high. */
const sillOf = ({ way }: Grille) => (way === 'railingOnBase' ? 0.4 : 0);
const isDrawn = ({ rooms, outside }: Sight, room: Room) => (room.openToSky ? outside : rooms.has(room.id));

describe('gates and portcullises shut with bars', () => {
  it('stand between two real spaces, where the plan has no way, and there are a few in every castle', () => {
    const uses = new Set<string>();
    each(castles, ({ plan, dressed: { storeys } }) => {
      const { grilles } = storeys;
      const barred = grilles.filter(({ kind }) => kind !== 'railings').length;
      expect(barred).toBeGreaterThanOrEqual(4);
      expect(barred).toBeLessThanOrEqual(18);
      for (const { floor, between: [one, other], edge: [p, q], kind } of grilles) {
        const [a, b] = [storeys.at(floor, one), storeys.at(floor, other)];
        // Not open air, and not solid stone.
        expect([typeof a, typeof b]).toEqual(['object', 'object']);
        expect(a).not.toBe(b);
        uses.add(`${kind} ${(b as Room).openToSky ? 'court' : 'indoors'}`);
        if (floor > (a as Room).floor) uses.add('looking down');
        expect(plan.openings.some((way) => way.floor === floor && way.between.includes(one) && way.between.includes(other))).toBe(false);
        expect(plan.routes.some((route) => route.some((spot, i) => spot.floor === floor && spot.cell === one && [route[i - 1], route[i + 1]].some((next) => next?.floor === floor && next.cell === other)))).toBe(false);
        // On a long side of both cells: 1.707.
        expect(Math.hypot(q[0] - p[0], q[1] - p[1])).toBeCloseTo(1.707, 3);
      }
    });
    expect(uses).toContain('portcullis court');
    expect(uses).toContain('iron gate indoors');
    expect(uses).toContain('looking down');
  });

  it('have nothing but bars in them, from either side: no stone and no glass', () => {
    let looks = 0;
    each(castles, (castle) => {
      const ray = new THREE.Ray();
      for (const grille of castle.dressed.storeys.grilles) {
        const [one, other] = sidesOf(castle, grille);
        for (const [from, to] of [[one, other], [other, one]]) {
          for (const share of [-0.95, -0.5, 0, 0.5, 0.95]) {
            for (const up of [0.05, 0.45, 0.8].filter((one) => one > sillOf(grille))) {
              const [a, b] = [from.at(0.3, share * halfOf(grille)), to.at(0.3, -share * -halfOf(grille))];
              ray.origin.set(a[0], from.base + up, -a[1]);
              ray.direction.set(b[0] - a[0], 0, -(b[1] - a[1])).normalize();
              looks++;
              expect(castle.tree.raycastFirst(ray, THREE.DoubleSide, 0, 0.6), `${grille.kind} between ${one.room.id} and ${other.room.id}`).toBeNull();
            }
          }
        }
        // And the bars are there: a portcullis in the middle of the wall, or two leaves.
        const [x, y] = one.at(0);
        if (grille.kind === 'railings') continue;
        const { pieces, models } = castle.dressed.doors;
        const own = pieces.filter(({ at }) => at[2] === one.base && Math.hypot(at[0] - x, at[1] - y) < 0.35).map(({ model }) => models[model].door!);
        expect(own.map(({ kind, isRaised }) => [kind, isRaised])).toEqual(grille.kind === 'portcullis' ? [['portcullis', false]] : [['iron gate', false], ['iron gate', false]]);
      }
    });
    expect(looks).toBeGreaterThan(300);
  });

  it.each([0, 1, 2])('show the space behind them from both sides, and all that a look through them meets is drawn: castle %i', (which) => {
    let [through, backs] = [0, 0];
    each([castles[which]], (castle) => {
      const ray = new THREE.Ray();
      const wrong = new Set<string>();
      for (const grille of castle.dressed.storeys.grilles) {
        const sides = sidesOf(castle, grille);
        sides.forEach((here, i) => {
          const there = sides[1 - i];
          for (const out of [0.4, 0.8]) {
            for (const along of [-0.4, 0, 0.4]) {
              const [x, y] = here.at(out, along);
              // The upper part of a hall has no floor to stand on: it is seen from below.
              const feet = (here.room.floor - 1) * 2;
              const sight = castle.sightlines.from(x, y, feet);
              expect(isDrawn(sight, there.room), `${there.room.id} from ${here.room.id}`).toBe(true);
              for (let k = 0; k < 24; k++) {
                // From the eye to places all over the way, and on.
                const [tx, ty] = there.at(0, halfOf(grille) * (((k * 7) % 24) / 12 - 0.95));
                const up = here.base + Math.max(0.1, sillOf(grille) + 0.05) + ((k * 5) % 24) / 24;
                ray.origin.set(x, feet + 0.8, -y);
                ray.direction.set(tx - x, up - feet - 0.8, -(ty - y)).normalize();
                const hit = castle.tree.raycastFirst(ray, THREE.DoubleSide);
                // A door in the open more than 18 off shows a dark sheet, and what is behind it is not drawn.
                if (!hit || sight.outside && hit.distance > 18) continue;
                through++;
                // A hair's breadth between two pieces of stone, as castle.test.ts allows for: the back of a wall is seen through it.
                if (hit.face!.normal.dot(ray.direction) > 1e-4) {
                  backs++;
                  continue;
                }
                const owner = castle.owners[hit.faceIndex!];
                if (!(owner === 'outside' ? sight.outside : sight.rooms.has(owner))) wrong.add(`${owner} from ${here.room.id}`);
              }
            }
          }
        });
      }
      expect([...wrong]).toEqual([]);
    });
    expect(through).toBeGreaterThan(1000);
    expect(backs).toBeLessThan(through / 500);
  });

  it.each([0, 1, 2])('let nobody through, however fast they come: castle %i', (which) => {
    let tried = 0;
    each([castles[which]], (castle) => {
      for (const grille of castle.dressed.storeys.grilles) {
        const sides = sidesOf(castle, grille);
        sides.forEach((here, i) => {
          // Nobody walks up to it in the upper part of a hall.
          if (here.room.floor !== grille.floor) return;
          for (const along of [-0.3, 0, 0.3]) {
            const [x, y] = here.at(0.6, along);
            const [tx, ty] = sides[1 - i].at(1, along);
            let player = placePlayer(x, here.base + 0.05, -y, Math.atan2(x - tx, ty - y));
            for (let t = 0; t < 120; t++) player = tick(castle.level, player, { right: 0, forward: 1, fast: true });
            const [mx, my] = here.at(0);
            const [nx, ny] = [here.at(1)[0] - mx, here.at(1)[1] - my];
            const out = (player.x - mx) * nx + (-player.z - my) * ny;
            tried++;
            // The player's middle stays 0.125 before the bars, which are in the middle of the wall.
            expect(out, `from ${here.room.id} at ${along}`).toBeGreaterThan(0.12);
            expect(out).toBeLessThan(0.45);
          }
        });
      }
    });
    expect(tried).toBeGreaterThan(50);
  });

  let again: ReturnType<typeof dressCastle>;
  beforeAll(() => { again = dressCastle(firstPlan(DEMO_RECIPE, 1)); });

  it('are, with railings, the only closed ones with bars, and their light and place are the same each time', () => {
    each(castles, ({ dressed: { doors, storeys } }) => {
      expect([...doors.blind.values()].map(({ style }) => style.kind).filter((kind) => kind !== 'door')).toEqual([]);
      const lowered = doors.pieces.filter(({ model }) => doors.models[model].door!.kind === 'portcullis' && !doors.models[model].door!.isRaised);
      expect(lowered).toHaveLength(storeys.grilles.filter(({ kind }) => kind === 'portcullis').length);
      // By a court they belong to the open, to be drawn from far off across it.
      for (const { room, at } of doors.pieces.filter((piece) => piece.room === OUTDOORS && piece.block)) {
        const isGate = castles.some(({ plan }) => plan.gates.some(({ edge: [p, q] }) => Math.hypot((p[0] + q[0]) / 2 - at[0], (p[1] + q[1]) / 2 - at[1]) < 1.2));
        expect(isGate || storeys.grilles.some(({ between }) => between.some((cell) => (storeys.at(1, cell) as Room)?.openToSky)), room).toBe(true);
      }
    });
    expect(again.storeys.grilles).toEqual(castles[0].dressed.storeys.grilles);
    expect(again.propLight.doors).toEqual(castles[0].dressed.propLight.doors);
  });
});
