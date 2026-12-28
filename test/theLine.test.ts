// The long shot's line through Foxhall, found on the castle as it is planned and roofed (docs/LONG_SHOT.md, *The line*).
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { isIndoors } from '../src/castle/storeys';
import { indoorsOf, LINE, linesThrough, theLine, type TheLine } from '../src/castle/theLine';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';

let plan: FloorPlan;
let dressed: DressedCastle;
let without: DressedCastle;
let level: Level;
let lines: TheLine[];
let line: TheLine;
// A Foxhall whose longest lines go out over the open twice, which is once too often.
beforeAll(() => { plan = planFor(settle(castleNamed('foxhall')!.recipe, 17), 17, true).plan; }, 60_000);
beforeAll(() => { dressed = dressCastle(plan); }, 60_000);
beforeAll(() => { level = createMeshLevel(castleSolids(dressed)); lines = linesThrough(dressed.storeys, dressed.roofs); line = theLine(dressed.storeys, dressed.roofs)!; }, 60_000);

// And Mousehold, which is too small for one.
beforeAll(() => { without = dressCastle(planFor(settle(castleNamed('mousehold')!.recipe, 1), 1, true).plan); }, 60_000);

const along = ({ window: { at }, way }: TheLine, far: number) => [at[0] + way[0] * far, at[1] + way[1] * far] as const;

describe('the long shot’s line', () => {
  it('is 45 m long or more, with one to three walls to open, and out over the open once at the most', () => {
    expect(line).toBeDefined();
    expect(line.long).toBeGreaterThanOrEqual(LINE.least);
    const count = (what: string) => line.crossings.filter(({ is }) => is === what).length;
    expect(count('wall')).toBeGreaterThanOrEqual(1);
    expect(count('wall')).toBeLessThanOrEqual(3);
    expect([0, 2]).toContain(count('window'));
    expect(theLine(dressed.storeys, dressed.roofs)).toEqual(line);
  });

  it('names every wall, doorway and window between two spaces on its way, and nothing else', () => {
    const { storeys } = dressed;
    for (const one of lines.filter(({ long }) => long > 10)) {
      const met: string[] = [];
      let before = storeys.at(one.floor, one.window.cell);
      for (let far = 0.03; far < one.long; far += 0.03) {
        const cell = storeys.cellAt(...along(one, far));
        const here = storeys.at(one.floor, cell);
        const [a, b] = [before, here].map((space) => (isIndoors(space) ? space.id : 'open air'));
        if (a !== b) met.push(`${a} ${b}`);
        before = here;
      }
      expect(met).toEqual(one.crossings.map(({ rooms }) => rooms.map((id) => { const room = dressed.storeys.plan.rooms.find((own) => own.id === id); return room && !room.openToSky ? id : 'open air'; }).join(' ')));
    }
  });

  it('breaks no wall that nobody could stand at, and goes through doorways only where they are', () => {
    for (const { floor, crossings } of lines) for (const { is, between, rooms } of crossings) {
      const isOpen = dressed.storeys.plan.openings.some((opening) => opening.floor === floor && between.every((cell) => opening.between.includes(cell)));
      if (is === 'way') expect(isOpen).toBe(true);
      if (is === 'wall') {
        expect(isOpen).toBe(false);
        for (const id of rooms) expect(dressed.storeys.plan.rooms.find((room) => room.id === id)!.floor).toBe(floor);
      }
    }
  });

  it('is shot from where one can stand, near level with the window’s floor, whichever window it is', () => {
    const windows = new Map(lines.map((one) => [`${one.floor} ${one.window.cell} ${one.window.side}`, one]));
    expect(windows.size).toBeGreaterThan(20);
    for (const [name, one] of windows) {
      const base = (one.floor - 1) * 2;
      for (const out of [0.75, 1, 1.2]) {
        const [x, y] = along(one, -out);
        const under = level.surfaceBelow(x, -y, base + 0.5, base - 0.6);
        expect(under, name).toBeDefined();
        expect(Math.abs(under! - base), name).toBeLessThan(0.35);
      }
    }
  });

  it('keeps clear of every corner of the cells it goes through, where the pillars are', () => {
    const { storeys } = dressed;
    for (const one of lines.filter(({ long }) => long > 10)) for (let far = 0.05; far < one.long; far += 0.2) {
      const cell = storeys.cells.get(storeys.cellAt(...along(one, far))!)!;
      for (const { from: [x, y] } of cell.sides) expect(Math.abs((x - one.window.at[0]) * one.way[1] - (y - one.window.at[1]) * one.way[0])).toBeGreaterThanOrEqual(0.4);
    }
  });

  it('is the one that goes furthest within walls of those that will do, and there is none where no line will', () => {
    const wallsOf = ({ crossings }: TheLine) => crossings.filter(({ is }) => is === 'wall').length;
    const willDo = lines.filter((one) => one.long * 2 >= 45 && wallsOf(one) >= 1 && wallsOf(one) <= 3 && one.crossings.filter(({ is }) => is === 'window').length <= 2);
    expect(willDo).toContainEqual(line);
    // Looked at every 10 cm for whether there is a ceiling over it.
    const { storeys } = dressed;
    const within = (one: TheLine) => Array.from({ length: Math.floor(one.long * 20) }, (_, i) => isIndoors(storeys.at(one.floor, storeys.cellAt(...along(one, i / 20))))).filter(Boolean).length / 20;
    expect(within(line)).toBeCloseTo(indoorsOf(line), 0);
    for (const one of willDo) expect(within(one)).toBeLessThan(within(line) + 0.3);
    expect(theLine(without.storeys, without.roofs)).toBeUndefined();
    expect(linesThrough(without.storeys, without.roofs).length).toBeGreaterThan(20);
  });
});
