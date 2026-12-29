// Dog's topple as the page plays it: the run on its floor, turned into her body, a camera high over it that every fall
// shakes, and words.
import type { OpenCastle } from '../../castle/createCastle';
import { PAWS_KEY, type Deed } from '../../deeds/deed';
import type { DressedCastle } from '../../castle/dressCastle';
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import { STANDS } from '../../props/toppleThings';
import { metres } from '../../scale';
import { hallStanding, type Hall } from '../barge/hall';
import { WINDS } from '../barge/measures';
import { anyBargeFloor, findBargeFloor, type BargeFloor, type OnTheWay } from '../barge/place';
import { craned, ease } from '../crane';
import type { Round } from '../frame';
import type { Minigame, Playing, Spot } from '../minigame';
import { TILE } from '../../grid/chequer';
import { yawOf } from '../push/onPage';
import { cameraFor, squareAt } from '../push/place';
import { AHEAD } from '../push/puzzle';
import { standFor, standingFor, type StandingView } from '../standing';
import { layTopple, type LaidTopple } from './lay';
import { HELP_AFTER, againAndUndo, againOrUndo } from '../again';
import { TOPPLE } from './measures';
import { beyond } from './rules';
import { startTopple, type ToppleArrow, type ToppleRun } from './run';
import { createToppleEars } from './sounds';
import { createToppleView, type ToppleView } from './view';
import { resultWords, saysNow, taskOf } from './words';

const RISE = 1.1;
const LID_SHARE = 0.6;
/** The last crash is seen from above for so long, and then the picture cuts to her going out over it, so far behind her, so high, and looking down so much. */
const AFTER = 1.35;
const BEHIND = { back: metres(1.7), high: metres(1.6), pitch: -0.28 };
/** She comes from so many squares before the way out. */
const COMES_FROM = 0.1;
/** On what has come down she stands so much higher. */
const ON_TOP = metres(0.22);
const SHAKES: Readonly<Record<string, number>> = { strikes: metres(0.1), lands: metres(0.12), thud: metres(0.09), rocks: metres(0.05), face: metres(0.07), barricade: metres(0.12), burst: metres(0.55) };
const SHAKE_LASTS = 0.4;

/** An arrow as the page draws it. */
export function arrowOn(floor: BargeFloor, run: ToppleRun, { id, square, way, piece }: ToppleArrow): Deed {
  const { x, y, z } = squareAt(floor, square);
  const [c, r] = AHEAD[way];
  const ahead = { x: (floor.right.x * c + floor.away.x * r) * TILE, z: (floor.right.z * c + floor.away.z * r) * TILE };
  const high = y + 0.2 * TILE;
  if (id === 'turn') return { id, at: { x, y: high, z }, word: 'Turn', shape: { kind: 'bent arrow', turns: 'right' }, gesture: { kind: 'press' }, key: PAWS_KEY };
  const at = { x: x - ahead.x * 0.5, y: high, z: z - ahead.z * 0.5 };
  return {
    id, at, word: 'Ram', shape: { kind: 'arrow', way: { x: at.x + ahead.x, y: high, z: at.z + ahead.z } }, gesture: { kind: 'hold' }, key: 'Space',
    ring: { share: Math.min(1, (run.wound ?? 0) / WINDS[3]), is: 'fills' },
    // It faces her, and would only rock.
    ...(piece !== undefined && run.isFaced && { isIdle: true }),
  };
}

