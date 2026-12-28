// The glide as the page plays it: the run turned into the bat's body in the air, a camera behind and a little above it that
// never tips, and words.
import type { OpenCastle } from '../../castle/createCastle';
import type { Doing, Feeling } from '../../crew/acts';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import type { Round } from '../frame';
import type { Body, Minigame, Playing } from '../minigame';
import { findCourse, openingAt, openingsOf, sizeOf, type OpenWindow } from './course';
import { startGlide, type GlideRun } from './glide';
import { FLAP } from './measures';
import { beside, layGlide, wayAt, type Glide } from './hoops';
import { createGlideEars } from './sounds';
import { createGlideView, type GlideView } from './view';
import { INTRO, TOLD, resultWords, saysNow, TASK } from './words';

/** The middle of its body as it lies on the air, over its feet. */
const MIDDLE = metres(0.7);
/** The camera: how far behind and above it is, how far ahead it looks, and how quickly it comes after. */
const CAMERA = { behind: metres(4.5), above: metres(1.75), ahead: metres(11), follows: 4.5, turns: 3.2, down: 0.05, steepest: 0.7 } as const;
/** As near as this to the middle of the wall, the camera is through the window. */
const BY_THE_LIGHT = 0.24;
/** So near the window, the camera looks on as it did. */
const BY_THE_SILL = metres(2);
/** How much of its lean is seen, with everything moving and with less. */
const LEANS = { full: 0.95, less: 0.35 } as const;
/** No more windows than this are tried before a castle is said to have no way down. */
const TRIED = 60;

