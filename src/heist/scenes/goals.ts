// What the next scene is for, in one short sentence over the plan (Ed, 2026-12-27: "we should get the high level goal of the
// next scene": "First, Fox scales the wall", "Next, Bat glides onto the roof"). A joining word that is true to the plan, who,
// and what they do, made from the beat, so that it never promises what the scene does not have. Plain data.
import { shiftDoes } from '../dogsPlace';
import { WORKS_FOR } from '../dogsWork';
import type { LaidRam } from '../../minigames/ram/onPage';
import { breakDoes } from '../dogBreaks';
import { createRng } from '../../rng';
import { dinnerDoes, ridesDoes } from '../dinnerWords';
import { waterDoes } from '../fountainWords';
import { liftDoes, ridesLift } from '../liftWords';
import { darkDoes, doorDoes, keyDoes, passDoes, windowDoes } from '../links';
import { GREAT_PRIZES, isGreatPrize } from '../../play/carry';
import type { CrewName } from '../ask';
import { NAMES } from '../crewNames';
import { thingName } from '../beats/pickUp';
import { called, type NamedRoom } from '../places';
import { endsWith, type Beat, type Plan } from '../plan';

export interface Goal { readonly joins: string; readonly who: CrewName; readonly does: string; readonly words: string }

/** They go by their names; but the one who tells it is Fox, of whom it says "I" (Ed, 2026-12-27). `*` is the thing or the place. */

/** What each does with a thing, and to get somewhere, in their own way. `*` is the thing or the place. */
const TAKES: Readonly<Record<CrewName, readonly string[]>> = {
  fox: ['swipes *', 'makes free with *', 'lifts *', 'relieves them of *'],
  mouse: ['pockets *', 'makes off with *', 'borrows *', 'pinches *'],
  bat: ['snatches *', 'swoops on *', 'plucks *', 'makes off with *'],
  dachshund: ['swipes *', 'sniffs out *', 'walks off with *', 'fetches *'],
};
const GOES: Readonly<Record<CrewName, readonly string[]>> = {
  fox: ['slips into *', 'saunters into *', 'steals into *'],
  mouse: ['scurries to *', 'tiptoes to *', 'creeps into *'],
  bat: ['flits to *', 'steals into *', 'slips into *'],
  dachshund: ['pads to *', 'noses into *', 'plods to *'],
};
/** The scene that lets a friend out: "First, I spring Mouse from the dungeon." Of Fox it is said by Fox: "Next, Bat springs me from the dungeon." */
const springing = (who: CrewName) => `springs ${who === 'fox' ? 'me' : NAMES[who]} from the dungeon`;
/** Its first scene, which begins with a flight in at a window. */
const BY_AIR: readonly string[] = ['glides down to a window', 'drops in at a window', 'comes in by the sky'];
/** The same over the roofs, with a rope left for somebody. */
const OVER_THE_ROOFS: readonly string[] = ['goes over the roofs', 'takes a rope over the roofs'];
const WITH_A_SHOT: readonly string[] = ['has a shot to make', 'needs a steady paw', 'takes aim'];
/** "Here Mouse evades the guards" (Ed, 2026-12-27). */
const PAST_THE_GUARDS: readonly string[] = ['evades the guards', 'slips past the guards', 'gives the guards the slip'];
const PAST_A_GUARD: readonly string[] = ['evades the guard', 'slips past the guard', 'gives the guard the slip'];
const FOR_THE_PRIZE: readonly string[] = ['takes the *', 'swipes the *', 'lifts the *'];

/** A sentence of the goal. What Fox does is told by Fox: "I lift", "I have". */
function said(joins: string, who: CrewName, does: string): string {
  if (who !== 'fox') return `${joins} ${NAMES[who]} ${does}.`;
  const [verb, ...rest] = does.split(' ');
  return `${joins} I ${[verb === 'has' ? 'have' : verb.replace(/s$/, ''), ...rest].join(' ')}.`;
}

