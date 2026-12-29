// The climb as the page plays it: the run on its wall, turned into a body on the castle's stone, a camera behind it, and
// words. `climbStart` says where it begins, for whoever brings the camera there first.
import type { OpenCastle } from '../../castle/createCastle';
import { LANTERN } from '../../castle/lamps';
import type { Doing, Feeling } from '../../crew/acts';
import type { GuardBody } from '../../guards/guards';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import type { HeardAt } from '../../sounds/ears';
import type { Round } from '../frame';
import type { Body, Minigame, Playing, Spot } from '../minigame';
import { buttonsOf, pressedOf } from './buttons';
import { startClimb, timeOver, type ClimbRun } from './climb';
import { layHolds, type Climb } from './holds';
import { GUARD, PAWS_UP } from './measures';
import { seenAt } from './offers';
import { createClimbEars } from './sounds';
import { BEAM_OUT } from '../../props/climbingHolds';
import { createClimbView, type ClimbView } from './view';
import { cameraAt, clearanceAt, findWalls, leafKey, placeOn, wallUnder, type ClimbWall, type Cover, type Leaves } from './wall';
import { resultWords, saysNow, TASK, taskToWindow } from './words';

/** However short the climber, it is lifted by no more than this. */
const LIFTS_MOST = metres(0.75);
/** How far out from the wall the body's middle is: holding on, standing on a ledge, in the air, and on the rope. */
const OUT = { holds: metres(0.3), stands: metres(0.3), flies: metres(0.45), swings: metres(0.8) } as const;
/** How far out from the wall the guard goes by, and how far off he and a stone that lands are heard as if near: from the top of the wall too. */
const GUARD_OUT = metres(2.2);
const NEAR = { guard: metres(9), stone: metres(7) } as const;
/** The camera: how far out from the climber, how far over them, and how far ahead of the way they go it looks. */
const CAMERA = { out: metres(4.9), over: metres(0.15), ahead: metres(0.9), pitch: 0.02, eases: 3.2 } as const;

/** High up, the camera is far out and well over the climber at first, for the window that they climb to to be in the picture from the start. */
const HIGH_CAMERA = { over: [metres(2.5), metres(1.3)], pitch: [0.05, 0] } as const;
/** Once they climb it comes this near, for the holds to be far enough apart for a thumb; and is this far over them. */
const NEARS = { out: metres(5), over: metres(0.35), eases: 1.8 } as const;
/** The first buttons come up once it is no more than so far from there. */
const NEAR_ENOUGH = metres(0.8);
/** In the first round nothing goes on until the first hold is pressed, but for so long at the most: the paws would tire while a new player still looks. Before that they come to the hold that they reach for. */
const WAITS = { most: 20, from: 0.4 } as const;
/** How far out from the wall a hold's button is: in the middle of the stone itself, or it would be seen beside it. */
const BUTTON_OUT = metres(0.12);
/** After a clean spring high up, the camera dips after the crumbs that fall: so far, for so long, and not again for a while, for a run of them would rock the picture. */
const WATCHED = { dips: 0.24, seconds: 1.1, apart: 3.5 } as const;
/** As the climber goes in at the window the camera comes in after them: this near, this far over the sill, and beside the curtain. */
const GOES_IN = { share: 0.36, aside: metres(0.3), over: metres(1.1), eases: 2.2 } as const;

/** What hangs on a castle's outside walls. */
export const coversOf = ({ cloths, lamps }: Pick<OpenCastle['dressed'], 'cloths' | 'lamps'>): Cover[] => [
  ...cloths.hung.filter(({ room }) => room === null).map(({ at, width, height }) => ({ at, width, height })),
  // A lantern is over more of the wall above its bracket's foot, and less of that below.
  ...lamps.filter(({ room }) => room === null).map(({ kind, at: [x, y, z] }) => ({ at: [x, y, z + (kind === 'Lantern' ? LANTERN.high + metres(0.2) : metres(0.6))] as const, width: metres(0.7), height: metres(1.2) })),
];

