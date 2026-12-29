// The sweep as the page plays it: Fox on the floor as a body that crouches and runs, and the picture behind.
import type { Deed } from '../../deeds/deed';
import type { Minigame, Playing } from '../minigame';
import { metres } from '../../scale';
import type { Reach } from './floor';
import { CAMERA, DASH } from './measures';
import { findGallery, placeAt, yawOf, type Gallery } from './place';
import { createSweepEars } from './sounds';
import { startSweep, type SweepRun } from './sweep';
import { createSweepView, type SweepView } from './view';
import { resultWords, saysNow, TASK } from './words';

/** What each arrow is called, for whoever hears the page; and its key: where the left hand is. */
const WORDS: Readonly<Record<Reach['id'], string>> = { left: 'Left', right: 'Right', 'two ahead': 'Two ahead', across: 'Across' };
const KEYS: Readonly<Record<Reach['id'], string>> = { left: 'KeyA', right: 'KeyD', 'two ahead': 'KeyW', across: 'KeyS' };
/** The picture goes after Fox this fast. */
const FOLLOWS = 7;

function play(gallery: Gallery): Playing & { run: SweepRun } {
  const run = startSweep(gallery.lanes);
  const yaw = yawOf(gallery);
  let view: SweepView | undefined;
  let [far, side] = [0, 0];
  /** The way Fox looks: the way of the dash, or straight on. */
  const looks = () => {
    const { dash } = run;
    if (!dash) return yaw;
    const { from, to } = dash;
    return yaw - Math.atan2(to.side - from.side, to.far - from.far);
  };
  return {
    round: gallery.round,
    tick: (seconds, asked) => run.tick(seconds, asked),
    get body() {
      const { dash } = run;
      const at = placeAt(gallery, run.fox);
      const way = looks();
      const pace = dash ? DASH.pace * (run.slowed > 0 ? 0.35 : 1) : 0;
      return { ...at, yaw: way, standing: true, vy: 0, doing: {}, walks: { vx: -Math.sin(way) * pace, vz: -Math.cos(way) * pace, pitch: 0, crouching: !dash } };
    },
    camera(seconds) {
      const k = 1 - Math.exp(-FOLLOWS * seconds);
      far += (run.fox.far - far) * k;
      side += (run.fox.side - side) * k;
      // Where there is little room behind the start, it draws back as Fox goes.
      const behind = Math.min(CAMERA.behind, gallery.behind + Math.max(0, far));
      const { x, y, z } = placeAt(gallery, { far: far - behind, side: side * 0.55 }, Math.min(CAMERA.up, gallery.hangs + metres(0.05)));
      return { x, y, z, yaw, pitch: CAMERA.pitch };
    },
    get says() {
      const now = saysNow(run);
      return { task: TASK, ...(now && { now }) };
    },
    intro: 'Lanterns, all down the way. Through the dark, then.',
    button: '',
    isByDeeds: true,
    isAllButton: true,
    get deeds() {
      return run.reach.map(({ id, to }): Deed => {
        const [at, on] = [to, { far: to.far * 2 - run.fox.far, side: to.side * 2 - run.fox.side }].map((one) => placeAt(gallery, one, metres(0.05)));
        return { id, at, word: WORDS[id], shape: { kind: 'arrow', way: on }, gesture: { kind: 'press' }, key: KEYS[id] };
      });
    },
    get meter() { return 1 - run.seen; },
    meterName: 'Dark',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another place',
    counts: { clean: ['one by a whisker', 'by a whisker'], mistakes: ['seen once', 'times seen'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, run.isAcross); },
    get ends() { return { ...placeAt(gallery, run.fox), yaw }; },
    others: [],
    heard: createSweepEars(run, gallery),
    draw(stage, seconds) { (view ??= createSweepView(stage, gallery)).draw(run, seconds); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

export const sweep: Minigame = {
  name: 'sweep',
  label: 'The sweep',
  begin(castle, round, seed, room) {
    const search = findGallery(castle.dressed.storeys, castle.level, round, seed, room);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && play(value);
    }
  },
  beginLaid: (_, laid) => play(laid as Gallery),
};