/** Every joining word there is. */
const JOINS = ['First,', 'Next,', 'Then', 'Here', 'Meanwhile,', 'Last of all,'] as const;

/** Every goal that can be said, of these things and these places (as `called` has them), for whoever records them. */
export function everyGoal(things: readonly string[], places: readonly string[]): string[] {
  return (Object.keys(NAMES) as CrewName[]).flatMap((who) => {
    const does = [
      ...TAKES[who].flatMap((one) => things.map((thing) => one.replace('*', `the ${thing}`))),
      ...GOES[who].flatMap((one) => places.map((place) => one.replace('*', place))),
      ...WITH_A_SHOT, ...PAST_THE_GUARDS, ...PAST_A_GUARD, ...(Object.keys(NAMES) as CrewName[]).filter((other) => other !== who).map(springing), ...(who === 'bat' ? [...BY_AIR, ...OVER_THE_ROOFS] : []), ...(who === 'fox' ? [OPENING_GOAL.does] : []), 'gets out',
      // A door unbarred for another, a key taken and brought, the lamps shot out (links.ts).
      ...(Object.keys(NAMES) as CrewName[]).filter((other) => other !== who).flatMap((other) => [doorDoes(other), keyDoes(other), passDoes(other), darkDoes(other), windowDoes(other)]),
      // A way broken open for another, which is Dog's to do (dogBreaks.ts).
      ...(who === 'dachshund' ? (Object.keys(NAMES) as CrewName[]).filter((other) => other !== who).flatMap((other) => (['stones', 'door'] as const).map((shut) => breakDoes(other, shut))) : []),
      // What is in another's way shifted out of it (dogsPlace.ts).
      ...(who === 'dachshund' ? WORKS_FOR.map(shiftDoes) : []),
      // A lift set going for another, which is Mouse's to do (liftLink.ts).
      ...(who === 'mouse' ? (Object.keys(NAMES) as CrewName[]).filter(ridesLift).map(liftDoes) : []),
      // A dinner sent up for the one who waits for it (dinner.ts).
      ...(Object.keys(NAMES) as CrewName[]).map((other) => dinnerDoes(who, other)),
      ...(who === 'mouse' ? (Object.keys(NAMES) as CrewName[]).filter((other) => other !== 'mouse').map(ridesDoes) : []),
      // The water turned off under the guard who looks after a fountain (fountain.ts).
      ...(who === 'mouse' ? (Object.keys(NAMES) as CrewName[]).map((other) => waterDoes(other)) : []),
    ];
    return [
      ...JOINS.filter((joins) => joins !== 'Last of all,').flatMap((joins) => does.map((one) => said(joins, who, one))),
      ...GREAT_PRIZES.flatMap((prize) => FOR_THE_PRIZE.flatMap((one) => (['Last of all,', 'First,'] as const).map((joins) => said(joins, who, one.replace('*', thingName(prize)))))),
    ];
  });
}

const isPrize = ({ item }: Beat) => item !== undefined && isGreatPrize(item.kind);

/** Whether a beat begins no later than the one before it, by the plan's own hours. Its targets would not do: a minigame on the way makes one longer, and nothing begins sooner for that. */
export const isMeanwhile = (plan: Pick<Plan, 'beats'>, i: number): boolean => i > 0 && plan.beats[i].hour <= plan.beats[i - 1].hour;

function joining(plan: Pick<Plan, 'beats' | 'seed'>, i: number): string {
  const { beats, seed } = plan;
  // *First* was the climb over the wall: the first beat's goal is told only when that is not Fox's, after it.
  if (isPrize(beats[endsWith({ beats }, i)])) return 'Last of all,';
  if (isMeanwhile(plan, i)) return 'Meanwhile,';
  // In turn, from one that the seed chooses, so that no two on end are the same.
  return ['Next,', 'Then', 'Here'][(seed + i) % 3];
}

