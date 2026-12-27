// What is shown between two scenes of a heist, and at its end (src/heist/scenes/): when each part is, what is on the plan,
// what is said, and that no camera goes through the stone of a real castle.
import { beforeAll, describe, expect, it } from 'vitest';
import { blueprintOf } from '../src/castle/blueprint';
import { buildLand, buildStone, openCastle, packLand, packStone, planFor, type OpenCastle } from '../src/castle/createCastle';
import { CREW_NAMES } from '../src/heist/ask';
import type { NamedRoom } from '../src/heist/places';
import type { Beat, Plan } from '../src/heist/plan';
import { findEscapes, lookAt, type Escapes, type Outside } from '../src/heist/scenes/escapes';
import { outsideOf } from '../src/heist/scenes/outside';
import { onSheet, partOf, progressOf } from '../src/heist/scenes/progress';
import { clearTo, closingShot, openingShot, roundOf, viewOf } from '../src/heist/scenes/shots';
import { timelineOf } from '../src/heist/scenes/timeline';
import { doneWords, homeWords, nextWords } from '../src/heist/scenes/words';
import type { Level } from '../src/player/level';
import { createFollowCamera } from '../src/player/followCamera';
import { placePlayer } from '../src/player/movement';
import { createWalk, type View } from '../src/player/walk';
import { atOnce, findFoothold } from '../src/tavern/foothold';
import { isRoom } from '../src/castle/storeys';
import { USUAL_RECIPE } from './helpers/usualRecipe';

describe('when each part of a change is', () => {
  it('takes 7 to 10 seconds, as Ed was told, and is quicker when late but still a breath', () => {
    const [taken, walked, late] = [{ hasThing: true, isLate: false }, { hasThing: false, isLate: false }, { hasThing: true, isLate: true }].map(timelineOf);
    // By hand: 2.9 + 3.1 + 0.9 + 0.55 + 2.4.
    expect(taken.total).toBeCloseTo(9.85, 6);
    expect(walked.total).toBeCloseTo(8.75, 6);
    expect(late.total).toBeGreaterThan(7);
    expect(late.total).toBeLessThan(walked.total);
    expect(taken.pieces.map(({ part }) => part)).toEqual(['closing', 'plan', 'down', 'above', 'opening']);
    expect(taken.at(3)).toMatchObject({ part: 'plan', index: 1 });
    expect(taken.at(9.9)).toBeUndefined();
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
  it('is what is ours, then who is next and what for', () => {
    expect(doneWords(PLAN, 0, names)).toBe('The book is yours.');
    expect(doneWords(PLAN, 1, names)).toMatch(/guard room, as planned\.$/);
    expect(nextWords(PLAN, 2, undefined, names)).toMatch(/^Now the bat: to the .*guard room, for the crown\.$/);
  });
  it('at the end is never of more than was carried out', () => {
    expect([homeWords('left', 1), homeWords('left', 0), homeWords('blown', 0)]).toEqual(['Enough for one night. Home.', 'Not a night for it. Home.', 'Home. Quietly.']);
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
        // The dachshund begins under the ground.
        if (who !== 'dachshund' || time > 1.5) expect(sees(outside.level, view, { x: body.x, y: body.y + 0.42, z: body.z }), said).toBe(true);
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
    expect(far(ends(bat))).toBeGreaterThan(8);
    expect(ends(bat)[0].y).toBeGreaterThan(5);
    expect(far(ends(mouse))).toBeGreaterThan(3);
    expect(ends(dachshund)[1].y - ends(dachshund)[0].y).toBeGreaterThan(0.4);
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

  it('no shot of a scene’s end or beginning goes through stone, in any room, whoever it is of', () => {
    const { level } = castle;
    let count = 0;
    const near: number[] = [];
    // One room in three, for there are hundreds.
    for (const room of castle.plan.rooms.filter((one, i) => i % 3 === 0 && one.kind !== 'stairTower')) {
      const [x, y] = castle.dressed.storeys.cells.get(room.cells[0])!.centre;
      const floor = level.surfaceBelow(x, -y, (room.floor - 1) * 2 + 0.6, (room.floor - 1) * 2 - 0.6);
      if (floor === undefined || level.nearest(x, -y, floor + 0.2, floor + 0.9, 0.2)) continue;
      for (const yaw of count % 8 < 4 ? [0.3, 3.5] : [1.9, 5.1]) {
      const who = CREW_NAMES[count++ % 4];
      const player = { ...placePlayer(x, floor, -y, yaw), standing: true };
      const own = createFollowCamera(level).follow(createWalk(level, player).view(), 0);
      const subject = { who, at: player, facing: player.yaw };
      const [closing, opening] = [closingShot(level, own, subject), openingShot(level, subject, own)];
      for (let share = 0; share <= 1.0001; share += 0.1) {
        for (const [name, shot] of [['closing', closing], ['opening', opening]] as const) expect(isInAir(level, shot(share)), `${name} on the ${who} in ${room.id} at ${share.toFixed(2)}`).toBe(true);
      }
      // The end of the closing shot is of a face, and not from inside it: a head is no more than 0.2 across.
      near.push(Math.hypot(closing(1).x - x, closing(1).y - floor - 0.55, closing(1).z + y));
      // It hands over exactly where the page's own camera is.
      const last = opening(1);
      for (const key of ['x', 'y', 'z', 'pitch'] as const) expect(last[key]).toBeCloseTo(own[key], 5);
      expect(Math.cos(last.yaw - own.yaw)).toBeCloseTo(1, 6);
      }
    }
    expect(count).toBeGreaterThan(15);
    expect(Math.min(...near), 'the nearest').toBeGreaterThan(0.27);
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
