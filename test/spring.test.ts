// Springing a friend from the jail (docs/heist/jail.md): in the first three castles of the campaign that ends round 1, it can be
// done by the player's own movement, and whoever is let out goes home with the rest, whatever becomes of round 2.
import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { bothLevels, buildLand, buildStone, planFor, type Outdoors, type Planned, type Stone } from '../src/castle/createCastle';
import { openDungeon, withDungeonWays, type Dungeon } from '../src/castle/dungeon';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { fitIn, fitting } from '../src/minigames/fit/onPage';
import { propsOf } from '../src/castle/features';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { BARS_AHEAD, HUG_APART } from '../src/crew/storybook/together';
import { metres } from '../src/scale';
import { our, the } from '../src/heist/crewNames';
import { checkPlan } from '../src/heist/checkPlan';
import { atTheBars, comingOut, goesOnFrom, isAtDoor, letOut, REACH } from '../src/heist/friend';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { kindOf } from '../src/heist/beats';
import { sideFrom } from '../src/heist/guide';
import { nameRooms, type NamedRoom } from '../src/heist/places';
import { crewAfter, type Beat, type Plan } from '../src/heist/plan';
import { springs } from '../src/heist/telling/words';
import { crewDeeds, endingHeadline, endingWords, endOf, offerHeld, offerWords } from '../src/heist/rounds';
import { toldOf } from './helpers/told';
import { progressOf } from '../src/heist/scenes/progress';
import { FACE, shotOfTwo } from '../src/heist/scenes/shots';
import { FREED, timelineOf } from '../src/heist/scenes/timeline';
import { doneWords } from '../src/heist/scenes/words';
import { writeAsk } from '../src/heist/writeAsk';
import type { Level } from '../src/player/level';
import { openMeshLevel } from '../src/player/meshLevel';
import type { Point } from '../src/grid/grid';
import { placePlayer, type Player } from '../src/player/movement';
import { onRing } from '../src/minigames/snatch/lay';
import { RING } from '../src/minigames/snatch/measures';
import { snatching } from '../src/minigames/snatch/onPage';
import { fitter, FITTERS, TICK } from './helpers/fitters';
import { snatcher, SNATCHERS } from './helpers/snatchers';
import { walkTo, type Waypoint } from './helpers/walkRoutes';

const FIRST_THREE = CASTLES.slice(0, 3);

it('is asked of the first three castles, each of a friend who has not come yet, and of no other', () => {
  expect(FIRST_THREE.map(({ recipe }) => recipe.frees)).toEqual(['mouse', 'bat', 'dachshund']);
  for (const { frees, recipe } of CASTLES) expect(recipe.frees).toBe(frees);
});

describe('the ask', () => {
  it('ends round 1 in the jail, which must be there, and has the friend play the first of round 2 if there is another', () => {
    for (const { recipe } of FIRST_THREE) {
      const frees = recipe.frees!;
      for (let seed = 1; seed <= 40; seed++) {
        const beats = writeAsk(seed, { crew: recipe.pathsToTopRoom, rounds: 2, loot: 'everyRound', frees }).stops.filter(({ wayIn }) => !wayIn);
        const first = beats.filter(({ round }) => round === 1);
        expect(first.map(({ purpose }) => purpose).indexOf('dungeon'), `${seed}`).toBe(first.length - 1);
        expect(first.at(-1)).toMatchObject({ purpose: 'dungeon', rank: 'must' });
        // Let out by one who has a way of their own with a cell, where there is one.
        expect(first.at(-1)!.who).toBe({ mouse: 'fox', bat: 'mouse', dachshund: 'bat', fox: undefined }[frees]);
        const second = beats.filter(({ round }) => round === 2);
        expect(second.map(({ playedBy }) => playedBy)).toEqual(second.map((_, i) => (i === 0 && second.length > 1 ? frees : undefined)));
      }
    }
  });
  it('is as it always was where nobody is to be sprung', () => {
    for (let seed = 1; seed <= 40; seed++) for (const crew of [1, 2, 3, 4]) {
      const { stops } = writeAsk(seed, { crew, rounds: 3 });
      expect(stops.some(({ purpose, playedBy }) => purpose === 'dungeon' || playedBy)).toBe(false);
    }
  });
});

