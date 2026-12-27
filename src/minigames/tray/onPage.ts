// Dog's tray as the page plays it: the run on its course, turned into her body on the shield, a camera low behind
// her on the way she came, and words.
import type { OpenCastle } from '../../castle/createCastle';
import type { Level } from '../../player/level';
import { metres } from '../../scale';
import type { Round } from '../frame';
import type { Minigame, Playing, Seen, Spot } from '../minigame';
import { ease } from '../crane';
import { at, looksAlong, STEP, windingAlong, type Course } from './course';
import { PACE } from './measures';
import { anyCourse } from './place';
import { startTray, type TrayRun } from './run';
import { createTrayEars } from './sounds';
import { createTrayView, type TrayView } from './view';
import { leftOf, resultWords, saysNow, taskOf } from './words';

/**
 * Low behind her, on her own course and so clear of the stone: so far back, so high, and looking at the floor so far ahead.
 * On a spiral stair it is close above and behind her, inside the well.
 */
const FILMS = { back: metres(3), high: metres(2.15), ahead: metres(4.6) } as const;
const SPIRALS = { back: metres(1.3), high: metres(2.5), ahead: metres(1.3) } as const;
/** With stone between it and her it comes in, a step at a time, but no nearer than this; and goes back out this fast, in grid units a second. */
const NEAREST = metres(0.5);
const BACKS_OUT = metres(5);
/** What must be in sight of her: so high over the floor. */
const CHEST = metres(0.75);
/** It keeps so far under a ceiling, and no lower than this over the floor. */
const [UNDER, LEAST] = [metres(0.25), metres(0.9)];
/** High behind her instead, with the castle cut away round her: `?trayView=high`, to compare the two. */
const EYE = { back: metres(4.6), high: metres(4.7), ahead: metres(1.5) } as const;
const isHigh = () => typeof location !== 'undefined' && new URLSearchParams(location.search).get('trayView') === 'high';
/** Going fastest, she sees so much wider. */
const WIDER = { low: 0.3, high: 0.16 } as const;
/** How soon the camera comes round, up and down after her, by the second. */
const FOLLOWS = { turn: 6, rise: 6 } as const;
/** What is in sight is worked out from so high over her, for the high one. */
const INSIDE = metres(1.2);
/** The high one rises, and the lid comes off, in so long; and it comes down again so long after she has stopped. */
const RISE = 1.1;
const LOW = { back: metres(1.9), high: metres(1.25) } as const;
const DOWN = { from: 0.7, takes: 0.9 } as const;
/** She sits so high on the shield. */
const SITS = metres(0.07);
const SHAKES: Readonly<Record<string, number>> = { jar: metres(0.03), barrels: metres(0.14), wall: metres(0.09), goes: metres(0.04), shoots: metres(0.04) };
const SHAKE_LASTS = 0.35;

