// The long shot as one scene (#276, docs/LONG_SHOT.md): on a roof over the river, Mouse puts the crossbow together, and
// then, with no plan between, Fox shoots from the edge along the line a rope can take across, at a lantern post on the
// far side. The umbrella opens there, and the line it carried is left as a rope of the castle's (`src/ropes/`), the
// same that `ropeAcross` found, but for its far end, which is where the bolt holds. Plain data, but for what the two
// parts draw.
import type { OpenCastle } from '../../castle/createCastle';
import type { Strung } from '../../ropes/stringing';
import { metres } from '../../scale';
import { puttingTogether } from '../fit/crossbow/onPage';
import { findLongShotRoof, type LongShotRoof } from '../fit/crossbow/roof';
import type { MinigameResult, Round } from '../frame';
import type { Friend, Playing } from '../minigame';
import { POST } from './measures';
import type { LongRun } from './longshot';
import { play } from './onPage';
import type { Range } from './place';

/** The post stands where the rope found its far end; its board's middle is so far under its top, as on the battlements. */
const BOARD_UNDER_TOP = metres(0.7);

/** Where Fox shoots from and at, on the roof: at the edge, and at a post on the rope's far end. */
export function rangeOn(roof: LongShotRoof, round: Round, seed: number): Range {
  const { rope, shoots } = roof;
  const far = [...rope.ends].map(({ at }) => at).sort((a, b) => Math.hypot(b.x - shoots.x, b.z - shoots.z) - Math.hypot(a.x - shoots.x, a.z - shoots.z))[0];
  const ground = far.y - metres(0.08);
  return { round, seed, room: roof.place.room, feet: shoots, mark: { x: far.x, y: ground + POST.high - BOARD_UNDER_TOP, z: far.z }, ground };
}

/** The rope the umbrella leaves: from our edge to where it holds on the post, the higher end first. */
export function ropeLeft(roof: LongShotRoof, range: Range): Strung {
  const { rope, shoots } = roof;
  const ours = [...rope.ends].sort((a, b) => Math.hypot(a.at.x - shoots.x, a.at.z - shoots.z) - Math.hypot(b.at.x - shoots.x, b.at.z - shoots.z))[0];
  const held = { at: range.mark, by: 'hook' as const };
  return { ends: ours.at.y >= held.at.y ? [ours, held] : [held, ours], ...(rope.stands && { stands: rope.stands }) };
}

/** Both parts' results as one: their seconds, par, slips and clean moves added, and how well, as the mean of the two. */
export function bothOf(first: MinigameResult, second: MinigameResult): MinigameResult {
  const quality = (first.quality + second.quality) / 2;
  return {
    ...second, quality,
    grade: first.grade === 'badly' || second.grade === 'badly' ? 'badly' : first.grade === 'well' && second.grade === 'well' ? 'well' : 'slowly',
    seconds: first.seconds + second.seconds, par: first.par + second.par,
    noises: first.noises + second.noises, mistakes: first.mistakes + second.mistakes, clean: first.clean + second.clean,
  };
}

export type ScenePart = 'together' | 'shot';

export function longShotScene(castle: Pick<OpenCastle, 'dressed' | 'level' | 'ropes'>, roof: LongShotRoof, round: Round, seed: number): Playing & { readonly part: ScenePart; /** The shot's own run, once it is begun. */ readonly run: LongRun | undefined } {
  const together = puttingTogether(roof.place, round, seed);
  const range = rangeOn(roof, round, seed);
  let shot: ReturnType<typeof play> | undefined;
  let isLeft = false;
  const now = (): Playing => shot ?? together;
  const mouseAt = (): Friend => ({ who: 'mouse', at: { ...together.body }, doing: { play: 'crouch', feels: 'alert' } });

  return {
    round,
    get part() { return shot ? 'shot' : 'together'; },
    get run() { return shot?.run; },
    get who() { return shot ? 'fox' : 'mouse'; },
    get isByTouch() { return !shot; },
    tick(seconds, asked) {
      if (!shot) {
        together.tick(seconds, asked);
        // Whole, Fox takes it up and carries it to the edge: it is no longer on the cloth, but at his shoulder.
        if (together.result) {
          shot = play(range);
          together.dispose();
        }
        return;
      }
      shot.tick(seconds, asked);
      // Across, the umbrella opens and holds: the line is a rope from then on.
      const flown = shot.run.flown;
      if (!isLeft && flown?.isHit && flown.since !== undefined) {
        castle.ropes.leave(ropeLeft(roof, range));
        isLeft = true;
      }
    },
    get body() { return now().body; },
    camera: (seconds) => now().camera(seconds),
    get isCutTo() { return now().isCutTo; },
    get says() { return now().says; },
    intro: together.intro,
    get button() { return now().button; },
    get isReady() { return now().isReady; },
    get meter() { return now().meter; },
    get meterName() { return now().meterName; },
    get seconds() { return together.seconds + (shot?.seconds ?? 0); },
    get par() { return together.par + (shot?.par ?? 0); },
    another: 'Another roof',
    counts: { clean: ['clean', 'clean'], mistakes: ['slip', 'slips'] },
    get result() {
      const first = together.result;
      const second = shot?.result;
      return first && second ? bothOf(first, second) : undefined;
    },
    get verdict() { return shot?.result ? shot.verdict : undefined; },
    get ends() { return now().ends; },
    others: [],
    // While Fox shoots, Mouse and the rest are where they were.
    get friends() { return shot ? [...(together.friends ?? []).filter(({ who }) => who !== 'fox'), mouseAt()] : together.friends ?? []; },
    heard: (animal) => now().heard?.(animal) ?? [],
    draw(stage, seconds, paws) { now().draw(stage, seconds, paws); },
    dispose() {
      together.dispose();
      shot?.dispose();
    },
  };
}

/** The scene where the castle has a roof for it over a river, as Bearbridge; undefined where it has none. */
export function longShotSceneIn(castle: Pick<OpenCastle, 'dressed' | 'level' | 'ropes'>, round: Round, seed: number): ReturnType<typeof longShotScene> | undefined {
  const search = findLongShotRoof(castle, seed);
  for (;;) {
    const { done, value } = search.next();
    if (done) return value && longShotScene(castle, value, round, seed);
  }
}
