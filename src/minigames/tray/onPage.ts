// Dog's tray as the page plays it: the run on its course, turned into her body on the shield, a camera low behind
// her on the way she came, and words.
import { isGreatPrize } from '../../play/carry';
import type { OpenCastle } from '../../castle/createCastle';
import { metres } from '../../scale';
import type { Round } from '../frame';
import type { Minigame, Playing, Seen, Spot } from '../minigame';
import { at, type Course } from './course';
import { filming, shotAt, type Film, type Filming } from './film';
import { PACE } from './measures';
import { anyCourse } from './place';
import { startTray, type TrayRun } from './run';
import { createTrayEars } from './sounds';
import { createTrayView, type TrayView } from './view';
import { leftOf, resultWords, saysNow, taskOf } from './words';

/** Looking along her course so far ahead, and never so far from her that she is out of the middle of the picture: this, as the tangent of it. */
const LOOKS = { ahead: metres(3.4), over: metres(0.55), aside: 0.42, on: 0.6, down: -1.2 } as const;
const turned = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** Going fastest, she sees so much wider. */
const WIDER = 0.3;
/** How soon the camera goes wider, goes after her and comes round, by the second. */
const FOLLOWS = { width: 6, eye: 14, looks: 11 } as const;
/** She sits so high on the shield. */
const SITS = metres(0.07);
const SHAKES: Readonly<Record<string, number>> = { jar: metres(0.03), barrels: metres(0.14), wall: metres(0.09), goes: metres(0.04), shoots: metres(0.04) };
const SHAKE_LASTS = 0.35;

/** `called`: what each piece on the shield is, if it is a heist's own, in the order they would fall. */
export function riding(course: Course, film: Film, run: TrayRun, called?: readonly string[]): Playing & { run: TrayRun } {
  let view: TrayView | undefined;
  /** Where the camera is, which way it looks and how wide. */
  let camera: { x: number; y: number; z: number; yaw: number; zoom: number } | undefined;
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
          : { play: 'sit', seat: 0, feels: isHurt ? 'afraid' as const : isOff ? (run.isDug ? 'straining' as const : 'delighted' as const) : 'sly' as const },
      };
    },
    camera(seconds): Seen {
      const { s, u, pace, time } = run;
      const her = at(course, s, u);
      const fast = Math.max(0, Math.min(1, (pace - PACE.cruise * 0.8) / (PACE.most - PACE.cruise)));
      let shake = 0;
      for (const { kind, at: when } of run.happenings) if (kind in SHAKES && time - when < SHAKE_LASTS) shake += SHAKES[kind] * (1 - (time - when) / SHAKE_LASTS) ** 2;
      const wanted = shotAt(film, s);
      const zoom = 1 - WIDER * fast;
      const by = (rate: number) => 1 - Math.exp(-rate * seconds);
      const was = camera ?? { ...wanted, zoom };
      const eye = { x: was.x + (wanted.x - was.x) * by(FOLLOWS.eye), y: was.y + (wanted.y - was.y) * by(FOLLOWS.eye), z: was.z + (wanted.z - was.z) * by(FOLLOWS.eye), zoom: was.zoom + (zoom - was.zoom) * by(FOLLOWS.width) };
      // At where she goes, but for keeping her in the middle of the picture.
      const on = at(course, Math.min(course.length, s + LOOKS.ahead), u * 0.4);
      const [toHer, toOn] = [Math.atan2(-(her.x - eye.x), -(her.z - eye.z)), Math.atan2(-(on.x - eye.x), -(on.z - eye.z))];
      const most = Math.atan(LOOKS.aside / eye.zoom);
      const looks = toHer + Math.max(-most, Math.min(most, turned(toHer, toOn) * LOOKS.on));
      const yaw = camera ? camera.yaw + turned(camera.yaw, looks) * by(FOLLOWS.looks) : looks;
      camera = { ...eye, yaw };
      const [hx, hy, hz] = [her.x * 0.6 + on.x * 0.4 - eye.x, her.y * 0.6 + on.y * 0.4 + LOOKS.over - eye.y, her.z * 0.6 + on.z * 0.4 - eye.z];
      return {
        x: eye.x + shake * Math.sin(time * 83), y: eye.y + shake * Math.sin(time * 97 + 1), z: eye.z + shake * Math.cos(time * 89),
        yaw, pitch: Math.max(LOOKS.down, Math.atan2(hy, Math.max(metres(0.8), Math.hypot(hx, hz)))), zoom: eye.zoom, isWide: true,
      };
    },
    get says() {
      const now = saysNow(run, called);
      return { task: taskOf(run), left: leftOf(run), ...(now && { now }) };
    },
    intro: 'Stairs. The dog has a shield. Oh, no.',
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
    draw(stage) { const { x, y, z, yaw } = spot(); (view ??= createTrayView(stage, run)).draw(run, { x, y: y - SITS, z, yaw }, camera?.yaw ?? yaw); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

/** A course found beforehand, on somebody's way. */
export interface LaidTray { readonly course: Course; /** Where the camera is along it. */ readonly film: Filming; readonly round: Round; readonly seed: number; /** What of the heist's is on the shield, in the order it would fall. */ readonly loot?: readonly string[] }
const begun = ({ course, film, round, seed, loot }: LaidTray) => riding(course, film.whole(), startTray(course, round, seed, loot?.length, isGreatPrize(loot?.at(-1) ?? '')), loot);

export const tray: Minigame = {
  name: 'tray',
  label: 'The tray',
  begin({ dressed, level }: OpenCastle, round, seed) {
    const course = found(anyCourse(dressed, level, seed));
    return course && begun({ course, film: filming(level, course), round, seed });
  },
  beginLaid: (_, laid) => begun(laid as LaidTray),
};

function found<Found>(search: Generator<void, Found>): Found {
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
  }
}
