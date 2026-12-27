// The swing as the page plays it: behind Bat all the way, on his own way, so that no wall is ever between.
import type { OpenCastle } from '../../castle/createCastle';
import { buildNavGraph } from '../../guards/navigation';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import type { Body, Minigame, Playing } from '../minigame';
import { along, findCourse, type Course } from './course';
import { BODY } from './measures';
import { createSwingEars } from './sounds';
import { startSwing, type SwingRun } from './swing';
import { createSwingView, type SwingView } from './view';
import { INTRO, resultWords, saysNow, taskOf } from './words';

/** The eye, in metres: so far behind him, so high over the floor, and looking so far ahead of him; and how quickly it follows. */
const EYE = { back: 3.5, high: 2.05, ahead: 1.1, looks: 1.75, follows: 4, beside: 0.75 } as const;
/** The paws hold a rope so far over the feet, as the crew are drawn on one. */
const HOLD = metres(1.78);
const OFF_STONE = metres(0.25);
const ease = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
const turnBy = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function swinging(course: Course, level: Pick<Level, 'cast'>): Playing & { run: SwingRun } {
  const run = startSwing(course);
  const { floor } = course;
  let view: SwingView | undefined;
  let follows: { s: number; y: number } | undefined;
  let eye: View | undefined;

  /** A place a little way off one place of the way, as far as there is no stone. */
  function off(from: { x: number; y: number; z: number }, dx: number, dz: number, far: number) {
    const hit = level.cast?.(from.x, from.y, from.z, dx, 0, dz, far + OFF_STONE);
    const free = Math.max(0, Math.min(far, (hit?.distance ?? Infinity) - OFF_STONE));
    return { x: from.x + dx * free, y: from.y, z: from.z + dz * free };
  }
  function eyeAt(from: { s: number; y: number }, far: number) {
    const back = from.s - far;
    const on = along(course, Math.max(0, back));
    let at = { x: on.x, y: floor + metres(Math.min(EYE.high + Math.max(0, from.y - 1.7) * 0.5, on.ceiling - 0.4)), z: on.z };
    // Before the way begins, straight back from there; and a little to one side, to see how far off things are.
    if (back < 0) at = off(at, Math.sin(on.yaw), Math.cos(on.yaw), metres(-back));
    return off(at, Math.cos(on.yaw), -Math.sin(on.yaw), metres(EYE.beside));
  }
  function sees(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }) {
    const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
    const far = Math.max(1e-3, Math.hypot(dx, dy, dz));
    return (level.cast?.(from.x, from.y, from.z, dx / far, dy / far, dz / far, far)?.distance ?? Infinity) >= far - OFF_STONE;
  }
  function chase(seconds: number): View {
    const share = 1 - Math.exp(-EYE.follows * seconds);
    follows = follows ? { s: follows.s + (run.s - follows.s) * share, y: follows.y + (run.y - follows.y) * share * 0.6 } : { s: run.s, y: run.y };
    // As far behind him as he can be seen from: at a corner, or by an open door, nearer.
    const his = along(course, run.s);
    let at = eyeAt(follows, EYE.back);
    for (const back of [2.7, 2, 1.4]) {
      if (sees(at, { x: his.x, y: floor + metres(run.y), z: his.z })) break;
      at = eyeAt(follows, back);
    }
    const to = along(course, Math.min(course.length, follows.s + EYE.ahead));
    // Close by, as he stands and leaps, it is he that is looked at, from a little higher.
    const isClose = ease(1 - Math.max(0, follows.s - 0.4) / 2);
    at.y += metres(0.25) * isClose;
    const look = { x: to.x, y: floor + metres(EYE.looks + (follows.y - 1.7) * 0.75 - 0.15 * isClose), z: to.z };
    if (eye && (run.doing === 'slides' || run.doing === 'bows')) {
      const { x, z } = along(course, run.s);
      Object.assign(look, { x, y: floor + metres(run.y + 0.15), z });
    }
    const [dx, dy, dz] = [look.x - at.x, look.y - at.y, look.z - at.z];
    const yaw = Math.atan2(-dx, -dz);
    let pitch = Math.atan2(dy, Math.hypot(dx, dz));
    // The first of them is in the picture before he leaps.
    if (run.doing === 'waits') { const { end } = holdOf(0); pitch = Math.max(pitch, Math.atan2(end.y + metres(0.35) - at.y, Math.hypot(end.x - at.x, end.z - at.z)) - 0.5); }
    const smooth = 1 - Math.exp(-7 * seconds);
    return (eye = eye ? { x: eye.x + (at.x - eye.x) * smooth, y: eye.y + (at.y - eye.y) * smooth, z: eye.z + (at.z - eye.z) * smooth, yaw: eye.yaw + turnBy(eye.yaw, yaw) * smooth, pitch: eye.pitch + (pitch - eye.pitch) * smooth } : { ...at, yaw, pitch });
  }
  /** Where his paws hold the thing he is on, and what that hangs from. */
  function holdOf(i: number) {
    const [thing, angle] = [course.things[i], run.angles[i]];
    const [top, end] = [along(course, thing.s), along(course, thing.s + Math.sin(angle) * thing.long)];
    return { top: { x: top.x, y: floor + metres(thing.top), z: top.z }, end: { x: end.x, y: floor + metres(thing.top - Math.cos(angle) * thing.long), z: end.z } };
  }

  return {
    round: course.round,
    who: 'bat',
    tick(seconds, asked) { run.tick(seconds, asked.isHeld); },
    get body(): Body {
      const { doing, s, y, held, spin, isReaching } = run;
      const { x, z, yaw } = along(course, s);
      const free = { x, y: floor + metres(y - BODY.feet), z };
      const standing = doing === 'waits' || doing === 'bows';
      // Over, he faces the way he goes on.
      if (standing) return { ...free, y: floor, yaw: doing === 'bows' && eye && !run.result ? Math.atan2(-(eye.x - x), -(eye.z - z)) : yaw, standing, vy: 0, doing: doing === 'bows' ? { play: 'bow', feels: 'sly' } : { feels: 'alert' } };
      if (doing === 'hangs' || doing === 'slides') {
        const { top, end } = holdOf(run.on);
        const k = ease(held) * (doing === 'slides' ? 1 - ease(run.time - run.since) : 1);
        const [dx, dy, dz] = [top.x - end.x, top.y - end.y, top.z - end.z];
        const far = Math.hypot(dx, dy, dz);
        const at = { x: free.x + (end.x - free.x) * k, y: free.y + (end.y - HOLD - free.y) * k, z: free.z + (end.z - free.z) * k };
        return { ...at, yaw, standing: false, vy: 0, doing: { hold: { on: 'rope', up: [dx / far, dy / far, dz / far], isPulled: false }, feels: run.combo > 3 ? 'delighted' : 'sly' } };
      }
      return { ...free, yaw, standing: false, vy: 0, doing: { flies: { left: 0, up: spin }, play: doing === 'flaps' ? 'fly' : 'glide', feels: doing === 'flaps' ? 'straining' : isReaching ? 'alert' : 'delighted' } };
    },
    camera: chase,
    get says() {
      const now = saysNow(run);
      const left = course.things.length - 1 - Math.max(0, run.on);
      return { task: taskOf(run), left: `${left > 0 ? `${left} to go` : 'the bell rope'}${run.style > 0 ? ` · style ${run.style}` : ''}`, ...(now && { now }) };
    },
    intro: INTRO,
    get button() { return run.doing !== 'hangs' ? 'Hold' : 'Let go'; },
    meter: undefined,
    meterName: '',
    get seconds() { return run.time; },
    par: run.par,
    another: 'Another way',
    counts: { clean: ['joined to the last', 'joined to the last'], mistakes: ['one missed', 'missed'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run); },
    ends: course.ends,
    others: [],
    // On his face as he bows.
    get shines() { if (run.doing !== 'bows' || !eye) return undefined; const { x, y, z } = course.ends; return { x: x + (eye.x - x) * 0.45, y: y + metres(1.5), z: z + (eye.z - z) * 0.45 }; },
    heard: createSwingEars(run),
    draw(stage, seconds) { (view ??= createSwingView(stage, run)).draw(run, seconds); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

export const swing: Minigame = {
  name: 'swing',
  label: 'The swing',
  beginLaid: (castle, laid) => swinging(laid as Course, castle.level),
  begin(castle: OpenCastle, round, seed, room) {
    const search = findCourse(castle.level, buildNavGraph(castle.dressed.storeys), round, seed, room);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && swinging(value, castle.level);
    }
  },
};
