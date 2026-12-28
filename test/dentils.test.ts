import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEMO_RECIPE, firstPlan, type Castle } from '../src/castle/createCastle';
import { castleInHooks } from './helpers/castleInHooks';
import { DENTIL_SHARES, hasDentils, type DentilCourse, type Dentils } from '../src/castle/dentils';
import { coursesNear } from '../src/castle/dentilsView';
import { chanceOf } from '../src/castle/chance';
import { UNDER_LEDGE } from '../src/castle/cloths';
import { dressCastle } from '../src/castle/dressCastle';
import type { Building } from '../src/castle/feature';
import { FEATURES } from '../src/castle/features';
import { entrancesOf, inFrame } from '../src/castle/entrances';
import { FLOOR, HALF_WALL, LEDGE } from '../src/castle/measures';
import { isBuilt, isRoom, pointKey } from '../src/castle/storeys';
import { hasPier, wallsAt } from '../src/castle/wallEnds';
import { DENTIL, dentilMiddles, fitDentils } from '../src/dentilFitting';
import type { RoomKind } from '../src/floorplan/floorPlan';
import { createMaterialLibrary } from '../src/materials/library';
import { DENTILS_IN_PICTURE, dentilRelief } from '../src/materials/dentils';
import { fireplace } from '../src/props/fires';
import { each } from './helpers/castleChecks';
import { expectTime, slownessNow } from './helpers/pace';

const SEEDS = [1, 2, 3, 4];
const middleOf = ({ from, to }: DentilCourse) => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] as const;
/** The way a course faces: to the left of the way along it. */
const outOf = ({ from, to }: DentilCourse) => {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return [-(to[1] - from[1]) / long, (to[0] - from[0]) / long] as const;
};

describe('a row of dentils', () => {
  it('has a whole number of blocks, evenly spaced, with half a gap at each end', () => {
    for (let length = 0.2; length < 4; length += 0.013) {
      const fit = fitDentils(length)!;
      const middles = dentilMiddles(fit);
      expect(middles).toHaveLength(fit.count);
      expect(middles[0] - fit.wide / 2).toBeCloseTo((fit.pitch - fit.wide) / 2);
      expect(length - middles.at(-1)! - fit.wide / 2).toBeCloseTo((fit.pitch - fit.wide) / 2);
      expect(Math.abs(fit.pitch / DENTIL.pitch - 1)).toBeLessThan(0.26);
    }
  });
  it('is left out where there is no room for two', () => expect(fitDentils(0.14)).toBeUndefined());
  it('stands out less than the ledge over it', () => expect(DENTIL.proud).toBeLessThan(LEDGE.proud));
});

describe('a mantel with dentils', () => {
  it('has a course of them under its shelf, and is as large as one without', () => {
    const library = createMaterialLibrary(1);
    const [plain, dentilled] = [false, true].map((isDentilled) => fireplace(library, { width: 3.4, height: 3.9 }, { isLit: false, isDentilled })!);
    const sizeOf = (group: THREE.Object3D) => new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3()).toArray();
    sizeOf(dentilled).forEach((size, i) => expect(size).toBeCloseTo(sizeOf(plain)[i], 6));
    // The shelf is the widest of its stone but for the hearth.
    const shelfOf = (group: THREE.Object3D) => {
      let top = 0;
      const place = new THREE.Vector3();
      group.traverse((part) => {
        if (!(part instanceof THREE.Mesh) || part.material.name !== 'Carved stone') return;
        const position = part.geometry.getAttribute('position');
        for (let i = 0; i < position.count; i++) if (Math.abs(place.fromBufferAttribute(position, i).x) > sizeOf(plain)[0] / 2 - 1e-4) top = Math.max(top, place.y);
      });
      return top;
    };
    expect(shelfOf(plain)).toBeGreaterThan(0.5);
    expect(shelfOf(dentilled)).toBeCloseTo(shelfOf(plain), 6);
    const stoneIn = (group: THREE.Object3D) => { let count = 0; group.traverse((part) => { if (part instanceof THREE.Mesh && part.material.name === 'Carved stone') count += part.geometry.getAttribute('position').count; }); return count; };
    expect(stoneIn(dentilled) - stoneIn(plain)).toBeGreaterThan(20 * 24);
    library.dispose();
  });
});

