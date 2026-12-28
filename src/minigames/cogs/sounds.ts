// What is heard of the clockwork, from what happens to it. Plain data, with no browser.
import type { Vec } from '../../play/vec';
import { createRng } from '../../rng';
import type { HeardAt } from '../../sounds/ears';
import type { CogsKind, CogsRun } from './cogs';

/** Seconds between two ticks of the works while they turn, and once they run. */
const [TICKS, RUNS] = [0.5, 0.2];

/** Listens to one run. Called each picture, it gives what is new. `at` is where the works are. */
export function createCogsEars(run: CogsRun, at: Vec): () => HeardAt[] {
  const rng = createRng(run.works.seed * 29 + 3);
  let [told, ticked, tocks] = [0, 0, 0];
  return () => {
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], loud: number, pitch: number, after?: number) => heard.push({ name, at, loud: loud * (0.92 + 0.16 * rng()), pitch: pitch * (0.98 + 0.04 * rng()), ...(after !== undefined && { after }) });
    // It ticks for as long as it turns, the louder the more of it does.
    if (!run.turning.isJammed && run.time - ticked > (run.since === undefined ? TICKS : RUNS)) {
      ticked = run.time;
      add('bow is ready', 0.1 + 0.05 * run.turning.order.length, tocks++ % 2 ? 1.5 : 1.75);
    }
    for (const { number, kind, cog = 0 } of run.happenings) {
      if (number <= told) continue;
      told = number;
      const size = 1.5 - 0.5 * run.works.cogs[cog];
      const SOUNDS: Readonly<Record<CogsKind, () => void>> = {
        taken: () => add('claws', 0.6, 1.5 * size),
        placed: () => add('bow is ready', 1, 1.1 * size),
        turns: () => add('hook bites', 0.35, 1.5 * size, 0.06),
        'no room': () => add('put down', 0.7, 1.4),
        jams: () => { for (const after of [0, 0.08, 0.17]) add('hook bites', 0.8, 0.6, after); },
        'wrong way': () => add('bow winds', 0.5, 0.8),
        back: () => add('put down', 0.5, 1.5 * size),
        helped: () => add('bow is ready', 1, 0.9 * size),
        runs: () => add('bow winds', 1, 1.4),
        // The chain comes up over its wheel, a link at a time, and the bars knock home.
        lifts: () => { for (let i = 0; i < 9; i++) add('bow is ready', 0.9, 0.6 + 0.02 * i, 0.18 * i); add('board creaks', 0.6, 0.6); },
        up() {
          add('hook bites', 1.4, 0.45);
          add('sack lands', 0.9, 0.7);
        },
        // The clock's own wheels and bells are heard from here on.
        goes: () => add('hook bites', 1, 0.5),
        strikes: () => add('clean spring', 1.2, 1),
      };
      SOUNDS[kind]();
    }
    return heard;
  };
}
