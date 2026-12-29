// Every line the narrator can be given in one castle's heist: the briefing, each beat's way as it is told from many places
// in every room of it, facing every way, hesitating and gone wrong, the cuts, the offers and the ends.
import * as THREE from 'three';
import type { CampaignCastle } from '../../src/campaign/castles';
import { castleSolids, planFor } from '../../src/castle/createCastle';
import { dressCastle } from '../../src/castle/dressCastle';
import { settle } from '../../src/castle/wish';
import { buildNavGraph, clearJoins } from '../../src/guards/navigation';
import { kindOf } from '../../src/heist/beats';
import { wholePlan } from '../../src/heist/wholePlan';
import { lineFor, segmentsOf, type Guide, type Segment, comingIn, type From } from '../../src/heist/guide';
import { marksOf, nameRooms } from '../../src/heist/places';
import { tellingOf } from '../../src/heist/telling/telling';
import { toSee } from '../../src/heist/scenes/lootWords';
import type { Beat } from '../../src/heist/plan';
import { tellerAt } from '../../src/heist/alone';
import { leavingBeats, roundOf } from '../../src/heist/rounds';
import { createMeshLevel } from '../../src/player/meshLevel';
import { begins, whoDoesWhat } from '../../src/tavern/briefing';

const TURNS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);

/** `castle` is one of the campaign's, as its map begins it; without it, the castle of that seed where nothing is asked for. */
export function linesOfCastle(seed: number, castle?: Pick<CampaignCastle, 'recipe' | 'jobs' | 'opensWithSet'>): string[] {
  const planned = planFor(settle(castle?.recipe ?? {}, seed), seed, true);
  const { plan: floors } = planned;
  const dressed = planned.dressed ?? dressCastle(floors);
  const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
  const graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  const plan = wholePlan(dressed, level, graph)?.plan;
  if (!plan) return [];
  const names = nameRooms(dressed);
  const guide: Guide = { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, plan.signs) };
  const lines = new Set<string>([
    ...begins(seed, floors, castle?.jobs), ...[...toSee(plan, names), ...(castle?.opensWithSet ? toSee(plan, names, true) : []), ...whoDoesWhat(plan)].map(({ words }) => words),
    // Before each scene, all that is told of it; and after it, what one has made so for another.
    ...plan.beats.map((_, i) => tellerAt(plan, i)(tellingOf(plan, i, names, graph).words)), ...plan.beats.flatMap(({ links }, i) => links?.map(({ words }) => tellerAt(plan, i)(words)) ?? []),
  ]);

  /** `tells`: as it is told by then, by Fox alone or of all of them. */
  function along(beat: Beat, tells: (line: string) => string) {
    const segments = segmentsOf(graph, beat.route);
    const act = kindOf(beat.kind).act(names.get(beat.where.room)!, beat.item, beat.friend);
    segments.forEach((segment, at) => {
      const places = graph.x.flatMap((_, id) => (graph.room[id] === segment.room && graph.floor[id] === segment.out ? [id] : []));
      const some = places.filter((_, i) => i % Math.ceil(places.length / 6) === 0).map((id) => ({ x: graph.x[id], y: graph.y[id] }));
      const doors = [segments[at - 1]?.door, segment.door].filter((door) => door !== undefined);
      const say = (own: readonly Segment[], k: number, state: { cameFrom?: string; isWrong?: boolean; still?: number }, height: number) => {
        // From where a beat or a landing has them, whichever way they face; and from the door they come in by, one way.
        const froms = [...some.flatMap(({ x, y }) => TURNS.flatMap((facing): From[] => [{ x, y, facing }, { x, y, facing, isOff: true }])), ...doors.map((door) => comingIn(guide, segment.room, segment.out, door))];
        for (const from of froms) lines.add(tells(lineFor(guide, { segments: own, at: k, from, isWrong: false, still: 0, visits: {}, ...state }, { room: segment.room, floor: Math.round(height / 2) + 1, x: from.x, y: from.y, yaw: from.facing, height }, act).words));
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
  plan.beats.forEach((beat, i) => along(beat, tellerAt(plan, i)));
  for (const round of new Set(plan.beats.map(roundOf))) for (const who of plan.crew) leavingBeats(plan, round, who, guide, 0).forEach((beat) => along(beat, tellerAt(plan, plan.beats.filter((one) => roundOf(one) <= round).length)));
  return [...lines];
}