/** `called`: what each piece on the shield is, if it is a heist's own, in the order they would fall. */
export function riding(level: Pick<Level, 'cast'>, course: Course, run: TrayRun, called?: readonly string[]): Playing & { run: TrayRun } {
  let view: TrayView | undefined;
  let camera: { yaw: number; y: number; zoom: number } | undefined;
  let lift = 0;
  /** How far back the camera is, and which way it looks. */
  let [back, facesTo] = [FILMS.back as number, 0];
  const high = isHigh();
  const looks = high ? looksAlong(course) : [];
  const winding = high ? [] : windingAlong(course);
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
      const her = at(course, s, u);
      const fast = Math.max(0, Math.min(1, (pace - PACE.cruise * 0.8) / (PACE.most - PACE.cruise)));
      let shake = 0;
      for (const { kind, at: when } of run.happenings) if (kind in SHAKES && time - when < SHAKE_LASTS) shake += SHAKES[kind] * (1 - (time - when) / SHAKE_LASTS) ** 2;
      const [turn, rise] = [1 - Math.exp(-FOLLOWS.turn * seconds), 1 - Math.exp(-FOLLOWS.rise * seconds)];
      if (!high) {
        // How much of a spiral stair she is on, a little before she is and a little after.
        const winds = winding[Math.min(winding.length - 1, Math.round(s / STEP))];
        const mix = (key: keyof typeof FILMS) => FILMS[key] + (SPIRALS[key] - FILMS[key]) * winds;
        const isClear = (by: number) => {
          const from = at(course, s - by, u * 0.5);
          const [dx, dy, dz] = [her.x - from.x, her.y + CHEST - from.y - mix('high') * 0.8, her.z - from.z];
          const far = Math.hypot(dx, dy, dz);
          return !level.cast?.(from.x, from.y + mix('high') * 0.8, from.z, dx / far, dy / far, dz / far, far - metres(0.25));
        };
        let by = Math.min(mix('back'), back + BACKS_OUT * seconds);
        while (by > NEAREST && !isClear(by)) by -= metres(0.2);
        back = by = Math.max(NEAREST, by);
        const [eye, seen] = [at(course, s - by, u * 0.5), at(course, s + mix('ahead'), u * 0.4)];
        // As high over the floor there as the ceiling lets it.
        const roof = level.cast?.(eye.x, eye.y + LEAST, eye.z, 0, 1, 0, metres(3));
        const y = Math.min(eye.y + mix('high'), roof ? eye.y + LEAST + roof.distance - UNDER : Infinity);
        const wanted = { yaw: 0, y: Math.max(eye.y + LEAST, y), zoom: 1 - WIDER.low * fast };
        // Down a stair the eye comes down with her, and is never under what it was let have.
        camera = camera ? { yaw: 0, y: Math.min(wanted.y, camera.y + (wanted.y - camera.y) * rise), zoom: camera.zoom + (wanted.zoom - camera.zoom) * turn } : wanted;
        if (camera.y < eye.y + LEAST) camera = { ...camera, y: eye.y + LEAST };
        // At something between her and where she goes.
        const [tx, ty, tz] = [her.x * 0.4 + seen.x * 0.6, her.y * 0.4 + seen.y * 0.6 + metres(0.7 - 0.5 * winds), her.z * 0.4 + seen.z * 0.6];
        facesTo = Math.atan2(-(tx - eye.x), -(tz - eye.z));
        return {
          x: eye.x + shake * Math.sin(time * 83), y: camera.y + shake * Math.sin(time * 97 + 1), z: eye.z + shake * Math.cos(time * 89),
          yaw: facesTo, pitch: Math.atan2(ty - camera.y, Math.hypot(tx - eye.x, tz - eye.z)), zoom: camera.zoom,
        };
      }
      lift = ease(time / RISE) * (endedAt === undefined ? 1 : 1 - ease((time - endedAt - DOWN.from) / DOWN.takes));
      const wanted = { yaw: looks[Math.min(looks.length - 1, Math.round(s / STEP))], y: her.y, zoom: 1 - WIDER.high * fast };
      camera = camera ? { yaw: camera.yaw + Math.atan2(Math.sin(wanted.yaw - camera.yaw), Math.cos(wanted.yaw - camera.yaw)) * turn, y: camera.y + (wanted.y - camera.y) * rise, zoom: camera.zoom + (wanted.zoom - camera.zoom) * turn } : wanted;
      const { yaw } = camera;
      const [ax, az] = [-Math.sin(yaw), -Math.cos(yaw)];
      const mix = (a: number, b: number) => a + (b - a) * lift;
      const [behind, up, ahead] = [mix(LOW.back, EYE.back), mix(LOW.high, EYE.high), mix(metres(2), EYE.ahead)];
      return {
        x: her.x - ax * behind + shake * Math.sin(time * 83), y: camera.y + up + shake * Math.sin(time * 97 + 1), z: her.z - az * behind + shake * Math.cos(time * 89),
        yaw, pitch: Math.atan2(mix(metres(0.4), 0) - up, behind + ahead), zoom: 1 + (camera.zoom - 1) * lift, sightFrom: { x: her.x, y: her.y + INSIDE, z: her.z },
      };
    },
    get says() {
      const now = saysNow(run, called);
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
    draw(stage) { const { x, y, z, yaw } = spot(); (view ??= createTrayView(stage, run)).draw(run, { x, y: y - SITS, z, yaw }, lift, high ? camera?.yaw ?? yaw : facesTo); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

/** A course found beforehand, on somebody's way. */
export interface LaidTray { readonly course: Course; readonly round: Round; readonly seed: number; /** What of the heist's is on the shield, in the order it would fall. */ readonly loot?: readonly string[] }
const begun = (level: Pick<Level, 'cast'>, { course, round, seed, loot }: LaidTray) => riding(level, course, startTray(course, round, seed, loot?.length, loot?.at(-1) === 'Crown'), loot);

export const tray: Minigame = {
  name: 'tray',
  label: 'The tray',
  begin({ dressed, level }: OpenCastle, round, seed) {
    const search = anyCourse(dressed, level, seed);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && begun(level, { course: value, round, seed });
    }
  },
  beginLaid: ({ level }, laid) => begun(level, laid as LaidTray),
};
