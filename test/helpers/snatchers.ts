// Players of the snatch that are scripts, each as sure of the moment as its kind.
import { NOTHING_ASKED, type Asked } from '../../src/minigames/frame';
import { pressed } from '../../src/minigames/pressed';
import { SWOOPS, type SnatchRun } from '../../src/minigames/snatch/snatch';
import { createRng } from '../../src/rng';

/** How long after the light turns green each presses, in seconds, and how much that differs; and how often it presses with no light at all. */
export interface Kind { readonly after: number; readonly give: number; readonly hasty: number }
export const SNATCHERS = {
  master: { after: 0.18, give: 0.03, hasty: 0 },
  practised: { after: 0.24, give: 0.07, hasty: 0.05 },
  middling: { after: 0.3, give: 0.12, hasty: 0.15 },
  poor: { after: 0.42, give: 0.2, hasty: 0.3 },
} as const satisfies Record<string, Kind>;

/** Whatever button is there: with none by then, there is nothing to press. */
const press = (run: SnatchRun): Asked => (run.deeds.length ? { ...NOTHING_ASKED, deeds: pressed(run.deeds, SWOOPS) } : NOTHING_ASKED);

export function snatcher({ after, give, hasty }: Kind, seed = 1): (run: SnatchRun) => Asked {
  const rng = createRng(seed * 53 + 9);
  let due: number | undefined;
  let wasGreen = false;
  return (run) => {
    if (run.isGreen && !wasGreen) due = run.time + Math.max(0, after + (rng() * 2 - 1) * give);
    wasGreen = run.isGreen;
    if (due !== undefined && run.time >= due) {
      due = undefined;
      return press(run);
    }
    return run.part === 'round' && run.near > 0.4 && !run.isGreen && due === undefined && rng() < hasty / 30 ? press(run) : NOTHING_ASKED;
  };
}