describe('the picture of far dentils', () => {
  it('has a pale block in the middle of each share and dark between them, and goes on from side to side', () => {
    const { width, height, colour, tiles } = dentilRelief(3);
    expect(tiles).toBe(true);
    const share = width / DENTILS_IN_PICTURE;
    const light = (from: number, to: number) => {
      let [sum, count] = [0, 0];
      for (let y = 8; y < height - 8; y++) for (let x = Math.round(from); x < to; x++, count++) sum += colour[(y * width + x) * 4 + 1];
      return sum / count;
    };
    const blocks = Array.from({ length: DENTILS_IN_PICTURE }, (_, k) => light((k + 0.3) * share, (k + 0.7) * share));
    const gaps = Array.from({ length: DENTILS_IN_PICTURE }, (_, k) => light(k * share, (k + 0.12) * share));
    expect(Math.min(...blocks)).toBeGreaterThan(Math.max(...gaps) * 1.3);
    // Blocks differ in tone by more than the clouds in the stone make them (about 8).
    expect(Math.max(...blocks) - Math.min(...blocks)).toBeGreaterThan(15);
    expect(colour).toEqual(dentilRelief(3).colour);
  });
});

describe('the dentils of a castle', () => {
  // A castle a step in each hook, for five in one took over a third of a hook's time.
  const castles: Castle[] = [];
  let withPorch: Castle;
  SEEDS.forEach((seed, i) => castleInHooks(DEMO_RECIPE, seed, (made) => { castles[i] = made; }));
  const porchSeed = Array.from({ length: 20 }, (_, k) => k + 1).find((k) => hasDentils('gateHall', chanceOf(k)))!;
  castleInHooks({ ...DEMO_RECIPE, entrance: 'porch' }, porchSeed, (made) => { withPorch = made; });

  /** The castle's wall behind a course outside: its cell, and the storey the course is in. */
  const wallOf = ({ dressed: { storeys } }: Castle, course: DentilCourse) => {
    const [[x, y], [nx, ny]] = [middleOf(course), outOf(course)];
    const floor = Math.floor(course.foot / FLOOR) + 1;
    return { floor, inner: storeys.cellAt(x - nx * (HALF_WALL + 0.05), y - ny * (HALF_WALL + 0.05)), outer: storeys.cellAt(x + nx * 0.05, y + ny * 0.05) };
  };

  /** All but those on what stands before the gates. */
  const onWalls = ({ plan, dressed: { dentils: { courses } } }: Castle) => courses.filter((course) => entrancesOf(plan).every((entrance) => { const [u, v] = inFrame(entrance, ...middleOf(course)); return Math.abs(u) > 0.01 || v < 0.5; }));

  it('are outside on built walls that face the open, right under the ledge or over a doorway', () => {
    each(castles, (castle) => {
      const { storeys } = castle.dressed;
      expect(castle.dressed.dentils.courses.length).toBeGreaterThan(15);
      for (const course of onWalls(castle)) {
        const { floor, inner, outer } = wallOf(castle, course);
        expect(isBuilt(storeys.at(floor, inner))).toBe(true);
        expect(isBuilt(storeys.at(floor, outer))).toBe(false);
        if (!isBuilt(storeys.at(floor + 1, inner))) expect(course.foot + DENTIL.high).toBeCloseTo(floor * FLOOR - LEDGE.deep);
        // Over a doorway, or a closed gate.
        else expect([...storeys.plan.openings, ...storeys.grilles].some((one) => one.floor === floor && one.between.includes(inner!) && one.between.includes(outer!))).toBe(true);
      }
    });
  });

  it('are on every wall like it or on none, by what each castle has chosen, and never on a bare curtain wall', () => {
    each(castles, (castle) => {
      const { storeys } = castle.dressed;
      const chance = chanceOf(castle.plan.seed);
      for (const course of onWalls(castle)) {
        const { floor, inner } = wallOf(castle, course);
        const under = Array.from({ length: floor }, (_, k) => storeys.at(floor - k, inner)).find(isRoom);
        expect(under && hasDentils(under.kind, chance)).toBe(true);
      }
    });
    const kinds = Object.keys(DENTIL_SHARES) as RoomKind[];
    const looks = new Set(Array.from({ length: 40 }, (_, seed) => kinds.map((kind) => +hasDentils(kind, chanceOf(seed))).join('')));
    expect(looks.size).toBeGreaterThan(12);
    expect(DENTIL_SHARES.corridor).toBeUndefined();
  });

  it('always go round the crown\'s tower, outside and in', () => {
    each(castles, (castle) => {
      const { storeys, dentils: { courses }, rooms } = castle.dressed;
      const top = castle.plan.rooms.find(({ kind }) => kind === 'topRoom')!;
      expect(courses.filter((course) => { const { floor, inner } = wallOf(castle, course); return storeys.at(floor, inner) === top; }).length).toBeGreaterThan(8);
      // Corners of stone at the foot of its blocks, under the ledge at the foot of its upper storey.
      const foot = (top.floor - 1) * FLOOR + FLOOR - 0.1 - DENTIL.high;
      const stone = rooms.get(top.id)!.find(({ material }) => material === 'Carved stone')!;
      expect([...stone.positions].filter((v, i) => i % 3 === 1 && Math.abs(v - foot) < 1e-4).length).toBeGreaterThan(40 * 8);
    });
  });

  it('go on without a break where a wall goes straight on, and stop at piers', () => {
    let joints = 0;
    each(castles, (castle) => {
      const { storeys, dentils: { courses } } = castle.dressed;
      for (const a of courses) {
        for (const b of courses) {
          const [apart, turn] = [Math.hypot(a.to[0] - b.from[0], a.to[1] - b.from[1]), outOf(a)[0] * outOf(b)[0] + outOf(a)[1] * outOf(b)[1]];
          if (a === b || a.foot !== b.foot || apart > 0.35 || turn < 0.99) continue;
          // Both on one straight wall. A pier stands between them only if another wall comes out to it there.
          const floor = Math.floor(a.foot / FLOOR) + 1;
          const joint = [(a.to[0] + b.from[0]) / 2 - outOf(a)[0] * HALF_WALL, (a.to[1] + b.from[1]) / 2 - outOf(a)[1] * HALF_WALL] as const;
          const isPier = hasPier([...(wallsAt(storeys, floor).get(pointKey(joint)) ?? [])]);
          if (!isPier || wallOf(castle, a).outer === wallOf(castle, b).outer) { joints++; expect(apart).toBeLessThan(1e-6); } else expect(apart).toBeGreaterThan(0.2);
        }
      }
    });
    expect(joints).toBeGreaterThan(5);
  });

  it('go on inside past where another room\'s wall meets the back of a straight wall', () => {
    let joints = 0;
    each(castles, ({ plan, dressed: { storeys, rooms } }) => {
      const top = plan.rooms.find(({ kind }) => kind === 'topRoom')!;
      const foot = top.floor * FLOOR - 0.1 - DENTIL.high - DENTIL.band;
      const stone = rooms.get(top.id)!.find(({ material }) => material === 'Carved stone')!.positions;
      for (const id of top.cells) {
        const { sides } = storeys.cells.get(id)!;
        sides.forEach((side, i) => {
          const before = sides[(i + sides.length - 1) % sides.length];
          const turn = Math.atan2(side.to[1] - side.from[1], side.to[0] - side.from[0]) - Math.atan2(before.to[1] - before.from[1], before.to[0] - before.from[0]);
          if (Math.abs(Math.sin(turn)) > 0.01 || [side, before].some((one) => storeys.standing(top.floor, id, one).kind !== 'wall' || one.length < 0.2)) return;
          joints++;
          let near = Infinity;
          for (let k = 0; k < stone.length; k += 3) if (Math.abs(stone[k + 1] - foot) < 1e-4) near = Math.min(near, Math.hypot(stone[k] - side.from[0], -stone[k + 2] - side.from[1]));
          // Its band runs up to there, on the face of the wall.
          expect(near).toBeCloseTo(HALF_WALL, 3);
        });
      }
    });
    expect(joints).toBeGreaterThan(0);
  });

  it('are over the front arch of a gatehouse, where the castle has them on its gate halls', () => {
    let found = 0;
    each(castles, ({ plan, dressed: { dentils: { courses } } }) => {
      const entrance = entrancesOf(plan)[0];
      const own = courses.filter((course) => { const [u, v] = inFrame(entrance, ...middleOf(course)); return Math.abs(u) < 0.01 && v > 0.5; });
      expect(own).toHaveLength(entrance.kind !== 'plain' && hasDentils('gateHall', chanceOf(plan.seed)) ? 1 : 0);
      found += own.length;
      for (const { from, to } of own) expect(Math.hypot(from[0] - to[0], from[1] - to[1])).toBeGreaterThan(1.5);
    });
    expect(found).toBeGreaterThan(0);
  });

  it('leave a little bare wall before the highest banner', () => expect(LEDGE.deep + DENTIL.high + DENTIL.band).toBeLessThan(UNDER_LEDGE - 0.01));

  it('are at the eaves of a porch too', () => {
    const { plan, dressed: { dentils: { courses } } } = withPorch;
    const entrance = entrancesOf(plan)[0];
    expect(entrance.kind).toBe('porch');
    const own = courses.filter((course) => { const [u, v] = inFrame(entrance, ...middleOf(course)); return Math.abs(u) < 0.01 && Math.abs(v - entrance.porch!.depth) < 0.01; });
    expect(own.map(({ foot }) => foot + DENTIL.high)).toEqual([expect.closeTo(entrance.porch!.eaves - 0.12)]);
  });

  it('hang clear of windows, of banners and of each other', () => {
    each(castles, (castle) => {
      const { storeys, windows, cloths, dentils: { courses } } = castle.dressed;
      for (const course of courses) {
        const { inner } = wallOf(castle, course);
        const [[x, y], low] = [middleOf(course), course.foot - DENTIL.band];
        for (const { cell, side, foot, top } of windows) {
          if (cell !== inner) continue;
          const { from, to } = storeys.cells.get(cell)!.sides[side];
          if (Math.hypot((from[0] + to[0]) / 2 - x, (from[1] + to[1]) / 2 - y) < 0.3) expect(top < low || foot > low + DENTIL.high).toBe(true);
        }
        for (const { at: [bx, by, bz], height } of cloths.hung) {
          if (Math.hypot(bx - x, by - y) < 0.4) expect(bz <= low + 1e-6 || bz - height >= low + DENTIL.high).toBe(true);
        }
      }
      expect(new Set(courses.map((course) => [...middleOf(course), course.foot].map((v) => v.toFixed(2)).join())).size).toBe(courses.length);
    });
  });

  it('have one flat picture for all of them, lit like the wall, whose blocks are where the real ones go', () => {
    each(castles, ({ dressed: { dentils: { courses, relief } } }) => {
      expect(relief!.positions).toHaveLength(courses.length * 12);
      const lights = new Set<number>();
      courses.forEach((course, i) => {
        const corner = (k: number) => [relief!.positions[(i * 4 + k) * 3], -relief!.positions[(i * 4 + k) * 3 + 2]] as const;
        // Its second corner is at the start of the course, a little out from the wall.
        expect(Math.hypot(corner(1)[0] - course.from[0], corner(1)[1] - course.from[1])).toBeLessThan(DENTIL.proud);
        expect(Math.hypot(corner(0)[0] - course.to[0], corner(0)[1] - course.to[1])).toBeLessThan(DENTIL.proud);
        const across = (relief!.uvs[i * 8] - relief!.uvs[i * 8 + 2]) * DENTILS_IN_PICTURE;
        expect(across).toBeCloseTo(course.count, 3);
        expect(((relief!.uvs[i * 8 + 2] * DENTILS_IN_PICTURE) % 1 + 1.001) % 1).toBeLessThan(0.01);
        lights.add(relief!.light[i * 16 + 3]);
        // It faces out.
        const [nx, ny] = outOf(course);
        expect(relief!.normals[i * 16] * nx - relief!.normals[i * 16 + 2] * ny).toBeGreaterThan(120);
      });
      expect(lights.size).toBeGreaterThan(4);
    });
  });

  it('are made as blocks near the player only, whole courses at a time and no more than there is room for', () => {
    each(castles, ({ dressed: { dentils: { courses } } }) => {
      const [x, y] = middleOf(courses[0]);
      const eye = { x, y: courses[0].foot, z: -y };
      const far = (i: number) => Math.hypot(middleOf(courses[i])[0] - x, middleOf(courses[i])[1] - y, courses[i].foot - eye.y);
      const near = coursesNear(courses, eye, 12, 1e6);
      expect(near[0]).toBe(0);
      expect(near.length).toBe(courses.filter((_, i) => far(i) < 12).length);
      const few = coursesNear(courses, eye, 1e6, 100);
      expect(few.reduce((sum, i) => sum + courses[i].count, 0)).toBeLessThanOrEqual(100);
      expect(few.length).toBeGreaterThan(5);
    });
  });
});

describe('placing the dentils', () => {
  const own = FEATURES.find(({ name }) => name === 'dentils') as { make: (castle: Building) => Dentils };
  const { make } = own;
  let quickest = Infinity;
  let slowness: number;
  beforeAll(() => {
    // Seed 9 has them on nearly every kind of room.
    own.make = (castle) => {
      const start = performance.now();
      const made = make(castle);
      quickest = Math.min(quickest, performance.now() - start);
      return made;
    };
    const plan = firstPlan(DEMO_RECIPE, 9);
    const before = slownessNow();
    for (let i = 0; i < 3; i++) dressCastle(plan);
    slowness = (before + slownessNow()) / 2;
  }, 60_000);
  afterAll(() => { own.make = make; });

  it('takes under a tenth of a second of a castle\'s making [timed]', () => expectTime('the dentils', 100, quickest, slowness));
});
