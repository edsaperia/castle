import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { chanceOf } from '../src/castle/chance';
import { buildLand, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { forecourtCells, type Bay } from '../src/castle/railings';
import { Storeys } from '../src/castle/storeys';
import { fitRailings } from '../src/doorFitting';
import { createMaterialLibrary } from '../src/materials/library';
import type { Level } from '../src/player/level';
import { openMeshLevel } from '../src/player/meshLevel';
import { placePlayer, tick, type Player } from '../src/player/movement';
import { propBounds } from '../src/props/parts';
import { railingPost, railings, stoneBay } from '../src/props/railings';
import { each } from './helpers/castleChecks';
import { standInHooks } from './helpers/castleInHooks';
import { waypointsOf, walkTo } from './helpers/walkRoutes';
import { USUAL_RECIPE } from './helpers/usualRecipe';

/** Castles with a gatehouse, for a porch has no forecourt. */
const WITH_GATEHOUSE = { ...USUAL_RECIPE, entrance: 'gatehouse' } as const;

/** In grid units of 2 m. One castle for each style of forecourt, and one that is its own mirror image: before a plain gate. */
interface Walked { plan: DressedCastle['plan']; dressed: DressedCastle; level: Level; start: Player }
const castles: Walked[] = [];
for (const [recipe, seed] of [[WITH_GATEHOUSE, 2], [WITH_GATEHOUSE, 12], [WITH_GATEHOUSE, 77], [{ ...USUAL_RECIPE, floors: 4, symmetry: 'mirror', entrance: 'plain' }, 7]] as const) {
  standInHooks(recipe, seed, (castle) => castles.push(castle));
}

const middleOf = ({ side: { from, to } }: Pick<Bay, 'side'>) => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] as const;
/** The level way into the cell that a side is a side of: to its left. */
const inwardOf = ({ side: { from, to, length } }: Pick<Bay, 'side'>) => [-(to[1] - from[1]) / length, (to[0] - from[0]) / length] as const;
/**
 * Runs straight on for two seconds from one place towards another, and says how far along that way the player has come.
 * `each` is told where they are in every tick.
 */
function runs(level: Level, [x, y]: readonly [number, number], [dx, dy]: readonly [number, number], each: (at: readonly [number, number]) => void = () => {}) {
  let player = placePlayer(x, 0.05, -y, Math.atan2(-dx, dy));
  for (let t = 0; t < 120; t++) {
    player = tick(level, player, { right: 0, forward: 1, fast: true });
    each([player.x, -player.z]);
  }
  return (player.x - x) * dx + (-player.z - y) * dy;
}

describe('the pieces', () => {
  const library = createMaterialLibrary(5);
  const sizeOf = (piece: THREE.Object3D) => propBounds(piece).getSize(new THREE.Vector3());

  it('have a bar about every 15 cm', () => {
    // A bay of 3.414 m less a post of 0.4 m is 3.014 m: 20.1. An arch of 2.414 m: 16.1.
    expect(fitRailings(1.507)).toBe(20);
    expect(fitRailings(1.207)).toBe(16);
  });

  it('are 3.4 m high, with posts of 3.8 m and stone of 3.1 m between', () => {
    expect(sizeOf(railings(library, 1.507)).y).toBeCloseTo(1.7, 1);
    expect(propBounds(railings(library, 1.507)).max.y).toBeCloseTo(1.7, 5);
    // With a base they start at the ground all the same, and are no higher.
    const based = propBounds(railings(library, 1.507, { hasBase: true }));
    expect([based.min.y, based.max.y]).toEqual([expect.closeTo(0, 5), expect.closeTo(1.7, 5)]);
    expect(propBounds(railingPost(library)).max.y).toBeCloseTo(1.9, 5);
    expect(propBounds(stoneBay(library, 1.507)).max.y).toBeCloseTo(1.55, 5);
  });

  it('fill an arch, up into its stone and no further', () => {
    const way = { width: 1.207, springing: 0.95, top: 1.66 };
    const { min, max } = propBounds(railings(library, 1.207, { way, hasBase: true }));
    expect(max.y).toBeGreaterThan(1.64);
    expect(max.y).toBeLessThan(1.7);
    // On a base of 0.8 m the bars are let into its top.
    expect(min.y).toBeCloseTo(0.385, 3);
  });
});

