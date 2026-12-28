// Dog's ram as the page plays it: the run at a doorway of the castle, turned into her body, a camera behind her that every
// blow shakes, and words. What shuts the doorway stands there from when a heist's plan is made; and once she is through, it
// is a way for whoever comes after.
import type { DressedCastle } from '../../castle/dressCastle';
import type { ShutWay } from '../../castle/shutWays';
import type { Opening } from '../../floorplan/floorPlan';
import type { Level } from '../../player/level';
import { metres } from '../../scale';
import { inFrom } from '../doorway';
import type { Round } from '../frame';
import type { Minigame, Playing, Spot } from '../minigame';
import { standFor, standingFor, type Standing } from '../standing';
import type { OnTheWay } from '../barge/place';
import { DOOR, HARDEST, STANDS, STRIKES } from './measures';
import { anyRamPlace, findRamPlace, shutBy, type RamPlace, type Shut } from './place';
import { startRam, type RamKind, type RamRun } from './ram';
import { createRamEars } from './sounds';
import { createRamView, type RamView } from './view';
import { introOf, resultWords, saysNow, taskOf } from './words';

const SHAKES: Readonly<Partial<Record<RamKind, number>>> = { knocks: metres(0.02), holds: metres(0.07), gives: metres(0.12), loud: metres(0.1), through: metres(0.28) };
const SHAKE_LASTS = 0.4;
/** Through it, she runs on for so long. */
const RUNS_ON = 0.8;

export function ramming(place: RamPlace, run: RamRun, shut: Shut, standing?: Stands): Playing & { run: RamRun; place: RamPlace; shut: Shut } {
  let view: RamView | undefined;
  const ears = createRamEars(run, shut);
  const yaw = Math.atan2(-place.out.x, -place.out.z);
  const spot = (): Spot => {
    const { wound, runs, back, throughAt, time, force } = run;
    let far = STANDS;
    if (throughAt !== undefined) far = STRIKES - (STRIKES + Math.min(place.through, metres(1.9))) * (1 - (1 - Math.min(1, (time - throughAt) / RUNS_ON)) ** 2);
    // She gathers speed all the way to it, and is thrown back off it.
    else if (runs !== undefined) far = STANDS - (STANDS - STRIKES) * runs ** 1.6;
    else if (back !== undefined) far = STRIKES + (STANDS - STRIKES) * (1 - (1 - back) ** 2);
    // Wound up, she sinks back on her haunches.
    else if (wound !== undefined) far += metres(0.09) * force * Math.min(1, wound * 3) + metres(0.012) * Math.sin(time * 80);
    return { ...inFrom(place, far), yaw };
  };
  return {
    round: run.round,
    who: 'dachshund',
    isCutTo: true,
    tick: (seconds, asked) => run.tick(seconds, asked),
    get body() {
      const { wound, runs, back, throughAt, isDown, time } = run;
      return {
        ...spot(), standing: true, vy: 0,
        doing: throughAt !== undefined ? { feels: 'delighted' as const, play: time - throughAt < RUNS_ON ? 'run' : 'proud' }
          : isDown && back === undefined ? { feels: 'afraid' as const, play: 'sit' }
          : wound !== undefined ? { feels: 'straining' as const, play: 'run' }
          : runs !== undefined ? { feels: 'straining' as const, play: 'lean on it' }
          : { feels: back !== undefined ? 'straining' as const : 'alert' as const },
      };
    },
    camera() {
      let shake = 0;
      for (const { kind, at } of run.happenings) if (run.time - at < SHAKE_LASTS) shake += (SHAKES[kind] ?? 0) * (1 - (run.time - at) / SHAKE_LASTS) ** 2;
      const { camera } = place;
      return { ...camera, x: camera.x + shake * Math.sin(run.time * 83), y: camera.y + shake * Math.sin(run.time * 97 + 1), z: camera.z + shake * Math.cos(run.time * 89) };
    },
    get says() {
      const now = saysNow(run);
      return { task: taskOf(run, shut), ...(now && { now }) };
    },
    intro: introOf(run, shut),
    // At the foot of the picture, for the spots are where a line is otherwise.
    saysLow: true,
    get button() { return run.isDown ? run.seesStars ? 'Dizzy' : 'Ouch' : run.wound === undefined ? 'Wind up' : 'Let go'; },
    get isIdle() { return run.isDown; },
    get isReady() { return run.wound !== undefined && run.need !== undefined && run.force === run.need && run.force <= HARDEST; },
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another doorway',
    counts: { clean: ['one blow just right', 'blows just right'], mistakes: ['one too soft', 'too soft'], noises: ['one too loud', 'too loud'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, run); },
    get ends() { return spot(); },
    get leaves() { return run.result && { room: place.room, crates: [], plates: [], fact: 'way clear' as const }; },
    others: [],
    heard: ears,
    draw(stage) {
      if (standing) standing.isPlayed = true;
      (standing?.view ?? (view ??= createRamView(stage, place, shut))).draw(run, spot());
    },
    dispose() {
      if (standing) standing.isPlayed = false;
      view?.dispose();
      view = undefined;
    },
    run, place, shut,
  };
}

