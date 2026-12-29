// Dog stops the mill for whoever goes to the vault that its water stands before (docs/STRONGROOM.md, *Bearbridge's, in a
// heist*): by the guard who goes up with its hoist, or by the sluice where there is no room for that, on the last beat of hers that comes to the mill before that. It can be left, as any that is being
// tried; the vault's own scene then finds the mill stopped all the same (vault.ts).
import type { DressedCastle } from '../castle/dressCastle';
import type { Level } from '../player/level';
import { withGame } from './games';
import { hoist } from './games/hoist';
import { sluice } from './games/sluice';
import type { NamedRoom } from './places';
import type { Plan } from './plan';
import { isVault, vaultOf } from './vault';

export function* placeMillStop(plan: Plan, dressed: DressedCastle, level: Level, names: ReadonlyMap<string, NamedRoom>): Generator<void, Plan> {
  const door = vaultOf(plan);
  if (door?.opener !== 'mill') return plan;
  for (let i = door.for - 1; i >= 0; i--) {
    const beat = plan.beats[i];
    if (beat.who !== sluice.who || beat.game || beat.round === undefined) continue;
    const seed = plan.seed * 31 + i;
    for (const game of [hoist, sluice]) for (const room of new Set([beat.where.room, ...beat.route.through])) for (const round of game.harder[Math.min(beat.round, game.harder.length) - 1]) {
      const found = yield* game.place({ dressed, level }, { room, round, seed, beat, beats: plan.beats });
      if (!found) continue;
      const beats = plan.beats.map((one, k) => (k === i ? withGame(beat, game, room, round, seed, found, names.get(room), true, plan.beats) : one));
      return { ...plan, beats, doors: plan.doors!.map((one) => (isVault(one) ? { ...one, by: i } : one)) };
    }
  }
  return plan;
}
