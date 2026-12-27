// Balancing as the page plays it: Fox on the beam or the ledge, leaning, and the picture behind and over, so that the drop
// is in it.
import type { OpenCastle } from '../../castle/createCastle';
import { castIn } from '../../play/bolts';
import { metres } from '../../scale';
import type { Minigame, Playing, Seen } from '../minigame';
import { startBalance, type BalanceRun } from './balance';
import { CAMERA } from './measures';
import { findCourse, type Course } from './place';
import { createBalanceEars } from './sounds';
import { createBalanceView, type BalanceView } from './view';
import { resultWords, saysNow, taskOf } from './words';

function play({ level }: OpenCastle, course: Course): Playing & { run: BalanceRun } {
  const run = startBalance(course);
  const cast = castIn(level);
  let view: BalanceView | undefined;
  const yawOn = (n: number) => {
    const { from, to } = course.stretches[n];
    return Math.atan2(-(to.x - from.x), -(to.z - from.z));
  };
  /** Behind it, and to the open side of a ledge, as far as there is no stone. */
  function seenFrom(): Seen {
    const { x, y, z } = run.at;
    const yaw = yawOn(run.on);
    const { out } = course.stretches[run.on];
    const aside = out ? { x: out.x * CAMERA.aside, z: out.z * CAMERA.aside } : { x: 0, z: 0 };
    const to = { x: Math.sin(yaw) * CAMERA.behind + aside.x, y: CAMERA.up - metres(1), z: Math.cos(yaw) * CAMERA.behind + aside.z };
    const from = { x, y: y + metres(1), z };
    const far = Math.hypot(to.x, to.y, to.z);
    const free = Math.min(far, (cast(from, { x: to.x / far, y: to.y / far, z: to.z / far }, far + metres(0.3))?.distance ?? 99) - metres(0.25));
    const k = Math.max(0.25, free / far);
    // From one side of a ledge it looks back a little to the wall.
    const turn = out ? Math.atan2(aside.x * Math.cos(yaw) - aside.z * Math.sin(yaw), CAMERA.behind + metres(3)) : 0;
    return { x: from.x + to.x * k, y: from.y + to.y * k, z: from.z + to.z * k, yaw: yaw + turn, pitch: CAMERA.pitch, body: Math.min(1, Math.max(0.15, (k - 0.25) / 0.35)) };
  }
  return {
    round: course.round,
    tick: (seconds, asked) => run.tick(seconds, asked),
    get body() {
      const { at, isUp, pace, lean, hangs } = run;
      const yaw = yawOn(run.on);
      const hung = hangs === undefined ? 0 : metres(1.15) * Math.min(1, hangs * 5) * Math.min(1, (1.7 - hangs) * 3);
      return {
        x: at.x, y: at.y - hung, z: at.z, yaw, standing: hangs === undefined, vy: 0,
        doing: hangs !== undefined ? { hold: { on: 'ceiling' as const } } : { ...(isUp && { isCarrying: true }), flies: { left: -lean * 0.6, up: 0 } },
        faces: yaw,
        walks: { vx: -Math.sin(yaw) * pace, vz: -Math.cos(yaw) * pace, pitch: 0, crouching: !isUp },
      };
    },
    camera: seenFrom,
    isCutTo: true,
    get says() {
      const now = saysNow(run);
      return { task: taskOf(run), ...(now && { now }) };
    },
    intro: 'Not by the stairs. Not tonight.',
    get button() { return run.isUp ? 'Let go' : 'Hold'; },
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another way',
    counts: { clean: ['one by a whisker', 'by a whisker'], mistakes: ['one slip', 'slips'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, run.isAcross); },
    get ends() { return { ...course.stretches[run.on].lands, yaw: yawOn(run.on) }; },
    others: [],
    heard: createBalanceEars(run),
    draw(stage, seconds, paws) { (view ??= createBalanceView(stage, course)).draw(run, seconds, paws); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

export const balance: Minigame = {
  name: 'balance',
  label: 'The beam and the ledge',
  begin(castle, round, seed, room) {
    const search = findCourse(castle.dressed, castle.level, round, seed, room);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && play(castle, value);
    }
  },
  beginLaid: (castle, laid) => play(castle, laid as Course),
};
