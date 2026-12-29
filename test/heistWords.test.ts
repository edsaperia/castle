// The words of the way, as playtesters stumbled on them (docs/heist/told.md): each held to what the castle itself
// has there, its steps, its walls and its furniture, and not to the code that says it.
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { castleSolids } from '../src/castle/createCastle';
import { type DressedCastle } from '../src/castle/dressCastle';
import { propsOf } from '../src/castle/features';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { routeTo } from '../src/heist/route';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { bearing, bendTo, canSee, comingIn, exitsOf, guideOn, lineFor, linesAlong, segmentsOf, sideOfEdgeOn, wayOut, yawAlong, type Exit, type Guide, type Guiding, type Segment } from '../src/heist/guide';
import { floorName, marksOf, nameRooms, whereIs } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { stepOf } from '../src/heist/spoken';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { dressedInHooks } from './helpers/castleInHooks';

/** How many ways out of all these castles were told by a thing beside them. */
let thingsTold = 0;
let turnedAbout = 0;
let onTheWay = 0;
let onwards = 0;
let begunOnStairs = 0;
afterAll(() => expect(begunOnStairs, "begun on stairs").toBeGreaterThan(0));
afterAll(() => expect(onwards, "onwards").toBeGreaterThan(0));
let farther = 0;
afterAll(() => expect(farther, "farther").toBeGreaterThan(0));
afterAll(() => expect(onTheWay, "onTheWay").toBeGreaterThan(0));
afterAll(() => expect(turnedAbout, "turnedAbout").toBeGreaterThan(3));
afterAll(() => expect(thingsTold, "thingsTold").toBeGreaterThan(0));

const TURNS = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);

