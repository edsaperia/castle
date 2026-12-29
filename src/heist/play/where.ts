// Who stands where in a heist, in play, and which way they face: the place of its graph that each of the crew is nearest,
// the room, the way they are to look, where whoever is next begins, and stepping aside for another.
import { clamp } from '../../sums';
import { isRoom } from '../../castle/storeys';
import type { Player } from '../../player/movement';
import type { HardnessChoice } from '../hardness';
import { HEIST } from '../measures';
import { firstLook } from '../guide';
import type { CrewName } from '../ask';
import { atTheBars } from '../friend';
import { begunFrom, isGathered, standsBeside } from '../goingOn';
import type { HeistNow, Spot } from './now';

/** So far from where they start, 0.6 m, the player is on the way, and the clock starts. */
const SET_OUT = 0.3;
const BESIDE = [[0.6, 0.15], [-0.6, 0.15], [0.6, 0.5], [-0.6, 0.5], [0.45, -0.1], [-0.45, -0.1]] as const;
/** Who stands so near where another plays or goes is in the way of it (0.7 m); looked for so many places along a way. */
const [IN_THE_WAY, SOON] = [0.35, 12];

/** What this needs of the rest of the heist's play, besides the heist itself. */
export interface WhereTools {
  playAs(who?: CrewName, spot?: Spot): void;
  hardness: HardnessChoice;
}

