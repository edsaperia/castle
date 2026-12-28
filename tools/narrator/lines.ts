// Every line the narrator can be given in one castle's heist: the briefing, each beat's way as it is told from many places
// in every room of it, facing every way, hesitating and gone wrong, the cuts, the offers and the ends.
import * as THREE from 'three';
import { castleSolids, planFor } from '../../src/castle/createCastle';
import { dressCastle } from '../../src/castle/dressCastle';
import { settle } from '../../src/castle/wish';
import { buildNavGraph, clearJoins } from '../../src/guards/navigation';
import { kindOf } from '../../src/heist/beats';
import { planFromAnswer } from '../../src/heist/fromAnswer';
import { lineFor, segmentsOf, type Guide, type Segment, comingIn, type From } from '../../src/heist/guide';
import { marksOf, nameRooms } from '../../src/heist/places';
import { toSee } from '../../src/heist/scenes/lootWords';
import type { Beat } from '../../src/heist/plan';
import { leavingBeats, roundOf } from '../../src/heist/rounds';
import { createMeshLevel } from '../../src/player/meshLevel';
import { theJob, whoDoesWhat } from '../../src/tavern/briefing';

const TURNS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);

export function linesOfCastle(seed: number): string[] {
  const { plan: floors } = planFor(settle({}, seed), seed, true);
  const dressed = dressCastle(floors);
  const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
  const graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  const plan = planFromAnswer(dressed, graph, level)?.plan;
  if (!plan) return [];
  const names = nameRooms(dressed);
  const guide: Guide = { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, plan.signs) };
  const lines = new Set<string>([theJob(seed, floors), ...[...toSee(plan, names), ...whoDoesWhat(plan)].map(({ words }) => words)]);

  function along(beat: Beat) {
    const segments = segmentsOf(graph, beat.route);
    const act = kindOf(beat.kind).act(names.get(beat.where.room)!, beat.item);
    segments.forEach((segment, at) => {
      const places = graph.x.flatMap((_, id) => (graph.room[id] === segment.room && graph.floor[id] === segment.out ? [id] : []));
      const some = places.filter((_, i) => i % Math.ceil(places.length / 6) === 0).map((id) => ({ x: graph.x[id], y: graph.y[id] }));
      const doors = [segments[at - 1]?.door, segment.door].filter((door) => door !== undefined);
      const say = (own: readonly Segment[], k: number, state: { cameFrom?: string; isWrong?: boolean; still?: number }, height: number) => {
        // From where a beat or a landing has them, whichever way they face; and from the door they come in by, one way.
        const froms = [...some.flatMap(({ x, y }) => TURNS.flatMap((facing) => (['start', 'off'] as const).map((as): From => ({ x, y, facing, as })))), ...doors.map((door) => comingIn(guide, segment.room, segment.out, door))];
        for (const from of froms) lines.add(lineFor(guide, { segments: own, at: k, from, isWrong: false, still: 0, visits: {}, ...state }, { room: segment.room, floor: Math.round(height / 2) + 1, x: from.x, y: from.y, yaw: from.facing, height }, act).words);
      };
      const ground = (segment.out - 1) * 2;
      for (const still of [0, 5, 11]) say(segments, at, { cameFrom: segments[at - 1]?.room, still }, ground);
      // On the stairs, a step at a time.
      if (segment.out !== segment.floor) for (let h = Math.min(segment.floor, segment.out) * 2 - 4; h <= Math.max(segment.floor, segment.out) * 2; h += 0.5) say(segments, at, { cameFrom: segments[at - 1]?.room }, h);
      // Come in here by mistake from the room before or after, and sent back.
      for (const other of [segments[at - 1], segments[at + 1]]) {
        if (other) say([{ ...segment, floor: segment.out, door: other === segments[at - 1] ? other.door : segment.door }, other, other], 0, { cameFrom: other.room, isWrong: true }, ground);
      }
    });
  }
  plan.beats.forEach(along);
  for (const round of new Set(plan.beats.map(roundOf))) for (const who of plan.crew) leavingBeats(plan, round, who, guide, 0).forEach(along);
  return [...lines];
}
