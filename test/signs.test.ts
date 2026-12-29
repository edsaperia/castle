import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { castleSolids } from '../src/castle/createCastle';
import { type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { exitsOf, linesAlong, turningsOf, wayOut, type Guide } from '../src/heist/guide';
import { marksOf, nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { areUnlike, LIGHTER, lightnesses, SIGN_COLOURS, SIGN_PAINTS } from '../src/heist/signColours';
import { SIGN, signsFor, type Sign } from '../src/heist/signs';
import type { Level } from '../src/player/level';
import { EYE_HEIGHT } from '../src/player/measures';
import { createMeshLevel } from '../src/player/meshLevel';
import { signShield } from '../src/props/signShield';
import { flatGround } from './helpers/castleChecks';
import { dressedInHooks } from './helpers/castleInHooks';

let black = 0;
afterAll(() => expect(black).toBeGreaterThan(0));

/** Castles as the page rolls them. */
describe.each([102, 104, 107, 111])('the signs at the forks of castle %i', (seed) => {
  let [dressed, graph, level, plan, plain, signed] = [] as unknown as [DressedCastle, NavGraph, Level, Plan, Guide, Guide];
  let signs: readonly Sign[] = [];
  // A step in each hook.
  dressedInHooks(settle({}, seed), seed, true, (own) => { dressed = own; });
  beforeAll(() => { level = createMeshLevel([flatGround(dressed.storeys), ...castleSolids(dressed)]); });
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); }, 60_000);
  beforeAll(() => {
    plan = planFromAnswer(dressed, graph, level)!.plan;
    signs = plan.signs!;
    plain = { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed) };
    signed = { ...plain, marks: marksOf(dressed, signs) };
  }, 60_000);

  const isAt = (sign: Sign, room: string, floor: number, exit: { x: number; y: number; to: string }) => sign.room === room && sign.floor === floor && sign.to === exit.to && Math.hypot(sign.door.x - exit.x, sign.door.y - exit.y) < 0.01;
  const isNamed = (sign: Sign) => plan.beats.some(({ route }) => turningsOf(plain, route).some(({ isPlain, room, floor, way }) => !isPlain && isAt(sign, room, floor, way)));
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
    // Never one alone, which would mark the right door without a word.
    for (const own of roomed()) expect(own.length).toBeGreaterThan(1);
    for (const own of roomed()) own.forEach((a, i) => own.slice(i + 1).forEach((b) => expect(areUnlike(a.colour, b.colour), `${a.colour} and ${b.colour}`).toBe(true)));
  });

  it('are black only by a lamp of that room, for a black one is not seen in the dark', () => {
    for (const { colour, room, at } of signs) {
      if (colour !== 'black') continue;
      black++;
      expect(Math.min(...dressed.lamps.filter((lamp) => lamp.room === room).map(({ light: [x, y, z] }) => Math.hypot(x - at.x, z - at.y, -y - at.z))), room).toBeLessThan(2.5);
    }
  });

  it('hang over no mousehole, for Mouse took one for the way that the shield named', () => {
    for (const { room, floor, at } of signs) for (const hole of dressed.mouseholes.holes) {
      if (hole.floor === floor) expect(Math.hypot(hole.at[0] - at.x, hole.at[1] + at.z), `${room}, by the hole of ${hole.room}`).toBeGreaterThan(0.4);
    }
  });

  it('are nearer their own way out than any other, and those the words name much nearer', () => {
    for (const sign of signs) {
      const { room, floor, at, to, door } = sign;
      // One by nothing hangs well away from the right way out, so that the other is not alone.
      if (!to) {
        const named = signs.filter((one) => one.room === room && one.floor === floor && one.to);
        expect(named, `${floor} ${room}`).toHaveLength(1);
        expect(Math.hypot(named[0].door.x - at.x, named[0].door.y + at.z), `${floor} ${room}`).toBeGreaterThan(2.5);
        continue;
      }
      const least = isNamed(sign) ? 0.45 : 0;
      const far = (one: { x: number; y: number }) => Math.hypot(one.x - at.x, one.y + at.z);
      const own = far(door);
      const others = exitsOf(dressed.storeys, room, floor, graph).filter((one) => one.to !== to || Math.hypot(one.x - door.x, one.y - door.y) > 0.01);
      for (const other of others) expect(far(other) - own, `${floor} ${room}`).toBeGreaterThan(least);
    }
  });

  it('hang flat on a bare wall, facing into the room, and apart from each other', () => {
    for (const { at, turn, room, share = 1 } of signs) {
      const [nx, nz] = [Math.sin(turn), Math.cos(turn)];
      for (const [across, up] of [[0, 0], [-1, 1], [1, 1], [0, -1]]) {
        const [side, lift] = [across * SIGN.width * share / 2, up * SIGN.height * share / 2];
        const hit = level.cast!(at.x + nx * 0.4 + nz * side, at.y + lift, at.z + nz * 0.4 - nx * side, -nx, 0, -nz, 1);
        expect(hit?.distance, room).toBeCloseTo(0.4, 1);
      }
    }
    for (const own of roomed()) own.forEach((a, i) => own.slice(i + 1).forEach((b) => expect(Math.hypot(a.at.x - b.at.x, a.at.z - b.at.z)).toBeGreaterThan(0.55)));
  });

  it('are never round a corner from their way out', () => {
    for (const { room, floor, at, turn, door } of signs) {
      // From before the sign, at the eyes' height, to the middle of the doorway or a little to either side of it, short of its jamb.
      const eye = [at.x + Math.sin(turn) * 0.45, (floor - 1) * 2 + EYE_HEIGHT, at.z + Math.cos(turn) * 0.45];
      const [dx, dz] = [door.x - eye[0], -door.y - eye[2]];
      const off = Math.hypot(dx, dz);
      const isOpen = [0, 0.35, -0.35].some((aside) => {
        const [tx, tz] = [dx - (dz / off) * aside, dz + (dx / off) * aside];
        const far = Math.hypot(tx, tz);
        return far < 0.55 || !level.cast!(eye[0], eye[1], eye[2], tx / far, 0, tz / far, far - 0.55);
      });
      expect(isOpen, `${floor} ${room}`).toBe(true);
    }
  });

  it('can be seen from the way in, or from the floor before the way out or a cell or two before that', () => {
    const turnings = plan.beats.flatMap(({ route }) => turningsOf(plain, route));
    for (const { room, floor, at, turn, door } of signs) {
      const cells = dressed.storeys.plan.rooms.find(({ id }) => id === room)!.cells.map((id) => dressed.storeys.cells.get(id)!.centre);
      const near = [...cells].sort((a, b) => Math.hypot(a[0] - door.x, a[1] - door.y) - Math.hypot(b[0] - door.x, b[1] - door.y));
      const spots = turnings.filter((one) => one.room === room && one.floor === floor).map(({ spot }) => spot);
      const inside = spots.map(({ x, y, yaw }) => ({ x: x - Math.sin(yaw) * 0.8, y: y + Math.cos(yaw) * 0.8 }));
      const isSeen = [...spots, ...inside, ...near.slice(0, 3).map(([x, y]) => ({ x, y }))].some(({ x, y }) => {
        const eye = [x, (floor - 1) * 2 + EYE_HEIGHT, -y];
        // To its middle, just before the wall.
        const [dx, dy, dz] = [at.x + Math.sin(turn) * 0.08 - eye[0], at.y - eye[1], at.z + Math.cos(turn) * 0.08 - eye[2]];
        const far = Math.hypot(dx, dy, dz);
        // Nothing between, and no more than 30 degrees up or down.
        return Math.abs(dy) / far <= 0.51 && !level.cast!(eye[0], eye[1], eye[2], dx / far, dy / far, dz / far, far);
      });
      expect(isSeen, `${floor} ${room}`).toBe(true);
    }
  });

  it('are named in the words for the right way out, which then need no counting', () => {
    let named = 0;
    for (const { route } of plan.beats) {
      for (const { room, floor, next, way, cameFrom, from } of turningsOf(signed, route)) {
        // The near end of a passage has a sign of its own, and words of its own.
        if (way.to !== next) continue;
        const sign = signs.find((one) => isAt(one, room, floor, way));
        const { words, isPlain } = wayOut(signed, { room, floor }, from, next, way, cameFrom);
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

  it('are named for the near end of a passage, where one hangs there', () => {
    for (const { route } of plan.beats) for (const { room, floor, way, next } of turningsOf(plain, route)) {
      if (way.to === next) continue;
      const sign = signs.find((one) => isAt(one, room, floor, way));
      const words = linesAlong(signed, route, 'x').map((one) => one.words).find((one) => /We |open window/.test(one)) ?? '';
      expect(/ by the \w+ shield/.test(words), words).toBe(sign !== undefined);
    }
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

});

describe('the colours of the signs', () => {
  it('look as light as they should: white 100, black near 0, and red darker to eyes without the cones for red', () => {
    // In daylight white is 100 to all eyes; by candlelight, which is orange, a little less to some.
    for (const one of lightnesses(0xffffff).slice(0, 3)) expect(one).toBeCloseTo(100, 0);
    for (const one of lightnesses(0xffffff)) expect(one).toBeGreaterThan(90);
    for (const one of lightnesses(0x000000)) expect(one).toBe(0);
    // The usual figure for pure red in daylight is 53.
    const [usual, withoutRed] = lightnesses(0xff0000);
    expect(usual).toBeCloseTo(53.2, 0);
    expect(withoutRed).toBeLessThan(usual - 5);
    // By candlelight red is lighter than by day, and blue darker.
    expect(lightnesses(0xff0000)[3]).toBeGreaterThan(usual + 5);
    expect(lightnesses(0x1f55d6)[3]).toBeLessThan(lightnesses(0x1f55d6)[0] - 5);
  });

  it('hold a pair apart by lightness, not by hue', () => {
    // As the signs first were painted: red and green that are alike to eyes that lack the cones for either.
    const [red, green] = [lightnesses(0xb81c1c), lightnesses(0x1c9440)];
    expect(Math.min(...red.map((one, i) => Math.abs(one - green[i])))).toBeLessThan(LIGHTER);
    for (const colour of SIGN_COLOURS) expect(areUnlike(colour, colour)).toBe(false);
  });

  it('leave enough that differ for a room with five signs', () => {
    const most = (chosen: typeof SIGN_COLOURS): number => Math.max(chosen.length, ...SIGN_COLOURS.filter((one) => chosen.every((other) => areUnlike(one, other))).map((one) => most([...chosen, one])));
    expect(most([])).toBeGreaterThanOrEqual(5);
    expect(new Set(Object.values(SIGN_PAINTS)).size).toBe(SIGN_COLOURS.length);
  });
});