export function createWhere(heist: HeistNow, { playAs, hardness }: WhereTools) {
  /** Everybody at their way in, and the player as the first of them; or where they have got to, if they are already. */
  function toTheStart(isAgain = true) {
    heist.spots = new Map(heist.starts.map(({ who, at, yaw }) => [who, { ...at, yaw }]));
    // Whoever is first looks to their first way out, for the picture it begins with.
    const begins = heist.plan?.beats[0]?.who;
    const at = begins && heist.spots.get(begins);
    if (at) heist.spots.set(begins, { ...at, yaw: wayFrom(begins, 0) });
    for (const [who, cell] of heist.prisoners) heist.spots.set(who, atTheBars(heist.castle!.dungeon!, cell, heist.castle!.level));
    const first = heist.plan?.beats[0]?.who ?? heist.starts[0]?.who;
    if (!isAgain && first === heist.playing) return;
    heist.playing = first;
    heist.met = new Set(heist.playing ? [heist.playing] : []);
    if (heist.playing) playAs(heist.playing, heist.spots.get(heist.playing));
  }

  /** The place of the graph nearest the player, in their room. */
  function placeOf(player: { x: number; y: number; z: number }, room?: string): number | undefined {
    if (!heist.graph) return undefined;
    const floor = Math.floor(player.y / 2 + 0.2) + 1;
    let best: number | undefined;
    for (let id = 0; id < heist.graph.x.length; id++) {
      if (heist.graph.kind[id] !== 'cell' || heist.graph.floor[id] !== floor || !heist.graph.next[id].length || (room !== undefined && heist.graph.room[id] !== room)) continue;
      if (best === undefined || Math.hypot(heist.graph.x[id] - player.x, heist.graph.y[id] + player.z) < Math.hypot(heist.graph.x[best] - player.x, heist.graph.y[best] + player.z)) best = id;
    }
    return best;
  }

  /** The place of the graph each of the crew stands nearest: the one played as they are, the rest where they were left. */
  function whereEach(): Map<CrewName, number> {
    const each = new Map<CrewName, number>();
    for (const [who, at] of heist.spots) {
      const place = who === heist.playing ? heist.seen && placeOf(heist.seen) : placeOf(at);
      if (place !== undefined) each.set(who, place);
    }
    if (heist.playing && heist.seen && !each.has(heist.playing)) { const place = placeOf(heist.seen); if (place !== undefined) each.set(heist.playing, place); }
    return each;
  }

  /**
   * Whoever is next begins where their way does by the plan: where the last round ended, or further on, where it comes to
   * somewhere new, so that nobody walks the same way again. An offer answered by walking may have been taken elsewhere.
   */
  function gather(beat: number, at: Player) {
    if (!heist.plan || !heist.graph || heist.leaving) return;
    let next = heist.plan.beats[beat];
    const { who } = next;
    const own = heist.spots.get(who);
    if (!own) return;
    if (isGathered(heist.plan, beat) && next.route.path[0] === heist.plan.beats[beat - 1].route.path.at(-1)) {
      const from = placeOf(at, heist.here) ?? placeOf(at);
      if (from !== undefined) next = begunFrom(heist.graph, next, from, hardness.times);
      heist.plan = { ...heist.plan, beats: heist.plan.beats.map((one, i) => (i === beat ? next : one)) };
    }
    const [first] = next.route.path;
    // Not if that is where they are already, or a step or two from it, by what they took.
    const left = heist.plan.beats.slice(0, beat).filter((one) => one.who === who).at(-1)?.route.path.at(-1);
    if (who === heist.playing || first === left || Math.hypot(heist.graph.x[first] - own.x, heist.graph.y[first] + own.z) < HEIST.reach * 2) return;
    const place = standsBeside(heist.graph, next.route, at);
    heist.cameFrom = { who, at: own };
    heist.spots.set(who, { x: heist.graph.x[place], y: Number.isNaN(heist.graph.height[place]) ? at.y : heist.graph.height[place], z: -heist.graph.y[place], yaw: own.yaw });
  }

  /** Whether the player has gone from where the one they play started. */
  function hasSetOut({ x, z }: Player): boolean {
    const from = heist.playing && heist.spots.get(heist.playing);
    return from !== undefined && Math.hypot(x - from.x, z - from.z) > SET_OUT;
  }

  /** Whoever another goes on from beside: a step to that one's side and turned to them, so as not to stand between them and the camera. */
  function stepAside(from: Spot, next: Spot): Spot {
    const { level } = heist.castle!;
    const [ax, az] = [-Math.sin(next.yaw), -Math.cos(next.yaw)];
    for (const [side, ahead] of BESIDE) {
      const [x, z] = [next.x - az * side + ax * ahead, next.z + ax * side + az * ahead];
      const y = level.surfaceBelow(x, z, from.y + 0.2, from.y - 0.2);
      const far = Math.hypot(x - next.x, z - next.z);
      const isOpen = level.cast?.(next.x, next.y + 0.4, next.z, (x - next.x) / far, 0, (z - next.z) / far, far + 0.15) === undefined;
      if (y !== undefined && isOpen && !level.nearest(x, z, y + 0.2, y + 0.7, 0.16)) return { x, y, z, yaw: Math.atan2(x - next.x, z - next.z) };
    }
    return from;
  }

  /** Whether two would stand in one another. */
  const isAt = (one: Pick<Spot, 'x' | 'y' | 'z'>, other: Pick<Spot, 'x' | 'y' | 'z'>) => Math.hypot(one.x - other.x, one.z - other.z) < IN_THE_WAY && Math.abs(one.y - other.y) < 0.3;

  /** Whether somebody stands in the way of a beat, soon after it begins. */
  function isOnTheWay(at: Spot, beat: number): boolean {
    const { graph, plan } = heist;
    const path = plan?.beats[beat]?.route.path.slice(0, SOON) ?? [];
    return graph !== undefined && path.some((id, k) => {
      if (k === 0) return false;
      const [ax, az, bx, bz] = [graph.x[path[k - 1]], -graph.y[path[k - 1]], graph.x[id], -graph.y[id]];
      const along = clamp(((at.x - ax) * (bx - ax) + (at.z - az) * (bz - az)) / Math.max(1e-6, (bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
      return isAt(at, { x: ax + (bx - ax) * along, y: Number.isNaN(graph.height[id]) ? at.y : graph.height[id], z: az + (bz - az) * along });
    });
  }

  /** The next beat is somebody else's: the one before stays where they are, and the player goes on as the other. */
  function goOnAs(who: CrewName, { x, y, z, yaw }: Player) {
    if (who !== heist.playing) heist.cameIn = undefined;
    if (heist.playing) heist.spots.set(heist.playing, { x, y, z, yaw });
    heist.playing = who;
    playAs(who, heist.spots.get(who));
  }

  /** The way one of the crew is to look from where they are, as a yaw: to their first way out (`firstLook`), or else along the first few steps of a beat's way. */
  function wayFrom(who: CrewName, beat: number): number {
    const at = heist.spots.get(who);
    const path = heist.plan?.beats[beat]?.route.path;
    if (!at || !path || !heist.graph) return at?.yaw ?? 0;
    // From whichever of its places they stand nearest: one who has stepped aside does not turn back to where it begins.
    const far = (id: number) => Math.hypot(heist.graph!.x[id] - at.x, heist.graph!.y[id] + at.z);
    const near = path.slice(0, 4).reduce((best, id, k) => (far(id) < far(path[best]) - 0.05 ? k : best), 0);
    const look = heist.castle && heist.names && firstLook({ graph: heist.graph, storeys: heist.castle.dressed.storeys, names: heist.names, marks: heist.marks }, heist.plan!.beats[beat].route, { x: at.x, y: -at.z });
    if (look) return Math.atan2(at.x - look.x, at.z + look.y);
    const step = path.slice(near + 1).find((id) => far(id) > 0.6) ?? path.at(-1)!;
    return Math.atan2(at.x - heist.graph.x[step], at.z + heist.graph.y[step]);
  }

  /** The one who is played goes on, under the plan, turned to the way on, or to something they are to go up to first. */
  function faceTheWay(to?: { x: number; z: number }): true {
    if (!heist.playing || !heist.seen) return true;
    const { x, y, z, yaw } = heist.seen;
    heist.spots.set(heist.playing, { x, y, z, yaw });
    playAs(heist.playing, { x, y, z, yaw: to ? Math.atan2(x - to.x, z - to.z) : wayFrom(heist.playing, heist.clock.beat) });
    return true;
  }

  /** On a place of the graph, facing another, or away from it. */
  function spotAt(id: number, other: number, isTowards = false): Spot {
    const { x, y: north, height, floor } = heist.graph!;
    const [dx, dz] = [x[other] - x[id], -(north[other] - north[id])];
    return { x: x[id], y: Number.isNaN(height[id]) ? (floor[id] - 1) * 2 : height[id], z: -north[id], yaw: isTowards ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz) };
  }

  /** The room the player is in, if any. */
  const roomOf = ({ x, y, z }: Player) => {
    const { storeys } = heist.castle!.dressed;
    const here = storeys.under(x, y, z);
    return isRoom(here) ? here.id : undefined;
  };

  return { placeOf, whereEach, roomOf, spotAt, wayFrom, faceTheWay, hasSetOut, stepAside, isAt, isOnTheWay, goOnAs, gather, toTheStart };
}

export type Where = ReturnType<typeof createWhere>;
