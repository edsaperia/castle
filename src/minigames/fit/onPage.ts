// Mouse's lock as the page plays it: the run on its door, with Mouse before it, an eye that comes in close and goes back
// as the door swings, and words.
import type { OpenCastle } from '../../castle/createCastle';
import { metres } from '../../scale';
import type { Round } from '../frame';
import type { Minigame, Playing, Seen } from '../minigame';
import { layPuzzle, type Puzzle } from './cut';
import { startFit, type FitRun } from './fit';
import { EYE, FACE, HAND, LOOKS } from './measures';
import { doorFor, lockPlace, type LockedDoor } from './place';
import { createFitEars } from './sounds';
import { createFitView, type FitView } from './view';
import { INTRO, resultWords, saysNow, TASK } from './words';

/** Where the eye begins and ends: over Mouse's shoulder, so far out from the lock, to its side and over it. On the way it goes higher, over Mouse's head. */
const BEHIND = { out: metres(2.05), side: metres(0.62), up: metres(0.55), over: metres(0.6) } as const;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => { const own = Math.min(1, Math.max(0, k)); return own * own * (3 - 2 * own); };

export function fitting(locked: LockedDoor, puzzle: Puzzle): Playing & { run: FitRun; locked: LockedDoor } {
  const run = startFit(puzzle);
  const { stand } = locked;
  const lock = lockPlace(locked);
  const [ox, oz] = lock.out;
  const ears = createFitEars(run, lock);
  let view: FitView | undefined;
  /** Seconds since it was begun, before the clock starts. */
  let waited = 0;
  let clock = 0;
  let isClose = false;
  const comesIn = LOOKS.waits + LOOKS.comesIn;

  function camera(seconds: number): Seen {
    clock += seconds;
    const out = HAND * (FACE + EYE * run.back);
    // It breathes a little, so that the picture is never quite still.
    const near = { x: lock.x + ox * out, y: lock.y + 0.0004 * Math.sin(clock * 1.7), z: lock.z + oz * out, yaw: Math.atan2(ox, oz), pitch: 0 };
    const k = smooth((waited - LOOKS.waits) / LOOKS.comesIn) * (1 - smooth((run.door * 1.6)));
    // Near the lock Mouse's head would be in the way, and close to it only its paws are seen.
    isClose = k > 0.9;
    if (k >= 1) return { ...near, distance: 0 };
    const far = { x: lock.x + ox * BEHIND.out + oz * BEHIND.side, y: lock.y + BEHIND.up, z: lock.z + oz * BEHIND.out - ox * BEHIND.side };
    const at = { x: mix(far.x, near.x, k), y: mix(far.y, near.y, k) + BEHIND.over * Math.sin(Math.PI * k) * (1 - k), z: mix(far.z, near.z, k) };
    const [dx, dy, dz] = [lock.x - at.x, lock.y - at.y, lock.z - at.z];
    return { ...at, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), ...(k > 0.4 && { distance: 0 }) };
  }

  return {
    round: puzzle.round,
    who: 'mouse',
    isByTouch: true,
    tick(seconds, asked) {
      if (waited < comesIn) waited += seconds;
      else run.tick(seconds, asked);
    },
    get body() { return { ...stand, standing: true, vy: 0, doing: { feels: run.took < run.time ? 'delighted' as const : 'sly' as const } }; },
    camera,
    get says() {
      const now = waited < comesIn ? undefined : saysNow(run);
      const left = puzzle.pieces.length - run.homes;
      return { task: TASK, left: left === 0 ? 'full' : left === 1 ? 'one piece' : `${left} pieces`, ...(now && { now }) };
    },
    intro: INTRO,
    button: 'Take',
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another lock',
    counts: { clean: ['one piece right first time', 'pieces right first time'], mistakes: ['one found its own place', 'found their own places'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, puzzle.pieces.length); },
    ends: stand,
    shuts: locked.way,
    others: [],
    heard: ears,
    draw(stage, seconds) { (view ??= createFitView(stage, run, locked)).draw(run, seconds, isClose); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
    locked,
  };
}

export function fitIn({ dressed, level }: Pick<OpenCastle, 'dressed' | 'level'>, round: Round, seed: number, room?: string): { locked: LockedDoor; puzzle: Puzzle } | undefined {
  const locked = doorFor(dressed, level, seed, room);
  return locked && { locked, puzzle: layPuzzle(round, seed) };
}

export const fit: Minigame = {
  name: 'fit',
  label: 'The lock',
  begin(castle, round, seed, room) {
    const own = fitIn(castle, round, seed, room);
    return own && fitting(own.locked, own.puzzle);
  },
};
