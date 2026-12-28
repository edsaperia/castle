// Dog's tug as the page plays it: the run, turned into the two of them and the portcullis's chain, seen from the side, and words.
import type { OpenCastle } from '../../castle/createCastle';
import type { DressedCastle } from '../../castle/dressCastle';
import type { GuardBody } from '../../guards/guards';
import { houseOf } from '../../houses';
import type { Level } from '../../player/level';
import { metres } from '../../scale';
import type { Round } from '../frame';
import type { Minigame, Playing, Spot } from '../minigame';
import type { OnTheWay } from '../barge/place';
import type { ShutWay } from '../../castle/shutWays';
import { standFor, standingFor, type Standing } from '../standing';
import { STANDS } from './measures';
import { inFrom } from '../doorway';
import { anyTugPlace, findTugPlace, type TugPlace } from './place';
import { createTugEars } from './sounds';
import { startTug, type TugRun } from './tug';
import { createTugView, type TugSpots, type TugView } from './view';
import { resultWords, saysNow, taskOf } from './words';

/** He lands so far beyond the doorway, a little to one side; and she comes through after him, from so far before it. */
const LANDS = { beyond: metres(0.75), aside: metres(0.55) } as const;
const COMES_FROM = metres(0.6);
/** The crash is seen from the side for so long after she lets go, and then from behind her. */
const AFTER = 1.9;
const WALKS = 0.95;
const BEHIND = { back: metres(1.9), high: metres(1.65), pitch: -0.3 } as const;
/** The chain is so high over the floor, in her paws and in his; and so far before each of them. Drawn, hers is where her paws are. */
const HELD = { hers: metres(0.6), his: metres(1.05), before: metres(0.42) } as const;
/** The portcullis is so far up with him so far over that he loses his temper, as a share of its way; the last of it is his own doing. */
const UP = 0.62;
/** He is turned so far towards the camera, that he is seen for the playing card he is. */
const TURNED = 0.6;
const SHAKES: Readonly<Record<string, number>> = { pulls: metres(0.05), dragged: metres(0.08), jerked: metres(0.07), heaves: metres(0.03), 'over the line': metres(0.06), crash: metres(0.3) };
const SHAKE_LASTS = 0.45;

/** How far a plain guard leans back, as he shows what is coming and as he pulls: a share of lying down. A house's own guard has movements in place of that. */
const leansBack = ({ phase, through }: TugRun) => (phase === 'tells' ? 0.1 * through : phase === 'pulls' ? 0.16 : phase === 'rages' ? 0.2 * through : phase === 'heaves all' ? 0.26 : 0);

