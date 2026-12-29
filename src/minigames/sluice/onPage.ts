// Dog stops the mill (docs/minigames/sluice.md): the tug's own rules, with the river on the other end. The sluice hangs by a chain from
// a hand wheel beside the millstones, on a catch. She hauls it up off that, a heave at a time, and as the river has it with all
// its weight she lets go: it drops, and the wheel outside, the stones and the hoist stand still one after another.
import type { OpenCastle } from '../../castle/createCastle';
import type { MachineRun } from '../../machines/run';
import type { Round } from '../frame';
import type { Minigame, Playing } from '../minigame';
import { startTug, type TugRun } from '../tug/tug';
import { findSluicePlace, HAND_WHEEL, millIn, type SluicePlace } from './place';
import { hauling } from './hauling';
import { resultWords, RUNS_OFF, RUNS_OFF_VAULT, saysNow, taskOf } from './words';

/** How far wound in the wheel is as she begins, and how much of its way each end of the tug is from there: it is right in as she has it off its catch. */
const WOUND = { from: 0.92, shifts: 0.08 } as const;
/** So long after she lets go the picture cuts to the stones. They stand still from about 1.7 s after it. */
const LOOKS_AFTER = 0.55;
/** Where its water stands in a cellar, the picture goes on to that as it runs off: from so long after she lets go, and for so long. */
const LOOKS_DOWN = { from: 2.7, until: 9 } as const;

export function stopping(place: SluicePlace, run: TugRun, mill: MachineRun, isBeforeVault = false): Playing & { run: TugRun; place: SluicePlace } {
  const isLookingDown = (since: number) => place.down !== undefined && since > LOOKS_DOWN.from;
  // Whoever stopped it before, it goes again for this.
  mill.mend(HAND_WHEEL);
  return hauling(place, run, {
    held: (at) => mill.put(HAND_WHEEL, WOUND.from + WOUND.shifts * at),
    letGo() { if (!mill.faultOf(HAND_WHEEL)) mill.fail(HAND_WHEEL, 'shut'); },
    looksAt: (since) => (isLookingDown(since) ? place.down : since > LOOKS_AFTER ? place.after : undefined),
    ...(place.down && { goesOn: LOOKS_DOWN.until }),
    intro: 'And the dog stops the mill.',
    meterName: 'Sluice',
    task: (now) => taskOf(now, isBeforeVault),
    now: (now, since) => (isLookingDown(since) ? (isBeforeVault ? RUNS_OFF_VAULT : RUNS_OFF) : saysNow(now)),
    result: resultWords,
    leaves: { room: place.room, crates: [], plates: [], fact: 'mill stopped' },
  });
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