describe('a forecourt', () => {
  it('is not before a porch, whose steps go down there', () => {
    const plan = firstPlan(WITH_GATEHOUSE, 2);
    expect(forecourtCells(new Storeys(plan), chanceOf(plan.seed)).length).toBeGreaterThan(0);
    const same = { ...plan, recipe: { ...plan.recipe, entrance: 'porch' as const } };
    expect(forecourtCells(new Storeys(same), chanceOf(same.seed))).toEqual([]);
  });

  it('is there for each of these castles, in each of the three styles', () => {
    expect(new Set(castles.flatMap(({ dressed }) => dressed.railings.forecourts.map(({ style }) => style)))).toEqual(new Set(['iron', 'on a base', 'alternate']));
    each(castles, ({ plan, dressed }) => { expect(dressed.railings.forecourts).toHaveLength(plan.gates.length); });
  });

  it('is closed all round, from one end at the castle’s wall to the other, with one gate straight before the castle’s', () => {
    each(castles, ({ plan, dressed: { storeys, railings: { forecourts } } }) => {
      for (const { bays, gate } of forecourts) {
        const ends = new Map<string, number>();
        for (const { side } of bays) for (const at of [side.from, side.to]) ends.set(at.map((v) => v.toFixed(3)).join(), (ends.get(at.map((v) => v.toFixed(3)).join()) ?? 0) + 1);
        // Every end is shared by two bays, but for the two at the wall.
        const loose = [...ends].filter(([, count]) => count === 1).map(([at]) => at.split(',').map(Number));
        expect(loose).toHaveLength(2);
        // And there the castle's stone is, a hand's breadth off to one side or another.
        for (const [x, y] of loose) expect([0, 1, 2, 3].map((k) => storeys.at(1, storeys.cellAt(x + 0.1 * Math.cos((k * Math.PI) / 2), y + 0.1 * Math.sin((k * Math.PI) / 2)))).some((filling) => filling !== undefined)).toBe(true);
        expect([...ends.values()].every((count) => count <= 2)).toBe(true);
        const [open] = bays.filter(({ isGate }) => isGate);
        expect(bays.filter(({ isGate }) => isGate)).toHaveLength(1);
        const { edge: [p, q], inward } = plan.gates[gate];
        const [dx, dy] = [middleOf(open)[0] - (p[0] + q[0]) / 2, middleOf(open)[1] - (p[1] + q[1]) / 2];
        // Three cells of 1.707 out, and nothing to the side.
        expect(dx * inward[0] + dy * inward[1]).toBeCloseTo(-5.121, 2);
        expect(Math.abs(dx * inward[1] - dy * inward[0])).toBeLessThan(1e-6);
      }
    });
  });

  it('is entered by its open gates and in no other way', () => {
    let tried = 0;
    each(castles, ({ dressed: { storeys, railings: { forecourts } }, level }) => {
      for (const { bays, cells } of forecourts) {
        for (const bay of bays) {
          const [[x, y], [nx, ny]] = [middleOf(bay), inwardOf(bay)];
          const [ex, ey] = [ny, -nx];
          for (const aside of [-0.6, 0, 0.6]) {
            tried++;
            const from = [x - nx * 1 + ex * aside, y - ny * 1 + ey * aside] as const;
            let [isInside, isPast] = [false, false];
            const far = runs(level, from, [nx, ny], ([px, py]) => {
              isInside ||= cells.includes(storeys.cellAt(px, py)!);
              // In the bay's own width, nobody comes nearer than 0.1 to it.
              isPast ||= Math.abs((px - x) * ex + (py - y) * ey) < bay.side.length / 2 - 0.1 && (px - x) * nx + (py - y) * ny > -0.1;
            });
            // Through the open gate they run on, 7 in two seconds at most. A bay stops them, or they go round its post outside.
            if (bay.isGate && aside === 0) expect([far > 1.5, isInside]).toEqual([true, true]);
            else if (!bay.isGate) expect([isInside, isPast], `${aside} along a bay at ${x.toFixed(1)}, ${y.toFixed(1)}`).toEqual([false, false]);
          }
        }
      }
    });
    expect(tried).toBeGreaterThan(100);
  });

  it('is on the way in: the player starts outside it, and every route is walked from there to the crown', () => {
    each(castles, ({ plan, dressed: { storeys, railings: { forecourts } }, level, start }) => {
      expect(forecourts[0].cells).not.toContain(storeys.cellAt(start.x, -start.z));
      for (const route of plan.routes) {
        const { player } = walkTo(level, start, waypointsOf(plan, route));
        expect(player.y).toBeCloseTo((plan.recipe.floors - 1) * 2, 2);
      }
    });
  });

  it('is known to the land, which is made apart, and is level there', () => {
    each(castles, ({ plan, dressed: { railings: { forecourts } } }) => {
      expect(forecourtCells(new Storeys(plan), chanceOf(plan.seed))).toEqual(forecourts.flatMap(({ cells }) => cells));
    });
    const [{ plan, dressed: { railings: { forecourts } } }] = castles;
    const level = openMeshLevel(buildLand(WITH_GATEHOUSE, plan.seed, { plan }).level);
    for (const { bays } of forecourts) {
      for (const { side: { from } } of bays) expect(level.surfaceBelow(from[0], -from[1], 2, -2)).toBeCloseTo(-0.02, 1);
    }
  });
});