// 240 seeds were tried when it was made, 80 of each, and all of them could be won.
describe.each([[0, 1], [1, 2], [1, 11], [1, 24], [2, 1], [2, 9], [2, 32]] as const)('campaign castle %i, seed %i', (which, seed) => {
  const { frees, recipe: wish } = FIRST_THREE[which];
  const recipe = settle(wish, seed);
  let planned: Planned;
  let stone: Stone;
  let land: Outdoors;
  let level: Level;
  let dungeon: Dungeon;
  let graph: NavGraph;
  let plan: Plan;
  let beat: Beat;
  beforeAll(() => { planned = planFor(recipe, seed, true); });
  beforeAll(() => { stone = buildStone(recipe, seed, planned); });
  beforeAll(() => { land = buildLand(recipe, seed, planned); });
  beforeAll(() => {
    const { places } = stone.dressed.dungeon!;
    dungeon = openDungeon(places)!;
    level = withDungeonWays(bothLevels(openMeshLevel(stone.level), openMeshLevel(land.level)), places, dungeon);
    graph = buildNavGraph(stone.dressed.storeys);
    while (!clearJoins(graph, level)(1000));
  });
  beforeAll(() => {
    plan = planFromAnswer(stone.dressed, graph, level)!.plan;
    beat = plan.beats.find(({ friend }) => friend)!;
  });

  it('has a plan that can be carried out, whose first round ends with the friend out', () => {
    expect(checkPlan(plan, stone.dressed, graph, level)).toEqual([]);
    expect(plan.friend).toBe(frees);
    expect(plan.crew).not.toContain(frees);
    expect(plan.beats.filter(({ round }) => round === 1).at(-1)).toBe(beat);
    expect(plan.beats.some(({ round }) => round === 2)).toBe(true);
    expect(beat.words).toContain(the(frees!));
  });

  it('is opened by whoever comes in their own way: Fox has the keys off the gaoler’s hook, Mouse the lock, and Bat both on the wing', () => {
    // In seed 32 two cells are all there is of the jail, and the air is too little for him: he has the keys as Fox does.
    expect([beat.who, beat.friend!.by]).toEqual([['fox', 'paw'], ['mouse', 'lock'], ['bat', seed === 32 ? 'keys' : 'snatch']][which]);
  });

  it('has nothing standing in the ways into its jail and across it', () => {
    const { storeys } = stone.dressed;
    const jail = storeys.plan.rooms.find(({ id }) => id === beat.where.room)!;
    const lanes = storeys.plan.openings.filter(({ floor }) => floor === jail.floor).flatMap(({ between, edge: [[ax, ay], [bx, by]] }) =>
      between.filter((cell) => jail.cells.includes(cell)).map((cell) => [storeys.cells.get(cell)!.centre, [(ax + bx) / 2, (ay + by) / 2]] as const));
    expect(lanes.length).toBeGreaterThan(0);
    for (const { props: { models, pieces } } of propsOf(stone.dressed)) for (const { room, model, block, at: [x, y], facing } of pieces) {
      // The cells' own bars are beyond the lanes, and what hangs on a wall is not on the floor.
      if (room !== jail.id || !block || block.to - block.from < 0.1) continue;
      const [ox, oy] = [Math.cos(facing), Math.sin(facing)];
      for (const [[fx, fy], [tx, ty]] of lanes) for (let k = 0; k <= 10; k++) {
        const [dx, dy] = [fx + ((tx - fx) * k) / 10 - x, fy + ((ty - fy) * k) / 10 - y];
        const [out, along] = [dx * ox + dy * oy, Math.abs(-dx * oy + dy * ox)];
        const away = Math.hypot(Math.max(0, block.from - out, out - block.to), Math.max(0, along - block.width / 2));
        expect(away, `the ${models[model].kind.toLowerCase()}`).toBeGreaterThan(0.18);
      }
    }
  });

  it('has a way round each outside stair that stands in a court', () => {
    const { plan: own, cells } = stone.dressed.storeys;
    const all = buildNavGraph(stone.dressed.storeys);
    for (const cell of own.walkways.filter(({ kind }) => kind === 'outsideStair').flatMap(({ sides }) => sides.map((side) => side.cell))) {
      if (!all.cell.includes(cell)) continue;
      const [x, y] = cells.get(cell)!.centre;
      const round = all.x.flatMap((ox, id) => (all.kind[id] === 'round' && Math.hypot(ox - x, all.y[id] - y) < 1.4 ? [id] : []));
      expect(round.length, cell).toBeGreaterThanOrEqual(3);
      expect(round.some((id) => all.next[id].some((one) => all.kind[one] === 'way')), cell).toBe(true);
    }
  });

  it('is won by the player’s own movement: to the keys, then to the door, and not before, nor by themselves', () => {
    dungeon.reset();
    const { friend, route } = beat;
    /** Presses whatever there is to press. */
    const presses = () => true;
    const at = (id: number): Waypoint => ({ at: [graph.x[id], graph.y[id]], height: NaN, name: `place ${id}` });
    const spot = ({ x, z, yaw }: { x: number; z: number; yaw: number }, out: number): Waypoint => ({ at: [x - Math.sin(yaw) * out, -(z - Math.cos(yaw) * out)], height: NaN, name: 'in the jail' });
    const goes = (from: Player, to: Waypoint[]) => walkTo(level, from, to).player;
    const path = route.path.filter((id) => graph.room[id] === beat.where.room || id === route.path.at(-1));
    let player = goes(placePlayer(graph.x[path[0]], graph.height[path[0]] + 0.05, -graph.y[path[0]], 0), path.map(at));
    const { door } = dungeon.cells[friend!.cell];
    // At the door with no keys, nothing happens.
    player = goes(player, wayOver(level, player, spot(door, 0.4).at));
    expect(letOut(dungeon, friend!, player, 5, presses)).toBe(dungeon.keys.isTaken && door.share >= 1);
    dungeon.reset();
    if (friend!.by === 'lock') {
      // Mouse needs no keys: at the door the lock begins, and filled, it swings that very door open.
      expect(beat.who).toBe('mouse');
      expect(isAtDoor(dungeon, friend!, player)).toBe(true);
      const own = fitIn({ dressed: stone.dressed, dungeon, level }, friend!.game!.round, friend!.game!.seed, dungeon.cells[friend!.cell].room)!;
      const picking = fitting(own.locked, own.puzzle, level);
      expect(dungeon.cells.map(({ door: one }) => one.share)).toEqual(dungeon.cells.map(() => 0));
      const picks = fitter(FITTERS.middling);
      for (let t = 0; t < 200 && !picking.result; t += TICK) picking.tick(TICK, picking.run.homes < picking.run.pieces.length ? picks(picking.run) : NOTHING_ASKED);
      expect(dungeon.cells.map(({ door: one }) => one.share)).toEqual(dungeon.cells.map((_, k) => (k === friend!.cell ? 1 : 0)));
      expect(dungeon.keys.isTaken).toBe(false);
      player = placePlayer(picking.ends.x, picking.ends.y + 0.02, picking.ends.z, picking.ends.yaw);
      picking.dispose();
      player = goes(player, wayOver(level, player, spot(door, 0.4).at));
    } else if (friend!.by === 'snatch') {
      // Bat takes them on the wing: from where he stands in the jail, twice down and once back up, and never through stone.
      expect(beat.who).toBe('bat');
      // His ring is in free air all round, and from each light the way on is straight at what he is after.
      const own = friend!.ring!;
      for (let k = 0; k < 24; k++) { const { x, y, z } = onRing(own, (k * Math.PI) / 12); expect(level.nearest(x, z, y - 0.1, y + 0.1, RING.airs[2] - 0.01), `the ring at ${k}`).toBeUndefined(); }
      for (const { at: to, leaves } of [own.keys, own.lock]) {
        const from = onRing(own, leaves);
        const [dx, dz] = [to.x - from.x, to.z - from.z];
        expect((-Math.sin(leaves) * dx + Math.cos(leaves) * dz) * own.way / Math.hypot(dx, dz)).toBeCloseTo(1, 6);
      }
      const flying = snatching(own, dungeon, our(friend!.who));
      flying.joins!(player);
      const presses = snatcher(SNATCHERS.middling, seed);
      for (let t = 0; t < 120 && !flying.result; t += TICK) {
        flying.tick(TICK, presses(flying.run));
        const { at, part } = flying.run;
        if (part !== 'up' && part !== 'lands' && part !== 'waits') expect(level.nearest(at.x, at.z, at.y - 0.05, at.y + 0.05, metres(0.16)), `${part} at ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`).toBeUndefined();
      }
      expect(dungeon.keys.isTaken).toBe(true);
      expect(dungeon.cells.map(({ door: one }) => one.share)).toEqual(dungeon.cells.map((_, k) => (k === friend!.cell ? 1 : 0)));
      player = placePlayer(flying.ends.x, flying.ends.y + 0.02, flying.ends.z, flying.ends.yaw);
      flying.dispose();
      expect(door.share).toBe(1);
      player = goes(player, wayOver(level, player, spot(door, 0.4).at));
    } else {
      // Up to the keys, and back to the door, over whatever floor of the jail is open.
      // From as near as a corner lets anybody stand, which is within reach of them.
      const near = [0.32, 0.42].flatMap((far) => { try { return [wayOver(level, player, spot(dungeon.keys, far).at)]; } catch { return []; } })[0];
      expect(near, 'a way to the keys').toBeDefined();
      player = goes(player, near);
      expect(Math.hypot(player.x - dungeon.keys.x, player.z - dungeon.keys.z)).toBeLessThan(REACH.keys);
      // In reach nothing goes by itself: it is taken at a press.
      expect(letOut(dungeon, friend!, player, 0.02, () => false)).toBe(false);
      expect(dungeon.keys.isTaken).toBe(false);
      expect(letOut(dungeon, friend!, player, 0.02, (what) => what === 'keys')).toBe(false);
      expect(dungeon.keys.isTaken).toBe(true);
      player = goes(player, wayOver(level, player, spot(door, 0.4).at));
      expect(letOut(dungeon, friend!, player, 5, () => false)).toBe(false);
      let took = 0;
      while (!letOut(dungeon, friend!, player, 0.05, presses) && took < 5) took += 0.05;
      expect(took).toBeLessThan(2);
    }

    // And whoever is let out can walk from behind the bars to where they go on from, and back out of the jail.
    const { from, to, stands } = comingOut(dungeon, friend!, level);
    expect(from).toEqual(atTheBars(dungeon, friend!.cell, level));
    // Their paws are on the bars, and the two are as far apart as a hug is made for.
    expect(Math.hypot(from.x - door.x, from.z - door.z)).toBeCloseTo(metres(BARS_AHEAD), 6);
    expect(Math.hypot(to.x - stands.x, to.z - stands.z)).toBeCloseTo(metres(HUG_APART), 6);
    const flat = ({ x, z }: { x: number; z: number }): Waypoint => ({ at: [x, -z], height: NaN, name: 'out' });
    const out = goes(placePlayer(from.x, from.y + 0.05, from.z, from.yaw), [flat(to), flat(stands)]);
    expect(() => goes(goes(out, wayOver(level, out, at(friend!.node).at)), [...path].reverse().map(at))).not.toThrow();
    // They go on from a few steps on their way, out of the cell's sight and with their back to it: by the door, the camera would be behind its bars.
    const back = [...beat.route.path].reverse().map((id) => { const [x, y] = at(id).at; return { x, z: -y }; });
    const on = goesOnFrom(to, back, level)!;
    expect(on).toBeDefined();
    const far = (one: { x: number; z: number }) => Math.hypot(one.x - door.x, one.z - door.z);
    expect(far(on)).toBeGreaterThan(metres(1.5));
    expect(far({ x: on.x - Math.sin(on.yaw) * 0.3, z: on.z - Math.cos(on.yaw) * 0.3 })).toBeGreaterThan(far(on));
    const free = placePlayer(to.x, to.y + 0.05, to.z, to.yaw);
    expect(() => goes(free, wayOver(level, free, [on.x, -on.z]))).not.toThrow();
    // Not through a wall that is before the first place, nor onto a thing that stands there.
    expect(goesOnFrom(to, [{ x: to.x + 9, z: to.z }], { ...level, surfaceBelow: () => to.y, nearest: () => undefined, cast: () => ({}) as never })).toBeUndefined();
    expect(goesOnFrom(to, back, { ...level, nearest: () => ({}) as never })).toBeUndefined();
  });

  it('is seen, both of them at once, by a camera with stone behind it and not before it', () => {
    dungeon.cells[beat.friend!.cell].door.open(1);
    const { from, to, stands, side } = comingOut(dungeon, beat.friend!, level);
    const shot = shotOfTwo(level, { who: beat.who, at: stands, facing: stands.yaw }, { who: beat.friend!.who, at: to, facing: to.yaw }, side, from);
    for (const share of [0, 0.5, 1]) {
      const { x, y, z } = shot(share);
      // Not from in the cell, between its bars.
      expect((x - from.x) * (stands.x - to.x) + (z - from.z) * (stands.z - to.z)).toBeGreaterThan(0);
      for (const one of [{ ...to, high: FACE[beat.friend!.who] }, { ...stands, high: FACE[beat.who] }]) {
        const [dx, dy, dz] = [one.x - x, one.y + one.high - y, one.z - z];
        const far = Math.hypot(dx, dy, dz);
        expect(far).toBeGreaterThan(0.4);
        expect(level.cast!(x, y, z, dx / far, dy / far, dz / far, far - 0.06)?.distance).toBeUndefined();
      }
    }
    dungeon.reset();
  });

  it('takes everybody home once the friend is out, whatever comes after', () => {
    const at = plan.beats.indexOf(beat);
    for (let done = at + 1; done <= plan.beats.length; done++) {
      for (const kind of ['left early', 'prize', 'blown'] as const) {
        const { escapes } = endOf(plan, done, [], kind, 2, kind === 'blown' && done > at + 1 ? done - 1 : undefined);
        expect(escapes.map(({ who }) => who)).toEqual([...plan.crew, frees]);
      }
    }
    // Blown before that, or on the way to it, they are not.
    for (let done = 0; done <= at + 1; done++) expect(endOf(plan, done, [], 'blown', 1, done - 1).escapes.map(({ who }) => who)).toEqual(plan.crew);
  });

  it('puts their pawn on the plan as they join, and not before', () => {
    const at = plan.beats.indexOf(beat);
    const pawns = (done: number) => progressOf(plan, done, graph, () => ({ x: 0, y: 0, z: 0 }), { left: -9, right: 9, low: -9, top: 9 });
    expect(pawns(at).pawns.map(({ who }) => who)).not.toContain(frees);
    expect(pawns(at).sprung).toBeUndefined();
    expect(pawns(at + 1).pawns.map(({ who }) => who)).toContain(frees);
    expect(pawns(at + 1).sprung).toBe(frees);
  });

  it('is told by Fox', () => {
    const names = nameRooms(stone.dressed);
    const name = the(frees!).slice(4);
    expect(toldOf(plan, plan.beats.indexOf(beat), names, graph).words).toMatch(new RegExp(`to the ${stone.dressed.plan.dungeon!.isOwnRoom ? 'nursery.*on a chair by her door, fast' : 'dungeon'}.*asleep.*, and out comes (?:the|our) ${name}(?: friend)?\\.$`));
    expect(doneWords(plan, plan.beats.indexOf(beat), names)).toBe(`Our ${name} is with us.`);
  });
});

