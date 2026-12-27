// The echo as the page plays it: behind Bat along his own way, and dark but for what a cry shows.
import type { OpenCastle } from '../../castle/createCastle';
import { buildNavGraph } from '../../guards/navigation';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import { bowSeat } from '../bowSeat';
import { ease } from '../crane';
import type { Body, Minigame, Playing } from '../minigame';
import { along, lowestAt } from '../way';
import { createSeats } from '../wayCamera';
import { findCourse, type Course } from './course';
import { startEcho, type EchoRun } from './echo';
import { FLYING } from './measures';
import { createEchoEars } from './sounds';
import { createEchoView, type EchoView } from './view';
import { INTRO, resultWords, saysNow, taskOf } from './words';

/** The middle of him over his feet. */
const MIDDLE = 0.7;
const EYE = { ahead: 3, follows: 6 } as const;
const turnBy = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function echoing(course: Course, level: Pick<Level, 'cast'>): Playing & { run: EchoRun } {
  const run = startEcho(course);
  const { floor } = course;
  const seatAt = createSeats(course, level, (s) => ({ s: s + 3, y: 1.7 }));
  let view: EchoView | undefined;
  let eye: View | undefined;
  let box: ReturnType<typeof bowSeat> | undefined;

  function chase(seconds: number): View {
    const { s, y, doing } = run;
    const isDown = doing === 'lands' || doing === 'bows';
    if (isDown && eye && !box) {
      box = bowSeat(level, course.ends, eye);
      // With stone on the way there, it is a cut.
      if (box.isCut) eye = { ...eye, x: box.x, y: box.y, z: box.z, yaw: Math.atan2(box.x - course.ends.x, box.z - course.ends.z) };
    }
    const at = box ?? seatAt(s);
    const smooth = 1 - Math.exp(-EYE.follows * seconds);
    const from = eye ? { x: eye.x + (at.x - eye.x) * smooth, y: eye.y + (at.y - eye.y) * smooth, z: eye.z + (at.z - eye.z) * smooth } : at;
    const his = along(course, s);
    const yawTo = ({ x, z }: { x: number; z: number }) => Math.atan2(-(x - from.x), -(z - from.z));
    // While he listens, all that the cry shows is in the picture, round a corner too; and always he is.
    const verse = course.things[run.next]?.verse;
    const shown = doing === 'listens' || doing === 'rises' ? course.things.slice(run.next).filter((thing) => thing.verse === verse).map((thing) => turnBy(yawTo(his), yawTo(along(course, thing.s)))) : [];
    const ahead = isDown ? 0 : shown.length ? (Math.min(0, ...shown) + Math.max(0, ...shown)) / 2 : turnBy(yawTo(his), yawTo(along(course, Math.min(course.length, s + EYE.ahead))));
    const most = shown.length ? 0.7 : 0.45;
    const yaw = yawTo(his) + Math.max(-most, Math.min(most, ahead));
    const far = Math.max(metres(0.6), Math.hypot(his.x - from.x, his.z - from.z));
    // Still, as he goes up and down: what is ahead is to be kept by where it is.
    const pitch = Math.max(Math.atan2(floor + metres(isDown ? y + 0.15 : 1.75) - from.y, far), isDown ? -1 : Math.atan2(floor + metres(y + 0.55) - from.y, far) - 0.38);
    const turns = 1 - Math.exp(-8 * seconds);
    return (eye = eye ? { ...from, yaw: eye.yaw + turnBy(eye.yaw, yaw) * turns, pitch: eye.pitch + (pitch - eye.pitch) * turns } : { ...from, yaw, pitch });
  }

  return {
    round: course.round,
    who: 'bat',
    tick(seconds, asked) { run.tick(seconds, asked.isHeld); },
    get body(): Body {
      const { doing, s, y, climbs, time, since, passed, next } = run;
      const { x, z, yaw } = along(course, s);
      if (doing === 'stands' || doing === 'bows') {
        // Over, he faces the way he goes on.
        const faces = doing === 'bows' && eye && !run.result ? Math.atan2(-(eye.x - x), -(eye.z - z)) : doing === 'bows' ? course.ends.yaw : yaw;
        return { x, y: floor, z, yaw: faces, standing: true, vy: 0, doing: doing === 'bows' ? { play: 'bow', feels: 'sly' } : { feels: 'alert' } };
      }
      // Once right over, for a thing brushed: a tumble, and no bump.
      const last = passed[next - 1];
      const tumbles = last?.isBrushed && time - last.at < FLYING.brushedFor ? ease((time - last.at) / FLYING.brushedFor) * Math.PI * 2 : 0;
      const up = Math.max(-0.5, Math.min(0.5, climbs * 0.16));
      const isSettling = doing === 'lands' ? ease((time - since) / FLYING.down) : 0;
      return { x, y: floor + metres(y - MIDDLE), z, yaw, standing: false, vy: 0, doing: { flies: { left: tumbles, up: up * (1 - isSettling) }, play: Math.abs(climbs) > 0.5 && climbs > 0 || doing === 'rises' || doing === 'listens' ? 'fly' : 'glide', feels: doing === 'listens' ? 'alert' : run.combo > 3 ? 'delighted' : 'sly' } };
    },
    camera: chase,
    get says() {
      const now = saysNow(run);
      const left = course.things.length - run.next;
      return { task: taskOf(run), left: `${left > 0 ? `${left} ahead` : 'all past'}${run.style > 0 ? ` · style ${run.style}` : ''}`, ...(now && { now }) };
    },
    intro: INTRO,
    get button() { return run.isLow ? 'Let go' : 'Dip'; },
    get actions() { return [{ name: 'cry', label: 'Cry again', key: 'KeyC', isOff: !run.canCry }]; },
    act(name) { if (name === 'cry') run.cry(); },
    meter: undefined,
    meterName: '',
    get seconds() { return run.time; },
    par: run.par,
    another: 'Another way',
    counts: { clean: ['gone by', 'gone by'], mistakes: ['one brushed', 'brushed'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run); },
    ends: course.ends,
    others: [],
    get shines() {
      if (!eye) return undefined;
      const { x, z } = along(course, run.s);
      const far = Math.max(0.1, Math.hypot(eye.x - x, eye.z - z));
      const near = Math.min(metres(0.9), far * 0.6);
      return { x: x + ((eye.x - x) / far) * near, y: floor + metres(Math.min(run.y + 0.6, lowestAt(course, run.s) - 0.3)), z: z + ((eye.z - z) / far) * near };
    },
    heard: createEchoEars(run),
    draw(stage, seconds) { (view ??= createEchoView(stage, run)).draw(run, seconds); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

export const echo: Minigame = {
  name: 'echo',
  label: 'The echo',
  beginLaid: (castle, laid) => echoing(laid as Course, castle.level),
  begin(castle: OpenCastle, round, seed, room) {
    const search = findCourse(castle.level, buildNavGraph(castle.dressed.storeys), round, seed, room);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && echoing(value, castle.level);
    }
  },
};