/** `standing` is the portcullis as it stands in the castle already, whose drawing it then uses. */
export function tugging(place: TugPlace, run: TugRun, isPlain = true, standing?: Stands): Playing & { run: TugRun; place: TugPlace } {
  let view: TugView | undefined;
  const ears = createTugEars(run);
  const isOut = () => run.flungAt !== undefined && run.time - run.flungAt >= AFTER;
  /** Facing in from the doorway, as he does, and out through it, as she does. */
  const [inYaw, outYaw] = [Math.atan2(place.out.x, place.out.z), Math.atan2(-place.out.x, -place.out.z)];
  const { yaw: seen } = place.camera;
  const aside = Math.atan2(Math.sin(seen + Math.PI - inYaw), Math.cos(seen + Math.PI - inYaw));
  const hisYaw = inYaw + Math.sign(aside) * Math.min(TURNED, Math.abs(aside));
  const spots = (): TugSpots & { rises: number } => {
    const { at, phase, through, charge, dug, time, flungAt } = run;
    // How far each leans or is jerked: he back as he shows it, and forward as he is heaved.
    const strains = phase === 'pulls' || phase === 'heaves all' ? metres(0.05) * Math.sin(time * 38) : 0;
    const leansBack = phase === 'tells' ? through * metres(0.14) : phase === 'rages' ? through * metres(0.22) : 0;
    const far = STANDS.him + at * STANDS.shifts;
    const hers = far + STANDS.apart + (dug === undefined ? 0 : charge * metres(0.13)) + strains;
    const raised = UP * Math.max(0, Math.min(1, at));
    if (flungAt !== undefined) {
      const k = phase === 'flies' ? through : 1;
      const rises = metres(0.55) * Math.sin(k * Math.PI);
      const him = inFrom(place, far + (-LANDS.beyond - far) * k, LANDS.aside * k);
      // Back he goes under it, with the chain in his paw: it drops with him, all but on his head, and then he runs it right up.
      const drops = Math.max(0, 1 - Math.abs(k - 0.4) / 0.4) * 0.14;
      const up = Math.min(1, raised - drops + (1 - raised) * Math.max(0, (k - 0.55) / 0.45) ** 1.5);
      const since = Math.min(1, (time - flungAt) * 3);
      return { him, her: inFrom(place, hers + metres(0.35) * since), rises, up, his: { ...him, y: him.y + rises + HELD.his + (metres(0.15) - HELD.his) * k } };
    }
    const [him, her] = [inFrom(place, far - leansBack - strains * 0.5), inFrom(place, hers)];
    const [his, held] = [inFrom(place, far - leansBack + HELD.before), inFrom(place, hers - HELD.before)];
    return { him, her, rises: 0, up: raised + strains * 0.03, his: { ...his, y: his.y + HELD.his }, hers: { ...held, y: held.y + HELD.hers } };
  };
  const spot = (): Spot => {
    if (!isOut()) return { ...spots().her, yaw: outYaw };
    const k = Math.min(1, (run.time - run.flungAt! - AFTER) / WALKS);
    const far = COMES_FROM - (COMES_FROM + Math.min(place.through, metres(2.1))) * k;
    return { ...inFrom(place, far, -metres(0.45) * k), yaw: outYaw };
  };
  return {
    round: run.round,
    who: 'dachshund',
    isCutTo: true,
    tick: (seconds, asked) => run.tick(seconds, asked),
    get body() {
      const { flungAt, time, dug, isDown, phase } = run;
      const isDragged = phase === 'pulls' && dug === undefined;
      return {
        ...spot(), standing: true, vy: 0,
        doing: flungAt !== undefined ? { feels: 'delighted' as const, ...(isOut() ? { play: time - flungAt < AFTER + WALKS ? 'run' : 'proud' } : { play: 'sit', seat: 0 }) }
          : isDown ? { feels: 'afraid' as const, play: 'sit', seat: 0 }
          : { feels: isDragged ? 'afraid' as const : 'straining' as const, play: 'pull' },
      };
    },
    camera() {
      let shake = 0;
      for (const { kind, at } of run.happenings) if (kind in SHAKES && run.time - at < SHAKE_LASTS) shake += SHAKES[kind] * (1 - (run.time - at) / SHAKE_LASTS) ** 2;
      if (isOut()) {
        const { x, y, z } = spot();
        return { x: x - place.out.x * BEHIND.back, y: y + BEHIND.high, z: z - place.out.z * BEHIND.back, yaw: outYaw, pitch: BEHIND.pitch };
      }
      const { camera } = place;
      // Closer as he loses his temper.
      const zoom = run.phase === 'rages' ? 1 + 0.07 * run.through : run.phase === 'heaves all' ? 1.07 : 1;
      return { ...camera, zoom: zoom * (camera.zoom ?? 1), x: camera.x + shake * Math.sin(run.time * 83), y: camera.y + shake * Math.sin(run.time * 97 + 1), z: camera.z + shake * Math.cos(run.time * 89) };
    },
    get says() {
      const now = saysNow(run);
      return { task: taskOf(run), ...(now && { now }) };
    },
    saysLow: true,
    intro: 'That chain lifts the grille. He’s got the other end. So our dog takes this one.',
    get button() { return run.phase === 'heaves all' ? 'LET GO' : run.dug === undefined ? 'Dig in' : run.phase === 'rests' ? 'Let go' : 'Hold'; },
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another guard',
    counts: { clean: ['one pull held', 'pulls held'], mistakes: ['pulled over once', 'times pulled over'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, run); },
    get ends() { return spot(); },
    get leaves() { return run.result && { room: place.room, crates: [], plates: [], fact: 'way clear' as const }; },
    get others(): readonly GuardBody[] {
      const { phase, through, flungAt, time } = run;
      const { him, rises } = spots();
      const isDown = phase === 'down';
      return [{
        x: him.x, y: him.y + rises, z: him.z, yaw: hisYaw, state: flungAt === undefined ? 'patrolling' : 'stunned', awareness: 0, stride: time * (phase === 'pulls' || phase === 'heaves all' ? 1.6 : 0.4), speed: 0,
        down: flungAt === undefined ? (isPlain ? leansBack(run) : 0) : isDown ? 1 : through, hasLantern: false,
        ...(flungAt === undefined ? { act: { clip: phase === 'rages' && through < 0.4 ? 'alarm' : 'holding', ...(phase === 'rages' && through < 0.4 && { at: through / 0.4 }) } } : {}),
      }];
    },
    heard: ears,
    draw(stage, _seconds, paws) {
      if (standing) standing.isPlayed = true;
      const now = spots();
      (standing?.view ?? (view ??= createTugView(stage, place))).draw(run, now.hers ? { ...now, hers: paws } : now);
    },
    dispose() {
      if (standing) standing.isPlayed = false;
      view?.dispose();
      view = undefined;
    },
    run, place,
  };
}

