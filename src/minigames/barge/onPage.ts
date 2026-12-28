// Dog's barge as the page plays it: the run on its floor, turned into her body, a camera high over the floor that every
// crash shakes, and words.
import type { OpenCastle } from '../../castle/createCastle';
import type { DressedCastle } from '../../castle/dressCastle';
import type { Level } from '../../player/level';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { craned, ease } from '../crane';
import type { Round } from '../frame';
import type { Minigame, Playing, Spot } from '../minigame';
import { TILE } from '../../grid/chequer';
import { yawOf } from '../push/onPage';
import { squareAt } from '../push/place';
import { AHEAD } from '../push/puzzle';
import { standFor, standingFor, type StandingView } from '../standing';
import { hallStanding, type Hall } from './hall';
import { layBarge, type Laid } from './lay';
import { BARGE, WINDS } from './measures';
import { anyBargeFloor, findBargeFloor, type BargeFloor, type OnTheWay } from './place';
import { startBarge, type BargeRun } from './run';
import { createBargeEars } from './sounds';
import { createBargeView, type BargeView } from './view';
import { resultWords, saysNow, taskOf } from './words';

const RISE = 1.1;
/** The last crash is seen from above for so long, and then the picture cuts to behind her: a move there would go through walls. */
const AFTER = 1.15;
/** So far behind her then, so high, and looking down so much. */
const BEHIND = { back: metres(2.6), high: metres(1.5), pitch: -0.24 };
const LID_SHARE = 0.6;
/** How far each thing that happens shakes the picture, in grid units, and how fast that dies away. */
const SHAKES: Readonly<Record<string, number>> = { breaks: metres(0.13), strikes: metres(0.14), thud: metres(0.11), held: metres(0.18), burst: metres(0.5) };
const SHAKE_LASTS = 0.42;