/** Where the castle's own ivy, wisteria and roses are on its walls. */
export function leavesOf({ wallParts }: Pick<OpenCastle['dressed'], 'wallParts'>): Leaves {
  const leaves = new Set<string>();
  for (const { kind, parts } of wallParts.parts) {
    if (kind === 'streaks') continue;
    for (const { mesh, from, to } of parts) {
      const { positions, index } = wallParts.meshes[mesh];
      // The middle of each triangle and its corners: they are smaller than two squares.
      for (let i = from; i < to; i += 3) {
        const corners = [0, 1, 2].map((k) => index[i + k] * 3);
        const [x, y, z] = [0, 1, 2].map((axis) => corners.reduce((sum, at) => sum + positions[at + axis], 0) / 3);
        leaves.add(leafKey(x, -z, y));
        for (const at of corners) leaves.add(leafKey((positions[at] + x) / 2, -(positions[at + 2] + z) / 2, (positions[at + 1] + y) / 2));
      }
    }
  }
  return leaves;
}

/** A castle's walls, looked at as they are wanted: clear of what hangs and grows on them; then among its ivy; then behind its banners. */
function wallsIn({ dressed, level }: Pick<OpenCastle, 'dressed' | 'level'>): (i: number) => ClimbWall | undefined {
  const [covers, leaves, none] = [coversOf(dressed), leavesOf(dressed), new Set<string>()];
  const searches = [{ covers, leaves }, { covers, leaves: none }, { covers: [], leaves: none }].map((onThem) => findWalls(dressed.storeys, level, onThem));
  const found: ClimbWall[] = [];
  return (i) => {
    while (found.length <= i && searches.length) {
      const { value } = searches[0].next();
      if (value) found.push(value);
      else searches.shift();
    }
    return found[i];
  };
}

const wallsOf = new WeakMap<object, (i: number) => ClimbWall | undefined>();
/** A climb is on one of so many of the best walls, by its seed, if they will do. */
const BEST = 3;
/** Seeds tried on each wall before the next is. */
const SEEDS = 2;

/** The climb to the castle's open window, if it has one over a wall that can be climbed: clear of what hangs and grows there, or else among its ivy. */
export function climbToWindow({ dressed, level }: Pick<OpenCastle, 'dressed' | 'level'>, round: Round, seed: number): Climb | undefined {
  const window = dressed.windows.find(({ isOpen }) => isOpen === 'climb');
  if (!window || !dressed.climbTo) return undefined;
  const { from, to } = dressed.storeys.cells.get(window.cell)!.sides[window.side];
  const at = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2] as const;
  const covers = coversOf(dressed);
  for (const onThem of [{ covers, leaves: leavesOf(dressed) }, { covers, leaves: new Set<string>() }, { covers: [], leaves: new Set<string>() }]) {
    const wall = wallUnder(level, dressed.climbTo, window.foot, at, onThem);
    for (let k = 0; wall && k < SEEDS; k++) {
      const climb = layHolds(wall, round, seed + k * 1009);
      if (climb) return climb;
    }
  }
  return undefined;
}

/** The climb that a castle has for a round and a seed, if it has a wall for one. */
export function climbIn(castle: Pick<OpenCastle, 'dressed' | 'level'>, round: Round, seed: number): Climb | undefined {
  return climbsIn(castle, round, seed).next().value ?? undefined;
}

/** Every climb it has, one on each wall, the one of `climbIn` first. Each wall takes some milliseconds to look at, when it is asked for. */
export function* climbsIn(castle: Pick<OpenCastle, 'dressed' | 'level'>, round: Round, seed: number): Generator<Climb, undefined> {
  let wallAt = wallsOf.get(castle.dressed);
  if (!wallAt) wallsOf.set(castle.dressed, wallAt = wallsIn(castle));
  for (let i = 0; ; i++) {
    const wall = wallAt(i < BEST ? (seed + i) % BEST : i);
    if (!wall && i >= BEST) return undefined;
    for (let k = 0; wall && k < SEEDS; k++) {
      const climb = layHolds(wall, round, seed + k * 1009);
      if (!climb) continue;
      yield climb;
      break;
    }
  }
}

/** The camera keeps out of what stands before the wall. */
const outOf = ({ air }: ClimbWall) => Math.min(CAMERA.out, air - metres(0.4));
/** The camera on a wall, looking at a place on it; `share` of its usual way out, and turned along it the less. */
function viewFrom(wall: ClimbWall, u: number, v: number, out: number, pitch: number, share = 1): View {
  const { seenFrom } = wall;
  return { ...(seenFrom ? cameraAt({ ...wall, seenFrom: { slant: seenFrom.slant * Math.max(0, (share - GOES_IN.share) / (1 - GOES_IN.share)), out: (seenFrom.out + out - outOf(wall)) * share } }, u, v) : placeOn(wall, u, v, out)), pitch };
}
/** How far over the climber the camera is, and its pitch, with the paws so high up the wall. */
function usualAt({ wall, holds, top }: Climb, v: number): { over: number; pitch: number } {
  if (!wall.seenFrom) return CAMERA;
  const share = Math.max(0, Math.min(1, (v - holds[0].v) / (top.v - holds[0].v)));
  const [over, pitch] = [HIGH_CAMERA.over, HIGH_CAMERA.pitch].map(([first, last]) => first + (last - first) * share);
  return { over, pitch };
}