describe('railings round a court', () => {
  it('are only between a court and a corridor, and keep people on their own side, on a base or not', () => {
    const ways = new Set<string>();
    each(castles, ({ dressed: { storeys }, level }) => {
      for (const { between: [indoors, out], edge: [from, to], kind, way } of storeys.grilles) {
        if (kind !== 'railings') continue;
        ways.add(way);
        expect(storeys.at(1, indoors)).toMatchObject({ kind: 'corridor' });
        expect(storeys.at(1, out)).toMatchObject({ kind: 'courtyard' });
        const bay = { side: { from, to, length: Math.hypot(to[0] - from[0], to[1] - from[1]), beyond: out } };
        const [[x, y], [nx, ny]] = [middleOf(bay), inwardOf(bay)];
        for (const side of [1, -1]) expect(runs(level, [x - nx * side * 0.5, y - ny * side * 0.5], [nx * side, ny * side])).toBeLessThan(0.4);
      }
    });
    expect(ways).toEqual(new Set(['railing', 'railingOnBase']));
  });

  it('may have tall gates across it, which stand open for whoever comes', () => {
    let crossed = 0;
    each(castles, ({ dressed: { doors }, level }) => {
      for (const { side } of doors.crossed) {
        crossed++;
        const [[x, y], [nx, ny]] = [middleOf({ side }), inwardOf({ side })];
        for (const way of [1, -1]) expect(runs(level, [x - nx * way * 0.8, y - ny * way * 0.8], [nx * way, ny * way])).toBeGreaterThan(1.3);
        // Its posts are met either side of a way 1.2 wide.
        for (const way of [1, -1]) expect(level.nearest(x + ny * way * 0.7, -(y - nx * way * 0.7), 0.3, 1.5, 0.05)).toBeDefined();
      }
    });
    expect(crossed).toBeGreaterThan(0);
  });
});

let again: ReturnType<typeof dressCastle>;
beforeAll(() => { again = dressCastle(firstPlan(WITH_GATEHOUSE, 2)); });

it('a castle’s railings are the same each time', () => {
  expect(again.railings).toEqual(castles[0].dressed.railings);
  expect(again.propLight.railings).toEqual(castles[0].dressed.propLight.railings);
});