/** `standing` is what of it stands in the castle already, whose drawing it then uses. */
export function barging(floor: BargeFloor, run: BargeRun, standing?: Hall<StandingView & BargeView>): Playing & { run: BargeRun; floor: BargeFloor } {
  let view: BargeView | undefined;
  let [lift, off] = [0, 0];
  const ears = createBargeEars(run);
  const { sightFrom } = floor.camera;
  const spot = (): Spot => {
    const { charging, state, facing, wound, time, burstAt } = run;
    const leg = charging?.charge.legs[0];
    const from = squareAt(floor, state.dog);
    let far = leg ? (charging!.index > 0 ? leg.length : charging!.along) : 0;
    const latest = run.happenings.at(-1);
    // Wound up, she sinks back on her haunches; and stopped short, she bounces off what stopped her.
    if (wound !== undefined) far -= 0.14 * Math.min(1, wound / WINDS[3]) + 0.012 * Math.sin(time * 80);
    else if (!charging && burstAt === undefined && (latest?.kind === 'thud' || latest?.kind === 'held')) {
      const since = time - latest.at;
      far += (latest.kind === 'held' ? floor.door.gap * Math.exp(-since * 9) : 0) + 0.2 * Math.exp(-since * 14) - 0.12 * Math.sin(Math.min(1, since / 0.3) * Math.PI);
    }
    // She went through it herself, and not a crate.
    const isThrough = state.dog === floor.door.square && facing === floor.door.way && run.last?.what === 'dog';
    if (burstAt !== undefined && isThrough) far += floor.door.gap + floor.door.through * (1 - Math.exp(-(time - burstAt) * 4.5));
    const [c, r] = AHEAD[facing];
    return { x: from.x + (floor.right.x * c + floor.away.x * r) * far * TILE, y: from.y, z: from.z + (floor.right.z * c + floor.away.z * r) * far * TILE, yaw: yawOf(floor, facing) };
  };
  return {
    round: run.round,
    who: 'dachshund',
    tick: (seconds, asked) => run.tick(seconds, asked),
    get body() {
      const { charging, wound, burstAt, time } = run;
      const latest = run.happenings.at(-1);
      const isStunned = latest?.kind === 'thud' && time - latest.at < 0.45;
      return {
        ...spot(), standing: true, vy: 0,
        doing: burstAt !== undefined ? { feels: 'delighted' as const, ...(time - burstAt > 0.5 && { play: 'proud' }) }
          : wound !== undefined ? { feels: 'straining' as const, play: 'run' }
          : charging ? { feels: charging.index > 0 ? 'delighted' as const : 'straining' as const, ...(charging.index === 0 && { play: 'lean on it' }) }
          : isStunned ? { feels: 'afraid' as const } : {},
      };
    },
    camera() {
      const done = run.burstAt === undefined ? 0 : run.time - run.burstAt;
      lift = done > 0 ? (done < AFTER ? 1 : 0) : ease(run.time / RISE);
      off = ease(lift / LID_SHARE);
      const { x, y, z } = spot();
      const [c, r] = AHEAD[run.laid.rink.door.way];
      const low = done > 0 ? {
        x: x - (floor.right.x * c + floor.away.x * r) * BEHIND.back, y: y + BEHIND.high, z: z - (floor.right.z * c + floor.away.z * r) * BEHIND.back,
        yaw: yawOf(floor, run.laid.rink.door.way), pitch: BEHIND.pitch,
      } : floor.close;
      const seen = lift >= 1 ? floor.camera : craned({ ...low, sightFrom }, floor.camera, lift, floor.origin.y);
      let shake = 0;
      for (const { kind, at } of run.happenings) if (kind in SHAKES && run.time - at < SHAKE_LASTS) shake += SHAKES[kind] * (1 - (run.time - at) / SHAKE_LASTS) ** 2;
      return shake === 0 ? seen : { ...seen, x: seen.x + shake * Math.sin(run.time * 83), y: seen.y + shake * Math.sin(run.time * 97 + 1), z: seen.z + shake * Math.cos(run.time * 89) };
    },
    get says() {
      const now = saysNow(run);
      const count = run.charges;
      return { task: taskOf(run), left: `${count} ${count === 1 ? 'charge' : 'charges'}`, ...(now && { now }) };
    },
    intro: 'There’s a way through here. There is once Dog has been.',
    get button() { return run.wound === undefined ? 'Wind up' : 'Let go'; },
    get actions() {
      return [
        { name: 'again', label: 'Again', key: 'KeyR' },
        { name: 'undo', label: 'Undo', key: 'KeyU', isOff: !run.canUndo },
      ];
    },
    act(name) {
      if (name === 'again') run.beginAgain();
      if (name === 'undo') run.undo();
    },
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another room',
    counts: { clean: ['one thing down at once', 'things down at one go'], mistakes: ['begun again once', 'times begun again'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords({ ...run.result, isHelped: run.time > 0 && run.took >= run.par * 2 }, run); },
    get ends() { return spot(); },
    get leaves() {
      return run.result && { room: floor.room, crates: run.state.crates.map((square) => squareAt(floor, square)), plates: [], fact: 'way clear' as const };
    },
    others: [],
    heard: ears,
    draw(stage) {
      if (standing) standing.isPlayed = true;
      (standing?.view ?? (view ??= createBargeView(stage, floor, run))).draw(run, off, spot());
    },
    dispose() {
      if (standing) standing.isPlayed = false;
      view?.dispose();
      view = undefined;
    },
    run, floor,
  };
}

/** The best of what can stand on a floor, for a round and a seed. */
export const layOn = (floor: BargeFloor, round: Round, seed: number) => layBarge(floor, floor.door, BARGE[round], createRng((seed * 5077 + round * 173) ^ 0x3b7));

/** A floor with everything on it, found beforehand. */
export interface LaidBarge { readonly floor: BargeFloor; readonly laid: Laid; readonly round: Round }

/** One in a room on somebody's way, for a heist, with the barricade where the way goes on. */
export function* bargeOnTheWay(dressed: Pick<DressedCastle, 'storeys' | 'workRooms'>, level: Level, round: Round, seed: number, room: string, way: OnTheWay): Generator<void, LaidBarge | undefined> {
  const own = dressed.storeys.plan.rooms.find(({ id }) => id === room);
  const floor = own && (yield* findBargeFloor(dressed, level, own, way));
  const laid = floor && (yield* layOn(floor, round, seed));
  // One charge from where she stands is no puzzle.
  return floor && laid && laid.best.length > 1 ? { floor, laid, round } : undefined;
}

const runOf = ({ floor, laid, round }: LaidBarge) => startBarge(laid, round, BARGE[round].par, floor.door.gap);
const begun = (laid: LaidBarge) => {
  const own = standingFor(laid);
  return own ? (own as Stands).play() : barging(laid.floor, runOf(laid));
};

type Stands = Hall<StandingView & BargeView> & { play(): Playing };
/** All of it standing in the hall, from when the heist's plan has it there; `isBare`, with no barricade, where nobody is to play. */
export function stand(place: LaidBarge, isBare = false): Stands {
  const { floor, laid } = place;
  const run = runOf(place);
  let isOpen = isBare;
  const own: Hall<StandingView & BargeView> = hallStanding({
    floor, next: floor.beyond,
    things: () => [
      ...laid.busts.map((square) => ({ square, wide: 0.7, high: metres(1.4) })),
      ...run.state.crates.map((square) => ({ square, wide: 0.82, high: metres(0.8) })),
      ...run.state.jars.map((square) => ({ square, wide: 0.6, high: metres(0.9) })),
    ],
    isOpen: () => isOpen || run.burstAt !== undefined,
    open: () => { isOpen = true; },
    show(stage) {
      const view = createBargeView(stage, floor, run);
      return { ...view, idle: () => view.idle(run, isOpen, isBare, own.gone) };
    },
  });
  return standFor(place, Object.assign(own, { play: () => barging(floor, run, own) }));
}

export const barge: Minigame = {
  name: 'barge',
  label: 'The barge',
  begin({ dressed, level }: OpenCastle, round, seed, room) {
    const floor = found(anyBargeFloor(dressed, level, round, seed, room));
    const laid = floor && found(layOn(floor, round, seed));
    return floor && laid && begun({ floor, laid, round });
  },
  beginLaid: (_, laid) => begun(laid as LaidBarge),
  stand: (laid) => stand(laid as LaidBarge),
};

function found<Found>(search: Generator<void, Found>): Found {
  for (;;) {
    const { done, value } = search.next();
    if (done) return value;
  }
}