describe.each([5, 103, 104, 108])('the words of the ways of castle %i', (seed) => {
  let [dressed, graph, level, plan, guide] = [] as unknown as [DressedCastle, NavGraph, Level, Plan, Guide];
  // A step in each hook.
  dressedInHooks(settle({}, seed), seed, true, (own) => { dressed = own; });
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); });
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); }, 60_000);
  beforeAll(() => {
    plan = planFromAnswer(dressed, graph, level)!.plan;
    guide = { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed, plan.signs) };
  }, 60_000);

  /** Every spiral stair on the beats' ways that is climbed or gone down: its place in the way, and where it is entered. */
  const spirals = () => plan.beats.flatMap(({ route }) => {
    const segments = segmentsOf(graph, route);
    return segments.flatMap((segment, at) => (segment.room.startsWith('stairTower') && segment.out !== segment.floor && at > 0 && at < segments.length - 1 && segments[at - 1].door ? [{ segments, segment, at, door: segments[at - 1].door!, route }] : []));
  });
  const lineOn = (segments: readonly Segment[], at: number, spot: { x: number; y: number }, yaw: number, height: number) =>
    lineFor(guide, { segments, at, from: { ...spot, facing: yaw }, isWrong: false, still: 0, visits: {} }, { room: segments[at].room, floor: Math.floor(height / 2 + 0.2) + 1, ...spot, yaw, height }, 'look').words;

  it('never say “straight ahead” of a way out in a side wall that is seen edge-on, but on which side it is', () => {
    let tried = 0;
    for (const { route } of plan.beats) for (const segment of segmentsOf(graph, route)) {
      if (!segment.door || segment.by || segment.within) continue;
      const own = dressed.storeys.plan.openings.filter(({ floor }) => floor === segment.out).map(({ edge: [[x1, y1], [x2, y2]] }) => ({ x: (x1 + x2) / 2, y: (y1 + y2) / 2, along: Math.atan2(y2 - y1, x2 - x1) })).find(({ x, y }) => Math.hypot(x - segment.door!.x, y - segment.door!.y) < 0.05);
      const next = exitsOf(dressed.storeys, segment.room, segment.out, graph).find(({ x, y }) => Math.hypot(x - segment.door!.x, y - segment.door!.y) < 0.05);
      if (!own || !next) continue;
      for (const [way, off] of [[0, 0.2], [0, -0.2], [Math.PI, 0.2], [Math.PI, -0.2]]) {
        const from = own.along + way + off;
        const spot = { x: own.x - Math.cos(from) * 2, y: own.y - Math.sin(from) * 2 };
        const here = dressed.storeys.under(spot.x, (segment.out - 1) * 2 + 0.1, -spot.y);
        if (typeof here !== 'object' || here.id !== segment.room || !canSee(dressed.storeys, segment.room, segment.out, spot, next)) continue;
        const { words } = wayOut(guide, { room: segment.room, floor: segment.out }, { ...spot, facing: yawAlong(own.x - spot.x, own.y - spot.y) }, next.to, segment.door);
        expect(words).not.toMatch(/straight ahead/);
        // One told by what it is, or by what is beside it, has no side.
        if (!/on the (left|right)/.test(words)) continue;
        tried++;
        // Off to the left of its wall as they look along it, they have it on the right.
        expect(words, `${segment.room} ${off}`).toMatch(off > 0 ? /on the left/ : /on the right/);
      }
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('say where a spiral stair’s steps begin, as the player stands, and which way they wind', () => {
    const all = spirals();
    expect(all.length).toBeGreaterThan(1);
    for (const { segments, segment, at, door } of all) {
      const [x, y] = dressed.storeys.cells.get(dressed.storeys.plan.rooms.find(({ id }) => id === segment.room)!.cells[0])!.centre;
      const isUp = segment.out > segment.floor;
      const ground = (segment.floor - 1) * 2;
      const start = Math.atan2(door.y - y, door.x - x);
      /** The height of the steps so far round from the door, over the landing's: the castle's own stone. */
      const stepAt = (round: number) => level.surfaceBelow(x + 0.75 * Math.cos(start + round), -(y + 0.75 * Math.sin(start + round)), ground + (isUp ? 1.2 : 0.15), ground - 1.5)! - ground;
      // Just inside the door.
      const spot = { x: x + (door.x - x) * 0.85, y: y + (door.y - y) * 0.85 };
      // Which way round from the door the steps go the way the player wants to: anticlockwise is a larger angle in plan.
      const isWanted = (height: number) => (isUp ? height > 0.1 : height < -0.1);
      const round = isWanted(stepAt(Math.PI / 4)) ? 1 : -1;
      expect(isWanted(stepAt((round * Math.PI) / 4)), `${segment.room}: ${stepAt(Math.PI / 4)}, ${stepAt(-Math.PI / 4)}`).toBe(true);
      const first = { x: x + 0.75 * Math.cos(start + (round * Math.PI) / 4), y: y + 0.75 * Math.sin(start + (round * Math.PI) / 4) };
      for (const turn of TURNS) {
        const words = lineOn(segments, at, spot, turn, ground);
        const [, begin, way, winds] = words.match(/ The steps begin (straight ahead|(?:ahead )?on the left|(?:ahead )?on the right|behind us), and wind (up|down) to the (left|right)\.$/) ?? [];
        expect(way, words).toBe(isUp ? 'up' : 'down');
        // Walked anticlockwise, seen from above, one goes round to the left.
        expect(winds, words).toBe(round > 0 ? 'left' : 'right');
        const off = bearing(spot, turn, first);
        if (begin === 'straight ahead') expect(Math.abs(off), words).toBeLessThan(0.8);
        else if (begin === 'behind us') expect(Math.abs(off), words).toBeGreaterThan(2.2);
        else expect(Math.sign(off), words).toBe(/left$/.test(begin) ? 1 : -1);
      }
    }
  });

  it('say on its steps which way to keep going, and on which side its door will be', () => {
    for (const { segments, segment, at, route } of spirals()) {
      const isUp = segment.out > segment.floor;
      const ground = (segment.floor - 1) * 2;
      const sign = isUp ? 1 : -1;
      expect(lineOn(segments, at, { x: 0, y: 0 }, 0, ground + sign * 0.6)).toMatch(new RegExp(`^On ${isUp ? 'up' : 'down'}, round to the ${isUp ? 'left' : 'right'}: `));
      const words = lineOn(segments, at, { x: 0, y: 0 }, 0, (segment.out - 1) * 2 - sign * 0.7);
      const [, side] = words.match(/^The next landing is ours, on the .* floor, by the door on the (left|right) as we come to it\.$/) ?? [];
      // As the way itself is walked: the last of the stair's places before the door it leaves by, and that door.
      const own = route.path.map((id, k) => ({ id, k })).filter(({ id }) => graph.room[id] === segment.room);
      const [before, last] = own.slice(-2).map(({ id }) => ({ x: graph.x[id], y: graph.y[id] }));
      const out = route.path[own.at(-1)!.k + 1];
      const off = bearing(last, yawAlong(last.x - before.x, last.y - before.y), { x: graph.x[out], y: graph.y[out] });
      expect(side, words).toBe(off > 0 ? 'left' : 'right');
    }
  });

  /** Each way through a room of the beats' ways that has a choice: in by one of its ways out, and out by another. */
  const choices = () => [...new Set(plan.beats.flatMap(({ route }) => segmentsOf(graph, route).map(({ room, out }) => `${out} ${room}`)))].flatMap((key) => {
    const [floor, room] = [Number(key.split(' ')[0]), key.slice(key.indexOf(' ') + 1)];
    const exits = exitsOf(dressed.storeys, room, floor, graph);
    return exits.length < 2 ? [] : exits.slice(0, 5).map((entry) => ({ room, floor, exits, entry, from: comingIn(guide, room, floor, entry) }));
  });
  /** The castle with no signs, so that sides are told. */
  const plain = (): Guide => ({ ...guide, marks: marksOf(dressed) });
  /** What stands in a doorway, by the castle's own doors: with nothing in it, it is an arch. */
  const hungAt = ({ x, y, to }: Exit, floor: number, room: string) => {
    const idAt = (cell: string) => { const own = dressed.storeys.at(floor, cell); return typeof own === 'object' ? own.id : undefined; };
    const ways = dressed.storeys.plan.openings.filter(({ floor: own, between }) => own === floor && between.some((cell) => idAt(cell) === to) && between.some((cell) => idAt(cell) === room)).map(({ edge: [[x1, y1], [x2, y2]] }) => [(x1 + x2) / 2, (y1 + y2) / 2]).filter(([wx, wy]) => Math.hypot(wx - x, wy - y) < 2.5);
    return dressed.doors.hung.find((one) => one.floor === floor && ways.some(([wx, wy]) => Math.hypot(one.at[0] - wx, one.at[1] - wy) < 0.01))?.kind ?? 'arch';
  };
  const nameIn = (floor: number, room: string) => (exit: Exit) => { const beyond = guide.names.get(exit.to)!; return /stair/i.test(beyond.kind) ? beyond.short : exit.kind === 'doorway' ? hungAt(exit, floor, room) : exit.kind === 'arcade' ? 'arch' : 'way through'; };
  const isStairway = ({ to }: Exit) => /stair/i.test(guide.names.get(to)?.kind ?? '');
  /** Hardly farther in than the door one comes in by: in its wall. */
  const isAlong = (from: { x: number; y: number; facing: number }, one: { x: number; y: number }) => Math.abs((one.x - from.x) * -Math.sin(from.facing) + (one.y - from.y) * Math.cos(from.facing)) < 0.25;

  it('tell each way out of a room in words that no other way out of it is told in, but for where two are one', () => {
    let told = 0;
    for (const { room, floor, exits, entry, from } of choices()) {
      const lines = exits.filter((one) => one !== entry).map((exit) => ({ exit, words: wayOut(guide, { room, floor }, from, exit.to, exit).words.replace(/, (into|onto|out into) .*$/, '').replace(/\.$/, '') }));
      for (const { exit, words } of lines) for (const other of lines) if (other.exit !== exit) { told++; expect(other.words, `${room}: to ${exit.to}, and to ${other.exit.to}`).not.toBe(words); }
    }
    expect(told).toBeGreaterThan(10);
  });

  it('say “only” and “other” of doors with none like them there, not even one that leads nowhere', () => {
    let only = 0;
    for (const { room, floor, exits, entry, from } of choices()) for (const exit of exits) {
      if (exit === entry) continue;
      const nameOf = nameIn(floor, room);
      const { words } = wayOut(guide, { room, floor }, from, exit.to, exit);
      const like = exits.filter((one) => one !== exit && nameOf(one) === nameOf(exit));
      const isAnyShut = [...dressed.doors.blind.values()].some((one) => { const at = dressed.storeys.at(one.floor, one.cell); return one.floor === floor && typeof at === 'object' && at.id === room; });
      if (/^The only other way out/.test(words)) { only++; expect([exits.length, isAnyShut], `${room}: ${words}`).toEqual([2, false]); }
      else if (/^The other /.test(words)) { only++; expect(like, `${room}: ${words}`).toEqual([entry]); }
      // A door with an arch on the same side is told from it by which hand or which of them, never by the word.
    }
    expect(only).toBeGreaterThan(0);
  });

  it('count from the door one comes in by, the nearest first on that hand', () => {
    for (const { room, floor, exits, entry, from } of choices()) for (const exit of exits) {
      const nameOf = nameIn(floor, room);
      const [, count, side] = (exit === entry ? '' : wayOut(guide, { room, floor }, from, exit.to, exit).words).match(/^The (first|second|third|fourth|last) .*? (?:ahead )?on the (left|right)(?!, (?:round the corner|along this wall))/) ?? [];
      if (!count) continue;
      const shut = [...dressed.doors.blind.values()].flatMap((one) => { const at = dressed.storeys.at(one.floor, one.cell); const { from: [ax, ay], to: [bx, by] } = dressed.storeys.cells.get(one.cell)!.sides[one.side]; return one.floor === floor && typeof at === 'object' && at.id === room && !isStairway(exit) ? [{ to: '', kind: 'doorway' as const, x: (ax + bx) / 2, y: (ay + by) / 2 }] : []; });
      if (!isStairway(exit)) for (const gate of dressed.storeys.plan.gates) { const at = dressed.storeys.at(gate.floor, gate.cell); if (gate.floor === floor && typeof at === 'object' && at.id === room) shut.push({ to: '', kind: 'doorway', x: (gate.edge[0][0] + gate.edge[1][0]) / 2, y: (gate.edge[0][1] + gate.edge[1][1]) / 2 }); }
      // Those in sight on that side, the nearer the sooner.
      const [hand, far] = [side === 'left' ? 1 : -1, (one: { x: number; y: number }) => Math.hypot(one.x - from.x, one.y - from.y)];
      const before = [...exits.filter((one) => one !== exit && one !== entry && (isStairway(exit) ? nameOf(one) === nameOf(exit) : !isStairway(one))), ...shut].filter((one) => {
        const off = bearing(from, from.facing, one) * hand;
        return !bendTo(guide, { room, floor }, from, one) && !isAlong(from, one) && (off > 0.5 ? off < 2.5 : off > -0.5 && sideOfEdgeOn(dressed.storeys, { room, floor }, from, from.facing, one) === side) && far(one) < far(exit);
      });
      if (count === 'first') expect(before.length, room).toBe(0);
      else if (count !== 'last') expect(before.length, `${room}: ${count}`).toBe(['first', 'second', 'third', 'fourth'].indexOf(count));
    }
  });

  it('tell a way out by a thing beside it only where that is in sight on the way in, and nothing like it is near another', () => {
    for (const { room, floor, exits, entry, from } of choices()) for (const exit of exits) {
      const [, words] = (exit === entry ? '' : wayOut(guide, { room, floor }, from, exit.to, exit).words).match(/^The [a-z ]+? by ((?:an?|the) (?:(?! ahead | on the | straight | behind )[a-z ])+)/) ?? [];
      if (!words || / shield$/.test(words)) continue;
      thingsTold++;
      const own = (guide.marks!.get(room) ?? []).filter((mark) => mark.words === words && mark.floor === floor);
      expect(own.some((mark) => Math.hypot(mark.x - exit.x, mark.y - exit.y) < 2 && canSee(dressed.storeys, room, floor, from, mark)), `${room}: ${words}`).toBe(true);
      for (const other of exits) if (other !== exit) for (const mark of own) expect(Math.hypot(mark.x - other.x, mark.y - other.y), `${room}: ${words}, by the way to ${other.to} too`).toBeGreaterThanOrEqual(3);
    }
  });

  it('say so of a way out in the wall that one comes in by, which cannot be seen from there', () => {
    for (const { room, floor, exits, entry, from } of choices()) for (const exit of exits) {
      const { words } = wayOut(guide, { room, floor }, from, exit.to, exit);
      if (Math.hypot(exit.x - entry.x, exit.y - entry.y) > 0.1 && !/ shield|only other way out|round the corner/.test(words)) expect(/along this wall/.test(words), `${room}: ${words}`).toBe(isAlong(from, exit));
    }
  });

  it('are told again as they were after a minigame, from the door one had come in by; and a step over a wrong threshold is no wrong turn', () => {
    let tried = 0;
    for (const { route } of plan.beats) for (const [i, segment] of segmentsOf(graph, route).entries()) {
      const before = segmentsOf(graph, route)[i - 1];
      if (!before?.door || !segment.door || segment.by || segment.within || before.by || before.within || /tair/.test(segment.room + before.room)) continue;
      const rest = { ...route, path: route.path.slice(route.path.findIndex((id) => graph.room[id] === segment.room && graph.floor[id] === segment.floor)) };
      const from = comingIn(guide, segment.room, segment.floor, before.door);
      const [cx, cy] = dressed.storeys.cells.get(dressed.storeys.plan.rooms.find(({ id }) => id === segment.room)!.cells[0])!.centre;
      const spot = { room: segment.room, floor: segment.floor, x: cx, y: cy, yaw: 2, height: (segment.floor - 1) * 2 };
      const again = guideOn({ ...guide, cameIn: { room: segment.room, door: from.door! } }, undefined, 0, rest, 'look', spot, 0.1).state;
      expect(again.from.door, segment.room).toEqual(from.door);
      const wrong = exitsOf(dressed.storeys, segment.room, segment.floor, graph).find(({ to }) => to !== before.room && !/tair/.test(to) && !again.segments.some(({ room }) => room === to));
      if (!wrong) continue;
      tried++;
      // Just through it, by its own way in; and then two metres and more.
      const { facing } = comingIn(guide, wrong.to, segment.floor, wrong);
      const at = (far: number) => ({ ...spot, room: wrong.to, x: wrong.x - Math.sin(facing) * far, y: wrong.y + Math.cos(facing) * far });
      const step = guideOn(guide, again, 0, rest, 'look', at(0.2), 0.1);
      expect([step.cues, step.state.words], `${segment.room} to ${wrong.to}`).toEqual([[], again.words]);
      // Told so as wrong, or the way found on from there.
      expect(guideOn(guide, step.state, 0, rest, 'look', at(1), 0.1).state.room, `${segment.room} to ${wrong.to}`).toBe(wrong.to);
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('call two on one side by a word that is true of both, unless they are of one kind', () => {
    for (const { room, floor, exits, entry, from } of choices()) for (const exit of exits) {
      const { words } = wayOut(guide, { room, floor }, from, exit.to, exit);
      expect(words).not.toMatch(/only (door|arch|iron gate|way through)/);
      const [, own] = exit === entry ? [] : words.match(/^The (?:left-hand|right-hand|middle|first|second|third|last) (door|arch|iron gate)\b/) ?? [];
      if (own) expect(exits.filter((one) => one !== entry && nameIn(floor, room)(one) === own).length + (own === 'door' ? dressed.doors.blind.size : 0), `${room}: ${words}`).toBeGreaterThan(1);
    }
  });

  it('count the floors of a stair the same while one stands at its middle landing, half way between two', () => {
    for (const { route } of plan.beats) for (const segment of segmentsOf(graph, route)) {
      if (segment.floor === segment.out || !/tair/.test(segment.room)) continue;
      const path = route.path.slice(route.path.findIndex((id) => graph.room[id] === segment.room));
      const [x, y] = dressed.storeys.cells.get(dressed.storeys.plan.rooms.find(({ id }) => id === segment.room)!.cells[0])!.centre;
      const up = Math.sign(segment.out - segment.floor);
      let state: Guiding | undefined;
      const at = (height: number, yaw: number) => { state = guideOn(guide, state, 0, { ...route, path }, 'look', { room: segment.room, floor: Math.floor(height / 2 + 0.2) + 1, x, y, yaw, height }, 0.1).state; return state.words; };
      const foot = (segment.floor - 1) * 2;
      for (const height of [0, 0.3, 0.6, 0.9]) at(foot + up * height, 0);
      const said = new Set(TURNS.map((yaw, i) => at(foot + up * (1 + (i % 2 ? 0.06 : -0.06)), yaw)));
      expect([...said], segment.room).toHaveLength(1);
      // And then the next floor is counted, once.
      const after = [1.3, 1.5, 1.6].map((height) => at(foot + up * height, 0));
      expect(new Set([...said, ...after]).size, `${segment.room}: ${after.join(' / ')}`).toBeLessThanOrEqual(3);
    }
  });

  it('say of a stair that ends on another floor than the goal’s which one it is on the way to, and only of such a one', () => {
    for (const { segments, segment, at, door } of spirals()) {
      const goal = segments.at(-1)!.out;
      const words = lineOn(segments, at, door, 0, (segment.floor - 1) * 2);
      expect(words, `to ${segment.out} of ${goal}`).toContain(`to the ${floorName(segment.out)}`);
      expect(words.includes('on the way to'), words).toBe(segment.out !== goal);
      if (segment.out === goal) continue;
      onTheWay++;
      expect(words).toContain(`to the ${floorName(segment.out)}, on the way to the ${floorName(goal).split(' ')[0]}`);
    }
  });

  it('say “farther” of a way out with another nearer in the same picture, and never leave that one unsaid', () => {
    const bare = plain();
    for (const { route } of plan.beats) for (const [i, segment] of segmentsOf(graph, route).entries()) {
      const next = segmentsOf(graph, route)[i + 1];
      if (segment.floor !== segment.out || !segment.door || segment.by || segment.within || !next || /tair/.test(segment.room + next.room)) continue;
      const here = { room: segment.room, floor: segment.floor };
      for (const [id, room] of graph.room.entries()) {
        if (room !== here.room || graph.floor[id] !== here.floor) continue;
        const at = { x: graph.x[id], y: graph.y[id] };
        const exits = exitsOf(bare.storeys, here.room, here.floor, graph);
        const exit = exits.filter(({ to }) => to === next.room).sort((a, b) => Math.hypot(a.x - segment.door!.x, a.y - segment.door!.y) - Math.hypot(b.x - segment.door!.x, b.y - segment.door!.y))[0];
        const facing = yawAlong(exit.x - at.x, exit.y - at.y);
        const { words } = wayOut(bare, here, { ...at, facing }, next.room, segment.door);
        if (/round the corner/.test(words) || !/^The (\w+ )?(door|arch) (straight )?ahead[ .,]/.test(words) && !/^The far(ther|thest) /.test(words)) continue;
        const nearer = exits.filter((one) => one !== exit && !/tair/.test(one.to) && Math.abs(bearing(at, facing, one)) < 0.85 && Math.hypot(one.x - at.x, one.y - at.y) < Math.hypot(exit.x - at.x, exit.y - at.y) - 0.55 && !bendTo(bare, here, at, one));
        if (nearer.length) { farther++; expect(words, `${here.room} to ${next.room}`).not.toMatch(/^The (door|arch) /); }
      }
    }
  });

  it('say of a way out by a shield that it is behind them, while it is', () => {
    let told = 0;
    for (const { route } of plan.beats) for (const [i, segment] of segmentsOf(graph, route).entries()) {
      const next = segmentsOf(graph, route)[i + 1];
      const id = route.path.find((one) => graph.room[one] === segment.room && graph.floor[one] === segment.floor);
      if (!segment.door || !next || segment.floor !== segment.out || segment.by || segment.within || id === undefined) continue;
      const at = { x: graph.x[id], y: graph.y[id] };
      const here = { room: segment.room, floor: segment.floor };
      if (bendTo(guide, here, at, segment.door)) continue;
      const to = yawAlong(segment.door.x - at.x, segment.door.y - at.y);
      const facing = (yaw: number) => wayOut(guide, here, { ...at, facing: yaw }, next.room, segment.door).words;
      if (!/ by the (red|blue|green|gold|black|white) shield/.test(facing(to))) continue;
      told++;
      expect(facing(to), segment.room).not.toContain('behind us');
      expect(facing(to + Math.PI), segment.room).toMatch(/ shield, behind us/);
    }
    expect(told).toBeGreaterThan(0);
  });

  it('say of a way out that is straight on and round a corner first how to go, and then which it is', () => {
    for (const { route } of plan.beats) for (const { words } of linesAlong(plain(), route, 'look')) {
      expect(words).not.toMatch(/straight on, (then )?round/);
      if (!/[Ss]traight on and round/.test(words)) continue;
      onwards++;
      expect(words).toMatch(/[Ss]traight on and round the corner, the [\w -]+/);
    }
  });

  it('do not say “not the plan” of the room one has just been sent through, only the way back; but do of a wrong one, each time', () => {
    let [back, strayed] = [0, 0];
    const inRoom = (id: string, floor: number) => graph.room.findIndex((room, k) => room === id && graph.floor[k] === floor && graph.kind[k] === 'cell');
    for (const { route } of plan.beats) for (const [i, segment] of segmentsOf(graph, route).entries()) {
      const next = segmentsOf(graph, route)[i + 1];
      if (!next || segment.floor !== segment.out || next.floor !== next.out || segment.by || segment.within || next.by || /tair/.test(segment.room + next.room)) continue;
      const rest = { ...route, path: route.path.slice(route.path.findIndex((id) => graph.room[id] === segment.room && graph.floor[id] === segment.floor)) };
      // Well inside each room, a second apart: no doorway's threshold is in it.
      const go = (state: Guiding | undefined, id: string) => { const k = inRoom(id, segment.floor); return guideOn(guide, state, 0, rest, 'look', { room: id, floor: segment.floor, x: graph.x[k], y: graph.y[k], yaw: 0, height: (segment.floor - 1) * 2 }, 1); };
      if (inRoom(next.room, segment.floor) < 0) continue;
      let now = go(go(undefined, segment.room).state, next.room);
      expect(now.state.at).toBeGreaterThan(0);
      now = go(now.state, segment.room);
      if (now.state.room !== segment.room || now.state.segments[1]?.room !== next.room) continue;
      expect(now.state.words, `${segment.room} from ${next.room}`).not.toContain('not the plan');
      expect(now.state.mood).toBe('go');
      expect(now.cues).not.toContain('wrong');
      back++;
      const later = new Set(segmentsOf(graph, rest).map(({ room }) => room));
      for (const { to } of exitsOf(guide.storeys, segment.room, segment.floor, graph)) {
        if (later.has(to) || /tair/.test(to) || inRoom(to, segment.floor) < 0) continue;
        let wrong = go(go(undefined, segment.room).state, to);
        if (wrong.state.room !== to || wrong.state.segments[1]?.room !== segment.room) continue;
        strayed++;
        expect(wrong.state.words).toMatch(/^That’s not the plan\./);
        wrong = go(go(wrong.state, segment.room).state, to);
        if (wrong.state.room === to && wrong.state.segments[1]?.room === segment.room) expect(wrong.state.words, 'a second time').toMatch(/^That’s not the plan\./);
      }
    }
    expect(back).toBeGreaterThan(3);
    expect(strayed).toBeGreaterThan(0);
  });

  it('send whoever steps back into the room that a key is to be brought to, before they have it, to the key again', () => {
    let tried = 0;
    const inRoom = (id: string, floor: number) => graph.room.findIndex((room, k) => room === id && graph.floor[k] === floor && graph.kind[k] === 'cell');
    for (const { route } of plan.beats) for (const [i, segment] of segmentsOf(graph, route).entries()) {
      const [between, last] = segmentsOf(graph, route).slice(i + 1);
      if (!last || new Set([segment.room, between.room, last.room]).size < 3 || [segment, between, last].some((one) => one.floor !== one.out || one.by || one.within || /tair/.test(one.room))) continue;
      const from = route.path.findIndex((id) => graph.room[id] === segment.room);
      const there = route.path.slice(from, route.path.findIndex((id, k) => k > from && graph.room[id] === last.room) + 1);
      const both = { ...route, path: [...there, ...there.slice(0, -1).reverse()] };
      const walk = (first?: string) => [segment, between, segment].reduce<Guiding | undefined>((state, { room, floor }) => {
        const k = inRoom(room, floor);
        const onward = (at: number) => { const on = routeTo(graph, at, [there.at(-1)!]); return on && { ...on, path: [...on.path, ...there.slice(0, -1).reverse()] }; };
        return guideOn({ ...guide, onward, ...(first && { first }) }, state, 0, both, 'take it', { room, floor, x: graph.x[k], y: graph.y[k], yaw: 0, height: (floor - 1) * 2 }, 1).state;
      }, undefined)!;
      if (walk().mood !== 'arrived') continue;
      tried++;
      const state = walk(last.room);
      expect(state.mood, state.words).not.toBe('arrived');
      expect(state.segments.slice(state.at).map(({ room }) => room)).toContain(last.room);
    }
    expect(tried).toBeGreaterThan(0);
  });

  it('send whoever begins on a stair, on another floor than the way leaves it on, up or down it first', () => {
    for (const { route } of plan.beats) for (const [i, segment] of segmentsOf(graph, route).entries()) {
      const next = segmentsOf(graph, route)[i + 1];
      if (!segment.room.startsWith('stairTower') || segment.out === segment.floor || !next) continue;
      // The way from the last of its places, which has the floor that it is left on, and they are where they got on to it.
      const last = route.path.length - 1 - [...route.path].reverse().findIndex((id) => graph.room[id] === segment.room);
      const rest = { ...route, path: route.path.slice(last) };
      const [x, y] = [graph.x[route.path[last]], graph.y[route.path[last]]];
      const { words } = guideOn(guide, undefined, 0, rest, 'look', { room: segment.room, floor: segment.floor, x, y, yaw: 0, height: (segment.floor - 1) * 2 }, 0.1).state;
      const begins = segmentsOf(graph, rest)[0];
      if (begins.room !== segment.room || begins.out !== segment.out) continue;
      begunOnStairs++;
      expect(words).not.toMatch(/to the next room/);
      expect(words).toMatch(new RegExp(`^${segment.out > segment.floor ? 'Up' : 'Down'} .*to the ${floorName(segment.out)}`));
    }
  });

  it('keep the way itself word for word as one looks round, and tell its side apart, at once and right for where one faces', () => {
    let [ways, sides] = [0, 0];
    for (const { route } of plan.beats) for (const segment of segmentsOf(graph, route)) {
      if (segment.floor !== segment.out || !segment.door || segment.by || segment.within || /tair/.test(segment.room)) continue;
      const path = route.path.slice(route.path.findIndex((id) => graph.room[id] === segment.room && graph.floor[id] === segment.floor));
      const spot = { room: segment.room, floor: segment.floor, x: graph.x[path[0]], y: graph.y[path[0]], height: (segment.floor - 1) * 2 };
      let state: Guiding | undefined;
      const seen = new Set<string>();
      const told = new Set<string>();
      for (const yaw of TURNS) {
        state = guideOn(guide, state, 0, { ...route, path }, 'look', { ...spot, yaw }, 0.05).state;
        if (!state.way) break;
        seen.add(state.way);
        expect(state.way, segment.room).not.toMatch(/on the (left|right)|straight ahead|behind us|round the corner|-hand (door|arch|way out)/);
        if (state.side) told.add(state.side);
        if (!state.side || /corner|along this wall|one,/.test(state.side) || !canSee(guide.storeys, segment.room, segment.floor, spot, segment.door)) continue;
        // Its side is where the door is, to one who faces that way.
        const off = bearing(spot, yaw, segment.door);
        if (Math.abs(off) > 0.9 && Math.abs(off) < 2.1) { sides++; expect(state.side, `${segment.room} at ${off.toFixed(2)}`).toBe(off > 0 ? 'On the left.' : 'On the right.'); }
      }
      if (!seen.size) continue;
      ways++;
      expect([...seen], segment.room).toHaveLength(1);
      if (told.size) expect(told.size, segment.room).toBeGreaterThan(2);
    }
    expect(ways).toBeGreaterThan(5);
    expect(sides).toBeGreaterThan(20);
  });

  it('stay as they are while one walks straight on, and are told anew once one has stopped', () => {
    const { route } = plan.beats.find(({ route: own }) => segmentsOf(graph, own).some(({ floor, out, door, room }) => floor === out && door && !/tair/.test(room)))!;
    const segment = segmentsOf(graph, route).find(({ floor, out, door, room }) => floor === out && door && !/tair/.test(room))!;
    const path = route.path.slice(route.path.findIndex((id) => graph.room[id] === segment.room));
    const spot = { room: segment.room, floor: segment.floor, x: graph.x[path[0]], y: graph.y[path[0]], yaw: 0, height: (segment.floor - 1) * 2 };
    const on = (state: Guiding | undefined, x: number, seconds: number) => guideOn(plain(), state, 0, { ...route, path }, 'look', { ...spot, x }, seconds).state;
    let state = on(undefined, spot.x, 0.1);
    for (let k = 1; k <= 20; k++) state = on(state, spot.x + k * 0.1, 0.1);
    expect(state.from.x).toBe(spot.x);
    for (let k = 0; k < 7; k++) state = on(state, spot.x + 2, 0.1);
    expect(state.from.x).toBeCloseTo(spot.x + 2);
  });

  it('say which floor they are on, to one who has left a stair on another than it is for', () => {
    for (const { segments, segment, at, door } of spirals()) {
      const wrongRoom = segments[at - 1];
      const words = lineFor(guide, { segments: [{ ...wrongRoom, floor: segment.floor, out: segment.floor }, ...segments.slice(at)], at: 0, from: { ...door, facing: 0 }, cameFrom: segment.room, isWrong: true, still: 0, visits: {} }, { room: wrongRoom.room, floor: segment.floor, ...door, yaw: 0 }, 'look').words;
      expect(words).toMatch(new RegExp(`^That’s not the plan\\. This is the ${floorName(segment.floor)}\\. Back to the same stair: (up|down) [^,]+, to the ${floorName(segment.out)}`));
    }
  });

  it('name the floor of the place a beat goes to, once, and not how far it is from here', () => {
    for (const { where } of plan.beats) {
      const words = whereIs(guide.names.get(where.room)!, where.floor);
      expect(words.match(/\bfloor\b/g), words).toHaveLength(1);
      expect(words).toContain(floorName(where.floor));
    }
  });

  it('say no less once more has been said, though they walk on: a line that comes and goes was taken for a sign of facing right', () => {
    const { route } = plan.beats.find(({ route: own }) => segmentsOf(graph, own).length > 3)!;
    const [{ room, floor }] = segmentsOf(graph, route);
    let state: Guiding | undefined;
    const at = (x: number, seconds: number) => { state = guideOn(guide, state, 0, route, 'look', { room, floor, x: graph.x[route.path[0]] + x, y: graph.y[route.path[0]], yaw: x, height: (floor - 1) * 2 }, seconds).state; return state.words; };
    at(0, 0.1);
    const stood = at(0, 12);
    for (const x of [0.1, 0.2, 0.3]) expect(at(x, 0.1)).toBe(stood);
  });

  it('tell a side from the way one faces, anew once one has turned and rests, and never while turning; and it is not spoken again', () => {
    let turned = 0;
    const bare = plain();
    for (const { route } of plan.beats) for (const segment of segmentsOf(graph, route)) {
      if (segment.floor !== segment.out || !segment.door || segment.by || segment.within || /tair/.test(segment.room)) continue;
      const path = route.path.slice(route.path.findIndex((id) => graph.room[id] === segment.room && graph.floor[id] === segment.floor));
      const spot = { room: segment.room, floor: segment.floor, x: graph.x[path[0]], y: graph.y[path[0]], height: (segment.floor - 1) * 2 };
      let state: Guiding | undefined;
      const at = (yaw: number, seconds: number) => { state = guideOn(bare, state, 0, { ...route, path }, 'look', { ...spot, yaw }, seconds).state; return state; };
      const first = at(0, 0.1);
      if (!/ (on the (left|right)|straight ahead|behind us)[.,]/.test(first.words)) continue;
      const step = stepOf(first, spot.height);
      // Half round, in half a second: nothing changes. At rest, it does.
      for (let k = 1; k <= 5; k++) expect(at((k * Math.PI) / 5, 0.1).words, segment.room).toBe(first.words);
      at(Math.PI, 0.3);
      const after = at(Math.PI, 0.3);
      expect(after.words, segment.room).not.toBe(first.words);
      expect(stepOf(after, spot.height)).toBe(step);
      turned++;
    }
    turnedAbout += turned;
  });

  it('stay as they are however one turns, and wherever in the room one goes', () => {
    let rooms = 0;
    for (const { route } of plan.beats) {
      const segments = segmentsOf(graph, route);
      let state: Guiding | undefined;
      segments.slice(0, -1).forEach((segment, i) => {
        if (/^(stair|straight)/.test(segment.room)) { state = undefined; return; }
        const cells = dressed.storeys.plan.rooms.find(({ id }) => id === segment.room)!.cells.map((id) => dressed.storeys.cells.get(id)!.centre);
        const door = segments[i - 1]?.door;
        const said = new Set<string>();
        const at = (x: number, y: number, yaw: number) => {
          state = guideOn(guide, state, 0, route, 'look', { room: segment.room, floor: segment.out, x, y, yaw, height: (segment.out - 1) * 2 }, 0.1).state;
          said.add(state.words);
        };
        if (door) at(door.x, door.y, 0);
        for (const [x, y] of cells) for (const yaw of TURNS.slice(0, 5)) at(x, y, yaw * 3);
        rooms++;
        // More is said to one who stands: not here, for each place is a step from the last.
        expect([...said], segment.room).toHaveLength(1);
      });
    }
    expect(rooms).toBeGreaterThan(5);
  });

  it('never send the player only “into a room” or “into a corridor”, but say what to look for, which is there', () => {
    const kinds = new Map<string, Set<string>>();
    for (const { props: { models, pieces } } of propsOf(dressed)) for (const { room, model } of pieces) kinds.set(room, (kinds.get(room) ?? new Set()).add(models[model].kind));
    const bare = [...guide.names.values()].filter(({ name }) => name === 'room' || name === 'corridor');
    expect(bare.length).toBeGreaterThan(10);
    for (const { room, name, sights } of bare) {
      expect(sights.length, room).toBeGreaterThan(0);
      // A few of them, against the castle's own furniture, lamps and windows.
      const lamps = dressed.lamps.filter((lamp) => lamp.room === room);
      const isThere: Record<string, boolean | undefined> = {
        [`a ${name} with a bed`]: kinds.get(room)?.has('Single bed'), [`a ${name} with a globe`]: kinds.get(room)?.has('Globe'), [`a ${name} with a chess table`]: kinds.get(room)?.has('Chess table'),
        [`a ${name} with a torch`]: lamps.some(({ kind }) => kind === 'Wall torch'), [`a ${name} with a window`]: dressed.windows.some((window) => window.room === room),
        [`a dark ${name}`]: !lamps.length && !dressed.windows.some((window) => window.room === room),
      };
      for (const { words } of sights) if (words in isThere) expect(isThere[words], `${room}: ${words}`).toBe(true);
    }
    // It is in sight from the door, if anything of its own is; and no room beside it has the same.
    let chosen = 0;
    for (const { route } of plan.beats) {
      const segments = segmentsOf(graph, route);
      linesAlong(guide, route, 'look').slice(0, -1).forEach(({ words }, i) => {
        const [{ room, out, door }, next] = [segments[i], segments[i + 1]];
        const { sights } = guide.names.get(next.room)!;
        const said = sights.find((one) => words.includes(`into ${one.words}.`));
        const beside = [room, ...exitsOf(dressed.storeys, room, out, graph).map(({ to }) => to)].filter((one) => one !== next.room).flatMap((one) => guide.names.get(one)!.sights.map((sight) => sight.words));
        const own = sights.filter((one) => !beside.includes(one.words));
        const inSight = own.filter(({ at }) => at.some((one) => door && Math.hypot(one.x - door.x, one.y - door.y) < 4.5 && canSee(dressed.storeys, next.room, out, door, one)));
        if (!said) return;
        chosen++;
        expect(beside, `${next.room}: ${words}`).not.toContain(said.words);
        if (inSight.length) expect(said.at.some((one) => canSee(dressed.storeys, next.room, out, door!, one)), `${next.room}: ${words}`).toBe(true);
      });
    }
    expect(chosen).toBeGreaterThan(0);
    const lines = plan.beats.flatMap(({ route }) => linesAlong(guide, route, 'look').map(({ words }) => words));
    for (const words of lines) expect(words).not.toMatch(/\ba (room|corridor)[.,]/);
  });
});
