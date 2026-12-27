// What Fox says over a beat walked without a stop, and when: the guide's own lines (src/heist/guide.ts), in their turns, for
// one who follows the way at the game's walking pace. For the listening page, and to see how close together lines come.
import * as THREE from 'three';
import { castleSolids, planFor } from '../../src/castle/createCastle';
import { dressCastle } from '../../src/castle/dressCastle';
import { settle } from '../../src/castle/wish';
import { buildNavGraph, clearJoins } from '../../src/guards/navigation';
import { kindOf } from '../../src/heist/beats';
import { planFromAnswer } from '../../src/heist/fromAnswer';
import { guideOn, yawAlong, type Guiding } from '../../src/heist/guide';
import { marksOf, nameRooms } from '../../src/heist/places';
import { guided } from '../../src/heist/spoken';
import { createTurns } from '../../src/narrator/turns';
import { createMeshLevel } from '../../src/player/meshLevel';

/** Grid units a second, 1.4 m/s; and how often the guide is asked. */
const PACE = 0.7;
const TICK = 0.1;

export interface Walked { readonly who: string; readonly seconds: number; readonly said: readonly { readonly at: number; readonly words: string; readonly when: string }[] }

export function walksOf(seed: number): Walked[] {
  const dressed = dressCastle(planFor(settle({}, seed), seed, true).plan);
  const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
  const graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  const plan = planFromAnswer(dressed, graph, level)!.plan;
  const guide = { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed, plan.signs) };
  return plan.beats.map((beat, i) => {
    const act = kindOf(beat.kind).act(guide.names.get(beat.where.room)!, beat.item);
    const { path } = beat.route;
    const points = path.map((id) => ({ room: graph.room[id] || undefined, x: graph.x[id], y: graph.y[id], height: Number.isNaN(graph.height[id]) ? (graph.floor[id] - 1) * 2 : graph.height[id] }));
    const turns = createTurns();
    let state: Guiding | undefined;
    let [time, yaw] = [0, 0];
    const said: { at: number; words: string; when: string }[] = [];
    for (let k = 1; k < points.length; k++) {
      const [a, b] = [points[k - 1], points[k]];
      const [dx, dy] = [b.x - a.x, b.y - a.y];
      const steps = Math.max(1, Math.round(Math.hypot(dx, dy, b.height - a.height) / PACE / TICK));
      if (Math.hypot(dx, dy) > 0.01) yaw = yawAlong(dx, dy);
      for (let j = 0; j < steps; j++, time += TICK) {
        const t = j / steps;
        const height = a.height + (b.height - a.height) * t;
        const spot = { room: t < 0.5 ? a.room : b.room, floor: Math.floor(height / 2 + 0.2) + 1, x: a.x + dx * t, y: a.y + dy * t, yaw, height };
        state = guideOn(guide, state, i, beat.route, act, spot, TICK).state;
        const one = turns.advance(TICK, guided(state, state.words, height), false);
        if (one) said.push({ at: Math.round(time * 10) / 10, ...one });
      }
    }
    return { who: beat.who, seconds: Math.round(time), said };
  });
}
