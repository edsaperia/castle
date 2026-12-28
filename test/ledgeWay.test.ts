// Fox's ledge as a way of the castle's own (docs/WAYS.md): built with it, round a door that is barred from the far side.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { doorFootprint } from '../src/castle/doors';
import { overlaps } from '../src/castle/footprint';
import { wallAt } from '../src/castle/ledges';
import { settle } from '../src/castle/wish';
import { buildNavGraph, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { withLedges } from '../src/heist/games/balance';
import { withLinks } from '../src/heist/links';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { marksOf, nameRooms } from '../src/heist/places';
import type { Beat, Plan } from '../src/heist/plan';
import { beginsAt } from '../src/heist/watches';
import type { Course } from '../src/minigames/balance/place';
import { fits } from '../src/play/body';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { metres } from '../src/scale';

/** The first heist of the castles from 100 on whose way for Fox goes by a ledge from the window that it climbed in by, and one whose does not. */
describe.each([[112, true], [113, false]] as const)('the ledge on Fox’s way, in castle %i', (seed, isFromClimb) => {
  let dressed: DressedCastle;
  let level: Level;
  let graph: NavGraph;
  let plan: Plan;
  let beat: Beat;
  let course: Course;
  let floorPlan: FloorPlan;
  // A step in each hook, for each has its own time.
  beforeAll(() => { floorPlan = planFor(settle({}, seed), seed, true).plan; });
  beforeAll(() => { dressed = dressCastle(floorPlan); });
  beforeAll(() => {
    level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
    graph = buildNavGraph(dressed.storeys);
    plan = withLedges(planFromAnswer(dressed, graph, level)!.plan, dressed, level, graph);
    beat = plan.beats.find(({ game }) => game?.name === 'balance')!;
    course = beat.game!.laid as Course;
  });

  it('is in stone, with its two windows open, and nothing in the way all along it', () => {
    expect(dressed.ledges).toHaveLength(1);
    const [{ foot, floor, ends }] = dressed.ledges;
    const open = ends.map(({ cell, side }) => dressed.windows.find((one) => one.cell === cell && one.side === side && one.floor === floor)!);
    expect(open.map((one) => one.foot)).toEqual([foot, foot]);
    expect(open.map((one) => one.isOpen).sort()).toEqual([isFromClimb ? 'climb' : 'ledge', 'ledge']);
    const [{ from, to, lands, drop, isBuilt }] = course.stretches;
    expect(isBuilt).toBe(true);
    expect(drop).toBeGreaterThan(metres(3.5));
    for (const k of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
      const [x, z] = [from.x + (to.x - from.x) * k, from.z + (to.z - from.z) * k];
      expect(level.nearest(x, z, from.y + metres(0.1), from.y + metres(1.6), metres(0.13))).toBeUndefined();
    }
    expect(fits(level, lands)).toBe(true);
  });

  it('has no banner on its wall, and no door leaf before its windows', () => {
    const [{ floor, foot, ends, out }] = dressed.ledges;
    const { from, to } = wallAt(dressed.ledges[0]);
    for (const { at: [x, y, up], height } of dressed.cloths.hung.filter(({ room }) => room === null)) {
      const along = [(to[0] - from[0]), (to[1] - from[1])];
      const k = ((x - from[0]) * along[0] + (y - from[1]) * along[1]) / (along[0] ** 2 + along[1] ** 2);
      const isOnIt = k > 0 && k < 1 && Math.abs((x - from[0]) * out[0] + (y - from[1]) * out[1]) < 0.5 && up > foot && up - height < foot + 1;
      expect(isOnIt).toBe(false);
    }
    const before = ends.map(({ at }) => ({ at: [at[0] - out[0] * 0.5, at[1] - out[1] * 0.5] as [number, number], run: [out[0], out[1]] as [number, number], long: 0.3, wide: 0.2 }));
    for (const piece of dressed.doors.pieces) {
      const leaf = Math.round(piece.at[2] / 2) + 1 === floor ? doorFootprint(piece) : undefined;
      if (leaf) expect(before.some((one) => overlaps(one, leaf))).toBe(false);
    }
  });

  it('goes round one door of Fox’s way, which is barred from the side it comes out on', () => {
    const [door] = plan.doors!;
    const i = plan.beats.indexOf(beat);
    expect(door.by).toBe(i);
    const stretch = beat.route.stretches!.find(({ kind }) => kind === 'balanced')!;
    const rooms = [stretch.from, stretch.to].map((at) => graph.room[beat.route.path[at]]);
    expect([door.other, door.room]).toEqual(rooms);
    // Nobody has been through it before; and on the way from where Fox comes in, Fox comes up to it.
    const way = graph.kind.findIndex((kind, id) => kind === 'way' && Math.hypot(graph.x[id] - door.at[0], graph.y[id] - door.at[1]) < 0.01 && graph.height[id] === door.at[2]);
    expect(plan.beats.slice(0, i + 1).some(({ route }) => route.path.includes(way))).toBe(false);
    expect(beat.route.path.slice(stretch.to).some((id) => graph.next[way].includes(id))).toBe(true);
    expect(checkPlan(plan, dressed, graph)).toEqual([]);
  });

  it('keeps its door, and every door the beat that opens it, when a scene is put in to unbar another', () => {
    const linked = withLinks(plan, { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed, plan.signs) });
    const own = linked.doors!.filter(({ at }) => at.join() === plan.doors![0].at.join());
    expect(own).toHaveLength(1);
    expect(linked.beats[own[0].by].game?.name).toBe('balance');
    for (const door of linked.doors!) expect(linked.beats[door.by].who).toBeDefined();
  });

  it('begins as Fox comes up to the window and is turned to it, and not on coming in by it', () => {
    const { x, y, z, yaw } = beat.game!.from!;
    const back = (by: number) => ({ x: x + Math.sin(yaw) * by, y, z: z + Math.cos(yaw) * by });
    const { room } = course;
    expect(beginsAt(beat.game!, room, { ...back(metres(1.6)), yaw })).toBe(true);
    expect(beginsAt(beat.game!, room, { ...back(metres(1.6)), yaw: yaw + Math.PI })).toBe(false);
    expect(beginsAt(beat.game!, room, { ...back(metres(3)), yaw })).toBe(false);
    expect(beginsAt(beat.game!, undefined, { ...back(metres(1.6)), yaw })).toBe(false);
  });
});