/** From over the climber, straight down the wall past their tail: how far up and out, and how steep. */
const ABOVE = { up: metres(2.3), out: metres(1.5), pitch: -1.36 } as const;

/** Where a climb begins, on the ledge at its foot or part of the way up: the climber's feet and the way they face, and where the camera is then. High up, `above` is a look down from over them first. */
export function climbStart(climb: Climb): { body: Spot; camera: View; above?: View } {
  const { wall, top } = climb;
  const { u: own, v } = startClimb(climb).spot;
  const u = own + Math.sign(top.u - own) * CAMERA.ahead;
  const { over, pitch } = usualAt(climb, v);
  return {
    body: { ...placeOn(wall, own, v - PAWS_UP, OUT.stands) },
    camera: viewFrom(wall, u, v + over, outOf(wall), pitch),
    ...(wall.goal === 'window' ? { above: { ...placeOn(wall, own, v + ABOVE.up, ABOVE.out), pitch: ABOVE.pitch } } : {}),
  };
}

/** `lift`: how much higher the body is than for paws at `PAWS_UP`, as a shorter climber's must be to have its own on the hold. */
function bodyOf(run: ClimbRun, off: number, lift: number): Body {
  const { climb, doing, spot, time } = run;
  const { wall, holds } = climb;
  const at = placeOn(wall, spot.u, spot.v - PAWS_UP + lift, off);
  const out: readonly [number, number] = [Math.sin(at.yaw), Math.cos(at.yaw)];
  const onWall: Doing = { hold: { on: 'wall', out } };
  switch (doing.kind) {
    case 'holds': return holds[doing.hold].kind === 'ledge' ? { ...at, standing: true, vy: 0, doing: {} } : { ...at, standing: false, vy: 0, doing: onWall };
    case 'reaches': return { ...at, standing: false, vy: 0, doing: onWall };
    case 'leaps': {
      // Tucked as it goes, and the paws out for the wall again before it lands.
      const share = (time - doing.began) / doing.takes;
      return { ...at, standing: false, vy: share < 0.55 ? 1 : 0, doing: share > 0.6 ? onWall : {} };
    }
    case 'throws': return { ...at, standing: false, vy: 0, doing: onWall };
    case 'swings': {
      const beam = holds[doing.beam];
      const to = placeOn(wall, beam.u, beam.v, off);
      const [dx, dy, dz] = [to.x - at.x, beam.v - spot.v, to.z - at.z];
      const far = Math.hypot(dx, dy, dz) || 1;
      return { ...at, standing: false, vy: 0, doing: { hold: { on: 'rope', up: [dx / far, dy / far, dz / far], isPulled: false } } };
    }
    case 'is pulled up': return { ...at, standing: false, vy: 0, doing: { hold: { on: 'rope', up: [0, 1, 0], isPulled: true } } };
    case 'flies': return { ...at, standing: false, vy: doing.vv, doing: {} };
    case 'falls': return { ...at, standing: false, vy: -4, doing: {} };
    case 'lies': return { ...at, standing: true, vy: 0, doing: {} };
    default: {
      // Over the battlements: up until the feet are on them, and then down on to the walk.
      const share = doing.kind === 'goes over' ? Math.min(1, (time - doing.began) / timeOver(climb.wall)) : 1;
      const { arrival, v: rim } = doing.top;
      const [up, on] = [Math.min(1, share / 0.6), Math.max(0, (share - 0.45) / 0.55)];
      const crest = rim + metres(0.05);
      const y = on > 0 ? crest + (arrival.y - crest) * on * on : at.y + (crest - at.y) * (1 - (1 - up) ** 2);
      return {
        x: at.x + (arrival.x - at.x) * on, y, z: at.z + (arrival.z - at.z) * on, yaw: arrival.yaw,
        standing: share >= 1, vy: 0, doing: share < 0.35 ? onWall : {},
      };
    }
  }
}

