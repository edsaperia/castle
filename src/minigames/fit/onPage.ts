// Mouse's lock as the page plays it: the run on its door, with Mouse before it, an eye that comes in close and goes back
// as the door swings, and words.
import { castIn } from '../../play/bolts';
import { roomBehind } from '../cameras';
import type { OpenCastle } from '../../castle/createCastle';
import { putLantern } from '../../castle/doorLantern';
import type { Level } from '../../player/level';
import { metres } from '../../scale';
import type { Round } from '../frame';
import type { Minigame, Playing, Seen } from '../minigame';
import { layPuzzle, type Puzzle } from './cut';
import { startFit, type FitRun } from './fit';
import { AT_WORK, EYE, FACE, HAND, LOOKS } from './measures';
import { greatLock, type LaidLock } from './greatDoor';
import { doorFor, lockPlace, type LockedDoor } from './place';
import { createFitEars } from './sounds';
import { createFitView, type FitView } from './view';
import { INTRO, resultWords, saysNow, TASK } from './words';
import { ease as smooth } from '../../sums';

/** Where the eye begins and ends: over Mouse's shoulder, so far out from the lock, to its side and over it. On the way it goes higher, over Mouse's head. */
const BEHIND = { out: metres(2.05), side: metres(0.62), up: metres(0.55), over: metres(0.6), clear: metres(0.3), beside: metres(0.12) } as const;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** The place for that eye: to whichever side of Mouse has the most room, and never in the stone or beyond it. */
export function eyeBehind(locked: LockedDoor, level: Pick<Level, 'cast' | 'nearest'>): { x: number; y: number; z: number } {
  const { stand } = locked;
  const { x, y, z, out: [ox, oz] } = lockPlace(locked);
  // Over Mouse's head, where there is room for certain.
  const from = { x: stand.x, y: y + BEHIND.up, z: stand.z };
  const eyes = [1, -1, 0].map((side) => {
    const [dx, dz] = [x + ox * BEHIND.out + oz * BEHIND.side * side - from.x, z + oz * BEHIND.out - ox * BEHIND.side * side - from.z];
    const long = Math.hypot(dx, dz);
    const at = (free: number) => ({ x: from.x + (dx / long) * free, y: from.y, z: from.z + (dz / long) * free, free });
    let free = roomBehind(castIn(level), from, { x: dx / long, y: 0, z: dz / long }, long, BEHIND.clear);
    // Nor right beside a corner that the line only passes.
    for (let { x: ex, z: ez } = at(free); free > 0 && level.nearest(ex, ez, from.y - BEHIND.beside, from.y + BEHIND.beside, BEHIND.beside); { x: ex, z: ez } = at(free)) free = Math.max(0, free - BEHIND.beside / 2);
    return at(free);
  });
  const { free: _, ...best } = eyes.reduce((a, b) => (b.free > a.free + 0.02 ? b : a));
  return best;
}

export function fitting(locked: LockedDoor, puzzle: Puzzle, level: Level): Playing & { run: FitRun; locked: LockedDoor } {
  const run = startFit(puzzle);
  // It may have been opened before.
  locked.cell?.open(0);
  const { stand } = locked;
  const lock = lockPlace(locked);
  const [ox, oz] = lock.out;
  const far = eyeBehind(locked, level);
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
      // A cell's door swings by itself; it lets nobody through until it is wide open.
      if (run.door > 0) locked.cell?.open(run.door);
    },
    get body() {
      // Close to the lock until it is full. It is not seen as it goes back, for the eye is where its head was.
      const isFull = run.took < run.time;
      const at = isFull ? stand : { ...stand, x: lock.x + ox * AT_WORK, z: lock.z + oz * AT_WORK };
      return { ...at, standing: true, vy: 0, doing: isFull ? { play: 'it gives', feels: 'delighted' as const } : { play: 'at a lock', feels: 'sly' as const } };
    },
    camera,
    get says() {
      const now = waited < comesIn ? undefined : saysNow(run, locked.cell !== undefined, locked.opens);
      const left = puzzle.pieces.length - run.homes;
      return { task: TASK, left: left === 0 ? 'full' : left === 1 ? 'one piece left' : `${left} pieces left`, ...(now && { now }) };
    },
    intro: locked.intro ?? INTRO,
    button: 'Take',
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another lock',
    counts: { clean: ['one piece right first time', 'pieces right first time'], mistakes: ['one found its own place', 'found their own places'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, puzzle.pieces.length, locked.opens !== undefined); },
    ends: stand,
    ...(locked.way && { shuts: locked.way }),
    others: [],
    // Not on the lock itself, close to.
    get shines() { return locked.isLit === undefined || isClose ? undefined : { x: mix(stand.x, far.x, 0.6), y: stand.y + metres(1.1), z: mix(stand.z, far.z, 0.6), strength: locked.isLit }; },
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

export function fitIn(castle: Pick<OpenCastle, 'dressed' | 'level' | 'dungeon'>, round: Round, seed: number, room?: string): { locked: LockedDoor; puzzle: Puzzle } | undefined {
  const locked = doorFor(castle, seed, room);
  return locked && { locked, puzzle: layPuzzle(round, seed) };
}

function began({ dressed, level }: Pick<OpenCastle, 'dressed' | 'level'>, { locked, puzzle, isByLantern }: LaidLock) {
  if (isByLantern) putLantern(dressed, true);
  return fitting(locked, puzzle, level);
}

export const fit: Minigame = {
  name: 'fit',
  label: 'The lock',
  begin(castle, round, seed, room) {
    // Where the castle's vault is the family's, it is that one's, unless another room is asked for.
    const great = greatLock(castle, round, seed);
    const own = great && (room === undefined || room === great.locked.before) ? great : fitIn(castle, round, seed, room);
    return own && began(castle, own);
  },
  beginLaid: (castle, laid) => began(castle, laid as LaidLock),
};
