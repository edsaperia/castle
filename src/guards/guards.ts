// The guards at work in one castle: they walk their rounds, look and listen for the player, chase, catch, lose them, and
// fall when a bolt hits them. No drawing: `view.ts` reads `bodies`. Time goes in ticks of one fixed length, as the
// player's does, so the same inputs always give the same guards.
//
// On their rounds and along paths, guards are moved from place to place of the graph, whose joins are clear of stone and
// furniture, and their feet follow the ground. Running straight at a player in sight, they are moved as the player is,
// by the player's own rules, so they meet every wall, railing and grille the player meets.
import type { Level } from '../player/level';
import { FAST_SPEED, TICKS_PER_SECOND, WALK_SPEED } from '../player/measures';
import { placePlayer, tick, type Player } from '../player/movement';
import type { Ray, Target } from '../prototypes/hits';
import { CALM, think, type GuardState, type Mind } from './brain';
import { findPath, findPathToAny, type NavGraph } from './navigation';
import type { Patrol } from './patrols';
import { ALL_LIT, crouchedTuning, hearingOf, type HowLit, type Pace, lightBefore, rayHitsBody, sightOf, turnBetween, yawTowards, type IsClear, type Place } from './senses';
import { GUARDS, type GuardTuning } from './tuning';

/** What is drawn of a guard. */
export interface GuardBody {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  /** How far the head is turned from there, for one who looks about. */
  readonly head?: number;
  /** One without his helmet, as a gaoler is. */
  readonly isBareheaded?: boolean;
  /** One without his halberd, for he is off to bed. */
  readonly isUnarmed?: boolean;
  /** His tail is turned so far to his left from where his movement has it. */
  readonly tailAside?: number;
  /** One with a ring of keys on his belt, and one who sits by a candle, and has its light on him in place of a lantern's. */
  readonly hasKeys?: boolean;
  readonly isByCandle?: boolean;
  /** One who is at his dinner, or waits for it: a napkin round his neck. */
  readonly hasNapkin?: boolean;
  /** One with a cup of something, and where that is: he drinks from it as he does his movement `drinks`. */
  readonly cup?: 'on his belt' | 'in his paws' | 'on the floor';
  /** Or to bed, in a cap. */
  readonly hasNightcap?: boolean;
  /** One with a wedge of cheese: in his right paw, or, once he eats, what he eats. */
  readonly hasCheese?: boolean;
  /** Where he stood, and faced, as he put his lantern and halberd down on the floor by his movement `lays down`: there they lie, whatever he does, until this is gone again. */
  readonly laidFrom?: Place & { readonly yaw: number };
  /** Where his bar is, for one who hangs from it: on the floor under its middle, facing away from the wall it is on. */
  readonly bar?: Place & { readonly yaw: number };
  /** A movement by name, for a scene that tells it what to do (docs/GUARDS.md): how far through it, 0 to 1, or by its own clock. */
  readonly act?: { readonly clip: string; readonly at?: number };
  readonly state: GuardState;
  readonly awareness: number;
  /** How far through its stride it is, in strides, and how fast it is going. */
  readonly stride: number;
  readonly speed: number;
  /** 0 standing, 1 down on the ground. */
  readonly down: number;
  readonly hasLantern: boolean;
}


/** What the guards are told of the castle. */
export interface GuardsSetting {
  graph: NavGraph;
  patrols: readonly Patrol[];
  level: Level;
  /** How light it is at a place. All of it, unless the castle says otherwise. */
  howLit?: HowLit;
  /** 0 at night to 1 by day. */
  daylight: number;
}

export interface Guards {
  readonly bodies: readonly GuardBody[];
  /** Bolts can hit them. */
  readonly targets: readonly Target[];
  /** Lets time pass. Says whether the player was caught. */
  advance(seconds: number, player: Player): { caught: boolean };
  /** Every guard back on its round, calm. */
  reset(): void;
  /** For the browser checks and the debug panel: each guard's state and place. */
  describe(): string;
  /** The latest changes of mind, oldest first, as `guard state`: for the checks and a debug report. */
  readonly changes: readonly string[];
  /** For the checks: a place of a guard's round a little way ahead of it, on its floor, that it can see. */
  spotAhead(guard: number): Place | undefined;
}

const TICK = 1 / TICKS_PER_SECOND;
const LONGEST_CATCH_UP = 0.25;
/** A stride is about 1.5 m. */
const STRIDE = 0.75;
/** How near a place counts as there. */
const NEAR = 0.08;
/** How long before he goes on a guard who was down begins to get up. */
const GETS_UP = 1.2;