export function goalOf(plan: Pick<Plan, 'beats' | 'seed'> & Partial<Pick<Plan, 'windows'>>, i: number, names: ReadonlyMap<string, NamedRoom>): Goal {
  // Of a walk in two parts, what the whole of it is for.
  const beat: Beat = plan.beats[endsWith(plan, i)];
  const { who, item, where } = beat;
  const rng = createRng(plan.seed * 31 + i * 7 + 5);
  rng();
  const any = (all: readonly string[]) => all[Math.floor(rng() * all.length)];
  const place = names.get(where.room);
  // Its floor is for the directions, which come later: "a great hall on the ground floor" is only "a great hall" here.
  const there = place ? called(place).replace(/ (on|under) the .*$/, '') : 'the next room';
  // A link's own scene says why, in Ed's form: "Meanwhile, Dog unbars the cellar door, so that Mouse can get out".
  const link = beat.kind === 'unbar' ? beat.links?.find(({ kind }) => kind === 'door') : undefined;
  // A scene that takes a key on its way says so, or it seems to come to nothing (#366: Dog's walk to the guard room).
  const key = beat.kind === 'key' || beat.kind === 'pass' || (beat.hand !== undefined && !beat.item && !beat.friend) ? beat.links?.find(({ kind }) => kind === 'key') : undefined;
  const dark = beat.links?.find(({ kind }) => kind === 'dark');
  const window = beat.kind === 'unlatch' ? beat.links?.find(({ kind }) => kind === 'window') : undefined;
  const lift = beat.kind === 'mend' ? beat.links?.find(({ kind }) => kind === 'lift') : undefined;
  // And Dog's, where she breaks a way open for them.
  const broken = beat.kind === 'break' ? beat.links?.find(({ kind }) => kind === 'door') : undefined;
  // And where she shifts what is in their way, but for what she has come for above all.
  const shifted = beat.game?.name === 'push' && !isPrize(beat) && !beat.friend ? beat.links?.find(({ kind }) => kind === 'door') : undefined;
  const does = broken && beat.game ? breakDoes(broken.for, (beat.game.laid as LaidRam).shut)
    : link ? doorDoes(link.for)
    : key ? (beat.kind === 'pass' ? passDoes : keyDoes)(key.for)
    : window ? windowDoes(window.for, plan.windows?.find(({ by }) => by === endsWith(plan, i))?.told)
    : dark ? darkDoes(dark.for)
    : shifted ? shiftDoes(shifted.for)
    : lift ? liftDoes(lift.for)
    : beat.dinner?.rides ? ridesDoes(beat.dinner.for)
    : beat.dinner ? dinnerDoes(who, beat.dinner.for)
    : beat.water ? waterDoes(beat.water.for)
    : beat.kind === 'out' ? 'gets out'
    : beat.friend ? springing(beat.friend.who)
    : beat.comesIn?.name === 'glide' ? any(BY_AIR)
    : beat.comesIn?.name === 'over' ? any(OVER_THE_ROOFS)
    : item && isGreatPrize(item.kind) ? any(FOR_THE_PRIZE).replace('*', thingName(item.kind))
    : beat.game?.watch ? any(beat.game.watch.guards.length > 1 ? PAST_THE_GUARDS : PAST_A_GUARD)
    : item ? any(TAKES[who]).replace('*', `the ${thingName(item.kind)}`)
    : beat.game?.name === 'shot' ? any(WITH_A_SHOT)
    : any(GOES[who]).replace('*', there);
  const joins = joining(plan, i);
  return { joins, who, does, words: said(joins, who, does) };
}

/** What Ed has the opening say, in the air, before the fox is on the wall; only where there is a wall to climb. */
export const OPENING_GOAL: Goal = { joins: 'First,', who: 'fox', does: 'scales the wall', words: 'First, I scale the wall.' };
