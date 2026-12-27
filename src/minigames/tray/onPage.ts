// Dog's tray as the page plays it: the run on its course, turned into her body on the shield, a camera high behind
// her with the castle cut away round her, and words.
import type { OpenCastle } from '../../castle/createCastle';
import { metres } from '../../scale';
import type { Round } from '../frame';
import type { Minigame, Playing, Seen, Spot } from '../minigame';
import { ease } from '../crane';
import { at, looksAlong, STEP, type Course } from './course';
import { PACE } from './measures';
import { anyCourse } from './place';
import { startTray, type TrayRun } from './run';
import { createTrayEars } from './sounds';
import { createTrayView, type TrayView } from './view';
import { leftOf, resultWords, saysNow, taskOf } from './words';

/** High behind her: so far back, so high over her, and looking at the floor so far ahead. The castle is cut away round her. */
const EYE = { back: metres(4.6), high: metres(4.7), ahead: metres(1.5) } as const;
/** Going fastest, she sees so much wider. */
const WIDER = 0.16;
/** How soon the camera comes round and down after her, by the second. */
const FOLLOWS = { turn: 6, rise: 6 } as const;
/** What is in sight is worked out from so high over her. */
const INSIDE = metres(1.2);
/** She begins low behind, and the camera rises and the lid comes off in so long; at the end it is back on. */
const RISE = 1.1;
const LOW = { back: metres(1.9), high: metres(1.25) } as const;
/** Down again so long after she has stopped. */
const DOWN = { from: 0.7, takes: 0.9 } as const;
/** She sits so high on the shield. */
const SITS = metres(0.07);
const SHAKES: Readonly<Record<string, number>> = { jar: metres(0.03), barrels: metres(0.14), wall: metres(0.09), goes: metres(0.04), shoots: metres(0.04) };
const SHAKE_LASTS = 0.35;

export function riding(course: Course, run: TrayRun): Playing & { run: TrayRun } {
  let view: TrayView | undefined;
  let camera: { yaw: number; y: number; zoom: number } | undefined;
  let lift = 0;
  const looks = looksAlong(course);
  const ears = createTrayEars(run);
  const spot = (): Spot => {
    const { s, u, pace, aside, isDug, wound, time } = run;
    const { x, y, z, dx, dz } = at(course, s - (wound === undefined ? 0 : metres(0.12) * Math.min(1, wound) - metres(0.012) * Math.sin(time * 80)), u);
    // Her nose goes the way she slides, and further round with her paws dug in.
    const turned = Math.max(-0.9, Math.min(0.9, Math.atan2(aside, Math.max(PACE.least, pace)) * (isDug ? 1.9 : 0.9)));
    return { x, y: y + SITS, z, yaw: Math.atan2(-dx, -dz) - turned };
  };
  return {
    round: run.round,
    who: 'dachshund',
    tick: (seconds, asked) => run.tick(seconds, asked),
    get body() {
      const { wound, isOff, endedAt, time, happenings } = run;
      const isHurt = happenings.some(({ kind, at: when }) => (kind === 'barrels' || kind === 'wall') && time - when < 0.7);
      return {
        ...spot(), standing: true, vy: 0,
        doing: endedAt !== undefined && time - endedAt > 0.7 ? { feels: 'delighted' as const, play: 'proud' }
          : wound !== undefined ? { feels: 'straining' as const, play: 'run' }
          : { play: 'sit', feels: isHurt ? 'afraid' as const : isOff ? (run.isDug ? 'straining' as const : 'delighted' as const) : 'sly' as const },
      };
    },
    camera(seconds): Seen {
      const { s, u, pace, time, endedAt } = run;
      lift = ease(time / RISE) * (endedAt === undefined ? 1 : 1 - ease((time - endedAt - DOWN.from) / DOWN.takes));
      const her = at(course, s, u);
      const wanted = { yaw: looks[Math.min(looks.length - 1, Math.round(s / STEP))], y: her.y, zoom: 1 - WIDER * Math.max(0, Math.min(1, (pace - PACE.cruise * 0.8) / (PACE.most - PACE.cruise))) };
      if (!camera) camera = wanted;
      else {
        const [turn, rise] = [1 - Math.exp(-FOLLOWS.turn * seconds), 1 - Math.exp(-FOLLOWS.rise * seconds)];
        camera = { yaw: camera.yaw + Math.atan2(Math.sin(wanted.yaw - camera.yaw), Math.cos(wanted.yaw - camera.yaw)) * turn, y: camera.y + (wanted.y - camera.y) * rise, zoom: camera.zoom + (wanted.zoom - camera.zoom) * turn };
      }
      const { yaw } = camera;
      const [ax, az] = [-Math.sin(yaw), -Math.cos(yaw)];
      const mix = (a: number, b: number) => a + (b - a) * lift;
      const [back, high, ahead] = [mix(LOW.back, EYE.back), mix(LOW.high, EYE.high), mix(metres(2), EYE.ahead)];
      let shake = 0;
      for (const { kind, at: when } of run.happenings) if (kind in SHAKES && time - when < SHAKE_LASTS) shake += SHAKES[kind] * (1 - (time - when) / SHAKE_LASTS) ** 2;
      return {
        x: her.x - ax * back + shake * Math.sin(time * 83), y: camera.y + high + shake * Math.sin(time * 97 + 1), z: her.z - az * back + shake * Math.cos(time * 89),
        yaw, pitch: Math.atan2(mix(metres(0.4), 0) - high, back + ahead), zoom: 1 + (camera.zoom - 1) * lift, sightFrom: { x: her.x, y: her.y + INSIDE, z: her.z },
      };
    },
    get says() {
      const now = saysNow(run);
      return { task: taskOf(run), left: leftOf(run), ...(now && { now }) };
    },
    intro: 'Stairs. Dog has a shield. Oh, no.',
    get button() { return !run.isOff ? (run.wound === undefined ? 'Wind up' : 'Let go') : run.isDug && run.charge > 0.25 ? 'Let go' : 'Dig in'; },
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    get isUnstoppable() { return run.isOff; },
    another: 'Another way down',
    counts: { clean: ['one jar smashed', 'jars smashed'], mistakes: ['one piece lost', 'pieces lost'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, run); },
    get ends() { const { x, y, z, yaw } = spot(); return { x, y: y - SITS, z, yaw }; },
    others: [],
    heard: ears,
    draw(stage) { const { x, y, z, yaw } = spot(); (view ??= createTrayView(stage, run)).draw(run, { x, y: y - SITS, z, yaw }, lift, camera?.yaw ?? yaw); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

/** A course found beforehand, on somebody's way. */
export interface LaidTray { readonly course: Course; readonly round: Round; readonly seed: number }
const begun = ({ course, round, seed }: LaidTray) => riding(course, startTray(course, round, seed));

export const tray: Minigame = {
  name: 'tray',
  label: 'The tray',
  begin({ dressed, level }: OpenCastle, round, seed) {
    const search = anyCourse(dressed, level, seed);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && begun({ course: value, round, seed });
    }
  },
  beginLaid: (_, laid) => begun(laid as LaidTray),
};