/** The shortest way over the open floor to within a step of a place, by places 10 cm apart that a player fits on, with a little to spare. */
function wayOver(level: Level, { x, y, z }: Player, [toX, toY]: Point): Waypoint[] {
  const [step, body] = [0.05, 0.14];
  const key = (i: number, j: number) => `${i} ${j}`;
  const before = new Map<string, string | null>([[key(0, 0), null]]);
  for (const [at] of before) {
    const [i, j] = at.split(' ').map(Number);
    const [px, pz] = [x + i * step, z + j * step];
    if (Math.hypot(px - toX, -pz - toY) < 0.12) {
      const way: Waypoint[] = [];
      for (let one: string | null = at; one !== null; one = before.get(one)!) {
        const [a, b] = one.split(' ').map(Number);
        way.unshift({ at: [x + a * step, -(z + b * step)], height: NaN, name: 'over the floor' });
      }
      return way.slice(1);
    }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [ni, nj] = [i + di, j + dj];
      const [nx, nz] = [x + ni * step, z + nj * step];
      if (before.has(key(ni, nj)) || Math.hypot(nx - x, nz - z) > 12) continue;
      if (level.surfaceBelow(nx, nz, y + 0.1, y - 0.1) === undefined || level.nearest(nx, nz, y + 0.1, y + 0.85, body)) continue;
      before.set(key(ni, nj), at);
    }
  }
  throw new Error(`no floor leads from ${x.toFixed(2)}, ${(-z).toFixed(2)} to ${toX.toFixed(2)}, ${toY.toFixed(2)}`);
}

