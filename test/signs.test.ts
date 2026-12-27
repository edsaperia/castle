import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { exitsOf, linesAlong, turningsOf, wayOut, type Guide } from '../src/heist/guide';
import { marksOf, nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { SIGN, SIGN_COLOURS, signsFor, type Sign } from '../src/heist/signs';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { SHIELD_COLOURS, signShield } from '../src/props/signShield';

/** Castles as the page rolls them. */
describe.each([102, 105, 106])('the signs at the forks of castle %i', (seed) => {
  let [dressed, graph, level, plan, plain, signed] = [] as unknown as [DressedCastle, NavGraph, Level, Plan, Guide, Guide];
  let signs: readonly Sign[] = [];
  beforeAll(() => {
    dressed = dressCastle(planFor(settle({}, seed), seed, true).plan);
    level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
    graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
    plan = planFromAnswer(dressed, graph, level)!.plan;
    signs = plan.signs!;
    plain = { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed) };
    signed = { ...plain, marks: marksOf(dressed, signs) };
  }, 60_000);

  const isAt = (sign: Sign, room: string, floor: number, exit: { x: number; y: number; to: string }) => sign.room === room && sign.floor === floor && sign.to === exit.to && Math.hypot(sign.door.x - exit.x, sign.door.y - exit.y) < 0.01;
  const roomed = () => [...new Set(signs.map(({ room, floor }) => `${floor} ${room}`))].map((key) => signs.filter(({ room, floor }) => `${floor} ${room}` === key));

  it('are only where the words alone cannot tell the way plainly, and always by the right way out there', () => {
    expect(signs.length).toBeGreaterThan(1);
    const turnings = plan.beats.flatMap(({ route }) => turningsOf(plain, route)).filter(({ isPlain }) => !isPlain);
    for (const own of roomed()) {
      const [{ room, floor }] = own;
      const here = turnings.filter((one) => one.room === room && one.floor === floor);
      expect(here.some(({ way }) => own.some((sign) => isAt(sign, room, floor, way))), `${floor} ${room}`).toBe(true);
    }
  });

  it('are by wrong ways out too, in colours unlike each other within a room', () => {
    expect(roomed().some((own) => own.length > 1)).toBe(true);
    for (const own of roomed()) expect(new Set(own.map(({ colour }) => colour)).size).toBe(own.length);
  });

  it('are nearer their own way out than any other', () => {
    for (const { room, floor, at, to, door } of signs) {
      const far = (one: { x: number; y: number }) => Math.hypot(one.x - at.x, one.y + at.z);
      const own = far(door);
      const others = exitsOf(dressed.storeys, room, floor, graph).filter((one) => one.to !== to || Math.hypot(one.x - door.x, one.y - door.y) > 0.01);
      for (const other of others) expect(far(other) - own, `${floor} ${room}`).toBeGreaterThan(0.45);
    }
  });

  it('hang flat on a bare wall, facing into the room, and apart from each other', () => {
    for (const { at, turn, room } of signs) {
      const [nx, nz] = [Math.sin(turn), Math.cos(turn)];
      for (const [across, up] of [[0, 0], [-1, 1], [1, 1], [0, -1]]) {
        const [side, lift] = [across * SIGN.width / 2, up * SIGN.height / 2];
        const hit = level.cast!(at.x + nx * 0.4 + nz * side, at.y + lift, at.z + nz * 0.4 - nx * side, -nx, 0, -nz, 1);
        expect(hit?.distance, room).toBeCloseTo(0.4, 1);
      }
    }
    for (const own of roomed()) own.forEach((a, i) => own.slice(i + 1).forEach((b) => expect(Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z)).toBeGreaterThan(1)));
  });

  it('are named in the words for the right way out, which then need no counting', () => {
    let named = 0;
    for (const { route } of plan.beats) {
      for (const { room, floor, next, way, cameFrom, spot } of turningsOf(signed, route)) {
        const sign = signs.find((one) => isAt(one, room, floor, way));
        const { words, isPlain } = wayOut(signed, { room, floor }, spot, spot.yaw, next, way, cameFrom);
        const colours = words.match(/by the (\w+) shield/g) ?? [];
        // Back by the way they came is said so.
        if (!sign || words.startsWith('Back ')) { expect(colours, words).toEqual([]); continue; }
        named++;
        expect(colours, words).toEqual([`by the ${sign.colour} shield`]);
        expect(isPlain, words).toBe(true);
        expect(words).not.toMatch(/nearer|farther|nearest|second|third|-hand/);
      }
    }
    expect(named).toBeGreaterThan(0);
  });

  it('are in the plan’s own words, and change no line that has none', () => {
    const told = plan.beats.flatMap(({ stages }) => stages.map(({ words }) => words));
    expect(told.some((words) => / shield/.test(words))).toBe(true);
    for (const { route } of plan.beats) {
      const [before, after] = [linesAlong(plain, route, 'x'), linesAlong(signed, route, 'x')];
      expect(after.map(({ room }) => room)).toEqual(before.map(({ room }) => room));
      after.forEach(({ words }, i) => { if (!/ shield/.test(words)) expect(words).toBe(before[i].words); });
    }
  });

  it('are the same for the same plan, and none without ways', () => {
    const routes = plan.beats.map(({ route }) => route);
    expect(signsFor(dressed, plain, level, routes, plan.seed)).toEqual(signs);
    expect(signsFor(dressed, plain, level, [], plan.seed)).toEqual([]);
  });
});

describe('the shield of a sign', () => {
  it('is as large as its place on the wall was checked for, with its back to the wall', () => {
    for (const shape of Object.values(signShield())) {
      shape.computeBoundingBox();
      const { min, max } = shape.boundingBox!;
      expect(max.x - min.x).toBeLessThanOrEqual(SIGN.width + 1e-6);
      expect(max.y - min.y).toBeLessThanOrEqual(SIGN.height + 1e-6);
      expect(min.z).toBeGreaterThanOrEqual(0);
    }
  });

  it('has a colour of its own for each word', () => {
    expect(new Set(SIGN_COLOURS.map((colour) => SHIELD_COLOURS[colour])).size).toBe(SIGN_COLOURS.length);
  });
});
