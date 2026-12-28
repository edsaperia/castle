// The long shot as one scene (#276, docs/LONG_SHOT.md): on a roof over the river, Mouse puts the crossbow together, and
// then, with no plan between, Fox shoots from the edge along the line a rope can take across, at a lantern post on the
// far side, 35 m to 70 m off. The umbrella opens there, and the line it carried is left as a rope of the castle's
// (`src/ropes/`), the very one that `ropeAcross` found, tied where the bolt holds. Plain data, but for what the two parts
// draw.
import type { OpenCastle } from '../../castle/createCastle';
import type { CastleRope } from '../../ropes/ropes';
import type { Strung } from '../../ropes/stringing';
import { puttingTogether } from '../fit/crossbow/onPage';
import { findLongShotRoof, harderFor, TIED, type LongShotRoof } from '../fit/crossbow/roof';
import type { MinigameResult, Round } from '../frame';
import type { Friend, Playing } from '../minigame';
import { standsAside } from '../../ropes/sliding';
import { downTheRope, type DownTheRope } from './downTheRope';
import type { LongRun } from './longshot';
import { play } from './onPage';
import type { Range } from './place';

/** Where Fox shoots from and at, on the roof: at the edge, and at the board of a post where the rope is tied on the far side. */
export function rangeOn(roof: LongShotRoof, round: Round, seed: number): Range {
  const { rope, shoots, long } = roof;
  const far = [...rope.ends].map(({ at }) => at).sort((a, b) => Math.hypot(b.x - shoots.x, b.z - shoots.z) - Math.hypot(a.x - shoots.x, a.z - shoots.z))[0];
  return { round, seed, room: roof.place.room, feet: shoots, mark: far, ground: far.y - TIED, harder: harderFor(long) };
}

/** The rope the umbrella leaves: the very one that was found, from our edge to where it is tied on the post. */
export const ropeLeft = (roof: LongShotRoof): Strung => roof.rope;

/** Both parts' results as one: their seconds and par added, the pieces that went in first time and that needed help, and how well, as the mean of the two. */
export function bothOf(first: MinigameResult, second: MinigameResult): MinigameResult {
  const quality = (first.quality + second.quality) / 2;
  return {
    ...second, quality,
    grade: first.grade === 'badly' || second.grade === 'badly' ? 'badly' : first.grade === 'well' && second.grade === 'well' ? 'well' : 'slowly',
    seconds: first.seconds + second.seconds, par: first.par + second.par,
    // A miss is said in the verdict, and not counted with the pieces that needed help.
    noises: first.noises + second.noises, mistakes: first.mistakes, clean: first.clean,
  };
}

export type ScenePart = 'together' | 'shot' | 'ride';
/** Who goes down the rope after a hit, one after another: Fox first, who shot it, and then those who were on the roof with him. */
export const RIDERS = ['fox', 'mouse', 'dachshund'] as const;
export const RIDE_TASK = 'And down the rope, one after another.';

export function longShotScene(castle: Pick<OpenCastle, 'dressed' | 'level' | 'ropes'>, roof: LongShotRoof, round: Round, seed: number): Playing & { readonly part: ScenePart; /** The shot's own run, once it is begun. */ readonly run: LongRun | undefined; /** After a hit, the ride down the rope. */ readonly ride: DownTheRope | undefined } {
  const together = puttingTogether(roof.place, round, seed, roof.clear);
  const range = rangeOn(roof, round, seed);
  let shot: ReturnType<typeof play> | undefined;
  let left: CastleRope | undefined;
  let ride: DownTheRope | undefined;
  const now = (): Playing => shot ?? together;
  const mouseAt = (): Friend => ({ who: 'mouse', at: { ...together.body }, doing: { play: 'crouch', feels: 'alert' } });

  return {
    round,
    get part() { return ride ? 'ride' : shot ? 'shot' : 'together'; },
    get ride() { return ride; },
    get run() { return shot?.run; },
    get who() { return shot ? 'fox' : 'mouse'; },
    get isByTouch() { return !shot; },
    tick(seconds, asked) {
      if (!shot) {
        together.tick(seconds, asked);
        // Whole, Fox takes it up and carries it to the edge: it is no longer on the cloth, but at his shoulder.
        if (together.result) {
          shot = play(range, true);
          together.dispose();
        }
        return;
      }
      if (ride) return ride.tick(seconds);
      shot.tick(seconds, asked);
      // Across, the umbrella opens and holds: the line is a rope from then on.
      const flown = shot.run.flown;
      if (!left && flown?.isHit && flown.since !== undefined) left = castle.ropes.leave(ropeLeft(roof));
      // And once it is over, down it they go, one after another.
      if (left && shot.result) ride = downTheRope(castle.ropes, left, RIDERS, RIDERS.map((_, i) => standsAside(left!, i, RIDERS.length, castle.level)));
    },
    get body() { return ride?.body ?? now().body; },
    camera: (seconds) => ride?.camera(seconds) ?? now().camera(seconds),
    get isCutTo() { return now().isCutTo; },
    get says() { return ride ? { task: RIDE_TASK } : now().says; },
    intro: together.intro,
    get button() { return ride ? '' : now().button; },
    get isReady() { return now().isReady; },
    get meter() { return ride ? undefined : now().meter; },
    get meterName() { return now().meterName; },
    get seconds() { return together.seconds + (shot?.seconds ?? 0); },
    get par() { return together.par + (shot?.par ?? 0); },
    another: 'Another roof',
    counts: { clean: ['piece in first time', 'pieces in first time'], mistakes: ['piece that needed help', 'pieces that needed help'] },
    get result() {
      const first = together.result;
      const second = shot?.result;
      return first && second && (!ride || ride.isDone) ? bothOf(first, second) : undefined;
    },
    get verdict() { return this.result ? shot!.verdict : undefined; },
    get ends() { return ride?.ends ?? now().ends; },
    others: [],
    // While Fox shoots, Mouse and the rest are where they were.
    get friends() { return ride ? ride.friends : shot ? [...(together.friends ?? []).filter(({ who }) => who !== 'fox'), mouseAt()] : together.friends ?? []; },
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
