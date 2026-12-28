// The long shot's pieces where the heist's roof is narrow (#382): on Bearbridge 6's roof a ski and the coil of line lay in
// a wall, and a fresh player never found the line. Each loose piece lies on clear floor, all of it, as it is drawn.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { puttingTogether } from '../src/minigames/fit/crossbow/onPage';
import { CROSSBOW_PIECES } from '../src/minigames/fit/crossbow/puzzle';
import { findLongShotRoof, type LongShotRoof } from '../src/minigames/fit/crossbow/roof';
import { metresPerHand } from '../src/minigames/fit/crossbow/view';
import { metres } from '../src/scale';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

const all = <T>(search: Generator<void, T>): T => { for (;;) { const next = search.next(); if (next.done) return next.value; } };

describe.each([6, 1])('the long shot’s pieces on Bearbridge %i’s roof in its heist', (seed) => {
  let castle: HeistCastle;
  let roof: LongShotRoof;
  heistInHooks(seed, (own) => { castle = own; }, castleNamed('bearbridge')!.recipe);
  beforeAll(() => { roof = all(findLongShotRoof({ dressed: castle.dressed, level: castle.level }, 1))!; }, 60_000);

  it('lies wholly on floor that is level and has nothing standing on it, every piece, as it is drawn', () => {
    const { level } = castle;
    const { at, right, away } = roof.place;
    // Level within 4 cm, with nothing within 4 cm of it up to 1.2 m, which the eye from above would see the far side of.
    const isClear = (x: number, z: number) => {
      const under = level.surfaceBelow(x, z, at.y + metres(0.4), at.y - metres(0.4));
      return under !== undefined && Math.abs(under - at.y) <= metres(0.04) && !level.nearest(x, z, at.y + metres(0.06), at.y + metres(1.2), metres(0.04));
    };
    for (const round of [1, 3] as const) {
      const { run } = puttingTogether(roof.place, round, 5, roof.clear);
      const hand = metres(metresPerHand(run));
      run.pieces.forEach(({ at: middle, turn }, i) => {
        const { wide, high } = run.puzzle.pieces[i].turned[turn];
        const drawn = run.puzzle.pieces[i].drawn ?? { wide: 0, high: 0 };
        const [dw, dh] = turn % 2 === 0 ? [drawn.wide, drawn.high] : [drawn.high, drawn.wide];
        const half = { x: (Math.max(wide, dw) * run.square) / 2, y: (Math.max(high, dh) * run.square) / 2 };
        // Its corners and the middles of its sides.
        for (const [kx, ky] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const [x, y] = [middle.x + kx * half.x, middle.y + ky * half.y];
          expect(isClear(at.x + (right.x * x + away.x * y) * hand, at.z + (right.z * x + away.z * y) * hand), `${CROSSBOW_PIECES[i]}, ${kx} ${ky}`).toBe(true);
        }
      });
    }
  });
});