/** Every way down that a castle has for a round and a seed, a window at a time, `first` before the rest. It stops every few milliseconds. */
export function* glidesIn({ dressed, level }: Pick<OpenCastle, 'dressed' | 'level'>, round: Round, seed: number, first: Iterable<OpenWindow> = []): Generator<Glide | undefined, undefined> {
  const size = sizeOf(dressed);
  const seen = new Set<string>();
  let tried = 0;
  for (const windows of [first, openingsOf(dressed, level, seed)]) {
    for (const window of windows) {
      const key = `${window.room} ${window.cell} ${window.out.join()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (++tried > TRIED) return undefined;
      const search = findCourse(level, size, window, round, seed);
      let now = search.next();
      while (!now.done) {
        yield undefined;
        now = search.next();
      }
      if (now.value) yield layGlide(now.value, level);
    }
  }
  return undefined;
}

/** The windows of one room that the bat can come in at. */
export const windowsOf = ({ dressed, level }: Pick<OpenCastle, 'dressed' | 'level'>, room: string): OpenWindow[] =>
  dressed.windows.filter((window) => window.room === room).flatMap((window) => openingAt(dressed, level, window) ?? []);

export function glideIn(castle: Pick<OpenCastle, 'dressed' | 'level'>, round: Round, seed: number, room?: string): Glide | undefined {
  for (const glide of glidesIn(castle, round, seed, room === undefined ? [] : windowsOf(castle, room))) if (glide) return glide;
  return undefined;
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const turnBy = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const smooth = (k: number) => k * k * (3 - 2 * k);

function feelingOf({ happenings, time, streak, pace }: GlideRun): Feeling {
  const last = happenings.filter(({ kind }) => ['middle', 'missed', 'brush', 'light', 'lands'].includes(kind)).at(-1);
  if (last && time - last.at < 1.2) return last.kind === 'middle' || last.kind === 'lands' ? 'delighted' : last.kind === 'missed' ? 'alert' : 'afraid';
  return streak > 1 || pace > 1.3 ? 'delighted' : 'alert';
}

export function gliding(glide: Glide, isStill = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false): Playing & { run: GlideRun } {
  const run = startGlide(glide);
  const { course } = glide;
  const { window } = course;
  const ears = createGlideEars(run);
  let view: GlideView | undefined;
  let seen: { right: number; up: number; yaw: number; pitch: number } | undefined;

  function body(): Body {
    const { at, yaw, slope, lean, landing, sinceFlap } = run;
    const flying = { left: lean * (isStill ? LEANS.less : LEANS.full), up: slope * 0.75 };
    if (run.doing === 'flies') return { x: at.x, y: at.y - MIDDLE, z: at.z, yaw, standing: false, vy: sinceFlap < 0.45 ? 1 : -1, doing: { flies: flying, play: sinceFlap < FLAP.takes ? 'fly' : 'glide', banks: Math.max(-1, Math.min(1, lean / 0.6)) } };
    // In over the sill and down on to its feet, its wings held out until it is there.
    const { inside } = window;
    const k = smooth(landing);
    const over = Math.min(1, landing * 1.35);
    const doing: Doing = landing < 0.6 ? { flies: { left: 0, up: 0.35 * landing }, play: 'glide' } : {};
    return { x: mix(at.x, inside.x, k), y: mix(at.y - MIDDLE, inside.y, over * over), z: mix(at.z, inside.z, k), yaw: yaw + turnBy(yaw, inside.yaw) * k, standing: landing >= 1, vy: -1, doing };
  }

  function camera(seconds: number): View {
    const { s, right, up, next } = run;
    const share = (pace: number) => (seen ? 1 - Math.exp(-pace * seconds) : 1);
    const behind = s - CAMERA.behind;
    // It looks where the way goes, and a little to the next ring, so that turns are seen coming and are always slow.
    const target = beside(course, Math.min(course.length, s + CAMERA.ahead), right * 0.35, up * 0.35);
    const hoop = glide.hoops[next];
    const near = hoop && hoop.s - s < CAMERA.ahead * 1.6 && hoop.s > s + 1 ? beside(course, hoop.s, hoop.right * 0.6, hoop.up * 0.6) : target;
    const at = { x: mix(target.x, near.x, 0.35), y: mix(target.y, near.y, 0.35), z: mix(target.z, near.z, 0.35) };
    const own = { right: mix(seen?.right ?? right, right * 0.85, share(CAMERA.follows)), up: mix(seen?.up ?? up, up * 0.85, share(CAMERA.follows)) };
    const from = beside(course, behind, own.right, own.up);
    // Before the way begins there is none to be on: it is straight back from there.
    const back = Math.max(0, -behind);
    const place = { x: from.x + Math.sin(from.yaw) * back, y: from.y + CAMERA.above - Math.sin(from.slope) * back, z: from.z + Math.cos(from.yaw) * back };
    const heading = wayAt(course, s);
    const isNear = course.length - s < BY_THE_SILL;
    const [dx, dy, dz] = [at.x - place.x, at.y - place.y, at.z - place.z];
    const wantYaw = isNear ? heading.yaw : Math.atan2(-dx, -dz);
    const wantPitch = isNear ? seen?.pitch ?? 0 : Math.max(-CAMERA.steepest, Math.min(0.3, Math.atan2(dy, Math.hypot(dx, dz)) - CAMERA.down));
    const turns = share(isStill ? CAMERA.turns * 0.7 : CAMERA.turns);
    seen = { ...own, yaw: seen ? seen.yaw + turnBy(seen.yaw, wantYaw) * turns : wantYaw, pitch: mix(seen?.pitch ?? wantPitch, wantPitch, turns) };
    if (run.doing === 'flies') return { ...place, yaw: seen.yaw, pitch: seen.pitch };
    // After it, through the window.
    const k = smooth(run.landing);
    const { inside } = window;
    const sill = { x: mix(window.x, inside.x, 0.12), y: window.y, z: mix(window.z, inside.z, 0.12) };
    const on = { x: mix(place.x, sill.x, k), y: mix(place.y, sill.y + 0.1, k), z: mix(place.z, sill.z, k) };
    // Up to the light in the window, which fills the picture, and then it is inside: never in the glass or the wall.
    const isOut = (on.x - window.x) * window.out[0] + (on.z - window.z) * window.out[1] > BY_THE_LIGHT;
    return { ...(isOut ? on : { ...sill, y: sill.y + 0.1 }), yaw: seen.yaw + turnBy(seen.yaw, inside.yaw) * k, pitch: mix(seen.pitch, -0.35, k) };
  }

  return {
    round: course.round,
    who: 'bat',
    tick: (seconds, asked) => run.tick(seconds, asked),
    get body() {
      const own = body();
      return { ...own, doing: { ...own.doing, feels: feelingOf(run) } };
    },
    camera,
    get says() {
      const now = saysNow(run);
      return { task: TASK, left: run.flaps === 0 ? 'no flaps' : run.flaps === 1 ? 'one flap' : `${run.flaps} flaps`, ...(now && { now }) };
    },
    intro: INTRO,
    told: TOLD,
    button: 'Flap',
    meter: undefined,
    meterName: '',
    get seconds() { return run.time; },
    par: run.par,
    another: 'Another window',
    counts: { clean: ['one ring through the middle', 'rings through the middle'], mistakes: ['one ring missed', 'rings missed'], noises: glide.beams.length ? ['once seen, or against the stone', 'times seen, or against the stone'] : ['once against the stone', 'times against the stone'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result); },
    ends: window.inside,
    others: [],
    heard: ears,
    draw(stage, seconds) { (view ??= createGlideView(stage, run, isStill)).draw(run, seconds, seen?.yaw ?? run.yaw, seen?.pitch ?? 0); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

export const glide: Minigame = {
  name: 'glide',
  label: 'The glide',
  begin(castle, round, seed, room) {
    const own = glideIn(castle, round, seed, room);
    return own && gliding(own);
  },
};