/** A place found beforehand, on somebody's way. */
export interface LaidTug { readonly place: TugPlace; readonly round: Round; readonly seed: number }
const begun = (castle: OpenCastle, laid: LaidTug) => {
  const { place, round, seed } = laid;
  return tugging(place, startTug(round, seed), houseOf(castle.dressed.plan.seed) === undefined, standingFor(laid) as Stands | undefined);
};

/** The portcullis is shut and so thick. */
const THICK = metres(0.2);
interface Stands extends Standing { readonly view: TugView | undefined }
/** The portcullis down in its doorway with its chain hanging, from when the heist's plan has it there; and up once it has been played, or left. */
export function stand(laid: LaidTug): Stands {
  const { place: { room, beyond, at, out, arch }, place } = laid;
  let view: TugView | undefined;
  let [isUp, isPlayed, version] = [false, false, 0];
  const down = [{ at: [at.x, -at.z, at.y] as const, out: [out.x, -out.z] as const, half: arch.width / 2, high: arch.top, thick: THICK, wants: 'dog' as const, stuff: 'iron' as const }];
  const NOTHING: readonly ShutWay[] = [];
  return standFor(laid, {
    rooms: [room, ...(beyond === undefined ? [] : [beyond])],
    around: { ...at, y: at.y + arch.top / 2, radius: metres(2.6) },
    shut: () => (isUp ? NOTHING : down),
    open() {
      if (!isUp) version++;
      isUp = true;
    },
    show(stage) {
      const own = view = createTugView(stage, place);
      return { idle: () => own.idle(isUp), dispose: () => own.dispose() };
    },
    get view() { return view; },
    get isPlayed() { return isPlayed; },
    set isPlayed(now) { if (isPlayed && !now) version++; isPlayed = now; },
    get version() { return version; },
  });
}

/** One in a room on somebody's way, for a heist, with him in the doorway where the way goes on. */
export function* tugOnTheWay({ storeys }: Pick<DressedCastle, 'storeys'>, level: Level, round: Round, seed: number, room: string, way: OnTheWay): Generator<void, LaidTug | undefined> {
  const own = storeys.plan.rooms.find(({ id }) => id === room);
  const place = own && (yield* findTugPlace(storeys, level, own, way));
  return place && { place, round, seed };
}

export const tug: Minigame = {
  name: 'tug',
  label: 'The tug',
  begin(castle, round, seed, room) {
    const { dressed, level } = castle;
    const search = anyTugPlace(dressed, level, seed, room);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && begun(castle, { place: value, round, seed });
    }
  },
  beginLaid: (castle, laid) => begun(castle, laid as LaidTug),
  stand: (laid) => stand(laid as LaidTug),
};
