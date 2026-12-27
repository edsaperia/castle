// What the narrator says between two scenes: what is ours now, and then who is next, where they are and what for.
import type { CrewName } from '../ask';
import { CROWNED } from '../crewNames';
import { DOOR_LINES } from '../links';
import { called, type NamedRoom } from '../places';
import { LOOT } from '../loot';
import type { Plan } from '../plan';

const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

/** Of the scene just done. */
export function doneWords(plan: Plan, beat: number, names: ReadonlyMap<string, NamedRoom>): string {
  const { item, where, kind, links } = plan.beats[beat];
  // A door unbarred for another of the crew (links.ts): said, for the next scene needs it.
  const unbarred = links?.some((link) => link.kind === 'door') ? ` ${DOOR_LINES.done}` : '';
  if (kind === 'unbar') return DOOR_LINES.done;
  if (item) return `The ${LOOT[item.kind]?.name ?? item.kind.toLowerCase()} is ours.${unbarred}`;
  const place = names.get(where.room);
  return place ? `${capital(called(place))}, as planned.${unbarred}` : `As planned.${unbarred}`;
}

/** Of each as they get away; and with the plan blown. */
const AWAY: Readonly<Record<CrewName, readonly [string, string]>> = {
  fox: ['I go out the way I came.', 'I don’t wait to be shown out.'],
  mouse: ['Mouse leaves by the road, as luggage.', 'Mouse leaves by the road. Quickly.'],
  bat: ['Bat has never used a door.', 'Bat is over the roofs already.'],
  dachshund: ['And Dog, from below.', 'Where Dog is, nobody looks: down.'],
};
export const awayWords = (who: CrewName, isBlown: boolean): string => AWAY[who][isBlown ? 1 : 0];

/** Every line of the escapes and of the way home, for whoever records them. */
export const everyLastLine = (): string[] => [...Object.values(AWAY).flat(), CROWNED, OVER_THE_WALL, ...(['crown', 'left', 'blown'] as const).flatMap((end) => [homeWords(end, 1), homeWords(end, 0)])];
/** And when the wall is climbed, and the first beat is somebody else's. */
export const OVER_THE_WALL = 'That is the wall.';

/** Over the plan as far as they got, last of all. */
export const homeWords = (end: 'crown' | 'left' | 'blown', carried: number): string => (
  end === 'crown' ? 'That is all of it, to the crown. Home.' : end === 'left' ? (carried ? 'Enough for one night. Home.' : 'Not a night for it. Home.') : carried ? 'Not all of it. But not nothing. Home.' : 'Home. Quietly.');

/** The crew's own colours on the plan. */
export const INKS: Readonly<Record<CrewName, string>> = { fox: '#ff9d52', mouse: '#ffd75e', bat: '#c9a2ff', dachshund: '#ff8272' };
