// Dog's barge as the page plays it: the run on its floor, turned into her body, a camera high over the floor that every
// crash shakes, and words.
import type { OpenCastle } from '../../castle/createCastle';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { between, ease } from '../crane';
import type { Round } from '../frame';
import type { Minigame, Playing, Spot } from '../minigame';
import { SQUARE } from '../push/measures';
import { yawOf } from '../push/onPage';
import { cameraFor, squareAt } from '../push/place';
import { AHEAD } from '../push/puzzle';
import { layBarge, type Exit } from './lay';
import { BARGE, WINDS } from './measures';
import { bargeFloorIn, type BargeFloor } from './place';
import { startBarge, type BargeRun } from './run';
import { createBargeEars } from './sounds';
import { createBargeView, type BargeView } from './view';
import { resultWords, saysNow, taskOf } from './words';

const RISE = 1.1;
/** Through the way out, the crash is seen from above for a moment, and then the camera comes down behind her to look on through. */
const AFTER = 0.35;
const DOWN = 1;
/** So far behind her then, so high, and looking down so much. */
const BEHIND = { back: metres(2.6), high: metres(1.5), pitch: -0.24 };
const LID_SHARE = 0.6;
/** Through the way out she goes on so far, in squares. */
const THROUGH = 1.5;
/** How far each thing that happens shakes the picture, in grid units, and how fast that dies away. */
const SHAKES: Readonly<Record<string, number>> = { breaks: metres(0.07), strikes: metres(0.08), thud: metres(0.09), held: metres(0.12), burst: metres(0.3) };
const SHAKE_LASTS = 0.32;

export function barging(floor: BargeFloor, run: BargeRun): Playing & { run: BargeRun; floor: BargeFloor } {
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
      far += 0.2 * Math.exp(-since * 14) - 0.12 * Math.sin(Math.min(1, since / 0.3) * Math.PI);
    }
    if (burstAt !== undefined && floor.goesOn && state.dog === run.laid.rink.door.square && facing === run.laid.rink.door.way) far += THROUGH * (1 - Math.exp(-(time - burstAt) * 4.5));
    const [c, r] = AHEAD[facing];
    return { x: from.x + (floor.right.x * c + floor.away.x * r) * far * SQUARE, y: from.y, z: from.z + (floor.right.z * c + floor.away.z * r) * far * SQUARE, yaw: yawOf(floor, facing) };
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
      lift = done > 0 ? 1 - ease((done - AFTER) / DOWN) : ease(run.time / RISE);
      off = ease(lift / LID_SHARE);
      const { x, y, z } = spot();
      const [c, r] = AHEAD[run.laid.rink.door.way];
      const low = done > 0 ? {
        x: x - (floor.right.x * c + floor.away.x * r) * BEHIND.back, y: y + BEHIND.high, z: z - (floor.right.z * c + floor.away.z * r) * BEHIND.back,
        yaw: yawOf(floor, run.laid.rink.door.way), pitch: BEHIND.pitch,
      } : floor.close;
      const seen = lift >= 1 ? floor.camera : between({ ...low, sightFrom }, floor.camera, lift, floor.origin.y);
      let shake = 0;
      for (const { kind, at } of run.happenings) if (kind in SHAKES && run.time - at < SHAKE_LASTS) shake += SHAKES[kind] * (1 - (run.time - at) / SHAKE_LASTS) ** 2;
      return shake === 0 ? seen : { ...seen, x: seen.x + shake * Math.sin(run.time * 83), y: seen.y + shake * Math.sin(run.time * 97 + 1), z: seen.z + shake * Math.cos(run.time * 89) };
    },
    get says() {
      const now = saysNow(run);
      const count = run.charges;
      return { task: taskOf(run), left: `${count} ${count === 1 ? 'charge' : 'charges'}`, ...(now && { now }) };
    },
    intro: 'There’s a way through here. Dog, make it one.',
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
    draw(stage) { (view ??= createBargeView(stage, floor, run)).draw(run, off, spot()); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run, floor,
  };
}

/** High over the floor, with the way out in the picture too, up to what is over it. */
export function seenWith(floor: BargeFloor, { square, way }: Exit) {
  const { x, y, z } = squareAt(floor, square);
  const [c, r] = AHEAD[way];
  const [dx, dz] = [(floor.right.x * c + floor.away.x * r) * SQUARE, (floor.right.z * c + floor.away.z * r) * SQUARE];
  return cameraFor(floor, [{ x: x + dx * 0.7, y: y + metres(1.55), z: z + dz * 0.7 }]);
}

/** What stands on a floor for a round and a seed. */
export const bargeOn = (floor: BargeFloor, round: Round, seed: number) => layBarge(floor, floor.exits, BARGE[round], createRng((seed * 5077 + round * 173) ^ 0x3b7));

export const barge: Minigame = {
  name: 'barge',
  label: 'The barge',
  begin(castle: OpenCastle, round, seed, room) {
    const floor = bargeFloorIn(castle.dressed.storeys, castle.dressed.workRooms, castle.level, round, seed, room);
    const laid = floor && bargeOn(floor, round, seed);
    return floor && laid && barging({ ...floor, camera: seenWith(floor, laid.rink.door) }, startBarge(laid, round, BARGE[round].par));
  },
};