/** A place found beforehand, on somebody's way. */
export interface LaidRam { readonly place: RamPlace; readonly shut: Shut; readonly round: Round; readonly seed: number }
interface Stands extends Standing { readonly view: RamView | undefined; play(): Playing }
const begun = (laid: LaidRam): Playing => (standingFor(laid) as Stands | undefined)?.play() ?? ramming(laid.place, startRam(laid.round, laid.seed), laid.shut);

/** The doorway shut, from when the heist's plan has it there; and open for everybody once she is through, or it is left. */
export function stand(laid: LaidRam): Stands {
  const { place, shut, round, seed } = laid;
  const { room, beyond, at, out, arch } = place;
  const run = startRam(round, seed);
  let view: RamView | undefined;
  let [isOpen, isPlayed, version] = [false, false, 0];
  const across: readonly ShutWay[] = [{ at: [at.x, -at.z, at.y], out: [out.x, -out.z], half: arch.width / 2, high: arch.top, thick: shut === 'door' ? DOOR.thick : metres(0.5), wants: 'dog', stuff: shut === 'door' ? 'wood' : 'stone' }];
  const NOTHING: readonly ShutWay[] = [];
  const own: Stands = {
    rooms: [room, ...(beyond === undefined ? [] : [beyond])],
    around: { ...at, y: at.y + arch.top / 2, radius: metres(2.6) },
    shut: () => (isOpen || run.throughAt !== undefined ? NOTHING : across),
    open() {
      if (!isOpen) version++;
      isOpen = true;
    },
    show(stage) {
      const drawn = view = createRamView(stage, place, shut);
      return { idle: () => drawn.idle(run, isOpen), dispose: () => drawn.dispose() };
    },
    play: () => ramming(place, run, shut, own),
    get view() { return view; },
    get isPlayed() { return isPlayed; },
    set isPlayed(now) { if (isPlayed && !now) version++; isPlayed = now; },
    get version() { return version; },
  };
  return standFor(laid, own);
}

/** One in a room on somebody's way, for a heist, at the doorway where the way goes on. */
export function* ramOnTheWay(dressed: Pick<DressedCastle, 'storeys' | 'doors'>, level: Level, round: Round, seed: number, room: string, way: OnTheWay, walledUp?: Opening): Generator<void, LaidRam | undefined> {
  const own = dressed.storeys.plan.rooms.find(({ id }) => id === room);
  const place = own && (yield* findRamPlace(dressed, level, own, way));
  if (!place) return undefined;
  // What was walled up from the start is stones.
  const isWalledUp = walledUp?.floor === own.floor && Math.hypot((walledUp.edge[0][0] + walledUp.edge[1][0]) / 2 - place.at.x, (walledUp.edge[0][1] + walledUp.edge[1][1]) / 2 + place.at.z) < 0.01;
  return { place, shut: isWalledUp ? 'stones' : shutBy(place, seed), round, seed };
}

export const ram: Minigame = {
  name: 'ram',
  label: 'The ram',
  begin({ dressed, level }, round, seed, room) {
    const search = anyRamPlace(dressed, level, seed, room);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && begun({ place: value, shut: shutBy(value, seed), round, seed });
    }
  },
  beginLaid: (_, laid) => begun(laid as LaidRam),
  stand: (laid) => stand(laid as LaidRam),
};
