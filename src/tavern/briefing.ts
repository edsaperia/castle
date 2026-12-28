// The briefing: what the narrator says over the picture before the crew set out, a line at a time, written from the plan and
// the castle it is for. Everything said is so: the rooms and what is in them are named as the heist itself names them.
import type { FloorPlan } from '../floorplan/floorPlan';
import { CREW_NAMES, type CrewName } from '../heist/ask';
import { NAMES } from '../heist/crewNames';
import { thingName } from '../heist/beats/pickUp';
import { everyBreakLine } from '../heist/dogBreaks';
import { everyShiftLine } from '../heist/dogsPlace';
import { clockFace } from '../heist/countdown';
import { darkDoes, doorDoes, keyDoes, passDoes } from '../heist/links';
import { LOOT, prizeOf } from '../heist/loot';
import type { HeistPlay } from '../heist/play';
import { won } from '../heist/rounds';
import { behind, lateness, type Clock } from '../heist/clock';
import { time } from '../heist/hud';
import { insteadWords } from '../heist/scenes/wentWrong';
import { called, type NamedRoom } from '../heist/places';
import { stopsOf, totalTarget, type Beat, type Plan } from '../heist/plan';
import type { Machine } from '../machines/machine';
import type { WayIn } from '../recipe/criticalRoute';
import type { Outcome } from './narration';

export interface Line {
  /** Whom it is said to, with the camera on them; or it is about the plan. */
  readonly who?: CrewName;
  readonly words: string;
}

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const count = (many: number, one: string, more = `${one}s`) => `${NUMBERS[many] ?? many} ${many === 1 ? one : more}`;
const capital = (words: string) => words[0].toUpperCase() + words.slice(1);

const STANDS: Readonly<Record<FloorPlan['recipe']['siteKind'], string>> = {
  valley: 'down in its valley', crag: 'up on its crag', coast: 'on the edge of the sea', river: 'with a river running through it', gorge: 'astride its gorge',
};

/** The great prize, as it is spoken of: "its crown", which every castle is thought to have, or "the golden egg", which none other has. */
const prizeWords = (recipe: FloorPlan['recipe'], seed: number) => { const kind = prizeOf({ recipe, seed }); return `${kind === 'Crown' ? 'its' : 'the'} ${LOOT[kind]!.name}`; };

/** What can be said as soon as there is a floor plan: the castle, and what is wanted from it. */
export function theCastle({ recipe, seed }: Pick<FloorPlan, 'recipe' | 'seed'>): Line[] {
  return [
    { words: `Tonight, this castle, ${STANDS[recipe.siteKind]}. ${capital(prizeWords(recipe, seed))} is in the room at the top. By morning it is to be on this table.` },
  ];
}

/** What is worth knowing of its machines (docs/MACHINES.md), once the castle is made. */
export const CLOCK_LINE = 'There is a clock in the tower. When it strikes, nobody hears a thing.';
export const itsMachines = (machines: readonly Pick<Machine, 'name'>[]): Line[] => (machines.some(({ name }) => name === 'clock') ? [{ words: CLOCK_LINE }] : []);

/** How each gets in. At the table Fox tells of himself by his name too, as one of the four (Ed, 2026-12-28: "sometimes he says I and sometimes he says fox, whichever makes sense in the moment"). */
const WAYS: Readonly<Record<WayIn | 'by the gate', string>> = {
  'over the wall': 'goes over the wall', 'by a window': 'climbs, to an open window high up', 'in a chest': 'rides in at the gate, shut up in a chest',
  'from above': 'flies in, high up', underneath: 'digs, and comes up inside', 'by the gate': 'walks in at the gate',
};
const HER_OR_HIM: Readonly<Record<CrewName, string>> = { fox: 'him', mouse: 'her', bat: 'him', dachshund: 'her' };

/** How one of them gets in: "Bat flies in, high up". */
const wayIn = (who: CrewName, by: WayIn | 'by the gate', waits = false): string => `${NAMES[who]} ${WAYS[by]}${waits ? `, and waits. We may need ${HER_OR_HIM[who]} yet` : ''}`;
/** What each of them does, besides the gate, which is anybody's (src/heist/writeAsk.ts). */
const THEIRS: Readonly<Record<CrewName, readonly WayIn[]>> = { fox: ['by a window', 'over the wall'], mouse: ['in a chest'], bat: ['from above'], dachshund: ['underneath'] };
/** Each of those there is, for whoever records them. */
export const everyWayIn = (): string[] => CREW_NAMES.flatMap((who) => ([...THEIRS[who], 'by the gate'] as const).flatMap((by) => [false, true].map((waits) => `${wayIn(who, by, waits)}.`)));

/** Where Mouse is to go in by a door of her own size, and open the big one from inside (Ed, 2026-12-27). */
export const HER_OWN_DOOR = 'And Mouse has a door of her own. The rest of us wait for the big one.';

/** Why the dungeon. Two strangers had walked for three minutes and more before they learnt it from a whisper through the bars. */
export const lockedUp = (who: CrewName): Line => (who === 'fox' ? { words: 'And they have me in the dungeon. I come home too.' } : { words: `And they have ${NAMES[who]} in the dungeon. ${NAMES[who]} comes home too.` });

/** The first thing that one of them does for another: "Bat takes a key, so that Mouse can open a door." Fox by name, as in how he gets in. */
function forAnother(beats: readonly Beat[]): string | undefined {
  const beat = beats.find(({ links }) => links?.length);
  if (!beat) return undefined;
  const [{ kind, for: forWho, words }] = beat.links!;
  // A way broken open is said as what it is, and not as a door unbarred.
  const does = kind === 'door' && ![...everyBreakLine(), ...everyShiftLine()].includes(words) ? doorDoes : kind === 'dark' ? darkDoes : kind === 'key' ? (beat.kind === 'pass' ? passDoes : keyDoes) : undefined;
  return does ? `${NAMES[beat.who]} ${does(forWho)}.` : words;
}

/** Who does what: one line for each of the crew, in the order they first have something to do, and the time there is. */
export function whoDoesWhat(plan: Plan, names: ReadonlyMap<string, NamedRoom>): Line[] {
  const friend = plan.beats.find((beat) => beat.friend)?.friend?.who;
  // Whoever is locked up does not come in, and is told of before the rest.
  const order = [...new Set([...plan.beats.map(({ who }) => who), ...plan.crew])].filter((who) => who !== friend);
  const crew = order.map((who): Line => {
    const by = plan.starts?.find((start) => start.who === who)?.by ?? 'by the gate';
    const all = plan.beats.filter((beat) => beat.who === who);
    if (!all.length) return { who, words: `${wayIn(who, by, true)}.` };
    // What they are there for: what is to be had, or else what they do for another. A room without a reason is not named.
    const stops = all.flatMap(({ where, item, friend }) => {
      if (!item && !friend) return [];
      const place = names.get(where.room);
      return [`${place ? called(place) : 'a room'}, for ${friend ? (friend.who === 'fox' ? 'me' : NAMES[friend.who]) : `the ${thingName(item!.kind)}`}`];
    });
    const why = stops.length ? `${capital(stops.join('; then '))}.` : forAnother(all);
    return { who, words: `${wayIn(who, by)}.${why ? ` ${why}` : ''}` };
  });
  const minutes = Math.max(1, Math.round(totalTarget(plan) / 60));
  return [...(friend ? [lockedUp(friend)] : []), ...crew, ...(plan.doors?.some(({ isMouses }) => isMouses) ? [{ words: HER_OWN_DOOR }] : []), { words: `About ${count(minutes, 'minute')} for all of it. If the time runs out, the plan is blown.` }];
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