interface Guard {
  patrol: Patrol;
  /** The places of its round. */
  rounds: ReadonlySet<number>;
  mind: Mind;
  x: number; y: number; z: number; yaw: number;
  /** Where it is walking, through the graph, and which of those places is next. */
  path: number[];
  next: number;
  /** Where the path leads, to see when it has to be found again. */
  goal: Place | undefined;
  sinceFound: number;
  /** Its place in its round, and how long it has still to stand at a post. */
  round: number;
  wait: number;
  /** While it runs straight at the player, it moves as the player does. */
  body: Player | undefined;
  /** The last place of the graph it was at, and whether it has left the graph since, so that its path's first step is run. */
  lastPlace: number;
  isOff: boolean;
  /** How long it has been trying to get back on the graph. */
  offFor: number;
  arrived: boolean;
  struck: boolean;
  sight: number;
  /** Whether it can run straight at the player: it sees them, near, and nothing at the knees is between. */
  canRun: boolean;
  stride: number;
  speed: number;
  down: number;
  /** For looking about: when it began. */
  lookFrom: number;
}

export function createGuards({ graph, patrols, level, howLit = ALL_LIT, daylight }: GuardsSetting, t: GuardTuning = GUARDS): Guards {
  const hasLantern = daylight < 0.35;
  const at = (id: number) => ({ x: graph.x[id], z: -graph.y[id] });

  /** Places by floor and square of the plan, to find the one nearest a body quickly. */
  const buckets = new Map<string, number[]>();
  const bucketOf = (floor: number, x: number, y: number) => `${floor} ${Math.round(x)} ${Math.round(y)}`;
  graph.x.forEach((x, id) => {
    if (!graph.next[id].length) return;
    const key = bucketOf(graph.floor[id], x, graph.y[id]);
    buckets.set(key, [...(buckets.get(key) ?? []), id]);
  });

  /** Whether a body at its feet can walk straight to a place: nothing at the height of its knees on the way. */
  const canWalk = (from: Place, to: Place) => {
    const steps = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.1);
    for (let k = 1; k <= steps; k++) {
      const [x, z] = [from.x + ((to.x - from.x) * k) / steps, from.z + ((to.z - from.z) * k) / steps];
      if (level.nearest(x, z, from.y + 0.25, from.y + 0.6, 0.08)) return false;
    }
    return true;
  };
  /** The place of the graph nearest a body that it can walk straight to, if any is near. */
  function nearestPlace(body: Place): number | undefined {
    const floor = Math.floor(body.y / 2 + 0.2) + 1;
    const found: [number, number][] = [];
    // The floor of a sunken hall is the ground floor's, though it is lower.
    for (const f of [floor, floor - 1, ...(floor === 0 ? [1] : [])]) {
      for (let dx = -2; dx <= 2; dx++) {
        for (let dy = -2; dy <= 2; dy++) {
          for (const id of buckets.get(bucketOf(f, Math.round(body.x) + dx, Math.round(-body.z) + dy)) ?? []) {
            const height = graph.height[id];
            if (!Number.isNaN(height) && Math.abs(height - body.y) > 0.7) continue;
            found.push([Math.hypot(graph.x[id] - body.x, graph.y[id] + body.z), id]);
          }
        }
      }
    }
    found.sort((a, b) => a[0] - b[0]);
    for (const [distance, id] of found.slice(0, 8)) {
      if (distance > 2.5) break;
      const height = graph.height[id];
      if (canWalk(body, { ...at(id), y: Number.isNaN(height) ? body.y : height })) return id;
    }
    return undefined;
  }

  /** Whether nothing solid is between two places: looked along in small steps for anything that crosses the line. */
  const isClear: IsClear = (from, to) => {
    const length = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    const steps = Math.ceil(length / 0.15);
    for (let k = 1; k < steps; k++) {
      const share = k / steps;
      // Not right at either end, where the bodies themselves stand.
      if (share * length < 0.25 || (1 - share) * length < 0.25) continue;
      const [x, y, z] = [from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * share, from.z + (to.z - from.z) * share];
      if (level.nearest(x, z, y - 0.03, y + 0.03, 0.03)) return false;
    }
    return true;
  };

  const guards: Guard[] = patrols.map((patrol) => {
    const start = patrol.loop[0];
    return {
      patrol, rounds: new Set(patrol.loop), mind: CALM, ...at(start), y: graph.height[start], yaw: 0, path: [], next: 0, goal: undefined, sinceFound: 0,
      round: 1 % patrol.loop.length, wait: 0, body: undefined, lastPlace: start, isOff: false, offFor: 0, arrived: false, struck: false, sight: 0, canRun: false, stride: 0, speed: 0, down: 0, lookFrom: 0,
    };
  });
  const reset = () => {
    for (const guard of guards) {
      const start = guard.patrol.loop[0];
      Object.assign(guard, { mind: CALM, ...at(start), y: graph.height[start], path: [], next: 0, goal: undefined, round: 1 % guard.patrol.loop.length, wait: 0, body: undefined, lastPlace: start, isOff: false, struck: false, sight: 0, speed: 0, down: 0 });
    }
  };

  const changes: string[] = [];
  let time = 0;
  let waiting = 0;
  let ticks = 0;

  /** Turns the guard towards a way, no faster than it can. */
  const turnTo = (guard: Guard, yaw: number) => {
    const most = t.turnSpeed * TICK;
    guard.yaw += Math.max(-most, Math.min(most, turnBetween(guard.yaw, yaw)));
  };
  const lookAbout = (guard: Guard) => turnTo(guard, guard.yaw + Math.sin((time - guard.lookFrom) * 1.3) * 0.6);

  /** One tick's walk towards a place, the feet on the ground. Says whether it is there. */
  function stepTowards(guard: Guard, to: { x: number; z: number }, speed: number): boolean {
    const [dx, dz] = [to.x - guard.x, to.z - guard.z];
    const distance = Math.hypot(dx, dz);
    const step = speed * TICK;
    if (distance > 1e-6) turnTo(guard, yawTowards(guard, { ...to, y: 0 }));
    const share = distance <= step ? 1 : step / distance;
    guard.x += dx * share;
    guard.z += dz * share;
    guard.speed = Math.min(distance, step) / TICK;
    guard.stride += (Math.min(distance, step)) / STRIDE;
    const ground = level.surfaceBelow(guard.x, guard.z, guard.y + 0.45, guard.y - 0.6);
    if (ground !== undefined) guard.y = ground;
    return distance <= step + NEAR;
  }

  /** Walks along the path it has. Says whether it has come to its end. */
  function walkPath(guard: Guard, speed: number): boolean {
    while (guard.next < guard.path.length) {
      const id = guard.path[guard.next];
      if (guard.isOff) {
        // Back to the graph as the player would walk, meeting what the player meets. A guard that cannot get there in
        // some seconds is put there: it is stuck on something, and there is no better way for a prototype.
        const place = { ...at(id), y: Number.isNaN(graph.height[id]) ? guard.y : graph.height[id] };
        runAt(guard, place, speed);
        guard.offFor += TICK;
        if (Math.hypot(place.x - guard.x, place.z - guard.z) > NEAR + 0.05 && guard.offFor < 6) return false;
        Object.assign(guard, place, { isOff: false, body: undefined });
      } else if (!stepTowards(guard, at(id), speed)) return false;
      guard.lastPlace = id;
      guard.next++;
      // Only one place a tick, or it would go faster than its pace.
      if (guard.next < guard.path.length) return false;
    }
    return true;
  }

  /**
   * A path from where the guard is, through the graph, to a place. Between two places of its path it may start from either:
   * from the one ahead, unless the new path turns straight back to the one behind. Off the graph, from the nearest place
   * it can walk straight to, or else the last it was at, the first step run as the player would.
   */
  function pathTo(guard: Guard, to: number, isGoal?: ReadonlySet<number>): number[] | undefined {
    const find = (from: number) => (isGoal ? findPathToAny(graph, from, isGoal) : findPath(graph, from, to));
    if (guard.body || guard.isOff) {
      const near = nearestPlace(guard);
      guard.isOff = true;
      guard.offFor = 0;
      return find(near ?? guard.lastPlace);
    }
    const [behind, ahead] = [guard.path[guard.next - 1], guard.path[guard.next]];
    if (ahead === undefined) return find(behind ?? guard.lastPlace);
    const path = find(ahead);
    return path && behind !== undefined && path[1] === behind ? path.slice(1) : path;
  }

  /** Finds a path to a place, unless the path it has already goes there. */
  function setPath(guard: Guard, to: number | undefined, goal: Place | undefined) {
    guard.goal = goal;
    guard.sinceFound = 0;
    if (to === undefined || (guard.path.at(-1) === to && guard.next < guard.path.length)) return;
    [guard.path, guard.next] = [pathTo(guard, to) ?? [], 0];
    if (!guard.isOff) guard.body = undefined;
  }

  /** Runs straight at a place, as the player would, meeting what the player meets. */
  function runAt(guard: Guard, to: Place, speed: number) {
    const yaw = yawTowards(guard, to);
    turnTo(guard, yaw);
    guard.body ??= { ...placePlayer(guard.x, guard.y, guard.z, yaw), standing: true };
    const before = { x: guard.body.x, z: guard.body.z };
    guard.body = tick(level, { ...guard.body, yaw }, { right: 0, forward: Math.min(1, speed / FAST_SPEED), fast: true });
    const moved = Math.hypot(guard.body.x - before.x, guard.body.z - before.z);
    Object.assign(guard, { x: guard.body.x, y: guard.body.y, z: guard.body.z, speed: moved / TICK });
    guard.stride += moved / STRIDE;
  }

  /** Back to the nearest place of its round. */
  function goBack(guard: Guard) {
    const path = pathTo(guard, -1, guard.rounds) ?? [guard.lastPlace];
    [guard.path, guard.next, guard.goal] = [path, 0, undefined];
    if (!guard.isOff) guard.body = undefined;
  }

  /** It leaves the paths to run straight at something. */
  function leaveGraph(guard: Guard) {
    [guard.path, guard.next, guard.goal] = [[], 0, undefined];
    guard.isOff = true;
    guard.offFor = 0;
  }

  /** One tick of a guard's walk, by what it has in mind. */
  function move(guard: Guard, player: Player) {
    const { mind } = guard;
    guard.speed = 0;
    guard.arrived = false;
    guard.sinceFound += TICK;
    guard.down = mind.state === 'stunned'
      ? Math.min(1, guard.down + TICK / 0.35, mind.timer / GETS_UP)
      : Math.max(0, guard.down - TICK / 0.6);
    switch (mind.state) {
      case 'stunned':
        guard.body = undefined;
        guard.path = [];
        return;
      case 'patrolling': {
        if (guard.wait > 0) {
          guard.wait -= TICK;
          lookAbout(guard);
          return;
        }
        const { loop, posts } = guard.patrol;
        // Off its round (back from a chase, say): to the round first.
        if (guard.path.length || guard.isOff) {
          if (!guard.path.length) goBack(guard);
          if (walkPath(guard, t.patrolSpeed)) {
            const last = guard.path.at(-1)!;
            guard.round = (loop.indexOf(last) + 1) % loop.length;
            guard.path = [];
          }
          return;
        }
        if (stepTowards(guard, at(loop[guard.round]), t.patrolSpeed)) {
          guard.lastPlace = loop[guard.round];
          if (posts.includes(guard.round)) [guard.wait, guard.lookFrom] = [t.postWait, time];
          guard.round = (guard.round + 1) % loop.length;
        }
        return;
      }
      case 'suspicious':
        if (mind.lastKnown) turnTo(guard, yawTowards(guard, mind.lastKnown));
        return;
      case 'searching': {
        const goal = mind.lastKnown;
        if (!goal) return;
        if (!guard.goal || Math.hypot(goal.x - guard.goal.x, goal.z - guard.goal.z) > 1 || (guard.sinceFound > 2 && guard.next < guard.path.length)) {
          setPath(guard, nearestPlace(goal), goal);
          guard.lookFrom = time;
        }
        if (walkPath(guard, t.searchSpeed)) {
          guard.arrived = true;
          lookAbout(guard);
        }
        return;
      }
      case 'chasing': {
        const goal = mind.lastKnown ?? player;
        if (guard.canRun) {
          leaveGraph(guard);
          runAt(guard, goal, t.chaseSpeed);
          return;
        }
        if (!guard.goal || guard.sinceFound > 0.5) setPath(guard, nearestPlace(goal), goal);
        // At the end of its path and still not there: straight on, as the player would, if it can.
        if (walkPath(guard, t.chaseSpeed) && guard.canRun) {
          leaveGraph(guard);
          runAt(guard, goal, t.chaseSpeed);
        }
        return;
      }
      case 'returning':
        if (!guard.path.length || guard.goal) goBack(guard);
        if (!guard.path.length || walkPath(guard, t.patrolSpeed)) {
          const last = guard.path.at(-1);
          if (last !== undefined) guard.round = (guard.patrol.loop.indexOf(last) + 1) % guard.patrol.loop.length;
          guard.path = [];
          guard.arrived = true;
        }
        return;
    }
  }

  /** What the guard sees and hears, and what it makes of it. */
  function sense(guard: Guard, player: Player, pace: Pace, seconds: number): boolean {
    const near = Math.hypot(player.x - guard.x, player.z - guard.z);
    const isAwake = near < t.awakeReach && guard.mind.state !== 'stunned';
    // Crouching comes with the fox (PR #74); read here only if the player has it.
    const isCrouched = (player as Player & { crouching?: boolean }).crouching === true;
    const sight = isAwake && near < t.sightRange ? sightOf(guard, player, lightBefore(guard, howLit, isClear, t), isClear, isCrouched ? crouchedTuning(t) : t) : 0;
    const hearing = isAwake ? hearingOf(guard, player, pace, isClear, t) : 0;
    const canTouch = isAwake && near < t.catchReach && Math.abs(player.y - guard.y) < t.catchHeight
      && isClear({ x: guard.x, y: guard.y + t.eyeHeight, z: guard.z }, { x: player.x, y: player.y + t.chestHeight, z: player.z });
    const was = guard.mind.state;
    const { mind, caught } = think(guard.mind, { sight, hearing, player, canTouch, struck: guard.struck, arrived: guard.arrived }, seconds, t);
    guard.struck = false;
    guard.sight = sight;
    guard.canRun = sight > 0 && near < t.directReach && Math.abs(player.y - guard.y) < 0.6 && canWalk(guard, player);
    guard.mind = mind;
    if (mind.state !== was) {
      changes.push(`${guards.indexOf(guard)} ${mind.state}`);
      if (changes.length > 60) changes.shift();
      guard.goal = undefined;
      guard.lookFrom = time;
      if (mind.state === 'returning') guard.path = [];
      if (mind.state === 'patrolling') guard.path = [];
    }
    return caught;
  }

  const targets: Target[] = guards.map((guard) => ({
    hitAlong: (ray: Ray, far: number) => rayHitsBody(ray, guard, t.radius, t.height * (1 - 0.7 * guard.down), far),
    strike: () => { guard.struck = true; },
  }));

  const SENSE_EVERY = Math.max(1, Math.round(TICKS_PER_SECOND / t.sensesPerSecond));

  return {
    targets,
    changes,
    get bodies() {
      return guards.map((guard): GuardBody => ({
        x: guard.x, y: guard.y, z: guard.z, yaw: guard.yaw, state: guard.mind.state, awareness: guard.mind.awareness,
        stride: guard.stride, speed: guard.speed, down: guard.down, hasLantern,
      }));
    },
    advance(seconds, player) {
      let caught = false;
      waiting += Math.min(seconds, LONGEST_CATCH_UP);
      while (waiting >= TICK - 1e-9 && !caught) {
        waiting -= TICK;
        time += TICK;
        ticks++;
        if (ticks % SENSE_EVERY === 0) {
          const speed = Math.hypot(player.vx, player.vz);
          const isCrouched = (player as Player & { crouching?: boolean }).crouching === true;
          const pace: Pace = speed <= 0.05 ? 'still' : isCrouched ? 'creeping' : speed > WALK_SPEED * 1.3 ? 'running' : 'walking';
          for (const guard of guards) caught = sense(guard, player, pace, SENSE_EVERY * TICK) || caught;
        }
        for (const guard of guards) move(guard, player);
      }
      return { caught };
    },
    reset,
    spotAhead(i) {
      const guard = guards[i];
      if (!guard || guard.mind.state !== 'patrolling' || guard.path.length) return undefined;
      const { loop } = guard.patrol;
      // The furthest within 6 units, so that the guard is seen coming.
      let found: Place | undefined;
      for (let k = 1; k < 16; k++) {
        const id = loop[(guard.round + k) % loop.length];
        const spot = { ...at(id), y: graph.height[id] };
        const far = Math.hypot(spot.x - guard.x, spot.z - guard.z);
        if (spot.y !== guard.y) break;
        if (far > 6) break;
        if (far > 1.2 && isClear({ ...guard, y: guard.y + t.eyeHeight }, { ...spot, y: spot.y + t.chestHeight })) found = spot;
      }
      return found;
    },
    describe: () => guards.map((guard, i) => `${i} ${guard.mind.state} ${guard.mind.awareness.toFixed(2)} at ${guard.x.toFixed(2)} ${guard.y.toFixed(2)} ${guard.z.toFixed(2)}`).join('; '),
  };
}