/** `standing` is what of it stands in the castle already, whose drawing it then uses. */
export function toppling(floor: BargeFloor, run: ToppleRun, standing?: Hall<StandingView & ToppleView>): Playing & { run: ToppleRun; floor: BargeFloor } {
  let view: ToppleView | undefined;
  let [lift, off] = [0, 0];
  const ears = createToppleEars(run);
  const { sightFrom } = floor.camera;
  const { door } = floor;
  /** Whether something lies over a square: down before, or down in the run that goes on. */
  const isUnder = (square: number) => {
    const { pieces, falling, count, laid: { hall } } = run;
    return pieces.some(({ square: foot, isDown }) => isDown && foot === square)
      || (falling?.cascade.falls.slice(0, falling.isOver ? undefined : count).some(({ piece, way, over }) => { for (let k = 0; k <= over; k++) if (beyond(hall, pieces[piece].square, way, k) === square) return true; return false; }) ?? false);
  };
  const isOut = () => run.burstAt !== undefined && run.time - run.burstAt >= AFTER;
  const spot = (): Spot => {
    const { moving, wound, time, burstAt } = run;
    if (isOut()) {
      const [c, r] = AHEAD[door.way];
      const far = -COMES_FROM + (COMES_FROM + door.through) * Math.min(1, (time - burstAt! - AFTER) / 0.8);
      return { x: door.at.x + (floor.right.x * c + floor.away.x * r) * far * TILE, y: door.at.y, z: door.at.z + (floor.right.z * c + floor.away.z * r) * far * TILE, yaw: yawOf(floor, door.way) };
    }
    const from = squareAt(floor, moving ? moving.from : run.dog);
    let far = moving ? Math.min(moving.of, moving.along) : 0;
    const latest = run.happenings.at(-1);
    if (wound !== undefined && run.isRamming) far -= 0.16 * Math.min(1, wound / WINDS[3]) + 0.012 * Math.sin(time * 80);
    else if (!moving && latest && time - latest.at < 0.5 && ['thud', 'rocks', 'face', 'strikes', 'barricade'].includes(latest.kind)) {
      const since = time - latest.at;
      far += 0.3 * Math.exp(-since * 12) - 0.1 * Math.sin(Math.min(1, since / 0.3) * Math.PI);
    }
    const [c, r] = AHEAD[run.facing];
    const here = moving ? moving.from + (Math.round(far) * (c + r * floor.width)) : run.dog;
    // On top of what has come down: she hops up as it lands.
    const isOnTop = isUnder(here);
    return { x: from.x + (floor.right.x * c + floor.away.x * r) * far * TILE, y: from.y + (isOnTop ? ON_TOP : 0), z: from.z + (floor.right.z * c + floor.away.z * r) * far * TILE, yaw: yawOf(floor, run.facing) };
  };
  return {
    round: run.round,
    who: 'dachshund',
    tick: (seconds, asked) => run.tick(seconds, asked),
    get body() {
      const { moving, wound, burstAt, falling, turning, time, isRamming } = run;
      return {
        ...spot(), standing: true, vy: 0,
        doing: burstAt !== undefined ? { feels: 'delighted' as const, ...(isOut() && { play: time - burstAt < AFTER + 0.8 ? 'run' : 'proud' }) }
          : wound !== undefined && isRamming ? { feels: 'straining' as const, play: 'run' }
          : moving?.isRam ? { feels: 'straining' as const, play: 'lean on it' }
          : turning ? { feels: 'straining' as const, play: 'push' }
          : falling && !falling.isOver ? { feels: 'delighted' as const } : {},
      };
    },
    camera() {
      lift = isOut() ? 0 : run.burstAt !== undefined ? 1 : ease(run.time / RISE);
      off = ease(lift / LID_SHARE);
      const { x, y, z } = spot();
      const [c, r] = AHEAD[door.way];
      const low = isOut() ? { x: x - (floor.right.x * c + floor.away.x * r) * BEHIND.back, y: y + BEHIND.high, z: z - (floor.right.z * c + floor.away.z * r) * BEHIND.back, yaw: yawOf(floor, door.way), pitch: BEHIND.pitch } : floor.close;
      const seen = lift >= 1 ? floor.camera : craned({ ...low, sightFrom }, floor.camera, lift, floor.origin.y);
      let shake = 0;
      // Each fall in a run shakes it more than the last.
      for (const { kind, at } of run.happenings) if (kind in SHAKES && run.time - at < SHAKE_LASTS) shake += SHAKES[kind] * (kind === 'lands' ? 1 + run.count * 0.12 : 1) * (1 - (run.time - at) / SHAKE_LASTS) ** 2;
      return shake === 0 ? seen : { ...seen, x: seen.x + shake * Math.sin(run.time * 83), y: seen.y + shake * Math.sin(run.time * 97 + 1), z: seen.z + shake * Math.cos(run.time * 89) };
    },
    get says() {
      const now = saysNow(run);
      return { task: taskOf(run), left: `${run.rams} ${run.rams === 1 ? 'ram' : 'rams'}`, ...(now && { now }) };
    },
    intro: 'Our dog can’t break that by herself. But look at all this furniture.',
    button: '',
    isByDeeds: true,
    get deeds() { return run.arrows.map((arrow) => arrowOn(floor, run, arrow)); },
    get isDone() { return run.burstAt !== undefined; },
    get actions() { return againAndUndo(run); },
    act: (name) => againOrUndo(name, run),
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another room',
    counts: { clean: ['one down', 'down in one run'], mistakes: ['one ram more than it takes', 'rams more than it takes'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords({ ...run.result, isHelped: run.took >= run.par * HELP_AFTER }, run); },
    get ends() { return spot(); },
    get leaves() { return run.result && { room: floor.room, crates: [], plates: [], fact: 'way clear' as const }; },
    others: [],
    heard: ears,
    draw(stage) {
      if (standing) standing.isPlayed = true;
      (standing?.view ?? (view ??= createToppleView(stage, floor, run))).draw(run, off, spot());
    },
    dispose() {
      if (standing) standing.isPlayed = false;
      view?.dispose();
      view = undefined;
    },
    run, floor,
  };
}

export const layOn = (floor: BargeFloor, round: Round, seed: number) => layTopple(floor, floor.door, TOPPLE[round], createRng((seed * 4409 + round * 211) ^ 0x61d));

export interface LaidOut { readonly floor: BargeFloor; readonly laid: LaidTopple; readonly round: Round }

/** One in a room on somebody's way, for a heist, with the barricade where the way goes on. */
export function* toppleOnTheWay(dressed: Pick<DressedCastle, 'storeys' | 'workRooms'>, level: Level, round: Round, seed: number, room: string, way: OnTheWay): Generator<void, LaidOut | undefined> {
  const own = dressed.storeys.plan.rooms.find(({ id }) => id === room);
  const floor = own && (yield* findBargeFloor(dressed, level, own, way));
  const laid = floor && (yield* layOn(floor, round, seed));
  return floor && laid && { floor: seenWhole(floor), laid, round };
}

/** High enough over it that the tops of the tallest things on the far row, where their arrows are, are clear of the words. */
function seenWhole(floor: BargeFloor): BargeFloor {
  const tops = [...floor.open.keys()].filter((square) => floor.open[square] && square >= floor.width * (floor.height - 1)).map((square) => { const { x, y, z } = squareAt(floor, square); return { x, y: y + STANDS.column.tall * TILE, z }; });
  return { ...floor, camera: { ...cameraFor(floor, [...tops, floor.door.at, { ...floor.door.at, y: floor.door.at.y + metres(1.6) }]), sightFrom: floor.camera.sightFrom } };
}

const runOf = ({ laid, round }: LaidOut) => startTopple(laid, round, TOPPLE[round].par);
const begun = (laid: LaidOut) => {
  const own = standingFor(laid);
  return own ? (own as Stands).play() : toppling(laid.floor, runOf(laid));
};

type Stands = Hall<StandingView & ToppleView> & { play(): Playing };
/** All of it standing in the hall, from when the heist's plan has it there; `isBare`, with no barricade, where nobody is to play. */
export function stand(place: LaidOut, isBare = false): Stands {
  const { floor, laid } = place;
  const run = runOf(place);
  let isOpen = isBare;
  const own: Hall<StandingView & ToppleView> = hallStanding({
    floor, next: floor.beyond,
    things: () => [
      ...laid.busts.map((square) => ({ square, wide: 0.7, high: metres(1.4) })),
      // What has come down is climbed over.
      ...run.pieces.filter(({ isDown }) => !isDown).map(({ square }) => ({ square, wide: 0.6, high: metres(1.6) })),
    ],
    isOpen: () => isOpen || run.burstAt !== undefined,
    open: () => { isOpen = true; },
    show(stage) {
      const view = createToppleView(stage, floor, run);
      return { ...view, idle: () => view.idle(run, isOpen, isBare, own.gone) };
    },
  });
  return standFor(place, Object.assign(own, { play: () => toppling(floor, run, own) }));
}

export const topple: Minigame = {
  name: 'topple',
  label: 'The topple',
  begin({ dressed, level }: OpenCastle, round, seed, room) {
    const floor = found(anyBargeFloor(dressed, level, round, seed, room));
    const laid = floor && found(layOn(floor, round, seed));
    return floor && laid && begun({ floor: seenWhole(floor), laid, round });
  },
  beginLaid: (_, laid) => begun(laid as LaidOut),
  stand: (laid) => stand(laid as LaidOut),
};

function found<Found>(search: Generator<void, Found>): Found {
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
  }
}
