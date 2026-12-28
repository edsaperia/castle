// Dog hauls at a chain with something heavy on its other end (docs/MINIGAMES.md, *The sluice*): the tug's own rules, with no
// guard. What it is, is for whoever has her haul it: a mill's sluice, or the great door of a vault.
import { metres } from '../../scale';
import type { MinigameResult } from '../frame';
import type { MinigameLeaves, Playing, Seen, Spot } from '../minigame';
import { inFrom } from '../doorway';
import { createTugEars } from '../tug/sounds';
import type { TugRun } from '../tug/tug';
import { HAULS, type HaulPlace } from './place';
import { createSluiceView, type SluiceView } from './view';

/** What hangs on the chain. */
export interface Hauled {
  /** In every picture that she has hold of it: how far she has it, from -1 to 1, with her strain in it. */
  held(at: number): void;
  /** In every picture once she has let go, so many seconds after. */
  letGo(since: number): void;
  /** It goes off with the chain on it, once she has let go. */
  readonly takesChain?: true;
  /** What the picture looks at by then in place of her, if anything. */
  looksAt?(since: number): Seen | undefined;
  /** It goes on for so long after she has let go, if that is longer than she is proud of it. */
  readonly goesOn?: number;
  /** She is called off before she has let go. */
  leftOff?(): void;
  /** A light on her, so strong, from the side that she is seen from: where one stands on the floor there. */
  readonly isLit?: number;
  readonly intro: string;
  readonly meterName: string;
  task(run: TugRun): string;
  now(run: TugRun, since: number): string | undefined;
  result(result: MinigameResult, run: TugRun): string;
  readonly leaves?: MinigameLeaves;
}

const SHAKES: Readonly<Record<string, number>> = { pulls: metres(0.03), dragged: metres(0.06), jerked: metres(0.05), heaves: metres(0.02), 'over the line': metres(0.04), crash: metres(0.09) };
/** That light is so far from her and so high. */
const LIT = { off: metres(1), up: metres(0.9) } as const;
const SHAKE_LASTS = 0.45;

export function hauling<Place extends HaulPlace>(place: Place, run: TugRun, what: Hauled): Playing & { run: TugRun; place: Place } {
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
  const isOver = () => run.result !== undefined && since >= (what.goesOn ?? 0);
  return {
    round: run.round,
    who: 'dachshund',
    isCutTo: true,
    tick(seconds, asked) {
      run.tick(seconds, asked);
      if (isLetGo()) since += seconds;
      if (isLetGo()) what.letGo(since);
      else what.held(Math.max(-1, Math.min(1, run.at)) + strains());
    },
    get body() {
      const { flungAt, time, dug, isDown, phase } = run;
      return {
        ...spot(), standing: true, vy: 0,
        doing: flungAt !== undefined ? { feels: 'delighted' as const, play: time - flungAt < 1.2 ? 'sit' : 'proud', seat: 0 }
          : isDown ? { feels: 'afraid' as const, play: 'sit', seat: 0 }
          : { feels: phase === 'pulls' && dug === undefined ? 'afraid' as const : 'straining' as const, play: 'pull' },
      };
    },
    camera() {
      // Her first, as she lets go of it, and then what that does.
      const after = isLetGo() ? what.looksAt?.(since) : undefined;
      if (after) return after;
      let shake = 0;
      for (const { kind, at } of run.happenings) if (kind in SHAKES && run.time - at < SHAKE_LASTS) shake += SHAKES[kind] * (1 - (run.time - at) / SHAKE_LASTS) ** 2;
      const { camera } = place;
      return { ...camera, x: camera.x + shake * Math.sin(run.time * 83), y: camera.y + shake * Math.sin(run.time * 97 + 1), z: camera.z + shake * Math.cos(run.time * 89) };
    },
    get says() {
      const now = what.now(run, since);
      return { task: what.task(run), ...(now && { now }) };
    },
    intro: what.intro,
    get button() { return run.phase === 'heaves all' ? 'LET GO' : run.dug === undefined ? 'Dig in' : run.phase === 'rests' ? 'Heave' : 'Hold'; },
    // The red spots are where the words would be.
    saysLow: true,
    /** How far she has it. */
    get meter() { return isLetGo() ? undefined : Math.min(1, Math.max(0, (run.at + 1) / 2)); },
    meterIs: 'done',
    meterName: what.meterName,
    get seconds() { return run.took; },
    par: run.par,
    another: 'Again',
    counts: { clean: ['one pull held', 'pulls held'], mistakes: ['pulled over once', 'times pulled over'] },
    isAllButton: true,
    get isDone() { return isLetGo(); },
    get isSettled() { return run.flungAt !== undefined; },
    get result() { return isOver() ? run.result : undefined; },
    get verdict() { return isOver() ? what.result(run.result!, run) : undefined; },
    get ends() { return spot(); },
    get leaves() { return isOver() ? what.leaves : undefined; },
    others: [],
    get shines() {
      if (what.isLit === undefined) return undefined;
      const [at, { camera }] = [spot(), place];
      const [dx, dz] = [camera.x - at.x, camera.z - at.z];
      const far = Math.hypot(dx, dz);
      return { x: at.x + (dx / far) * LIT.off, y: at.y + LIT.up, z: at.z + (dz / far) * LIT.off, strength: what.isLit };
    },
    heard: ears,
    draw(stage, _seconds, paws) {
      const at = spot();
      (view ??= createSluiceView(stage, place)).draw(run, at, isLetGo() ? undefined : paws, !what.takesChain);
    },
    dispose() {
      if (!isLetGo()) what.leftOff?.();
      view?.dispose();
      view = undefined;
    },
    run, place,
  };
}
