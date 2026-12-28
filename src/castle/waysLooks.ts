// The rooms of state on a grand castle's ways (#213, docs/FURNITURE.md): which look each room and corridor has. Plain data.
import type { FloorPlan } from '../floorplan/floorPlan';

/** What a room or a corridor on a grand castle's way is known by: the family's portraits, arms, the house's banners or tapestries. */
export type Look = 'portraits' | 'arms' | 'banners' | 'tapestries';
export const LOOKS: readonly Look[] = ['portraits', 'arms', 'banners', 'tapestries'];

/**
 * In a heist's castle of grand rooms (#213), a look for each room and corridor that its ways go through and that is no stop,
 * never the same as the one before it or after it on the same floor of any way. They are its rooms of state, and none is a
 * spare chamber. Its kitchen, stables and store rooms (`workRooms`) are what they are. Any other castle has none.
 */
export function waysLooks(plan: FloorPlan, chance: (key: string) => number, workRooms: ReadonlySet<string>): Map<string, Look> {
  const looks = new Map<string, Look>();
  if (plan.recipe.roomSizes !== 'grand' || !plan.critical) return looks;
  const rooms = new Map(plan.rooms.map((room) => [room.id, room]));
  const stops = new Set(plan.critical.stops.flatMap((stop) => (stop.given ? [stop.room] : [])));
  const isDressed = (id: string) => {
    const room = rooms.get(id);
    return room !== undefined && !stops.has(id) && !workRooms.has(id) && !room.purpose && !room.openToSky && (room.kind === 'corridor' || room.kind === 'chamber');
  };
  const beside = new Map<string, Set<string>>();
  const order: string[] = [];
  for (const way of plan.critical.ways) {
    if (!way.given) continue;
    for (const list of [way.rooms, ...(way.second?.given ? [way.second.rooms] : [])]) {
      list.forEach((id, i) => {
        if (!isDressed(id)) return;
        if (!beside.has(id)) [beside.set(id, new Set()), order.push(id)];
        const next = list[i + 1];
        if (next !== undefined && isDressed(next) && rooms.get(next)!.floor === rooms.get(id)!.floor) {
          beside.get(id)!.add(next);
          if (!beside.has(next)) [beside.set(next, new Set()), order.push(next)];
          beside.get(next)!.add(id);
        }
      });
    }
  }
  for (const id of order) {
    const first = Math.floor(chance(`look ${id}`) * LOOKS.length);
    const taken = new Set([...beside.get(id)!].flatMap((other) => looks.get(other) ?? []));
    const choices = LOOKS.map((_, i) => LOOKS[(first + i) % LOOKS.length]);
    looks.set(id, choices.find((look) => !taken.has(look)) ?? choices[0]);
  }
  return looks;
}

/** The same, kept for each plan: its floors are told from it too (`floorOf`). */
const kept = new WeakMap<FloorPlan, Map<string, Look>>();
export function waysLooksOf(plan: FloorPlan, chance: (key: string) => number, workRooms: ReadonlySet<string>): Map<string, Look> {
  let looks = kept.get(plan);
  if (!looks) kept.set(plan, (looks = waysLooks(plan, chance, workRooms)));
  return looks;
}
