import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { chanceOf } from '../src/castle/chance';
import { DEMO_RECIPE, type Castle } from '../src/castle/createCastle';
import { castleInHooks } from './helpers/castleInHooks';
import { hasDentils, roomBehind } from '../src/castle/dentils';
import { FLOOR, HALF_WALL } from '../src/castle/measures';
import { STRING, type StringCourse } from '../src/castle/mouldings';
import { isBuilt, isRoom } from '../src/castle/storeys';
import { each, facesOf } from './helpers/castleChecks';

/** Between them they choose every kind of room. */
const SEEDS = [1, 2, 3, 4, 9];
const middleOf = ({ from, to }: StringCourse) => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] as const;
const outOf = ({ from, to }: StringCourse) => {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return [-(to[1] - from[1]) / long, (to[0] - from[0]) / long] as const;
};

describe('the carved mouldings of a castle', () => {
  // A castle a step in each hook, for five in one took over a third of a hook's time.
  const castles: Castle[] = [];
  SEEDS.forEach((seed, i) => castleInHooks(DEMO_RECIPE, seed, (made) => { castles[i] = made; }));

  it('have string courses between storeys, on walls that go on above and below, where the storey over them is grand', () => {
    let found = 0;
    each(castles, ({ plan, dressed: { storeys, mouldings: { strings } } }) => {
      found += strings.length;
      for (const course of strings) {
        const [[x, y], [nx, ny]] = [middleOf(course), outOf(course)];
        const floor = Math.round(course.foot / FLOOR);
        expect(Math.abs(course.foot + STRING.high / 2 - floor * FLOOR)).toBeLessThan(1e-6);
        const [inner, outer] = [storeys.cellAt(x - nx * (HALF_WALL + 0.05), y - ny * (HALF_WALL + 0.05)), storeys.cellAt(x + nx * 0.05, y + ny * 0.05)];
        for (const at of [floor, floor + 1]) {
          expect(isBuilt(storeys.at(at, inner))).toBe(true);
          expect(isBuilt(storeys.at(at, outer))).toBe(false);
        }
        expect(hasDentils(roomBehind(storeys, floor + 1, inner!)!, chanceOf(plan.seed))).toBe(true);
      }
    });
    expect(found).toBeGreaterThan(100);
  });

  it('stop at windows, slits and banners', () => {
    each(castles, ({ dressed: { storeys, windows, onWalls, cloths, mouldings: { strings } } }) => {
      const hung = cloths.hung.filter(({ room }) => room === null).map(({ at: [x, y, z], facing, width, height }) => {
        // A cloth needs a little room to sway.
        const along = [-Math.sin(facing) * (width / 2 + 0.07), Math.cos(facing) * (width / 2 + 0.07)];
        return { from: [x - along[0], y - along[1]] as const, to: [x + along[0], y + along[1]] as const, low: z - height, high: z };
      });
      const glazed = windows.map(({ cell, side, width, foot, top }) => {
        const { from, to, length } = storeys.cells.get(cell)!.sides[side];
        const at = (share: number) => [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share] as const;
        return { from: at(0.5 - width / 2 / length), to: at(0.5 + width / 2 / length), low: foot, high: top };
      });
      for (const course of strings) {
        const [nx, ny] = outOf(course);
        const along = ([x, y]: readonly [number, number]) => (x - course.from[0]) * ny - (y - course.from[1]) * nx;
        const off = ([x, y]: readonly [number, number]) => Math.abs((x - course.from[0]) * nx + (y - course.from[1]) * ny);
        const long = along(course.to);
        expect(long).toBeGreaterThan(0.1);
        for (const { from, to, low, high } of [...onWalls, ...hung, ...glazed]) {
          if (high < course.foot + 0.001 || low > course.foot + STRING.high - 0.001 || off(from) > HALF_WALL + 0.05 || off(to) > HALF_WALL + 0.05) continue;
          const [a, b] = [along(from), along(to)].sort((p, q) => p - q);
          expect(b < 0.001 || a > long - 0.001).toBe(true);
        }
      }
    });
  });

  it('stand out less than the plants that climb over them', () => {
    let over = 0;
    each(castles, ({ dressed: { wallParts, mouldings: { strings } } }) => {
      for (const { material, positions } of wallParts.meshes) {
        if (material !== 'Climbers' && material !== 'Flowers') continue;
        // Each picture has four corners of its own.
        for (let i = 0; i < positions.length; i += 12) {
          const middle = [0, 1, 2].map((k) => (positions[i + k] + positions[i + 3 + k] + positions[i + 6 + k] + positions[i + 9 + k]) / 4);
          const [x, y, z] = [middle[0], -middle[2], middle[1]];
          for (const course of strings) {
            if (Math.abs(z - course.foot) > 0.2) continue;
            const [nx, ny] = outOf(course);
            const [dx, dy] = [x - course.from[0], y - course.from[1]];
            const [along, out] = [dx * ny - dy * nx, dx * nx + dy * ny];
            if (along < 0 || along > Math.hypot(course.to[0] - course.from[0], course.to[1] - course.from[1]) || out < 0 || out > 0.12) continue;
            over++;
            expect(out).toBeGreaterThan(STRING.proud);
          }
        }
      }
    });
    expect(over).toBeGreaterThan(10);
  });

  it.each(SEEDS)('have a moulding over the windows of grand rooms and over the doorways of tall ones, with clear air before it: castle %i', (seed) => {
    let [outside, within] = [0, 0];
    each([castles[SEEDS.indexOf(seed)]], (castle) => {
      const { plan, dressed } = castle;
      const { hoods } = dressed.mouldings;
      const { tree } = facesOf(dressed);
      const ray = new THREE.Ray();
      const chance = chanceOf(plan.seed);
      for (const { room, top: [x, y, z], facing } of hoods) {
        if (room === null) outside++; else within++;
        if (room !== null) expect(hasDentils(plan.rooms.find(({ id }) => id === room)!.kind, chance)).toBe(true);
        // Looking at its top from a little before it, one sees it and nothing in front.
        ray.origin.set(x + Math.cos(facing) * 0.12, z - 0.02, -(y + Math.sin(facing) * 0.12));
        ray.direction.set(-Math.cos(facing), 0, Math.sin(facing));
        const hit = tree.raycastFirst(ray, THREE.DoubleSide)!;
        expect(hit.distance).toBeCloseTo(0.12, 2);
        expect(hit.face!.normal.dot(ray.direction)).toBeLessThan(-0.9);
      }
    });
    expect(outside).toBeGreaterThan(15);
    expect(within).toBeGreaterThan(8);
  });

  it('are over the windows of every castle\'s crown tower', () => {
    each(castles, ({ plan, dressed: { storeys, mouldings: { hoods } } }) => {
      const top = plan.rooms.find(({ kind }) => kind === 'topRoom')!;
      const isTop = (x: number, y: number, z: number) => { const filling = storeys.at(Math.floor(z / FLOOR) + 1, storeys.cellAt(x, y)); return isRoom(filling) && filling === top; };
      expect(hoods.filter(({ room, top: [x, y, z], facing }) => room === null && isTop(x - Math.cos(facing) * 0.4, y - Math.sin(facing) * 0.4, z)).length).toBeGreaterThan(3);
    });
  });
});
