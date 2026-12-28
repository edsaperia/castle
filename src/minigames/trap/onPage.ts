// The trap floor as the page plays it: the run on a real room's floor, turned into Mouse's body, a camera that goes up from
// behind Mouse to over the whole floor as the room's lid comes off, and words.
import type { OpenCastle } from '../../castle/createCastle';
import { throwFloorLever } from '../../castle/floorLevers';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import { craned, ease, underFinger } from '../crane';
import type { Minigame, Playing, Seen } from '../minigame';
import { layFloor, type TrapFloor } from './floor';
import { LOCKS } from './measures';
import { behind, stoneAt, stoneOn, trapPlaceIn, type TrapPlace } from './place';
import { createTrapEars } from './sounds';
import { startTrap, type Place, type TrapRun } from './trap';
import { createTrapView, type TrapView } from './view';
import { INTRO, resultWords, saysNow, TASK } from './words';

const [RISE, DOWN] = [1.2, 0.9];
const LID_SHARE = 0.6;
/** The pouch of pegs, in the picture's lower left corner, which the floor is kept out of. */
const POUCH = { x: -1.72, y: -0.62, reach: 0.34 } as const;
const NEARER = 0.4;
/** A peg in the fingers is held so far over them, to be seen. */
const OVER_FINGER = 0.2;

export function crossing(place: TrapPlace, floor: TrapFloor, level: OpenCastle['level'], dressed?: object): Playing & { run: TrapRun; place: TrapPlace } {
  const { ground, board } = place;
  const { origin, right, away, camera } = ground;
  /** A narrow screen shows less of the corner: the pouch comes in with its edge. */
  let wide = 844 / 390;
  const pouch = (): Place => ({ x: -Math.min(-POUCH.x, wide - POUCH.reach), y: POUCH.y });
  let seen: View = camera;
  const over = (at: Place) => underFinger(seen, at, origin.y);
  const run = startTrap(floor, (at) => { const on = over(at); return on && stoneOn(ground, board, on); }, ({ x, y }) => Math.hypot(x - pouch().x, y - pouch().y) < POUCH.reach);
  const near = behind(place, level, floor.start % board.wide, Math.floor(floor.start / board.wide));
  const ears = createTrapEars(run);
  /** Part of the way up to the eye and so much smaller, so that it looks the same and no wall stands before it. */
  const held = (on: { x: number; z: number } | undefined) => on && { x: camera.x + (on.x - camera.x) * NEARER, y: camera.y + (origin.y - camera.y) * NEARER, z: camera.z + (on.z - camera.z) * NEARER, size: NEARER };
  let view: TrapView | undefined;
  let [waited, off] = [0, 0];

  const spot = () => {
    const { at: { x, y }, way } = run;
    return { ...stoneAt(ground, x, y), yaw: Math.atan2(-(right.x * way.x + away.x * way.y), -(right.z * way.x + away.z * way.y)) };
  };
  function look(): Seen {
    const done = run.since === undefined ? 0 : ease((run.since - (LOCKS.over - DOWN)) / DOWN);
    const lift = Math.min(ease(waited / RISE), 1 - done);
    off = ease(lift / LID_SHARE);
    if (lift >= 1) return camera;
    const low = done > 0 ? behind(place, level, run.at.x, run.at.y) : near;
    return craned({ ...low, sightFrom: camera.sightFrom }, camera, lift, origin.y);
  }
  return {
    round: floor.round,
    who: 'mouse',
    isByTouch: true,
    tick(seconds, asked) {
      if (asked.wide) wide = asked.wide;
      // The clock starts once the floor is seen.
      if (waited < RISE) waited += seconds;
      else run.tick(seconds, asked);
    },
    get body() {
      const { doing, since } = run;
      const own = spot();
      return {
        ...own, y: own.y - (doing === 'hangs' ? metres(0.35) : 0), standing: true, vy: 0,
        doing: since !== undefined ? { feels: 'delighted' as const, ...(since > LOCKS.lever && { play: 'take' }) } : doing === 'hangs' ? { feels: 'afraid' as const, play: 'cling' } : doing === 'listens' ? { feels: 'alert' as const, play: 'crouch' } : { feels: 'sly' as const },
      };
    },
    camera() { return seen = look(); },
    get says() {
      const now = waited < RISE ? undefined : saysNow(run);
      return { task: TASK, ...(run.falls > 0 && { left: run.falls === 1 ? 'one false step' : `${run.falls} false steps` }), ...(now && { now }) };
    },
    intro: INTRO,
    button: 'Try',
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another floor',
    counts: { clean: ['one stone pegged rightly', 'stones pegged rightly'], mistakes: ['one shown', 'shown'], noises: ['one false step', 'false steps'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result); },
    get ends() { return spot(); },
    get leaves() { return run.result && { room: ground.room, crates: [], plates: [], fact: 'floor safe' as const }; },
    others: [],
    heard: ears,
    draw(stage, seconds) {
      const peg = run.carried && over({ x: run.carried.x, y: run.carried.y + OVER_FINGER });
      (view ??= createTrapView(stage, place, run, (share) => { if (dressed) throwFloorLever(dressed, ground.room, share); })).draw(run, seconds, off, peg, off >= 1 && run.since === undefined ? held(underFinger(camera, pouch(), origin.y)) : undefined);
    },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run, place,
  };
}

export const trap: Minigame = {
  name: 'trap',
  label: 'The trap floor',
  begin(castle, round, seed, room) {
    const place = trapPlaceIn(castle, round, seed, room);
    const floor = place && layFloor(place.board, round, seed);
    return place && floor && crossing(place, floor, castle.level, castle.dressed);
  },
  beginLaid({ level, dressed }, laid) {
    const { place, floor } = laid as { place: TrapPlace; floor: TrapFloor };
    return crossing(place, floor, level, dressed);
  },
};
