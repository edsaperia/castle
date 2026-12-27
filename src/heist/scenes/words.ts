// What the narrator says between two scenes: what is ours now, and then who is next, where they are and what for.
import type { CrewName } from '../ask';
import { called, type NamedRoom } from '../places';
import { LOOT } from '../loot';
import type { Plan } from '../plan';

const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

/** Of the scene just done. */
export function doneWords(plan: Plan, beat: number, names: ReadonlyMap<string, NamedRoom>): string {
  const { item, where } = plan.beats[beat];
  if (item) return `The ${LOOT[item.kind]?.name ?? item.kind.toLowerCase()} is yours.`;
  const place = names.get(where.room);
  return place ? `${capital(called(place))}, as planned.` : 'As planned.';
}

/** Of the next: "Now the mouse, in the store room: to the bath room, for the scent bottle." `room` is where they are. */
export function nextWords(plan: Plan, beat: number, room: string | undefined, names: ReadonlyMap<string, NamedRoom>): string {
  const { who, item, where } = plan.beats[beat];
  const [here, there] = [room === undefined ? undefined : names.get(room), names.get(where.room)];
  // On a wall-walk, a bridge or a stair, and in anything else; without its floor, which the plan shows.
  const on = here && ['wallWalk', 'bridge', 'straightStair', 'stairTower', 'stairwell'].includes(here.kind) ? 'on' : 'in';
  const goal = there ? `to ${called(there)}${item ? `, for the ${LOOT[item.kind]?.name ?? item.kind.toLowerCase()}` : ''}` : 'and on';
  return `Now the ${who}${here?.landmark && here !== there ? `, ${on} ${called(here, true)}` : ''}: ${goal}.`;
}

/** The crew's own colours on the plan. */
export const INKS: Readonly<Record<CrewName, string>> = { fox: '#ff9d52', mouse: '#ffd75e', bat: '#c9a2ff', dachshund: '#ff8272' };
