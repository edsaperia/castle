// The briefing: what the narrator says over the picture before the crew set out, a line at a time, written from the plan and
// the castle it is for. Everything said is so: the rooms and what is in them are named as the heist itself names them.
import type { FloorPlan } from '../floorplan/floorPlan';
import { CREW_NAMES, type CrewName } from '../heist/ask';
import { byHimself, isFoxAlone } from '../heist/alone';
import { beforehand, everyForm, marked, our, spokenOf } from '../heist/crewNames';
import { thingName } from '../heist/beats/pickUp';
import { clockFace } from '../heist/countdown';
import type { HeistPlay } from '../heist/play/heistPlay';
import { won } from '../heist/rounds';
import { behind, lateness, type Clock } from '../heist/clock';
import { time } from '../heist/hud';
import { VAULT_LINES } from '../heist/vaultWords';
import { insteadWords } from '../heist/scenes/wentWrong';
import { called, type NamedRoom } from '../heist/places';
import { stopsOf, type Beat, type Plan } from '../heist/plan';
import type { Machine } from '../machines/machine';
import type { WayIn } from '../recipe/criticalRoute';
import type { Outcome } from './narration';

export interface Line {
  /** Whom it is said to, with the camera on them; or it is about the plan. */
  readonly who?: CrewName;
  readonly words: string;
  /** Which shot of the film it is told over (src/heist/scenes/lootWords.ts), and the least seconds it stays, for one that goes on by itself. */
  readonly film?: number;
  readonly goesOn?: number;
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const count = (many: number, one: string, more = `${one}s`) => `${NUMBERS[many] ?? many} ${many === 1 ? one : more}`;
const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

const STANDS: Readonly<Record<FloorPlan['recipe']['siteKind'], string>> = {
  valley: 'down in its valley', crag: 'up on its crag', coast: 'on the edge of the sea', river: 'with a river running through it', gorge: 'astride its gorge',
};
/** What sort of job it is: one of the castle's own ways of saying it, by the seed; or of a castle with no name, where it stands. */
export function theJob(seed: number, { recipe }: Pick<FloorPlan, 'recipe'>, jobs: readonly string[] = []): string {
  return jobs.length ? jobs[Math.abs(seed) % jobs.length] : `Tonight, this castle, ${STANDS[recipe.siteKind]}.`;
}

/** What Fox says to himself first, where he goes alone for somebody who is locked up: one of these, by the seed (the first is Ed's own, 2026-12-29, #161). */
export const OPENS_ALONE: readonly string[] = ['Okay, foxy. Time to pay a visit to an old friend.', 'Right, foxy. An old friend is waiting.', 'Only me tonight. And an old friend to visit.'];
/** Of a castle that has been won already: another try at it is the story told again (Ed, 2026-12-29, #161: "I think it's fine to be a retelling"), and so its friend is locked up in it again. */
const TOLD_AGAIN: readonly string[] = ['Now, that one’s worth telling twice.', 'I never tire of telling this one.', 'Once more, from the top.'];
/** Each way of it, of a castle by its name. */
export const everyRetelling = (name: string): string[] => TOLD_AGAIN.map((words) => `${name}. ${words}`);
/**
 * How the briefing begins, before the heist itself is planned: what sort of job it is, and where he goes alone, a word to himself
 * before that. With `retold`, the name of a castle that has been won, first of all that it is told again, and not what sort of job it is.
 */
export function begins(seed: number, floors: Pick<FloorPlan, 'recipe'>, jobs?: readonly string[], retold?: string): string[] {
  const { pathsToTopRoom, frees } = floors.recipe;
  const alone = pathsToTopRoom === 1 && frees !== null ? [OPENS_ALONE[Math.abs(seed) % OPENS_ALONE.length]] : [];
  return retold === undefined ? [...alone, theJob(seed, floors, jobs)] : [everyRetelling(retold)[Math.abs(seed) % TOLD_AGAIN.length], ...alone];
}

/** What is worth knowing of its machines (docs/MACHINES.md), once the castle is made. */
export const CLOCK_LINE = 'There is a clock in the tower. When it strikes, nobody hears a thing.';
export const itsMachines = (machines: readonly Pick<Machine, 'name'>[]): Line[] => (machines.some(({ name }) => name === 'clock') ? [{ words: CLOCK_LINE }] : []);

/** How each gets in, told before it is done. */
const WAYS: Readonly<Record<WayIn | 'by the gate', string>> = {
  'over the wall': 'go over the wall', 'by a window': 'climb, to an open window high up', 'in a chest': 'ride in at the gate, shut up in a chest',
  'from above': 'fly in, high up', underneath: 'dig, and come up inside', 'by the gate': 'walk in at the gate',
};
const HER_OR_HIM: Readonly<Record<CrewName, string>> = { fox: 'him', mouse: 'her', bat: 'him', dachshund: 'her' };
const SHE_OR_HE: Readonly<Record<CrewName, string>> = { fox: 'He', mouse: 'She', bat: 'He', dachshund: 'She' };

/** How one of them gets in, with whoever it is marked (crewNames.ts): "{bat} will fly in, high up". Fox tells it, and is "I", or now and then "old fox". */
const wayIn = (who: CrewName, by: WayIn | 'by the gate', waits = false, isI = false): string =>
  `${isI ? 'I’ll' : `${marked(who)} will`} ${WAYS[by]}${waits ? `, and wait. We may need ${isI ? 'me' : HER_OR_HIM[who]} yet` : ''}`;
/** Fox by himself has said already whom and what he goes for, and has nobody to tell apart from the rest. */
export const IN_ALONE: Readonly<Partial<Record<WayIn | 'by the gate', string>>> = { 'by a window': 'In by an open window, high up.', 'over the wall': 'In over the wall.', 'by the gate': 'In at the gate.' };
/** What each of them does, besides the gate, which is anybody's (src/heist/writeAsk.ts). */
const THEIRS: Readonly<Record<CrewName, readonly WayIn[]>> = { fox: ['by a window', 'over the wall'], mouse: ['in a chest'], bat: ['from above'], dachshund: ['underneath'] };
/** Each of those there is, for whoever records them. */
export const everyWayIn = (): string[] => CREW_NAMES.flatMap((who) => ([...THEIRS[who], 'by the gate'] as const).flatMap((by) => [false, true].flatMap((waits) => [...everyForm(`${wayIn(who, by, waits)}.`), ...(who === 'fox' ? [`${wayIn(who, by, waits, true)}.`] : [])])));

/** Where Mouse is to go in by a door of her own size, and open the big one from inside (Ed, 2026-12-27). */
export const HER_OWN_DOOR = 'And our mouse has a door of her own. The rest of us wait for the big one.';

/** The first thing that one of them does for another, told before it is done: "The bat will take a key, so that our mouse can open a door." */
function forAnother(beats: readonly Beat[]): string | undefined {
  const link = beats.find(({ links }) => links?.length)?.links![0];
  return link && beforehand(link.words);
}
/** After one of them in the same line, she is "she", and he "he". */
const again = (who: CrewName, sentence: string): string => sentence.replace(/^(?:The|Our) \w+(?: friend)?(?= will )/, SHE_OR_HE[who]);

/** What ends the time, where the castle has no reason of its own. */
export const NO_TIME_LEFT = 'If the time runs out, the plan is blown.';

/** Who does what: one line for each of the crew, in the order they first have something to do, and last what ends the time there is, by this castle's own reason if it has one (src/campaign/atHome.ts). Never how much: "about 19 minutes" beside a clock at 2:41 confused new players (Ed, 2026-12-28: "Keep the countdown clock"; #161). */
export function whoDoesWhat(plan: Plan, why?: string): Line[] {
  const friend = plan.beats.find((beat) => beat.friend)?.friend?.who;
  // Whoever is locked up does not come in, and has been told of with what there is to take (src/heist/scenes/lootWords.ts).
  const order = [...new Set([...plan.beats.map(({ who }) => who), ...plan.crew])].filter((who) => who !== friend);
  const isAlone = isFoxAlone(plan.crew);
  const crew = order.filter((who) => !isAlone || who === 'fox').map((who, turn): Line => {
    const by = plan.starts?.find((start) => start.who === who)?.by ?? 'by the gate';
    if (isAlone) return { who, words: IN_ALONE[by] ?? `${wayIn(who, by, false, true)}.` };
    const all = plan.beats.filter((beat) => beat.who === who);
    if (!all.length) return { who, words: spokenOf(`${wayIn(who, by, true)}.`, plan.seed + turn) };
    // What they are there for: what is to be had, whose rooms have just been told, or else what they do for another.
    const stops = all.flatMap(({ item, friend }) => (friend ? [friend.who === 'fox' ? 'me' : our(friend.who)] : item ? [`the ${thingName(item.kind)}`] : []));
    const why = stops.length ? `For ${stops.join(', then ')}.` : forAnother(all);
    // Of himself Fox says "I" where he goes on about what he does, and by turns where he does not.
    const isI = who === 'fox' && (why?.startsWith('I’ll') || (plan.seed + turn) % 2 === 0);
    return { who, words: `${spokenOf(`${wayIn(who, by, false, isI)}.`, plan.seed + turn)}${why ? ` ${again(who, why)}` : ''}` };
  });
  // The last scene of a castle with a vault, and what it waits for.
  const vault = plan.doors?.find(({ opener }) => opener)?.opener;
  return [...crew, ...(plan.doors?.some(({ isMouses }) => isMouses) ? [{ words: isAlone ? HER_OWN_DOOR.replace('The rest of us wait', 'I wait') : HER_OWN_DOOR }] : []), ...(vault ? [{ words: isAlone ? byHimself(VAULT_LINES[vault].table) : VAULT_LINES[vault].table }] : []), { words: why ?? NO_TIME_LEFT }];
}

/**
 * How a heist went, once it is over. With its `story` (`HeistPlay.story`), as the rounds ended it: what came of it, what
 * was carried out, and what each of the crew did, after a scramble too.
 */
export function outcomeOf(plan: Plan, clock: Clock, names: ReadonlyMap<string, NamedRoom>, story?: HeistPlay['story']): Outcome {
  // It was thought of, and not tried: there is nothing to add up.
  if (story?.isBlown) return { words: insteadWords(plan.seed), beats: [], deeds: story.deeds };
  const late = lateness(behind(plan, clock));
  const told = story && {
    words: `${story.headline} ${story.left > 0 ? `${clockFace(story.left)} to spare` : 'The time ran out'}.`,
    haul: story.carried.map((kind) => capital(thingName(kind))),
    deeds: story.deeds,
  };
  return {
    ...told,
    words: told?.words ?? (clock.state === 'done' ? `${won(plan.beats.flatMap(({ item }) => item?.kind ?? []))} ${capital(late)}.` : `The plan is blown: ${late}.`),
    beats: stopsOf(plan, clock.took).map(({ beat: { where }, target, took }) => {
      const place = names.get(where.room);
      return { where: capital(place ? called(place) : 'a room'), took: took === undefined ? undefined : time(took), target: time(target), isLate: took !== undefined && took > target };
    }),
  };
}
