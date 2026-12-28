// What the narrator says between two scenes: what is ours now, and then who is next, where they are and what for.
import type { CrewName } from '../ask';
import { CROWNED, NAMES } from '../crewNames';
import { called, type NamedRoom } from '../places';
import { SLEEPER_SAYS } from '../lightSleeper';
import { LOOT } from '../loot';
import type { Plan } from '../plan';
import { justDone } from './progress';

const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

/** Of a friend sprung from a cell, and of one whom a guard has led off to it. Fox tells it, and says "me" of Fox. */
export const sprungWords = (who: CrewName): string => (who === 'fox' ? 'I am with you again.' : `${NAMES[who]} is with us.`);
export const caughtWords = (who: CrewName): string => `They have ${who === 'fox' ? 'me' : NAMES[who]}.`;

/** And then of whoever is to spring them (Ed, 2026-12-27: "Luckily, Fox has a backup plan"). */
export const backupWords = (who: CrewName): string => `Luckily, ${who === 'fox' ? 'I have' : `${NAMES[who]} has`} a backup plan.`;

/** Of a place got to with the scene on the way there gone round. It is what is said as a scene past the guards is left, too. */
export const ANOTHER_WAY = 'Another way, then.';

/** Of the scene just done: what it has made so for another, before what it was itself. `isMissed`, that its guard or its shot was never met. */
export function doneWords(plan: Plan, beat: number, names: ReadonlyMap<string, NamedRoom>, isMissed = false): string {
  const { item, where } = plan.beats[beat];
  const just = justDone(plan.beats, beat + 1);
  const friend = just.find((one) => one.friend)?.friend;
  if (friend) return sprungWords(friend.who);
  const link = just.flatMap(({ links = [] }) => links).at(-1);
  if (link) return link.words;
  if (item) return `The ${LOOT[item.kind]?.name ?? item.kind.toLowerCase()} is ours.`;
  if (isMissed) return ANOTHER_WAY;
  const place = names.get(where.room);
  return place ? `${capital(called(place))}, as planned.` : 'As planned.';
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
export const everyLastLine = (): string[] => [...Object.values(AWAY).flat(), ...(Object.keys(AWAY) as CrewName[]).flatMap((who) => [sprungWords(who), caughtWords(who), backupWords(who)]), CROWNED, LATER, ...Object.values(SLEEPER_SAYS), OVER_THE_WALL, ...(['crown', 'left', 'blown'] as const).flatMap((end) => [homeWords(end, 1), homeWords(end, 0)])];
/** Of the crown, by whoever passes it before its time. */
export const LATER = 'The crown. That one is for last.';
/** And when the wall is climbed, and the first beat is somebody else's. */
export const OVER_THE_WALL = 'That is the wall.';

/** Over the plan as far as they got, last of all. */
export const homeWords = (end: 'crown' | 'left' | 'blown', carried: number): string => (
  end === 'crown' ? 'That is all of it, to the crown. Home.' : end === 'left' ? (carried ? 'Enough for one night. Home.' : 'Not a night for it. Home.') : carried ? 'Not all of it. But not nothing. Home.' : 'Home. Quietly.');

/** The crew's own colours on the plan. */
export const INKS: Readonly<Record<CrewName, string>> = { fox: '#ff9d52', mouse: '#ffd75e', bat: '#c9a2ff', dachshund: '#ff8272' };
