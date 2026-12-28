// Foxhall's last stop (#407, docs/STRONGROOM.md). Its castle is asked for its crown room, as it was before its heist ended in
// the family's vault: asked for the vault itself, for Bat, it was another castle, with more corridor between its rooms. The
// vault is there either way, and here the last stop is turned to it. Plain data.
import type { CriticalAnswer, FloorPlan } from '../floorplan/floorPlan';
import { prizeVaultOf } from '../floorplan/strongroom';
import type { HeistStop } from './ask';

/** The castle's answer with its last stop in the family's vault, and Bat's, who brings the key there for all four (allFour.ts); as it was in any other castle. */
export function toFamilysVault(plan: FloorPlan): CriticalAnswer | null | undefined {
  const { critical, recipe } = plan;
  const vault = prizeVaultOf(plan);
  const last = critical?.stops.find(({ asked }) => asked.purpose === 'crown room');
  if (!critical || !vault || recipe.strongroom !== 'family' || !last) return critical;
  const who = critical.stops.some(({ asked }) => asked.who === 'bat') ? 'bat' : last.asked.who;
  const asked = { ...(last.asked as HeistStop), who, purpose: 'strongroom' as const };
  return {
    ...critical,
    stops: critical.stops.map((stop) => (stop === last ? { asked, given: true as const, room: vault.room, floor: vault.floor } : stop)),
    // The way to the crown room is no way there: it is walked by the shortest.
    ways: critical.ways.filter((way) => way.asked.to !== asked.id),
  };
}