describe('the words of it', () => {
  it('say which door the keys are for, as the player stands', () => {
    const friend = { who: 'bat', cell: 1, by: 'keys', node: 0 } as const;
    const act = (door?: string) => kindOf('spring').act({} as NamedRoom, undefined, friend, door);
    expect(act()).toBe('the keys first, and then the bat’s door');
    expect(act(sideFrom({ x: 0, y: 0, facing: 0 }, { x: -3, y: 0 }))).toBe('we have the keys. Now the bat’s door, on the left');
    expect(act(sideFrom({ x: 0, y: 0, facing: 0 }, { x: 0, y: -3 }))).toBe('we have the keys. Now the bat’s door, behind us');
    expect(kindOf('spring').act({} as NamedRoom, undefined, { ...friend, who: 'mouse', by: 'paw' }, 'on the left')).toBe('we have the keys. Now the mouse’s door, the one with paws at the bars');
  });
  const beats = [{ kind: 'walk', who: 'fox', round: 1, where: { room: 'a' } }, { kind: 'spring', who: 'fox', round: 1, where: { room: 'jail' }, friend: { who: 'mouse', cell: 0, by: 'keys', node: 1 } }, { kind: 'pick up', who: 'mouse', round: 2, where: { room: 'b' }, item: { kind: 'Crown' } }] as unknown as Beat[];
  const plan = { crew: ['fox'], friend: 'mouse', beats } as unknown as Plan;
  it('begin with the friend, at the offer and at the end', () => {
    expect(offerWords([], ['Crown'], 40, 'mouse')).toBe('We leave now with our mouse, or we go deeper for the crown. 40 seconds, and more with each scene.');
    expect(offerWords(['Silver ewer'], [], 40, 'bat')).toBe('We leave now with our bat, and the swan-necked jug, or we go deeper. 40 seconds, and more with each scene.');
    expect([offerHeld([], 'dachshund'), offerHeld(['Silver ewer'], 'dachshund')]).toEqual(['We keep our dog', 'We keep our dog and the swan-necked jug']);
    expect(endingHeadline([], false, 1, 2, 'mouse')).toBe('Out after round 1 of 2, with our mouse.');
    expect(endingWords(['Silver ewer'], ['Crown'], false, 1, 2, 'mouse')).toBe('Out after round 1 of 2, away with our mouse, and the swan-necked jug. Left further in: the crown.');
  });
  it('say what each did, and who is still in the dungeon', () => {
    expect(crewDeeds(plan, 3, ['Crown'])).toEqual(['Old fox let our mouse out of the dungeon.', 'Our mouse came out of the dungeon, and took the crown.']);
    expect(crewDeeds(plan, 2, [], 1)).toEqual(['Old fox went on ahead.', 'Our mouse is still in the dungeon.']);
  });
  it('say it of her own room, where she is shut in that', () => {
    const own = { ...plan, beats: beats.map((beat) => (beat.friend ? { ...beat, friend: { ...beat.friend, roomOf: 'mouse' } } : beat)) } as unknown as Plan;
    expect(crewDeeds(own, 3, ['Crown'])).toEqual(['Old fox let our mouse out of her room.', 'Our mouse came out of her room, and took the crown.']);
    expect(crewDeeds(own, 2, [], 1)).toEqual(['Old fox went on ahead.', 'Our mouse is still in her room.']);
    expect(springs('fox', 'mouse', 'paw', 'mouse')).toEqual(['There’s a guard on a chair by her door, fast asleep, with the keys on his hook.', 'Off they come, without a clink, and out comes {mouse}.']);
    expect(kindOf('spring').act({} as NamedRoom, undefined, { who: 'mouse', cell: 0, by: 'paw', node: 0, roomOf: 'mouse' }, 'on the left')).toBe('we have the keys. Now the mouse’s door, the one with paws at the hatch');
  });
  it('count them as one of the crew from the beat that lets them out', () => {
    expect([0, 1, 2, 3].map((done) => crewAfter(plan, done).length)).toEqual([1, 1, 2, 2]);
    expect(crewAfter(plan, 2, 1)).toEqual(['fox']);
  });
  it('have time to be said', () => {
    expect(timelineOf({ hasThing: false, hasFriend: true, isLate: false }).pieces[0]).toMatchObject({ part: 'closing', seconds: FREED });
  });
});
