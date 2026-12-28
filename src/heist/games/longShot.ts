// The long shot in a heist (#276, docs/LONG_SHOT.md, *In a heist*): at Bearbridge, and once a heist, two beats on the one
// roof over the river, found from the castle as it stands. Mouse puts the crossbow together on her last beat before
// Fox's last, with Dog winding beside her; then Fox, on his last, shoots the umbrella across with the line behind it, and a
// hit leaves the rope that is our way home. A miss leaves the heist as it was, with the way out it had.
import type { DressedCastle } from '../../castle/dressCastle';
import { puttingTogether } from '../../minigames/fit/crossbow/onPage';
import { findLongShotRoof, type LongShotRoof } from '../../minigames/fit/crossbow/roof';
import { isLaidPart, type LaidLongShot } from '../../minigames/longshot/laid';
import { parOf } from '../../minigames/longshot/longshot';
import type { Level } from '../../player/level';
import type { Beat } from '../plan';
import type { AskedPlace, HeistGame } from './game';

/** Bear's castle over its river: Bearbridge, and only there. */
export const isBearbridge = ({ plan: { recipe } }: Pick<DressedCastle, 'plan'>): boolean => recipe.house === 'scratch' && recipe.siteKind === 'river';

/** The roof is looked for once a castle, the same for both beats: it takes a few seconds. */
const ROOF_SEED = 1;
const roofs = new WeakMap<DressedCastle, LongShotRoof | null>();
function* roofOf(dressed: DressedCastle, level: Level): Generator<void, LongShotRoof | undefined> {
  if (!roofs.has(dressed)) roofs.set(dressed, (yield* findLongShotRoof({ dressed, level }, ROOF_SEED)) ?? null);
  return roofs.get(dressed) ?? undefined;
}

const partOf = ({ game }: Beat) => (game?.name === 'longshot' && isLaidPart(game.laid) ? game.laid.part : undefined);
/** The last of the beats that is so. */
function lastWhere(beats: readonly Beat[], is: (beat: Beat, i: number) => boolean): number {
  for (let i = beats.length - 1; i >= 0; i--) if (is(beats[i], i)) return i;
  return -1;
}
/** Their last beat before the way out. */
const lastOf = (beats: readonly Beat[], who: Beat['who']) => lastWhere(beats, (beat) => beat.who === who && beat.kind !== 'out');

/** Which beat it is, if it is one that may have a part: in the room it ends in, before the way out. */
function beatOf({ room, beat, beats }: AskedPlace): number {
  if (!beats || beat.kind === 'out' || room !== beat.where.room) return -1;
  return beats.indexOf(beat);
}

export const TOGETHER_TASK = 'On a roof over the river, our mouse puts the crossbow together, and the dog winds it.';
export const SHOT_TASK = 'From the roof, old fox shoots the umbrella across the river with the line behind it: our way home.';

/** Mouse's: put together. The lock's round 2 whatever is asked (fit/crossbow/puzzle.ts): `asked.round` is the shot's. */
export const longShotTogether: Pick<HeistGame, 'place'> = {
  *place({ dressed, level }, asked) {
    if (!isBearbridge(dressed)) return undefined;
    const i = beatOf(asked);
    const beats = asked.beats!;
    if (i < 0 || beats.some((beat) => partOf(beat))) return undefined;
    // Before Fox's last beat, in a round before his, for a heist has one settled minigame a round; and her last such.
    const fox = lastOf(beats, 'fox');
    const round = beats[fox]?.round ?? 0;
    const own = lastWhere(beats, (beat, k) => k < fox && beat.who === 'mouse' && beat.kind !== 'out' && (beat.round ?? 0) < round);
    if (fox < 0 || own !== i) return undefined;
    const roof = yield* roofOf(dressed, level);
    if (!roof) return undefined;
    const laid: LaidLongShot = { part: 'together', roof, round: asked.round, seed: asked.seed };
    const { par } = puttingTogether(roof.place, asked.round, asked.seed, roof.clear);
    return { par, task: TOGETHER_TASK, laid };
  },
};

/** Fox's: the shot. */
export const longShotShot: Pick<HeistGame, 'place'> = {
  *place({ dressed }, asked) {
    if (!isBearbridge(dressed)) return undefined;
    const i = beatOf(asked);
    const beats = asked.beats!;
    if (i < 0 || i !== lastOf(beats, 'fox')) return undefined;
    // After Mouse has put it together on the same roof, and once.
    const together = beats.slice(0, i).find((beat) => partOf(beat) === 'together');
    if (!together || beats.some((beat) => partOf(beat) === 'shot')) return undefined;
    const { roof } = together.game!.laid as LaidLongShot;
    const laid: LaidLongShot = { part: 'shot', roof, round: asked.round, seed: asked.seed };
    return { par: parOf({ round: asked.round }), task: SHOT_TASK, laid };
  },
};

/** One minigame in the list, each beat asked of the part whose it is. */
export const longShot: HeistGame = {
  name: 'longshot',
  isItsOwn: true,
  harder: [[2, 1], [3, 2], [4, 3]],
  *place(castle, asked) {
    const { who } = asked.beat;
    if (who === 'mouse') return yield* longShotTogether.place(castle, asked);
    if (who === 'fox') return yield* longShotShot.place(castle, asked);
    return undefined;
  },
};
