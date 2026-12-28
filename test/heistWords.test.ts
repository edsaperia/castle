// The words of the way, as playtesters stumbled on them (docs/HEIST.md, *Playtests*): each held to what the castle itself
// has there, its steps, its walls and its furniture, and not to the code that says it.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { propsOf } from '../src/castle/features';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { bearing, bendTo, canSee, comingIn, exitsOf, guideOn, lineFor, linesAlong, segmentsOf, sideOfEdgeOn, wayOut, yawAlong, type Exit, type Guide, type Guiding, type Segment } from '../src/heist/guide';
import { marksOf, nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';

const TURNS = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);

describe.each([5, 102, 104, 109])('the words of the ways of castle %i', (seed) => {
  let [dressed, graph, level, plan, guide] = [] as unknown as [DressedCastle, NavGraph, Level, Plan, Guide];
  beforeAll(() => {
    dressed = dressCastle(planFor(settle({}, seed), seed, true).plan);
    level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
    graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
    plan = planFromAnswer(dressed, graph, level)!.plan;
    guide = { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed, plan.signs) };
  }, 60_000);

  /** Every spiral stair on the beats' ways that is climbed or gone down: its place in the way, and where it is entered. */
  const spirals = () => plan.beats.flatMap(({ route }) => {
    const segments = segmentsOf(graph, route);
    return segments.flatMap((segment, at) => (segment.room.startsWith('stairTower') && segment.out !== segment.floor && at > 0 && at < segments.length - 1 && segments[at - 1].door ? [{ segments, segment, at, door: segments[at - 1].door!, route }] : []));
  });
  const lineOn = (segments: readonly Segment[], at: number, spot: { x: number; y: number }, yaw: number, height: number) =>
    lineFor(guide, { segments, at, from: { ...spot, facing: yaw, as: 'start' }, isWrong: false, still: 0, visits: {} }, { room: segments[at].room, floor: Math.floor(height / 2 + 0.2) + 1, ...spot, yaw, height }, 'look').words;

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
        const { words } = wayOut(guide, { room: segment.room, floor: segment.out }, { ...spot, facing: yawAlong(own.x - spot.x, own.y - spot.y), as: 'in' }, next.to, segment.door);
        expect(words).not.toMatch(/straight ahead/);
        // One told by what it is, or by what is beside it, has no side.
        if (!/on the (left|right) as/.test(words)) continue;
        tried++;
        // Off to the left of its wall as they look along it, they have it on the right.
        expect(words, `${segment.room} ${off}`).toMatch(off > 0 ? /on the left as/ : /on the right as/);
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
        const [, begin, way, winds] = words.match(/ The steps begin (straight ahead|on the left|on the right|behind) from where we start, and wind (up|down) to the (left|right)\.$/) ?? [];
        expect(way, words).toBe(isUp ? 'up' : 'down');
        // Walked anticlockwise, seen from above, one goes round to the left.
        expect(winds, words).toBe(round > 0 ? 'left' : 'right');
        const off = bearing(spot, turn, first);
        if (begin === 'straight ahead') expect(Math.abs(off), words).toBeLessThan(0.8);
        else if (begin === 'behind') expect(Math.abs(off), words).toBeGreaterThan(2.2);
        else expect(Math.sign(off), words).toBe(begin === 'on the left' ? 1 : -1);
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
  const nameOf = (exit: Exit) => { const beyond = guide.names.get(exit.to)!; return /stair/i.test(beyond.kind) ? beyond.short : exit.kind === 'doorway' ? 'door' : exit.kind === 'arcade' ? 'arch' : 'way through'; };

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
      const { words } = wayOut(guide, { room, floor }, from, exit.to, exit);
      const like = exits.filter((one) => one !== exit && nameOf(one) === nameOf(exit));
      const shut = nameOf(exit) !== 'door' ? [] : [...dressed.doors.blind.values()].filter((one) => { const at = dressed.storeys.at(one.floor, one.cell); return one.floor === floor && typeof at === 'object' && at.id === room; });
      if (/^The only door/.test(words)) { only++; expect([...like, ...shut], `${room}: ${words}`).toEqual([]); }
      if (/^The (only )?other /.test(words)) { only++; expect([...like, ...shut], `${room}: ${words}`).toEqual([entry]); }
    }
    expect(only).toBeGreaterThan(0);
  });

  it('count from the door one comes in by, the nearest first on that hand', () => {
    for (const { room, floor, exits, entry, from } of choices()) for (const exit of exits) {
      const [, count, side] = (exit === entry ? '' : wayOut(guide, { room, floor }, from, exit.to, exit).words).match(/^The (first|second|third|fourth|last) .* on the (left|right) as we come in(?!, round the corner)/) ?? [];
      if (!count) continue;
      const shut = [...dressed.doors.blind.values()].flatMap((one) => { const at = dressed.storeys.at(one.floor, one.cell); const { from: [ax, ay], to: [bx, by] } = dressed.storeys.cells.get(one.cell)!.sides[one.side]; return one.floor === floor && typeof at === 'object' && at.id === room && nameOf(exit) === 'door' ? [{ to: '', kind: 'doorway' as const, x: (ax + bx) / 2, y: (ay + by) / 2 }] : []; });
      // Those in sight on that side, the nearer the sooner.
      const [hand, far] = [side === 'left' ? 1 : -1, (one: { x: number; y: number }) => Math.hypot(one.x - from.x, one.y - from.y)];
      const before = [...exits.filter((one) => one !== exit && one !== entry && nameOf(one) === nameOf(exit)), ...shut].filter((one) => {
        const off = bearing(from, from.facing, one) * hand;
        return !bendTo(guide, { room, floor }, from, one) && (off > 0.5 ? off < 2.5 : off > -0.5 && sideOfEdgeOn(dressed.storeys, { room, floor }, from, from.facing, one) === side) && far(one) < far(exit);
      });
      if (count === 'first') expect(before.length, room).toBe(0);
      else if (count !== 'last') expect(before.length, `${room}: ${count}`).toBe(['first', 'second', 'third', 'fourth'].indexOf(count));
    }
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