/** What shows on the climber's face, when it is seen. */
function feelingOf({ doing, grip, guard, spot, streak }: ClimbRun): Feeling {
  if (doing.kind === 'goes over' || doing.kind === 'done') return 'delighted';
  if (doing.kind === 'falls' || (guard && Math.abs(guard.u - spot.u) < GUARD.hears)) return 'afraid';
  if (grip < 0.35) return 'straining';
  return streak > 1 ? 'sly' : 'alert';
}

function play(castle: OpenCastle, climb: Climb, isUnhurried = false): Playing & { run: ClimbRun } {
  const run = startClimb(climb);
  /** How long it has waited for the first press, and whether it still does. */
  let waited = 0;
  /** Whether the camera has come near enough for the first buttons. */
  let isNear = false;
  const isWaiting = () => climb.round === 1 && run.leaps === 0 && run.doing.kind === 'holds' && run.time > WAITS.from && waited < WAITS.most;
  const { wall } = climb;
  let view: ClimbView | undefined;
  let off: number = OUT.stands;
  /** How far the paws of whoever climbs were last seen over their feet, on the wall; and how far it is lifted for that. */
  let pawsUp: number = PAWS_UP;
  let lift = 0;
  let seen: { u: number; v: number; out: number; share: number; pitch: number } | undefined;
  let stride = 0;
  /** When the last clean spring's crumbs began to be watched. */
  let watched = -Infinity;
  const ears = createClimbEars(run, () => stride);

  /** The guard as the guards' drawing takes him: on the ground below, a few steps out from the wall. */
  function guardBody(): GuardBody[] {
    const { guard } = run;
    if (!guard) return [];
    const at = placeOn(wall, guard.u, 0, GUARD_OUT);
    const y = castle.level.surfaceBelow(at.x, at.z, wall.foot + metres(4), wall.foot - metres(12)) ?? wall.foot;
    // He walks along the wall, and turns to it to look up.
    const yaw = guard.isLooking ? at.yaw : at.yaw - (guard.way * Math.PI) / 2;
    return [{ x: at.x, y, z: at.z, yaw, state: guard.isLooking ? 'suspicious' : 'patrolling', awareness: 0, stride, speed: guard.isLooking ? 0 : 1, down: 0, hasLantern: true }];
  }

  return {
    round: climb.round,
    tick(seconds, { deeds }) {
      const pressed = pressedOf(run, deeds);
      if (pressed === undefined && isWaiting()) {
        waited += seconds;
        return;
      }
      run.tick(seconds, pressed);
      const { doing, spot } = run;
      const isOn = doing.kind === 'holds' && climb.holds[doing.hold].kind === 'ledge';
      const want = (doing.kind === 'swings' ? OUT.swings : isOn || doing.kind === 'lies' ? OUT.stands : ['leaps', 'flies', 'falls'].includes(doing.kind) ? OUT.flies : OUT.holds) + clearanceAt(wall, spot.u, spot.v);
      off += (want - off) * (1 - Math.exp(-9 * seconds));
      const isAtHold = !isOn && ['holds', 'reaches', 'leaps', 'throws'].includes(doing.kind);
      lift += ((isAtHold ? PAWS_UP - pawsUp : 0) - lift) * (1 - Math.exp(-9 * seconds));
      if (run.guard && !run.guard.isLooking) stride += seconds * 1.5;
    },
    get body() {
      const body = bodyOf(run, off, lift);
      return { ...body, doing: { ...body.doing, feels: feelingOf(run) } };
    },
    camera(seconds) {
      const { doing, spot, offers } = run;
      // It looks a little on, to the hold that leads on best. Over a swing it is steady, or the button to be pressed in time would slide away under the thumb.
      const to = offers.length ? climb.holds[offers[0].hold] : undefined;
      const [u, v] = doing.kind === 'swings' ? [climb.holds[doing.beam].u, climb.holds[doing.beam].v - metres(1.7)] : [spot.u, spot.v];
      const lead = (from: number, on: number | undefined) => (on === undefined ? 0 : Math.max(-CAMERA.ahead, Math.min(CAMERA.ahead, (on - from) * 0.5)));
      const sprung = run.happenings.filter(({ kind }) => kind === 'spring').at(-1);
      if (sprung && sprung.at > watched && sprung.at - watched > WATCHED.apart) watched = sprung.at;
      const watching = wall.seenFrom && run.time - watched < WATCHED.seconds ? Math.sin((Math.PI * (run.time - watched)) / WATCHED.seconds) ** 2 : 0;
      const isOver = doing.kind === 'goes over' || doing.kind === 'done';
      const usual = usualAt(climb, spot.v);
      // Far out over a tall wall at first, and nearer, the same way, as soon as it is theirs.
      const nearer = wall.seenFrom && run.time > WAITS.from && !isOver ? Math.max(0, wall.seenFrom.out - NEARS.out) : 0;
      const goesIn = isOver && wall.goal === 'window';
      const over = goesIn ? GOES_IN.over : nearer ? NEARS.over : usual.over + (isOver ? metres(1.4) : 0);
      const want = {
        u: isOver ? doing.top.u + (goesIn ? GOES_IN.aside : 0) : u + lead(u, to?.u),
        v: (goesIn ? doing.top.v : v) + over + (doing.kind === 'swings' ? 0 : lead(spot.v, to?.v)),
        out: outOf(wall) - nearer + (wall.air > CAMERA.out ? clearanceAt(wall, u, v) * 0.5 : 0),
        share: goesIn ? GOES_IN.share : 1, pitch: isOver ? -0.12 : usual.pitch - WATCHED.dips * watching,
      };
      const share = seen ? 1 - Math.exp(-(goesIn ? GOES_IN.eases : CAMERA.eases) * seconds) : 1;
      seen ??= want;
      const eased = (key: keyof typeof want, by = share) => seen![key] + (want[key] - seen![key]) * by;
      const comes = goesIn ? share : 1 - Math.exp(-NEARS.eases * seconds);
      seen = { u: eased('u'), v: eased('v'), out: eased('out', comes), share: eased('share'), pitch: isOver && !goesIn ? want.pitch : eased('pitch') };
      isNear ||= Math.abs(seen.out - want.out) < NEAR_ENOUGH;
      return viewFrom(wall, goesIn ? seen.u : Math.max(metres(1), Math.min(wall.width - metres(1), seen.u)), seen.v, seen.out, seen.pitch, seen.share);
    },
    get says() {
      const now = saysNow(run, waited);
      return { task: wall.goal === 'window' ? taskToWindow((climb.top.v - run.spot.v) / metres(1)) : TASK, ...(now && { now }) };
    },
    // Played on the holds themselves: no stick, no button in the corner, and the mouse is free.
    isByTouch: true,
    button: 'Leap',
    seesThrough: true,
    // Over the climber's head are the holds that they go on to.
    saysLow: true,
    get deeds() {
      if (run.result || !isNear || (climb.round === 1 && run.leaps === 0 && run.time <= WAITS.from)) return [];
      return buttonsOf(run, (hold) => {
        const { u, v } = seenAt(climb.holds[hold]);
        return placeOn(wall, u, v, climb.holds[hold].kind === 'beam' ? BEAM_OUT : BUTTON_OUT);
      });
    },
    get meter() { return run.doing.kind === 'goes over' || run.doing.kind === 'done' ? undefined : run.grip; },
    meterName: 'Grip',
    get seconds() { return run.time; },
    par: run.par,
    isUnhurried,
    another: 'Another wall',
    counts: { clean: ['one clean spring', 'clean springs'], mistakes: ['one fall', 'falls'], noises: ['heard once by a guard', 'times heard by a guard'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, run.isHelped, wall.goal === 'window'); },
    get ends() { return run.doing.kind === 'done' || run.doing.kind === 'goes over' ? run.doing.top.arrival : climb.top.arrival; },
    get others() { return guardBody(); },
    heard: (animal) => ears(animal).map(({ on, ...one }): HeardAt => {
      if (!on) return one;
      const { x, y, z } = placeOn(wall, on.u, on.v, on.who === 'guard' ? GUARD_OUT : OUT.flies);
      return { ...one, at: { x, y, z }, near: NEAR[on.who] };
    }),
    draw(stage, seconds, paws) {
      const { doing } = run;
      if (doing.kind === 'holds' && climb.holds[doing.hold].kind !== 'ledge') pawsUp += (Math.max(PAWS_UP - LIFTS_MOST, Math.min(PAWS_UP, paws.y - bodyOf(run, off, lift).y)) - pawsUp) * (1 - Math.exp(-9 * seconds));
      (view ??= createClimbView(stage, run)).draw(run, seconds, paws);
    },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

/** A climb already laid, as the page plays it: the heist's opening. */
export const climbing = (castle: OpenCastle, own: Climb): Playing => play(castle, own, true);

export const climb: Minigame = {
  name: 'climb',
  label: 'The climb',
  begin(castle, round, seed) {
    const own = climbIn(castle, round, seed);
    return own && play(castle, own);
  },
};
