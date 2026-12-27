// What is heard of the shot (docs/SOUNDS.md), from what happens in it: the breath held and let go, the bow, and each mark
// as it is hit, from where it is. Plain data, with no browser.
import type { Vec } from '../../play/vec';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { TREADS, type HeardAt } from '../../sounds/ears';
import { SACK_FALLS, WIND } from './measures';
import type { ShotKind, ShotRun } from './shot';

/** How far off each is still heard as if near by: a hall's length for the bell, which is made for it. */
const NEAR = { mark: metres(6), bell: metres(9), stone: metres(5) } as const;
/** The sound of winding takes this long as it was made, and starts a little after the string. */
const WINDS_FOR = 1.02;
const WINDS_AFTER = 0.2;
/** The breath is held once the bow is this steady, and let go again under the other. */
const HELD = 0.25;
const LET_GO = 0.1;
/** The heart is heard while the breath is held, from slow to quick as the breath runs out: seconds between beats. */
const HEART = { slow: 0.85, quick: 0.36 } as const;
/** No sack is heard to land later than this. */
const LONGEST_FALL = 1.6;

/** Listens to one run. Called each picture with who shoots, it gives what is new. `floorUnder` is the height of the floor below a place. */
export function createShotEars(run: ShotRun, floorUnder: (at: Vec) => number): (animal: string) => HeardAt[] {
  const { range: { marks, seed } } = run;
  const rng = createRng(seed * 17 + 3);
  const vary = (by: number) => 1 + by * (2 * rng() - 1);
  const seen = marks.map(() => false);
  let told = 0;
  let isHeld = false;
  let beat = 0;

  return (animal) => {
    const { pitch } = TREADS[animal] ?? TREADS.fox;
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], size = 1, high = 1, more: Partial<HeardAt> = {}) => heard.push({ name, loud: size * vary(0.08), pitch: high * vary(0.03), ...more });
    /** A breath is the animal's own: a mouse's is higher than a dachshund's. */
    const breath = (name: HeardAt['name'], size: number, high = 1) => add(name, size, high * pitch);

    // The breath, and the heart while it is held.
    if (!isHeld && run.steady > HELD) {
      [isHeld, beat] = [true, run.time + HEART.slow * 0.6];
      breath('breath in', 1);
    }
    if (isHeld && run.time >= beat) {
      add('heart beats', 0.7 + 0.5 * (1 - run.breath));
      beat = run.time + HEART.quick + (HEART.slow - HEART.quick) * run.breath;
    }
    let isGasping = false;

    const SOUNDS: Readonly<Record<ShotKind, () => void>> = {
      loosed() {
        add('bow looses');
        // It is wound for as long as that takes, and not at all with no bolt left for it.
        if (run.bolts > 0) add('bow winds', 1, WINDS_FOR / (WIND - WINDS_AFTER), { after: WINDS_AFTER });
      },
      wound: () => add('bow is ready'),
      // Told of below, for only there is it known which mark it was.
      hit: () => {},
      centre: () => {},
      missed() {
        const at = run.quarrels.bolts.filter(({ state }) => state !== 'flying').at(-1)?.at;
        add('bolt on stone', 1, 1, at && { at, near: NEAR.stone });
      },
      gasps() {
        isGasping = true;
        breath('gasps', 1);
      },
      empty: () => {},
    };
    const fresh = run.happenings.filter(({ number }) => number > told);
    for (const { kind } of fresh) SOUNDS[kind]();
    told = run.happenings.at(-1)?.number ?? told;

    marks.forEach(({ kind }, i) => {
      if (seen[i] || run.hitAt[i] === undefined) return;
      seen[i] = true;
      const at = run.middle(i);
      // Dead centre is told by the same number of happenings as there are hits, in the same picture.
      const size = fresh.some((one) => one.kind === 'centre' && one.at === run.hitAt[i]) ? 1.25 : 1;
      if (kind === 'bell') add('bell rings', size, 1, { at, near: NEAR.bell });
      else if (kind === 'lantern') {
        add('glass breaks', size, 1, { at, near: NEAR.mark });
        add('flame goes out', 1, 1, { at, near: NEAR.mark, after: 0.06 });
      } else {
        add('rope is cut', size, 1, { at, near: NEAR.mark });
        const { hook, chain } = marks[i];
        const floor = floorUnder(hook);
        const after = Math.min(LONGEST_FALL, Math.sqrt(Math.max(0, hook.y - chain - floor) / SACK_FALLS));
        add('sack lands', 1, 1, { at: { x: hook.x, y: floor, z: hook.z }, near: NEAR.mark, after });
      }
    });

    if (isHeld && (run.steady < LET_GO || isGasping)) {
      isHeld = false;
      if (!isGasping) breath('breath out', 0.8);
    }
    return heard;
  };
}
