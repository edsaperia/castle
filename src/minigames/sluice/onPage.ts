// Dog stops the mill (docs/MINIGAMES.md): the tug's own rules, with the river on the other end. The sluice hangs by a chain from
// a hand wheel beside the millstones, on a catch. She hauls it up off that, a heave at a time, and as the river has it with all
// its weight she lets go: it drops, and the wheel outside, the stones and the hoist stand still one after another.
import type { OpenCastle } from '../../castle/createCastle';
import type { MachineRun } from '../../machines/run';
import { metres } from '../../scale';
import type { Round } from '../frame';
import type { Minigame, Playing, Spot } from '../minigame';
import { inFrom } from '../doorway';
import { createTugEars } from '../tug/sounds';
import { startTug, type TugRun } from '../tug/tug';
import { findSluicePlace, HAND_WHEEL, HAULS, millIn, type SluicePlace } from './place';
import { createSluiceView, type SluiceView } from './view';
import { resultWords, RUNS_OFF, RUNS_OFF_VAULT, saysNow, taskOf } from './words';

/** In her teeth the chain is so high, and so far before her. */
const HELD = { high: metres(0.6), before: metres(0.42) } as const;
/** How far wound in the wheel is as she begins, and how much of its way each end of the tug is from there: it is right in as she has it off its catch. */
const WOUND = { from: 0.92, shifts: 0.08 } as const;
/** So long after she lets go the picture cuts to the stones. They stand still from about 1.7 s after it. */
const LOOKS_AFTER = 0.55;
/** Where its water stands in a cellar, the picture goes on to that as it runs off: from so long after she lets go, and for so long. */
const LOOKS_DOWN = { from: 2.7, until: 9 } as const;
const SHAKES: Readonly<Record<string, number>> = { pulls: metres(0.03), dragged: metres(0.06), jerked: metres(0.05), heaves: metres(0.02), 'over the line': metres(0.04), crash: metres(0.09) };
const SHAKE_LASTS = 0.45;

export function stopping(place: SluicePlace, run: TugRun, mill: MachineRun, isBeforeVault = false): Playing & { run: TugRun; place: SluicePlace } {
  let view: SluiceView | undefined;
  const ears = createTugEars(run, 'river');
  const yaw = Math.atan2(-place.out.x, -place.out.z);
  /** She strains, and is drawn a little as it pulls. */
  const strains = () => (run.phase === 'pulls' || run.phase === 'heaves all' ? metres(0.04) * Math.sin(run.time * 38) : 0);
  const far = () => HAULS.from + run.at * HAULS.shifts + (run.dug === undefined ? 0 : run.charge * metres(0.1)) + strains();
  const spot = (): Spot => ({ ...inFrom(place, Math.min(HAULS.from + HAULS.shifts, Math.max(HAULS.from - HAULS.shifts, far()))), yaw });
  const isLetGo = () => run.flungAt !== undefined;
  /** Seconds since she let go: the tug's own clock stands still once that is over. */
  let since = 0;
  const isLookingDown = () => place.down !== undefined && isLetGo() && since > LOOKS_DOWN.from;
  const isOver = () => run.result !== undefined && (place.down === undefined || since >= LOOKS_DOWN.until);
  // Whoever stopped it before, it goes again for this.
  mill.mend(HAND_WHEEL);
  return {
    round: run.round,
    who: 'dachshund',
    isCutTo: true,
    tick(seconds, asked) {
      run.tick(seconds, asked);
      if (isLetGo()) since += seconds;
      if (!isLetGo()) mill.put(HAND_WHEEL, WOUND.from + WOUND.shifts * Math.max(-1, Math.min(1, run.at)) + strains() * 0.05);
      else if (!mill.faultOf(HAND_WHEEL)) mill.fail(HAND_WHEEL, 'shut');
    },
    get body() {
      const { flungAt, time, dug, isDown, phase } = run;
      return {
        ...spot(), standing: true, vy: 0,
        doing: flungAt !== undefined ? { feels: 'delighted' as const, play: time - flungAt < 1.2 ? 'sit' : 'proud' }
          : isDown ? { feels: 'afraid' as const, play: 'sit' }
          : { feels: phase === 'pulls' && dug === undefined ? 'afraid' as const : 'straining' as const, play: 'pull' },
      };
    },
    camera() {
      // Her first, as she lets go of it, and then what that does.
      if (isLookingDown()) return place.down!;
      if (place.after && run.flungAt !== undefined && run.time - run.flungAt > LOOKS_AFTER) return place.after;
      let shake = 0;
      for (const { kind, at } of run.happenings) if (kind in SHAKES && run.time - at < SHAKE_LASTS) shake += SHAKES[kind] * (1 - (run.time - at) / SHAKE_LASTS) ** 2;
      const { camera } = place;
      return { ...camera, x: camera.x + shake * Math.sin(run.time * 83), y: camera.y + shake * Math.sin(run.time * 97 + 1), z: camera.z + shake * Math.cos(run.time * 89) };
    },
    get says() {
      const now = isLookingDown() ? (isBeforeVault ? RUNS_OFF_VAULT : RUNS_OFF) : saysNow(run);
      return { task: taskOf(run, isBeforeVault), ...(now && { now }) };
    },
    intro: 'And the dog stops the mill.',
    get button() { return run.phase === 'heaves all' ? 'LET GO' : run.dug === undefined ? 'Dig in' : run.phase === 'rests' ? 'Heave' : 'Hold'; },
    // The red spots are where the words would be.
    saysLow: true,
    /** How far up the sluice is, with its catch at the end. */
    get meter() { return isLetGo() ? undefined : Math.min(1, Math.max(0, (run.at + 1) / 2)); },
    meterIs: 'done',
    meterName: 'Sluice',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Again',
    counts: { clean: ['one pull held', 'pulls held'], mistakes: ['pulled over once', 'times pulled over'] },
    get isSettled() { return run.flungAt !== undefined; },
    get result() { return isOver() ? run.result : undefined; },
    get verdict() { return isOver() ? resultWords(run.result!, run) : undefined; },
    get ends() { return spot(); },
    get leaves() { return isOver() ? { room: place.room, crates: [], plates: [], fact: 'mill stopped' as const } : undefined; },
    others: [],
    heard: ears,
    draw(stage) {
      const at = spot();
      const teeth = inFrom({ at, out: place.out }, -HELD.before);
      (view ??= createSluiceView(stage, place)).draw(run, at, isLetGo() ? undefined : { ...teeth, y: teeth.y + HELD.high });
    },
    dispose() { view?.dispose(); view = undefined; },
    run, place,
  };
}

/** A place found beforehand, on Dog's way. */
export interface LaidSluice { readonly place: SluicePlace; readonly round: Round; readonly seed: number; /** In a heist that goes to the vault behind the mill's water, which is what it is for. */ readonly isBeforeVault?: boolean }
const begun = ({ dressed }: OpenCastle, { place, round, seed, isBeforeVault }: LaidSluice) => {
  const mill = millIn(dressed);
  return mill && stopping(place, startTug(round, seed), mill, isBeforeVault);
};

export const sluice: Minigame = {
  name: 'sluice',
  label: 'The sluice',
  begin(castle, round, seed, room) {
    const search = findSluicePlace(castle, room);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && begun(castle, { place: value, round, seed });
    }
  },
  beginLaid: (castle, laid) => begun(castle, laid as LaidSluice),
};
