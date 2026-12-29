// What the narrator says between two scenes: what is ours now, and then who is next, where they are and what for.
import type { CrewName } from '../ask';
import { our, ourFirst } from '../crewNames';
import { GREAT_PRIZES, type ThingKind } from '../../play/carry';
import { called, type NamedRoom } from '../places';
import { WINGS } from '../friend';
import { BACK_UP } from '../glides';
import { BEAR_SAYS, GOOSE_SAYS, LEFT_BEHIND_SAYS, SLEEPER_SAYS } from '../lightSleeper';
import { isPlural, LOOT } from '../loot';
import type { Plan } from '../plan';
import { won } from '../rounds';
import { justDone } from './progress';
import { everyLineWrong, justSoWords } from './wentWrong';

const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

/** Of a friend sprung from a cell, and of one whom a guard has led off to it. Fox tells it, and says "me" of Fox. */
export const sprungWords = (who: CrewName): string => (who === 'fox' ? 'Old fox is with us again.' : `${ourFirst(who)} is with us.`);
export const caughtWords = (who: CrewName): string => `They have ${who === 'fox' ? 'me' : our(who)}.`;

/** Of a place got to with the scene on the way there gone round. It is what is said as a scene past the guards is left, too. */
export const ANOTHER_WAY = 'Another way, then.';

/** Of a thing as it is taken: "The silver spoon is ours.", "The emerald spectacles are ours." */
export function oursWords(kind: ThingKind): string {
  const name = LOOT[kind]?.name ?? kind.toLowerCase();
  return LOOT[kind]?.says ?? `The ${name} ${isPlural(kind) ? 'are' : 'is'} ours.`;
}

/** Of the scene just done: what it has made so for another, before what it was itself. `isMissed`, that its guard or its shot was never met; `backup`, what is said where it did not go by the plan. */
export function doneWords(plan: Plan, beat: number, names: ReadonlyMap<string, NamedRoom>, isMissed = false, backup?: string): string {
  const { item, where } = plan.beats[beat];
  const just = justDone(plan.beats, beat + 1);
  const friend = just.find((one) => one.friend)?.friend;
  // What was brewed on the way to them is told of as well, for nobody has said so yet.
  if (friend) return [sprungWords(friend.who), ...just.flatMap(({ links = [] }) => links.flatMap(({ kind, words }) => (kind === 'draught' ? [words] : [])))].join(' ');
  // A machine left as it stood sets nothing going.
  if (isMissed && plan.beats[beat].kind === 'mend') return ANOTHER_WAY;
  // Every one of them: a scene that makes two links tells both (Foxhall 3: the window went untold beside the lamps).
  const links = just.flatMap(({ links = [] }) => links);
  if (links.length) return links.map(({ words }) => words).join(' ');
  if (backup) return backup;
  if (item) return oursWords(item.kind);
  if (isMissed) return ANOTHER_WAY;
  const place = names.get(where.room);
  return place ? `${capital(called(place))}, as planned.` : 'As planned.';
}

/** Of each as they get away. */
const AWAY: Readonly<Record<CrewName, string>> = {
  fox: 'I go out the way I came.', mouse: 'The mouse leaves by the road, as luggage.', bat: 'Our bat has never used a door.', dachshund: 'And the dog, from below.',
};
export const awayWords = (who: CrewName): string => AWAY[who];
/** The same, for those who go down the long shot's rope after a hit (zipLine.ts). */
export const AWAY_BY_ROPE: Readonly<Partial<Record<CrewName, string>>> = {
  fox: 'I go down our own rope.', mouse: 'The mouse goes down it after me.', dachshund: 'And our dog, last, under the umbrella.',
};

/** Every line of the escapes and of the way home, for whoever records them. */
export const everyLastLine = (): string[] => [...Object.values(AWAY), ...Object.values(AWAY_BY_ROPE) as string[], ...(Object.keys(AWAY) as CrewName[]).flatMap((who) => [sprungWords(who), caughtWords(who)]), ...GREAT_PRIZES.flatMap((kind) => [won([kind]), laterWords(kind)]), ...Object.values(LOOT).flatMap(({ says }) => says ?? []), ANOTHER_WAY, ...Object.values(SLEEPER_SAYS), ...Object.values(GOOSE_SAYS), LEFT_BEHIND_SAYS.near, ...Object.values(BEAR_SAYS), WINGS.says, BACK_UP, OVER_THE_WALL, ...(['prize', 'left'] as const).flatMap((end) => [homeWords(end, 1), homeWords(end, 0)]), ...everyLineWrong()];
/** Of the great prize, by whoever passes it before its time. */
export const laterWords = (kind: ThingKind): string => `The ${LOOT[kind]!.name}. ${isPlural(kind) ? 'Those are' : 'That one is'} for last.`;
/** And when the wall is climbed, and the first beat is somebody else's. */
export const OVER_THE_WALL = 'That is the wall.';

/** Over the plan as far as they got, last of all. */
export const homeWords = (end: 'prize' | 'left', carried: number, seed = 0, hasSlipped = false): string => (
  end === 'prize' ? justSoWords(seed, hasSlipped) : carried ? 'Enough for one night. Home.' : 'Not a night for it. Home.');

/** The crew's own colours on the plan. */
export const INKS: Readonly<Record<CrewName, string>> = { fox: '#ff9d52', mouse: '#ffd75e', bat: '#c9a2ff', dachshund: '#ff8272' };
