// The swing as the page plays it: behind Bat all the way, on his own way, so that no wall is ever between.
import type { OpenCastle } from '../../castle/createCastle';
import { buildNavGraph } from '../../guards/navigation';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import { bowSeat } from '../bowSeat';
import type { Body, Minigame, Playing } from '../minigame';
import { along, findCourse, type Course } from './course';
import { BODY } from './measures';
import { createSwingEars } from './sounds';
import { startSwing, type SwingRun } from './swing';
import { createSwingView, type SwingView } from './view';
import { INTRO, resultWords, saysNow, taskOf } from './words';

/** The eye, in metres: so high over the floor, looking so far ahead of him, how quickly it follows, and so far to one side. */
const EYE = { high: 2.05, ahead: 1.6, follows: 4.5, beside: 0.75 } as const;
const SEATS = 0.5;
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
  /** Where his bow is seen from. */
  let box: ReturnType<typeof bowSeat> | undefined;

  /** A place a little way off one place of the way, as far as there is no stone. */
  function off(from: { x: number; y: number; z: number }, dx: number, dz: number, far: number) {
    const hit = level.cast?.(from.x, from.y, from.z, dx, 0, dz, far + OFF_STONE);
    const free = Math.max(0, Math.min(far, (hit?.distance ?? Infinity) - OFF_STONE));
    return { x: from.x + dx * free, y: from.y, z: from.z + dz * free };
  }
  function sees(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }) {
    const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
    const far = Math.max(1e-3, Math.hypot(dx, dy, dz));
    return (level.cast?.(from.x, from.y, from.z, dx / far, dy / far, dz / far, far)?.distance ?? Infinity) >= far - metres(0.1);
  }
  /** Where to be seen from as he is so far along, tried once for each half metre: him from top to toe first, then the next thing, and then as far back as can be. */
  const seats = new Map<number, { x: number; y: number; z: number }>();
  function seatAt(k: number) {
    const known = seats.get(k);
    if (known) return known;
    const s = Math.min(course.length, k * SEATS);
    const place = (at: number, y: number) => { const { x, z } = along(course, Math.min(course.length, at)); return { x, y: floor + metres(y), z }; };
    const next = course.things.find((thing) => thing.s > s + 0.6) ?? course.things.at(-1)!;
    const wants = [[place(s, 1.7), 3], [place(s, 0.9), 2], [place(s, Math.min(2.6, along(course, s).ceiling - 0.4)), 2], [place(s + 0.8, 1.8), 1], [place(next.s, next.top - next.long), 1.5]] as const;
    let best: { at: { x: number; y: number; z: number }; worth: number } | undefined;
    for (const back of [3.5, 2.8, 2.2, 1.7]) for (const side of [EYE.beside, 0, -EYE.beside]) {
      const on = along(course, Math.max(0, s - back));
      const under = along(course, s).ceiling > 4.5 ? 0.7 : 0;
      let at = { x: on.x, y: floor + metres(Math.min(EYE.high + under, on.ceiling - 0.4)), z: on.z };
      // Before the way begins, straight back from there; and a little to one side, to see how far off things are.
      if (s < back) at = off(at, Math.sin(on.yaw), Math.cos(on.yaw), metres(back - s));
      if (side) at = off(at, Math.cos(on.yaw) * Math.sign(side), -Math.sin(on.yaw) * Math.sign(side), metres(Math.abs(side)));
      const far = Math.hypot(at.x - wants[0][0].x, at.z - wants[0][0].z);
      // Too near, there is nothing in the picture but him.
      const worth = wants.reduce((sum, [to, much]) => sum + (sees(at, to) ? much : 0), 0) + Math.min(3.5, far * 2) * 0.5 - (far < metres(1.4) ? 3 : 0) + (side > 0 ? 0.1 : 0);
      if (!best || worth > best.worth) best = { at, worth };
    }
    seats.set(k, best!.at);
    return best!.at;
  }
  function chase(seconds: number): View {
    const share = 1 - Math.exp(-EYE.follows * seconds);
    follows = follows ? { s: follows.s + (run.s - follows.s) * share, y: follows.y + (run.y - follows.y) * share * 0.6 } : { s: run.s, y: run.y };
    const [k, part] = [Math.floor(follows.s / SEATS), (follows.s / SEATS) % 1];
    const [a, b] = [seatAt(Math.max(0, k)), seatAt(Math.max(0, k + 1))];
    const isDown = run.doing === 'slides' || run.doing === 'bows';
    if (isDown && eye && !box) {
      box = bowSeat(level, course.ends, eye);
      // With stone on the way there, it is a cut.
      if (box.isCut) eye = { ...eye, x: box.x, y: box.y, z: box.z, yaw: Math.atan2(box.x - course.ends.x, box.z - course.ends.z) };
    }
    const at = box ?? { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, z: a.z + (b.z - a.z) * part };
    const smooth = 1 - Math.exp(-5 * seconds);
    const from = eye ? { x: eye.x + (at.x - eye.x) * smooth, y: eye.y + (at.y - eye.y) * smooth, z: eye.z + (at.z - eye.z) * smooth } : at;
    const his = along(course, run.s);
    const yawTo = ({ x, z }: { x: number; z: number }) => Math.atan2(-(x - from.x), -(z - from.z));
    const pitchTo = (x: number, y: number, z: number) => Math.atan2(floor + metres(y) - from.y, Math.max(metres(0.6), Math.hypot(x - from.x, z - from.z)));
    // Ahead of him, but never so far that he is at the edge of it; and all of him, clear of the words over it.
    const ahead = isDown ? 0 : turnBy(yawTo(his), yawTo(along(course, Math.min(course.length, follows.s + EYE.ahead))));
    const yaw = yawTo(his) + Math.max(-0.42, Math.min(0.42, ahead));
    const [top, foot] = [pitchTo(his.x, run.y + BODY.hangs, his.z), pitchTo(his.x, run.y - BODY.feet, his.z)];
    let pitch = isDown ? pitchTo(his.x, run.y + 0.15, his.z) : Math.max(foot + 0.1, Math.min(top - 0.1, pitchTo(his.x, 1.75, his.z)));
    if (!isDown) pitch = Math.max(pitch, top - 0.36);
    // The first of them is in the picture before he leaps.
    if (run.doing === 'waits') { const { end } = holdOf(0); pitch = Math.max(pitch, Math.min(pitchTo(his.x, run.y + 0.7, his.z) + 0.38, Math.atan2(end.y + metres(0.35) - from.y, Math.hypot(end.x - from.x, end.z - from.z)) - 0.42)); }
    const turns = 1 - Math.exp(-8 * seconds);
    return (eye = eye ? { ...from, yaw: eye.yaw + turnBy(eye.yaw, yaw) * turns, pitch: eye.pitch + (pitch - eye.pitch) * turns } : { ...from, yaw, pitch });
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
    get button() { return run.doing !== 'hangs' || run.isAlone ? 'Hold' : 'Let go'; },
    meter: undefined,
    meterName: '',
    get seconds() { return run.time; },
    par: run.par,
    another: 'Another way',
    counts: { clean: ['left on its first swing', 'left on their first swing'], mistakes: ['one missed', 'missed'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run); },
    ends: course.ends,
    others: [],
    // On him, from a little above the eye's side of him: a purple bat in the dark is not seen.
    get shines() {
      if (!eye) return undefined;
      const { x, z } = along(course, run.s);
      const far = Math.max(0.1, Math.hypot(eye.x - x, eye.z - z));
      const near = Math.min(metres(1.1), far * 0.6);
      return { x: x + ((eye.x - x) / far) * near, y: floor + metres(run.y + 0.9), z: z + ((eye.z - z) / far) * near };
    },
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
