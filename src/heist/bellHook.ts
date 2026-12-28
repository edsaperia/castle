// Belfry Crag's last scene (#553): the jewelled bell comes off its hook without a ring, over the bat who sleeps there, by
// whoever's turn it is. Two strangers walked up to it and had it, and found that flat after the keys and the clock.
import type { DressedCastle } from '../castle/dressCastle';
import { HOOK_ROUNDS } from '../castle/crownHook';
import { crownTable, feetAt } from '../minigames/paw/place';
import { parOf } from '../minigames/paw/paw';
import { isGreatPrize } from '../play/carry';
import type { Level } from '../player/level';
import { metres } from '../scale';
import type { Plan } from './plan';

/** The plan with that scene in its last beat; as it was, where the castle's prize stands on a stand or is Foxhall's (allFour.ts). */
export function withBellLifted(plan: Plan, dressed: DressedCastle, level: Level): Plan {
  const i = plan.beats.findIndex(({ item, game }) => item && isGreatPrize(item.kind) && !game);
  if (i < 0 || dressed.crown[3] !== 'from a bar') return plan;
  const beat = plan.beats[i];
  const round = HOOK_ROUNDS['from a bar'];
  const table = crownTable(dressed.storeys, level, round, plan.seed);
  if (!table || table.room !== beat.where.room) return plan;
  const laid = { ...table, who: beat.who };
  return {
    ...plan, beats: plan.beats.map((one, k) => (k === i ? {
      ...beat, target: beat.target + parOf(round), words: `${beat.words} Off its hook, over a bat asleep, and it never rings.`,
      game: { name: 'paw' as const, round, seed: plan.seed, room: table.room, laid, isRough: true as const, from: { ...feetAt(table, level), yaw: Math.atan2(table.out.x, table.out.z), within: metres(2.8), isAnyWay: true as const } },
    } : one)),
  };
}
