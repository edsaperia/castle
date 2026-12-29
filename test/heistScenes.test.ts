// What is shown between two scenes of a heist, and at its end (src/heist/scenes/): when each part is, what is on the plan,
// what is said, and that no camera goes through the stone of a real castle.
import { isGreatPrize } from '../src/play/carry';
import { readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { blueprintOf } from '../src/castle/blueprint';
import { buildLand, buildStone, openCastle, packLand, packStone, planFor, type OpenCastle } from '../src/castle/createCastle';
import { CREW_NAMES } from '../src/heist/ask';
import { LOOT } from '../src/heist/loot';
import { writeAsk } from '../src/heist/writeAsk';
import type { NamedRoom } from '../src/heist/places';
import type { Beat, Plan } from '../src/heist/plan';
import cells from '../src/heist/scenes/pieces.json';
import { findEscapes, HOLDS, lookAt, type Escapes, type Outside } from '../src/heist/scenes/escapes';
import { everyGoal, goalOf } from '../src/heist/scenes/goals';
import { outsideOf } from '../src/heist/scenes/outside';
import { marksShown, onSheet, partOf, progressOf, type Mark } from '../src/heist/scenes/progress';
import { clearTo, closingShot, openingShot, roundOf, viewOf } from '../src/heist/scenes/shots';
import { joined, pencilled, sketched, wandering } from '../src/heist/scenes/sketch';
import { laid, PICTURES, PITCH, project } from '../src/heist/scenes/table';
import { createTelling, timelineOf } from '../src/heist/scenes/timeline';
import { byTheCollar } from '../src/heist/scenes/collar';
import { doneWords, homeWords } from '../src/heist/scenes/words';
import type { Level } from '../src/player/level';
import { createFollowCamera } from '../src/player/followCamera';
import { placePlayer } from '../src/player/movement';
import { createWalk, type View } from '../src/player/walk';
import { atOnce, findFoothold } from '../src/tavern/foothold';
import { isRoom } from '../src/castle/storeys';
import { USUAL_RECIPE } from './helpers/usualRecipe';

const PICTURES_AT = fileURLToPath(new URL('../src/heist/scenes/pictures', import.meta.url));

describe('when each part of a change is', () => {
  it('takes about 10 seconds, as Ed was told, and is quicker when late but still a breath', () => {
    const [taken, walked, late] = [{ hasThing: true, isLate: false }, { hasThing: false, isLate: false }, { hasThing: true, isLate: true }].map(timelineOf);
    // By hand: 3.1, or 2.1 for a walk, + 3.4 + 1.1 + 0.45 + 2.2.
    expect(taken.total).toBeCloseTo(10.25, 6);
    expect(walked.total).toBeCloseTo(9.25, 6);
    expect(late.total).toBeGreaterThan(7);
    expect(late.total).toBeLessThan(walked.total);
    expect(taken.pieces.map(({ part }) => part)).toEqual(['closing', 'plan', 'down', 'above', 'opening']);
    expect(taken.at(3.2)).toMatchObject({ part: 'plan', index: 1 });
    expect(taken.at(10.3)).toBeUndefined();
  });
  it('is shorter each time, down to a breath, but for an offer and the end', () => {
    const total = (before: number, more = {}) => timelineOf({ hasThing: true, isLate: false, before, ...more }).total;
    expect([0, 1, 2, 5, 9].map((before) => Number(total(before).toFixed(2)))).toEqual([10.25, 9.74, 9.22, 7.69, 7.38]);
    expect(total(5, { isOffer: true })).toBeCloseTo(total(0, { isOffer: true }), 6);
  });
  it('gives whoever climbs out of a chest 1.6 seconds more to be found in', () => {
    const [own, out] = [{}, { climbsOut: true }].map((more) => timelineOf({ hasThing: true, isLate: false, ...more }).pieces.map(({ seconds }) => seconds));
    // 2.2 usually.
    expect(out).toEqual([...own.slice(0, -1), expect.closeTo(3.8, 6)]);
  });
  it('waits on the plan for a line that takes long to say', () => {
    const long = timelineOf({ hasThing: true, isLate: false, plan: 6 });
    expect(long.pieces[1].seconds).toBe(6);
    expect(long.at(8.5)!.part).toBe('plan');
  });
  it('at an offer holds the plan, and once that is taken does not show the scene’s end again', () => {
    expect(timelineOf({ hasThing: true, isLate: false, isOffer: true }).pieces[1]).toMatchObject({ part: 'plan', seconds: 5.5 });
    expect(timelineOf({ hasThing: false, isLate: false, isSeen: true }).pieces.map(({ part }) => part)).toEqual(['plan', 'down', 'above', 'opening']);
  });
  it('stops over the castle for one who comes in by the air, whose own flight is next', () => {
    expect(timelineOf({ hasThing: false, isLate: false, isFlown: true }).pieces.at(-1)!.part).toBe('above');
    expect(timelineOf({ hasThing: false, isLate: false, isStraightOn: true }).pieces).toEqual([{ part: 'opening', seconds: 3, which: 0 }]);
  });
  it('is only the taking, for one who goes straight on: all of it, and nothing of the plan', () => {
    const { pieces, total } = timelineOf({ hasThing: true, isLate: false, isTake: true, before: 5 });
    expect(pieces.map(({ part }) => part)).toEqual(['closing']);
    // By hand: 3.1 s, and a quarter less by the sixth change, as any.
    expect(total).toBeCloseTo(3.1 * 0.75, 6);
  });
  it('has no way down for a device set to less motion', () => {
    expect(timelineOf({ hasThing: true, isLate: false, isStill: true }).pieces.map(({ part }) => part)).toEqual(['closing', 'plan', 'opening']);
  });
  it('out with the great prize in their paws, their face is seen before anybody gets away', () => {
    const parts = (isKept: boolean) => timelineOf({ hasThing: false, isLate: false, escapes: [2, 2], isEnd: true, isKept }).pieces.map(({ part }) => part);
    expect(parts(true)).toEqual(['closing', 'escape', 'escape', 'plan']);
    expect(parts(false)).toEqual(['escape', 'escape', 'plan']);
  });

  it('getting out, goes from one who is away to the next with no plan between, and ends with the plan', () => {
    const parts = (ask: Parameters<typeof timelineOf>[0]) => timelineOf(ask).pieces.map(({ part, which }) => (part === 'escape' ? `escape ${which}` : part));
    expect(parts({ hasThing: false, isLate: false, escapes: [3.7] })).toEqual(['escape 0', 'opening']);
    expect(parts({ hasThing: true, isLate: false, escapes: [3, 3, 3, 3], isEnd: true })).toEqual(['closing', 'escape 0', 'escape 1', 'escape 2', 'escape 3', 'plan']);
    // A castle that has no shot of the one who walked out: then their scene ends as any does.
    expect(parts({ hasThing: false, isLate: false, isEnd: true })).toEqual(['closing', 'plan']);
  });
});

const beat = (who: Beat['who'], round: number, path: number[], more: Partial<Beat> = {}) => ({ kind: 'go to', who, round, where: { room: 'hall', floor: 1 }, route: { path, length: 1 }, ...more }) as unknown as Beat;
const GRAPH = { x: [0, 1, 2, 3], y: [0, 0, 1, 1] };
const PLAN = { beats: [
  beat('fox', 1, [0, 1], { item: { kind: 'Book', at: { x: 1.5, y: 0, z: -0.5 } } as Beat['item'] }), beat('mouse', 1, [1, 2]), beat('bat', 2, [2, 3], { item: { kind: 'Crown', at: { x: 3, y: 0, z: -1 } } as Beat['item'] }),
], crew: ['fox', 'mouse', 'bat'] } as unknown as Plan;
const EXTENT = { left: -5, right: 5, low: -5, top: 5 };

describe('what is on the plan', () => {
  it('has the ways walked, what is done, who is next and where, and what is still to come, but never the way to it', () => {
    const { ways, marks, next } = progressOf(PLAN, 1, GRAPH, () => ({ x: 1, y: 2, z: 0 }), EXTENT);
    expect(ways).toHaveLength(1);
    // The sheet has the gate at its foot: an eighth of a turn. The thing is where the line ends, by hand (1.5 - 0.5, 1.5 + 0.5) / √2.
    expect(ways[0].line.at(-1)![0]).toBeCloseTo(0.7071, 4);
    expect(ways[0].line.at(-1)![1]).toBeCloseTo(1.4142, 4);
    expect(ways[0].thing).toBe('Book');
    expect(marks.map(({ state }) => state)).toEqual(['now', 'next', 'to come']);
    expect(marks.map(({ isCrown }) => isCrown)).toEqual([false, false, true]);
    expect(next).toMatchObject({ who: 'mouse', floor: 2, at: onSheet(1, 0) });
  });
  it('at the end has nobody next, no mark for a walk out, and a beat it was blown on as not done', () => {
    const [first, second, third] = PLAN.beats;
    const beats = [first, second, beat('mouse', 2, [2, 0], { kind: 'out' }), third];
    const { ways, marks, next } = progressOf({ ...PLAN, beats }, 3, GRAPH, () => ({ x: 1, y: 2, z: 0 }), EXTENT, { blownOn: 1 });
    expect(next).toBeUndefined();
    expect(marks.map(({ who, state }) => `${who} ${state}`)).toEqual(['fox done', 'mouse to come', 'bat to come']);
    expect(ways.map(({ who, line }) => `${who} ${line.length}`)).toEqual(['fox 3', 'mouse 2']);
  });
  it('inks a line in by its length', () => {
    expect(partOf([[0, 0], [2, 0], [2, 2]], 0.75)).toEqual([[0, 0], [2, 0], [2, 1]]);
    expect(partOf([[0, 0], [2, 0]], 0)).toEqual([[0, 0]]);
  });
});

describe('what is said', () => {
  const names = new Map([['hall', { room: 'hall', kind: 'hall', name: 'guard room', isOnly: true, landmark: 'the arms' } as unknown as NamedRoom]]);
  it('is what is ours', () => {
    expect(doneWords(PLAN, 0, names)).toBe('The book is ours.');
    expect(doneWords(PLAN, 1, names)).toMatch(/guard room, as planned\.$/);
  });
  it('is every link that a scene has made, not only its last (Foxhall 3: the window went untold beside the lamps)', () => {
    const link = (kind: 'window' | 'dark', words: string) => ({ kind, words, for: 'bat' as const, beat: 1, at: { x: 0, y: 0, z: 0 } });
    const made = { ...PLAN, beats: PLAN.beats.map((one, i) => (i === 0 ? { ...one, item: undefined, links: [link('window', 'The mouse opens a window, so that our bat can come in.'), link('dark', 'The mouse shoots out the lamps, so that our dog can cross unseen.')] } : one)) };
    expect(doneWords(made, 0, names)).toBe('The mouse opens a window, so that our bat can come in. The mouse shoots out the lamps, so that our dog can cross unseen.');
  });
  it('at the end is never of more than was carried out', () => {
    expect([homeWords('prize', 4), homeWords('left', 1), homeWords('left', 0)]).toEqual(['And that is exactly how it went.', 'Enough for one night. Home.', 'Not a night for it. Home.']);
  });
});

describe('in a real castle', () => {
  let castle: OpenCastle;
  let outside: Outside;
  let escapes: Escapes;
  beforeAll(() => {
    const recipe = { ...USUAL_RECIPE, floors: 3, pathsToTopRoom: 1, otherDestinationRooms: 2 };
    const planned = planFor(recipe, 6);
    castle = openCastle(packStone(buildStone(recipe, 6, planned)), packLand(buildLand(recipe, 6, planned)));
    const foothold = atOnce(findFoothold(castle))!;
    outside = { ...outsideOf(castle, blueprintOf(castle.plan)), wall: { foot: foothold.player, out: foothold.out } };
    escapes = atOnce(findEscapes(outside))!;
  });

  /** Whether a camera is in the open: nothing within a hand of it. */
  const isInAir = (level: Level, { x, y, z }: View) => !level.nearest(x, z, y - 0.05, y + 0.05, 0.05);
  /** Whether it sees a place, but for the last bit of the way, where a table or a wall held on to may be. */
  const sees = (level: Level, { x, y, z }: View, to: { x: number; y: number; z: number }) => {
    const [dx, dy, dz] = [to.x - x, to.y - y, to.z - z];
    const long = Math.hypot(dx, dy, dz);
    return (level.cast!(x, y, z, dx / long, dy / long, dz / long, long)?.distance ?? long) > long - 0.2;
  };

  it('each of the crew gets away in their own way, seen all the while, and none of it inside the castle', () => {
    expect(Object.keys(escapes).sort()).toEqual([...CREW_NAMES].sort());
    const { storeys } = castle.dressed;
    for (const { who, seconds, at, camera } of Object.values(escapes)) {
      expect(seconds).toBeGreaterThan(3);
      expect(seconds).toBeLessThan(4.5);
      for (let time = 0; time <= seconds; time += 0.1) {
        const { body } = at(time);
        const view = camera(time);
        const said = `the ${who} at ${time.toFixed(1)} s`;
        expect(isInAir(outside.level, view), said).toBe(true);
        expect(sees(outside.level, view, { x: body.x, y: body.y + 0.42, z: body.z }), said).toBe(true);
        expect(isRoom(storeys.under(body.x, body.y, body.z)) && who !== 'bat', said).toBe(false);
      }
    }
  });

  it('they go where they are meant to: the fox down, the bat up and off, the mouse along the road, the dachshund up out of the ground', () => {
    const { fox, bat, mouse, dachshund } = escapes;
    const ends = (one = fox) => [one!.at(0).body, one!.at(one!.seconds).body] as const;
    const far = ([a, b]: ReturnType<typeof ends>) => Math.hypot(a.x - b.x, a.z - b.z);
    expect(ends(fox)[0].y - ends(fox)[1].y).toBeGreaterThan(0.5);
    // Down the wall, and not through the ground: it stands on it after.
    expect(ends(fox)[1].y).toBeCloseTo(outside.level.surfaceBelow(ends(fox)[1].x, ends(fox)[1].z, ends(fox)[1].y + 0.3, -9)!, 1);
    // By stones that are in the wall it is on, from the ground to about its paws, and in no window.
    const { prop, body: up } = fox!.at(0);
    const { out } = outside.wall!;
    expect(prop!.count).toBeGreaterThan(3);
    for (let i = 0; i < prop!.count!; i++) {
      const wall = outside.level.cast!(up.x + out.x * 0.5, prop!.y + HOLDS.first + i * HOLDS.apart, up.z + out.z * 0.5, -out.x, 0, -out.z, 2)!.distance - 0.5;
      expect(Math.abs(wall - ((up.x - prop!.x) * out.x + (up.z - prop!.z) * out.z)), `stone ${i}`).toBeLessThan(0.03);
    }
    expect(prop!.y + HOLDS.first + prop!.count! * HOLDS.apart).toBeGreaterThan(up.y);
    expect(far(ends(bat))).toBeGreaterThan(8);
    expect(ends(bat)[0].y).toBeGreaterThan(5);
    expect(far(ends(mouse))).toBeGreaterThan(3);
    // Its own movement brings it up; the hole is behind it.
    expect(dachshund!.at(1).doing.play).toBe('out of the hole');
    expect(Math.hypot(dachshund!.at(1).prop!.x - ends(dachshund)[0].x, dachshund!.at(1).prop!.z - ends(dachshund)[0].z)).toBeCloseTo(0.3, 2);
    // Away from the walls, and by no tree: nothing stands within arm's reach of it.
    for (const tree of outside.trees) expect(Math.hypot(tree.x - ends(dachshund)[0].x, tree.z - ends(dachshund)[0].z)).toBeGreaterThan(2);
  });

  it('a wall the fox did not climb, or a castle with no roof to leave by, is left out, not made up', () => {
    const { wall: _, ...rest } = outside;
    const flat: Level = { surfaceBelow: (_x, _z, top, bottom) => (top >= 0 && bottom <= 0 ? 0 : undefined), nearest: () => undefined, cast: () => undefined };
    const found = atOnce(findEscapes({ ...rest, level: flat, trees: [], isWet: () => true }))!;
    expect(found.fox).toBeUndefined();
    expect(found.bat).toBeUndefined();
    expect(found.dachshund).toBeUndefined();
  });

  // A test for each of the crew, of the same rooms and turns as one test had, for all four together passed its 5 s on
  // GitHub; and what they find told together after.
  const told = { count: 0, cameIn: 0, near: [] as number[] };
  it.each(CREW_NAMES)('no shot of a scene’s end or beginning goes through stone, in any room, of the %s', (whose) => {
    const { level } = castle;
    let count = 0;
    // One room in three, for there are hundreds.
    for (const room of castle.plan.rooms.filter((one, i) => i % 3 === 0 && one.kind !== 'stairTower')) {
      const [x, y] = castle.dressed.storeys.cells.get(room.cells[0])!.centre;
      const floor = level.surfaceBelow(x, -y, (room.floor - 1) * 2 + 0.6, (room.floor - 1) * 2 - 0.6);
      if (floor === undefined || level.nearest(x, -y, floor + 0.2, floor + 0.9, 0.2)) continue;
      for (const yaw of count % 8 < 4 ? [0.3, 3.5] : [1.9, 5.1]) {
      const who = CREW_NAMES[count++ % 4];
      if (who !== whose) continue;
      told.count++;
      const player = { ...placePlayer(x, floor, -y, yaw), standing: true };
      const own = createFollowCamera(level).follow(createWalk(level, player).view(), 0);
      const subject = { who, at: player, facing: player.yaw };
      const [closing, opening] = [closingShot(level, own, subject), openingShot(level, subject, own)];
      for (let share = 0; share <= 1.0001; share += 0.1) {
        for (const [name, shot] of [['closing', closing], ['opening', opening]] as const) expect(isInAir(level, shot(share)), `${name} on the ${who} in ${room.id} at ${share.toFixed(2)}`).toBe(true);
      }
      // With something in the paws it comes in close on that, and through no stone either.
      const taking = closingShot(level, own, subject, { x: x - Math.sin(yaw) * 0.3, y: floor + 0.38, z: -y - Math.cos(yaw) * 0.3 });
      for (let share = 0; share <= 1.0001; share += 0.1) expect(isInAir(level, taking(share)), `taking, the ${who} in ${room.id} at ${share.toFixed(2)}`).toBe(true);
      const offAt = (share: number) => Math.hypot(taking(share).x - x, taking(share).y - floor - 0.55, taking(share).z + y);
      if (offAt(0.36) > 0.8) { expect(offAt(0.7), `${who} in ${room.id}`).toBeLessThan(offAt(0.36) * 0.85); told.cameIn++; }
      // The end of the closing shot is of a face, and not from inside it: a head is no more than 0.2 across.
      told.near.push(Math.hypot(closing(1).x - x, closing(1).y - floor - 0.55, closing(1).z + y));
      // It hands over exactly where the page's own camera is.
      const last = opening(1);
      for (const key of ['x', 'y', 'z', 'pitch'] as const) expect(last[key]).toBeCloseTo(own[key], 5);
      expect(Math.cos(last.yaw - own.yaw)).toBeCloseTo(1, 6);
      }
    }
  });

  it('no shot of a scene’s end or beginning goes through stone: so many, all told', () => {
    expect(told.cameIn).toBeGreaterThan(5);
    expect(told.count).toBeGreaterThan(15);
    expect(Math.min(...told.near), 'the nearest').toBeGreaterThan(0.27);
  });

  it('goes back out and up, through no stone, as a crown goes on to the head', () => {
    const { level } = castle;
    let [count, wentBack] = [0, 0];
    for (const room of castle.plan.rooms.filter((one, i) => i % 5 === 1 && one.kind !== 'stairTower')) {
      const [x, y] = castle.dressed.storeys.cells.get(room.cells[0])!.centre;
      const floor = level.surfaceBelow(x, -y, (room.floor - 1) * 2 + 0.6, (room.floor - 1) * 2 - 0.6);
      if (floor === undefined || level.nearest(x, -y, floor + 0.2, floor + 0.9, 0.2)) continue;
      const yaw = [0.3, 1.9, 3.5, 5.1][count % 4];
      const who = CREW_NAMES[count++ % 4];
      const player = { ...placePlayer(x, floor, -y, yaw), standing: true };
      const own = createFollowCamera(level).follow(createWalk(level, player).view(), 0);
      const [taking, crowning] = [undefined, [0.5, 0.8] as const].map((wornAt) => closingShot(level, own, { who, at: player, facing: player.yaw }, { x: x - Math.sin(yaw) * 0.3, y: floor + 0.38, z: -y - Math.cos(yaw) * 0.3 }, wornAt));
      for (let share = 0; share <= 1.0001; share += 0.1) expect(isInAir(level, crowning(share)), `crowning, the ${who} in ${room.id} at ${share.toFixed(2)}`).toBe(true);
      const off = (view: { x: number; z: number }) => Math.hypot(view.x - x, view.z + y);
      expect(crowning(0.4)).toEqual(taking(0.4));
      expect(crowning(1).y).toBeGreaterThan(taking(1).y - 1e-6);
      if (off(crowning(1)) > off(taking(1)) * 1.2) wentBack++;
    }
    expect(count).toBeGreaterThan(15);
    expect(wentBack).toBeGreaterThan(count / 2);
  });

  it('blown, a guard has them by the collar in any room: he comes out of no wall, both are seen, and it is over in a second', () => {
    const { level } = castle;
    let count = 0;
    for (const room of castle.plan.rooms.filter((one, i) => i % 5 === 0 && one.kind !== 'stairTower')) {
      const [x, y] = castle.dressed.storeys.cells.get(room.cells[0])!.centre;
      const floor = level.surfaceBelow(x, -y, (room.floor - 1) * 2 + 0.6, (room.floor - 1) * 2 - 0.6);
      if (floor === undefined || level.nearest(x, -y, floor + 0.2, floor + 0.9, 0.3)) continue;
      const who = CREW_NAMES[count % 4];
      const player = { ...placePlayer(x, floor, -y, count++ * 1.3), standing: true };
      const { at, shot } = byTheCollar(level, who, player);
      const said = `the ${who} in ${room.id}`;
      const first = at(0).guard;
      expect(level.nearest(first.x, first.z, first.y + 0.2, first.y + 0.8, 0.1), said).toBeUndefined();
      const { player: held, guard } = at(0.95);
      // Up off the floor by a hand or two, and he within arm's reach: 0.75 m.
      expect(held.y - floor, said).toBeGreaterThan(0.15);
      expect(Math.hypot(guard.x - x, guard.z + y), said).toBeLessThan(0.41);
      expect(guard.act, said).toEqual({ clip: 'hold up' });
      const view = shot(1);
      expect(isInAir(level, view), said).toBe(true);
      expect(sees(level, view, { x: held.x, y: held.y + 0.4, z: held.z }), said).toBe(true);
    }
    expect(count).toBeGreaterThan(15);
  });
});

describe('a camera round somebody', () => {
  it('goes no further than the wall behind it, and a view is the same put as a place round them', () => {
    const wall: Level = { surfaceBelow: () => undefined, nearest: () => undefined, cast: (_x, _y, z, _dx, _dy, dz, far) => (dz > 0 && (2 - z) / dz < far ? { distance: (2 - z) / dz, nx: 0, ny: 0, nz: -1 } : undefined) };
    // The camera is on their far side from where they face, so with a yaw of half a turn it is towards +z, and the wall is 2 off.
    expect(clearTo(wall, { x: 0, y: 1, z: 0 }, Math.PI, 0, 5)).toBeCloseTo(2 - 0.09, 5);
    expect(clearTo(wall, { x: 0, y: 1, z: 0 }, 0, 0, 5)).toBeCloseTo(5, 5);
    const view = { x: 3, y: 2, z: -1, yaw: 0.4, pitch: -0.2 };
    const about = { x: 0, y: 1, z: 0 };
    const { aside, under, ...round } = roundOf(view, about);
    const back = viewOf(round);
    expect([back.x, back.y, back.z].map((one) => Math.round(one * 1e6) / 1e6)).toEqual([3, 2, -1]);
    expect(back.yaw + aside).toBeCloseTo(0.4, 6);
    expect(back.pitch + under).toBeCloseTo(-0.2, 6);
  });
  it('looks at what it is of', () => {
    expect(lookAt({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: -1 })).toMatchObject({ pitch: Math.PI / 4 });
    expect(Math.abs(lookAt({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }).yaw)).toBeCloseTo(Math.PI, 6);
  });
});

describe('the goal of a scene', () => {
  const SEEDS = Array.from({ length: 48 }, (_, seed) => seed);
  const KINDS = ['Silver ewer', 'Silver dog bowl', 'Jewelled hat', 'Jewelled book', 'Marble king', 'Telescope', 'Scent bottle', 'Jewel box', 'Music box'] as const;
  /** What rooms are called in these heists, the way they are said. */
  const PLACES = [...new Set(SEEDS.flatMap((seed) => writeAsk(seed).stops.map(({ purpose }) => `the ${purpose === 'way' ? 'great hall' : purpose}`)))];
  const room = (name: string) => ({ room: name, kind: 'hall', name, isOnly: true }) as unknown as NamedRoom;
  /** A heist as they are written: its stops in order, one after the other. */
  const heistOf = (seed: number) => {
    const stops = writeAsk(seed).stops.filter(({ wayIn }) => !wayIn);
    let hour = 23.5;
    const beats = stops.map((stop, i) => {
      const item = stop.thing ? { kind: stop.thing } : undefined;
      const own = beat(stop.who, stop.round ?? 1, [0, 1], { kind: item ? 'pick up' : 'walk', where: { room: `r${i}`, floor: 1 }, hour, target: 60, ...(item && { item: item as Beat['item'] }) });
      hour += 60 / 3600;
      return own;
    });
    return { plan: { seed, beats } as unknown as Plan, names: new Map(stops.map(({ purpose }, i) => [`r${i}`, room(purpose === 'way' ? 'great hall' : purpose)])) };
  };
  it('is one short sentence for every scene of 48 heists, that says who and what, and promises only what is there', () => {
    const said = new Set<string>();
    const every = new Set(everyGoal(KINDS.map((kind) => LOOT[kind]!.name), PLACES));
    for (const seed of SEEDS) {
      const { plan, names } = heistOf(seed);
      plan.beats.forEach((own, i) => {
        const { joins, words, does } = goalOf(plan, i, names);
        expect(words).toMatch(/^(Next,|Then|Here|Last of all,) (I’ll|(?:the|our) (?:mouse|bat|dog)(?: friend)? will) .+\.$/);
        // With *will*, and "our mouse friend" at the longest, where it was a name (Ed, 2026-12-28): so three words more than before.
        expect(words.split(' ').length, words).toBeLessThanOrEqual(13);
        // *First* was the climb over the wall.
        expect(joins).not.toBe('First,');
        expect(joins === 'Last of all,').toBe(isGreatPrize(own.item?.kind ?? ''));
        // The thing is named if and only if there is one, and no guard, rope or window is.
        for (const kind of KINDS) expect(does.includes(LOOT[kind]!.name), words).toBe(own.item?.kind === kind);
        expect(words).not.toMatch(/guard(?! room)|rope|window|climb|shot|paw\b/);
        // Of the one who tells it, "I", and the verb goes with it.
        expect(words.includes(' I’ll ')).toBe(own.who === 'fox');
        expect(words).not.toMatch(/ (I’ll|will) \w+s /);
        expect(every.has(words), words).toBe(true);
        said.add(does.replace(/ the .*/, ''));
      });
      const joins = plan.beats.map((_, i) => goalOf(plan, i, names).joins);
      joins.slice(1).forEach((one, i) => expect(one).not.toBe(joins[i]));
    }
    // Not the same few words each time.
    expect(said.size).toBeGreaterThan(18);
  });
  it('says Meanwhile only where the plan has two things going on at once', () => {
    const { plan, names } = heistOf(3);
    const beats = plan.beats.map((one, i) => (i === 2 ? { ...one, hour: plan.beats[1].hour } : one));
    // A longer beat before it does not make it so.
    expect(goalOf({ ...plan, beats: plan.beats.map((one, i) => (i === 1 ? { ...one, target: 500 } : one)) }, 2, names).joins).not.toBe('Meanwhile,');
    expect(goalOf(plan, 2, names).joins).not.toBe('Meanwhile,');
    expect(goalOf({ ...plan, beats }, 2, names).words).toMatch(/^Meanwhile, /);
  });
  it('is of the way in by the air for the bat’s first scene, and of no other', () => {
    const { plan, names } = heistOf(7);
    const i = plan.beats.findIndex(({ who }) => who === 'bat');
    const beats = plan.beats.map((one, k) => (k === i ? { ...one, comesIn: { name: 'glide' } as unknown as Beat['comesIn'] } : one));
    expect(goalOf({ ...plan, beats }, i, names).words).toMatch(/ (?:the|our) bat(?: friend)? will (glide down to a window|drop in at a window|come in by the sky)\.$/);
  });
  it('is of the shot where a scene has one', () => {
    const { plan, names } = heistOf(5);
    const i = plan.beats.findIndex(({ item }) => !item);
    const beats = plan.beats.map((one, k) => (k === i ? { ...one, game: { name: 'shot' } as unknown as Beat['game'] } : one));
    expect(goalOf({ ...plan, beats }, i, names).does).toMatch(/shot|steady paw|takes aim/);
  });
  it('is of the guards where a scene has them, whatever else is done there, and of as many as there are', () => {
    const { plan, names } = heistOf(5);
    const i = plan.beats.findIndex(({ item }) => item && !isGreatPrize(item.kind));
    const guarded = (count: number) => ({ ...plan, beats: plan.beats.map((one, k) => (k === i ? { ...one, game: { name: 'evade', watch: { guards: Array(count).fill({}) } } as unknown as Beat['game'] } : one)) });
    expect(goalOf(guarded(2), i, names).does).toMatch(/ the guards( the slip)?$/);
    expect(goalOf(guarded(1), i, names).does).toMatch(/ the guard( the slip)?$/);
    expect(everyGoal([], [])).toContain('Here our mouse will evade the guards.');
  });
});

describe('pencil lines', () => {
  const walls = [[[0, 0], [1, 0]], [[1, 0], [2, 0]], [[2, 0], [2, 1]], [[5, 5], [6, 5]]] as const;
  it('are one stroke for a wall that goes straight on, and stop at a corner', () => {
    const runs = joined(walls).map(([a, b]) => [a, b].map(([u, v]) => `${u},${v}`).sort().join(' '));
    expect(runs.sort()).toEqual(['0,0 2,0', '2,0 2,1', '5,5 6,5']);
  });
  it('are the same each time, near where the wall is, and run over a little at the corners', () => {
    expect(sketched(walls)).toEqual(sketched(walls));
    const points = pencilled([[0, 0], [6, 0]]).flatMap(({ points: own }) => own);
    for (const [u, v] of points) {
      expect(Math.abs(v)).toBeLessThan(0.12);
      expect(u).toBeGreaterThan(-0.21);
      expect(u).toBeLessThan(6.21);
    }
    expect(points.some(([, v]) => Math.abs(v) > 0.01)).toBe(true);
    // A way ends just where it ends.
    expect(wandering([[0, 0], [3, 0], [3, 2]]).at(-1)).toEqual([3, 2]);
  });
});

describe('the pictures of the table', () => {
  it('are three, and small, with every pawn and paw inside the last', () => {
    const files = readdirSync(PICTURES_AT).sort();
    expect(files).toEqual(['above.webp', 'pieces.webp', 'slant.webp']);
    const bytes = files.reduce((sum, name) => sum + statSync(`${PICTURES_AT}/${name}`).size, 0);
    console.log(`the plan's pictures: ${Math.round(bytes / 1000)} kB`);
    expect(bytes).toBeLessThan(300_000);
    for (const kind of [cells.pawn, cells.paw]) {
      expect(Object.keys(kind).sort()).toEqual([...CREW_NAMES].sort());
      for (const { at: [x, y], size: [wide, high], foot } of Object.values(kind)) {
        expect(x + wide).toBeLessThanOrEqual(cells.wide);
        expect(y + high).toBeLessThanOrEqual(cells.high);
        expect(foot[0] > 0 && foot[0] < wide && foot[1] > 0 && foot[1] < high).toBe(true);
      }
    }
  });
});

describe('the camera over the table', () => {
  it('from straight above has everything to one scale, and aslant has what is further off smaller and nearer the middle', () => {
    const over = project({ at: [0, 0], pitch: PITCH.above, tall: 1 }, 800, 400);
    // By hand: 400 pixels to a metre from straight above, and 1.15 m off.
    expect(over(0.1, 0.2).at.map(Math.round)).toEqual([440, 120]);
    expect(over(0.1, 0.2).metre).toBeCloseTo(400, 6);
    const aslant = project({ at: [0, 0], pitch: PITCH.slant, tall: 1 }, 800, 400);
    expect(aslant(0, 0).at.map(Math.round)).toEqual([400, 200]);
    expect(aslant(0, 0.3).metre).toBeLessThan(aslant(0, -0.3).metre);
    expect(200 - aslant(0, 0.3).at[1]).toBeLessThan(120);
    // What stands up is higher in the picture.
    expect(aslant(0, 0, 0.1).at[1]).toBeLessThan(200);
  });
  it('lays a picture of the table just under what is drawn on it, whichever picture and wherever the camera', () => {
    const size = 1000;
    for (const table of Object.values(PICTURES)) {
      const camera = { at: [0.12, -0.07], pitch: 1.2, tall: 0.6 } as const;
      const m = laid(table, camera, 844, 390, size).slice(9, -1).split(',').map(Number);
      const own = project(table.camera, table.aspect * 390, 390);
      const seen = project(camera, 844, 390);
      for (const [x, y] of [[0, 0], [0.4, 0.3], [-0.45, -0.3], [0.2, -0.1]]) {
        // Where the picture has the place, in the laid out picture's own pixels, and then turned as CSS turns it.
        const [px, py] = own(x, y).at.map((one) => (one * size) / (table.aspect * 390));
        const w = m[3] * px + m[7] * py + m[15];
        const at = [(m[0] * px + m[4] * py + m[12]) / w, (m[1] * px + m[5] * py + m[13]) / w];
        expect(at[0]).toBeCloseTo(seen(x, y).at[0], 2);
        expect(at[1]).toBeCloseTo(seen(x, y).at[1], 2);
      }
    }
  });
});

describe('the telling over the plan', () => {
  /** Runs a plan of `seconds` whose lines take so long to say, as the page does, and gives the lines and when each began. */
  function tell(seconds: number, lines: readonly [number, number], isOffer = false) {
    const telling = createTelling(isOffer);
    const said: { line: number; at: number }[] = [];
    let plan = seconds;
    const shares: number[] = [];
    for (let time = 0; time < plan && time < 60; time += 0.02) {
      shares.push(telling.on(time / plan));
      if (said.at(-1)?.line === telling.line) continue;
      said.push({ line: telling.line, at: time });
      plan = Math.max(plan, telling.least(time, lines[telling.line]));
    }
    return { said, plan, shares };
  }
  it('says each line once and hears it out, however long a narrator takes over it', () => {
    for (const lines of [[1, 1], [2, 4], [5, 3], [6, 9]] as const) for (const isOffer of [false, true]) {
      const { said, plan, shares } = tell(3, lines, isOffer);
      expect(said.map(({ line }) => line), `${lines}`).toEqual([0, 1]);
      expect(said[1].at - said[0].at).toBeGreaterThanOrEqual(lines[0] - 0.05);
      expect(plan - said[1].at).toBeGreaterThanOrEqual(lines[1] - 0.05);
      // What is drawn never goes back.
      expect(shares.every((share, i) => !i || share >= shares[i - 1])).toBe(true);
    }
  });
});

it('the plan has the scenes of one round up its side, and what it is all for: at an offer, the round just done', () => {
  const marks = (states: string) => [...states].map((state, i): Mark => ({ who: 'fox', round: i < 3 ? 1 : i < 6 ? 2 : 3, isPrize: i === 8, isCrown: false, state: ({ d: 'done', n: 'now', x: 'next' } as const)[state as 'd'] ?? 'to come' }));
  const rounds = (states: string) => marksShown(marks(states)).map(({ round }) => round);
  expect(rounds('nx.......')).toEqual([1, 1, 1, 3]);
  expect(rounds('ddnx.....')).toEqual([1, 1, 1, 3]);
  expect(rounds('dddnx....')).toEqual([2, 2, 2, 3]);
  expect(rounds('ddddddddn')).toEqual([3, 3, 3]);
  // Before the first, and blown.
  expect(rounds('x........')).toEqual([1, 1, 1, 3]);
  expect(rounds('dddd.....')).toEqual([2, 2, 2, 3]);
});
