// The puzzle box as the page plays it: the run on a box in a real room, an eye that goes from behind Mouse's shoulder to
// over the lid and back, and words.
import type { View } from '../../player/walk';
import { ease, underFinger } from '../crane';
import type { Round } from '../frame';
import type { Minigame, Playing, Seen } from '../minigame';
import { startBox, type BoxRun, type OnLid } from './box';
import { lidFor } from './chosen';
import { WIDE, type Lid } from './lid';
import { OPENS, SQUARE, TOP } from './measures';
import { boxPlaceIn, type BoxPlace } from './place';
import { createBoxEars } from './sounds';
import { createBoxView, type BoxView } from './view';
import { INTRO, resultWords, saysNow, TASK } from './words';

const [WAITS, COMES_IN, GOES_BACK] = [0.5, 0.8, 0.9];

/** From one view to another, looking the same way in the end: the eye goes evenly, and turns as it goes. */
function between(from: View, to: View, k: number): View {
  const mix = (a: number, b: number) => a + (b - a) * k;
  return { x: mix(from.x, to.x), y: mix(from.y, to.y), z: mix(from.z, to.z), yaw: from.yaw + Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw)) * k, pitch: mix(from.pitch, to.pitch) };
}

export function opening(place: BoxPlace, lid: Lid, round: Round, seed: number): Playing & { run: BoxRun; place: BoxPlace } {
  const { at, right, away, over, behind, stand } = place;
  const onLid = (on: { x: number; y: number }): OnLid | undefined => {
    const under = underFinger(over, on, at.y + TOP);
    if (!under) return undefined;
    const [dx, dz] = [under.x - at.x, under.z - at.z];
    return { x: (dx * right.x + dz * right.z) / SQUARE + WIDE / 2, y: (dx * away.x + dz * away.z) / SQUARE + WIDE / 2 };
  };
  const run = startBox(lid, round, seed, onLid);
  const ears = createBoxEars(run, { x: at.x, y: at.y + TOP, z: at.z });
  let view: BoxView | undefined;
  let waited = 0;
  const comesIn = WAITS + COMES_IN;

  function camera(): Seen {
    const back = run.since === undefined ? 0 : ease((run.since - (OPENS.over - GOES_BACK)) / GOES_BACK);
    const k = Math.min(ease((waited - WAITS) / COMES_IN), 1 - back);
    // From part of the way in, the eye is where Mouse's own head is.
    return { ...between(behind, over, k), ...(k > 0.2 && { distance: 0 }) };
  }
  return {
    round,
    who: 'mouse',
    isByTouch: true,
    tick(seconds, asked) {
      if (waited < comesIn) waited += seconds;
      else run.tick(seconds, asked);
    },
    get body() {
      const isOpen = run.happenings.some(({ kind }) => kind === 'open');
      return { ...stand, standing: true, vy: 0, doing: isOpen ? { play: 'take', feels: 'delighted' as const } : { play: 'at a lock', feels: 'sly' as const } };
    },
    camera,
    get says() {
      const now = waited < comesIn ? undefined : saysNow(run);
      return { task: TASK, ...(run.slides > 0 && { left: run.slides === 1 ? 'one slide' : `${run.slides} slides` }), ...(now && { now }) };
    },
    intro: INTRO,
    get actions() {
      return run.since === undefined ? [{ name: 'again', label: 'Again', key: 'KeyR', isOff: !run.canUndo }, { name: 'undo', label: 'Undo', key: 'KeyU', isOff: !run.canUndo }] : [];
    },
    act(name) {
      if (name === 'undo') run.undo();
      if (name === 'again') run.startAgain();
    },
    button: 'Take',
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another box',
    counts: { clean: ['in as few slides as can be', 'in as few slides as can be'], mistakes: ['one shown', 'shown'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, run.slides, lid.best); },
    ends: stand,
    get leaves() { return run.result && { room: place.room, crates: [], plates: [], fact: 'box open' as const }; },
    others: [],
    heard: ears,
    draw(stage, seconds) { (view ??= createBoxView(stage, place, run)).draw(run, seconds); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run, place,
  };
}

export const box: Minigame = {
  name: 'box',
  label: 'The puzzle box',
  begin(castle, round, seed, room) {
    const place = boxPlaceIn(castle, seed, room);
    return place && opening(place, lidFor(round, seed), round, seed);
  },
  beginLaid(_, laid) {
    const { place, lid, round, seed } = laid as { place: BoxPlace; lid: Lid; round: Round; seed: number };
    return opening(place, lid, round, seed);
  },
};
