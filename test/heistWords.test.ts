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
import { bearing, bendTo, canSee, exitsOf, lineFor, linesAlong, segmentsOf, wayOut, yawAlong, type Guide, type Segment } from '../src/heist/guide';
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
    lineFor(guide, { segments, at, facing: yaw, isWrong: false, still: 0, visits: {} }, { room: segments[at].room, floor: Math.floor(height / 2 + 0.2) + 1, ...spot, yaw, height }, 'look').words;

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
        const { words } = wayOut(guide, { room: segment.room, floor: segment.out }, spot, yawAlong(own.x - spot.x, own.y - spot.y), next.to, segment.door);
        tried++;
        expect(words).not.toMatch(/straight ahead/);
        // Off to the left of its wall as they look along it, they have it on the right.
        expect(words, `${segment.room} ${off}`).toMatch(off > 0 ? /ahead on the left/ : /ahead on the right/);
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
        const [, begin, way, winds] = words.match(/ The steps begin (straight ahead|on the left|on the right|behind us), and wind (up|down) to the (left|right)\.$/) ?? [];
        expect(way, words).toBe(isUp ? 'up' : 'down');
        // Walked anticlockwise, seen from above, one goes round to the left.
        expect(winds, words).toBe(round > 0 ? 'left' : 'right');
        const off = bearing(spot, turn, first);
        if (begin === 'straight ahead') expect(Math.abs(off), words).toBeLessThan(0.8);
        else if (begin === 'behind us') expect(Math.abs(off), words).toBeGreaterThan(2.2);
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

  /** Places in rooms with two ways out or more, on the beats' ways: the middle of each cell, and just inside each way in. */
  const stands = () => [...new Set(plan.beats.flatMap(({ route }) => segmentsOf(graph, route).map(({ room, out }) => `${out} ${room}`)))].flatMap((key) => {
    const [floor, room] = [Number(key.split(' ')[0]), key.slice(key.indexOf(' ') + 1)];
    const exits = exitsOf(dressed.storeys, room, floor, graph);
    if (exits.length < 2) return [];
    const middles = dressed.storeys.plan.rooms.find(({ id }) => id === room)!.cells.map((id) => { const [x, y] = dressed.storeys.cells.get(id)!.centre; return { x, y }; });
    const nearest = (to: { x: number; y: number }) => [...middles].sort((a, b) => Math.hypot(a.x - to.x, a.y - to.y) - Math.hypot(b.x - to.x, b.y - to.y))[0];
    const inside = exits.map((one) => { const { x, y } = nearest(one); return { x: one.x + (x - one.x) * 0.3, y: one.y + (y - one.y) * 0.3 }; });
    return [...middles.slice(0, 4), ...inside.slice(0, 4)].map((spot) => ({ room, floor, exits, spot }));
  });

  /** How often a hand was told, in all of the castle's places. */
  let told = 0;
  // In three shares: all the places in one test took 5 s on a slow machine of CI's, which is all that a test has.
  it.each([0, 1, 2])('say left-hand or right-hand only of two that are both in the picture, and never the other as the player turns: share %i of 3', (share) => {
    for (const { room, floor, exits, spot } of stands().filter((_, i) => i % 3 === share)) {
      for (const exit of exits.slice(0, 5)) {
        const hands = new Set<string>();
        for (const turn of TURNS) {
          const { words } = wayOut(guide, { room, floor }, spot, turn, exit.to, exit);
          const [, hand] = words.match(/ (left|right)-hand /) ?? [];
          if (!hand) continue;
          told++;
          hands.add(hand);
          // The picture on a phone held sideways shows 0.9 radians to each side of straight ahead.
          const inView = exits.filter((one) => Math.abs(bearing(spot, turn, one)) < 0.9 && canSee(dressed.storeys, room, floor, spot, one));
          expect(inView, `${room}: ${words}`).toContain(exit);
          expect(words).not.toMatch(/nearer|farther/);
          // Another in the picture on the other hand.
          expect(inView.some((one) => one !== exit && Math.sign(bearing(spot, turn, exit) - bearing(spot, turn, one)) === (hand === 'left' ? 1 : -1)), `${room}: ${words}`).toBe(true);
        }
        expect(hands.size, `${room} to ${exit.to}`).toBeLessThan(2);
      }
    }
  });
  it('say so somewhere in the castle', () => expect(told).toBeGreaterThan(0));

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
    // And it is in sight from the door, if anything there is.
    let chosen = 0;
    for (const { route } of plan.beats) {
      const segments = segmentsOf(graph, route);
      linesAlong(guide, route, 'look').slice(0, -1).forEach(({ words }, i) => {
        const [{ out, door }, next] = [segments[i], segments[i + 1]];
        const sights = guide.names.get(next.room)!.sights;
        const inSight = sights.filter(({ at }) => at.some((one) => door && Math.hypot(one.x - door.x, one.y - door.y) < 4.5 && canSee(dressed.storeys, next.room, out, door, one)));
        if (!inSight.length || words.startsWith('Back ')) return;
        chosen++;
        const said = sights.find((one) => words.replace('into another ', 'into a ').includes(`into ${one.words}.`));
        expect(said && said.at.some((one) => canSee(dressed.storeys, next.room, out, door!, one)), `${next.room}: ${words}`).toBe(true);
      });
    }
    expect(chosen).toBeGreaterThan(0);
    const lines = plan.beats.flatMap(({ route }) => linesAlong(guide, route, 'look').map(({ words }) => words));
    expect(lines.some((words) => / (room|corridor) with a |a dark (room|corridor)/.test(words))).toBe(true);
    for (const words of lines) expect(words).not.toMatch(/\ba (room|corridor)[.,]/);
  });

  it('say “then left: the door” only of a door in sight once round that corner', () => {
    let more = 0;
    for (const { room, floor, exits, spot } of stands()) for (const exit of exits.slice(0, 5)) {
      const { words } = wayOut(guide, { room, floor }, spot, 0, exit.to, exit);
      const bend = bendTo(guide, { room, floor }, spot, exit);
      if (!bend || !/, then (left|right)/.test(words)) continue;
      // From the corner, or up to 1.5 m past it any way that is still in the room: is the door in plain view?
      const past = TURNS.map((turn) => ({ x: bend.first.x + 1.25 * Math.cos(turn), y: bend.first.y + 1.25 * Math.sin(turn) })).filter((one) => canSee(dressed.storeys, room, floor, bend.first, one));
      const isSeen = [bend.first, ...past].some((from) => canSee(dressed.storeys, room, floor, from, exit));
      if (!isSeen) { more++; expect(words, `${floor} ${room}`).toMatch(/, then (left|right) and round the next corner: /); }
    }
    if (seed === 109) expect(more).toBeGreaterThan(0);
  });

  it('say “another” of a room like the one the player is in, for two of a sort can be side by side', () => {
    let alike = 0;
    for (const { route } of plan.beats) {
      const segments = segmentsOf(graph, route);
      const lines = linesAlong(guide, route, 'look');
      segments.slice(0, -1).forEach(({ room }, i) => {
        const [here, next] = [room, segments[i + 1].room].map((id) => guide.names.get(id)!);
        if (here === next || here.name !== next.name || here.sights.length || next.sights.length || here.isOnly || here.kind !== 'chamber') return;
        alike++;
        expect(lines[i].words).toContain(`into another ${next.short}`);
      });
    }
    if (seed === 5) expect(alike).toBeGreaterThan(0);
  });

  it('never say “Right to the end”, which was read as all the way on', () => {
    let far = 0;
    for (const { room, floor, exits, spot } of stands()) {
      for (const exit of exits.slice(0, 5)) for (const turn of TURNS.filter((_, i) => i % 4 === 0)) {
        const { words } = wayOut(guide, { room, floor }, spot, turn, exit.to, exit);
        expect(words).not.toMatch(/\b(Left|Right|Back the other way) to the end/);
        if (/to the end/.test(words)) { far++; expect(words).toMatch(/(Straight on to the end|(Left|Right), and on to the end|Back the other way, to the end), then (left|right)( and round the next corner)?: /); }
      }
    }
    if (seed === 102) expect(far).toBeGreaterThan(0);
  });
});
