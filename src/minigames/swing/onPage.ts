// The swing as the page plays it: behind Bat all the way, on his own way, so that no wall is ever between.
import type { OpenCastle } from '../../castle/createCastle';
import { buildNavGraph } from '../../guards/navigation';
import type { Deed } from '../../deeds/deed';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import type { Body, Minigame, Playing } from '../minigame';
import { along } from '../way';
import { createChase, createSeats } from '../wayCamera';
import { turnTo } from '../../sums';
import { findCourse, type Course } from './course';
import { BODY } from './measures';
import { createSwingEars } from './sounds';
import { startSwing, type SwingRun } from './swing';
import { createSwingView, type SwingView } from './view';
import { INTRO, resultWords, saysNow, taskOf } from './words';
import { ease } from '../../sums';

/** The eye, in metres: looking so far ahead of him, and how quickly it follows. */
const EYE = { ahead: 1.6, follows: 4.5 } as const;
/** The paws hold a rope so far over the feet, as the crew are drawn on one. */
const HOLD = metres(1.78);

/** Its button is a little under it: the ring round it is to be seen, and at the top of the picture are the words and the clock. */
const LOWER = metres(1.2);
/** What there is to hold, by its place on the way: the same as he flies to it and as he hangs on it, so that the thumb keeps it. */
const gripOf = (thing: number) => `thing ${thing}`;

export function swinging(course: Course, level: Pick<Level, 'cast'>): Playing & { run: SwingRun } {
  const run = startSwing(course);
  const { floor } = course;
  let view: SwingView | undefined;
  let follows: { s: number; y: number } | undefined;
  const chaser = createChase(level, course.ends);

  const seatAt = createSeats(course, level, (s) => { const next = course.things.find((thing) => thing.s > s + 0.6) ?? course.things.at(-1)!; return { s: next.s, y: next.top - next.long }; });
  function chase(seconds: number): View {
    const share = 1 - Math.exp(-EYE.follows * seconds);
    follows = follows ? { s: follows.s + (run.s - follows.s) * share, y: follows.y + (run.y - follows.y) * share * 0.6 } : { s: run.s, y: run.y };
    const isDown = run.doing === 'slides' || run.doing === 'bows';
    const seated = follows;
    const from = chaser.from(seconds, isDown, () => seatAt(seated.s), 5);
    const his = along(course, run.s);
    const yawTo = ({ x, z }: { x: number; z: number }) => Math.atan2(-(x - from.x), -(z - from.z));
    const pitchTo = (x: number, y: number, z: number) => Math.atan2(floor + metres(y) - from.y, Math.max(metres(0.6), Math.hypot(x - from.x, z - from.z)));
    // Ahead of him, but never so far that he is at the edge of it; and all of him, clear of the words over it.
    const ahead = isDown ? 0 : turnTo(yawTo(his), yawTo(along(course, Math.min(course.length, follows.s + EYE.ahead))));
    const yaw = yawTo(his) + Math.max(-0.42, Math.min(0.42, ahead));
    const [top, foot] = [pitchTo(his.x, run.y + BODY.hangs, his.z), pitchTo(his.x, run.y - BODY.feet, his.z)];
    let pitch = isDown ? pitchTo(his.x, run.y + 0.15, his.z) : Math.max(foot + 0.1, Math.min(top - 0.1, pitchTo(his.x, 1.75, his.z)));
    if (!isDown) pitch = Math.max(pitch, top - 0.36);
    // The first of them is in the picture before he leaps.
    if (run.doing === 'waits') { const { end } = holdOf(0); pitch = Math.max(pitch, Math.min(pitchTo(his.x, run.y + 0.7, his.z) + 0.38, Math.atan2(end.y + metres(0.35) - from.y, Math.hypot(end.x - from.x, end.z - from.z)) - 0.42)); }
    return chaser.turn(seconds, from, yaw, pitch);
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
    tick(seconds, { deeds }) { run.tick(seconds, run.grips !== undefined && deeds?.get(gripOf(run.grips))?.isHeld === true); },
    get body(): Body {
      const { doing, s, y, held, spin, isReaching } = run;
      const { x, z, yaw } = along(course, s);
      const free = { x, y: floor + metres(y - BODY.feet), z };
      const standing = doing === 'waits' || doing === 'bows';
      // Over, he faces the way he goes on.
      if (standing) return { ...free, y: floor, yaw: doing === 'bows' && chaser.eye && !run.result ? Math.atan2(-(chaser.eye.x - x), -(chaser.eye.z - z)) : yaw, standing, vy: 0, doing: doing === 'bows' ? { play: 'bow', feels: 'sly' } : { feels: 'alert' } };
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
    button: '',
    isByDeeds: true,
    isAllButton: true,
    get deeds(): readonly Deed[] {
      const { grips, doing, isAlone } = run;
      if (grips === undefined) return [];
      const { x, y, z } = holdOf(grips).end;
      return [{ id: gripOf(grips), at: { x, y: y - LOWER, z }, isBeside: true, word: doing === 'hangs' && !isAlone ? 'Let go' : 'Hold', gesture: { kind: 'hold' }, key: 'Space' }];
    },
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
      if (!chaser.eye) return undefined;
      const { x, z } = along(course, run.s);
      const far = Math.max(0.1, Math.hypot(chaser.eye.x - x, chaser.eye.z - z));
      const near = Math.min(metres(1.1), far * 0.6);
      return { x: x + ((chaser.eye.x - x) / far) * near, y: floor + metres(run.y + 0.9), z: z + ((chaser.eye.z - z) / far) * near };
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
