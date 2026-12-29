// What the next scene is for, in one short sentence over the plan (Ed, 2026-12-27: "we should get the high level goal of the
// next scene": "First, Fox scales the wall", "Next, Bat glides onto the roof"). A joining word that is true to the plan, who,
// and what they do, made from the beat, so that it never promises what the scene does not have. Plain data.
import { isFoxAlone } from '../alone';
import { shiftDoes } from '../dogsPlace';
import { WORKS_FOR } from '../dogsWork';
import type { LaidRam } from '../../minigames/ram/onPage';
import type { LaidSluice } from '../../minigames/sluice/onPage';
import { breakDoes } from '../dogBreaks';
import { createRng } from '../../rng';
import { dinnerDoes, ridesDoes } from '../dinnerWords';
import { draughtDoes } from '../draughtWords';
import { waterDoes } from '../fountainWords';
import { CLOCK_DOES, liftDoes, ridesLift } from '../liftWords';
import { darkDoes, doorDoes, everyWindowDoes, keyDoes, passDoes, windowDoes } from '../links';
import { GREAT_PRIZES, isGreatPrize, type ThingKind } from '../../play/carry';
import { CREW_NAMES, type CrewName } from '../ask';
import { isPrizes, type Table } from '../../minigames/paw/place';
import { doneTo, everyForm, spokenOf, willDo } from '../crewNames';
import { thingName } from '../beats/pickUp';
import { SET_KINDS } from '../loot';
import { called, type NamedRoom } from '../places';
import { endsWith, type Beat, type Plan } from '../plan';
import { isEmptyScene } from '../sets';

export interface Goal { readonly joins: string; readonly who: CrewName; readonly does: string; readonly words: string }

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
/** The scene that lets a friend out: "Next, I’ll spring our mouse from the dungeon." Of Fox it is said by Fox: "Next, the bat will spring me from the dungeon." */
const springing = (who: CrewName) => `springs ${doneTo(who)} from the dungeon`;
/** Its first scene, which begins with a flight in at a window. */
const BY_AIR: readonly string[] = ['glides down to a window', 'drops in at a window', 'comes in by the sky'];
/** The same where one of the others has opened his window for him (links.ts, the window): it is told where it is used too. */
const AT_THE_WINDOW: readonly string[] = ['comes in at the open window', 'comes in at the window left open'];
/** The same over the roofs; and where Fox goes by the rope that is left. */
const OVER_THE_ROOFS: readonly string[] = ['goes over the roofs', 'takes a rope over the roofs'];
const WITH_A_ROPE: readonly string[] = ['leaves a rope for old fox', 'takes a rope over the roofs, for old fox'];
const WITH_A_SHOT: readonly string[] = ['has a shot to make', 'needs a steady paw', 'takes aim'];
/** "Here Mouse evades the guards" (Ed, 2026-12-27), before he took the names out. */
const PAST_THE_GUARDS: readonly string[] = ['evades the guards', 'slips past the guards', 'gives the guards the slip'];
const PAST_A_GUARD: readonly string[] = ['evades the guard', 'slips past the guard', 'gives the guard the slip'];
const FOR_THE_PRIZE: readonly string[] = ['takes the *', 'swipes the *', 'lifts the *'];

/** A sentence of the goal, with whoever is in it marked (`spokenOf`): it is still to come, so it is told with *will* (Ed, 2026-12-28). What Fox does is told by Fox: "I’ll lift". */
const said = (joins: string, who: CrewName, does: string): string => `${joins} ${willDo(who, does)}.`;

/** Every joining word there is. */
const JOINS = ['First,', 'Next,', 'Then', 'Here', 'Meanwhile,', 'Last of all,'] as const;

/** Every goal that can be said, of these things and these places (as `called` has them), for whoever records them. */
export function everyGoal(things: readonly string[], places: readonly string[]): string[] {
  return CREW_NAMES.flatMap((who) => {
    const does = [
      ...TAKES[who].flatMap((one) => things.map((thing) => one.replace('*', `the ${thing}`))),
      ...GOES[who].flatMap((one) => places.map((place) => one.replace('*', place))),
      ...WITH_A_SHOT, ...PAST_THE_GUARDS, ...PAST_A_GUARD, ...CREW_NAMES.filter((other) => other !== who).map(springing), ...(who === 'bat' ? [...BY_AIR, ...AT_THE_WINDOW, ...OVER_THE_ROOFS, ...WITH_A_ROPE] : []), ...(who === 'fox' ? [OPENING_GOAL.does] : []), 'gets out',
      // A door unbarred for another, a key taken and brought, the lamps shot out (links.ts).
      ...CREW_NAMES.filter((other) => other !== who).flatMap((other) => [doorDoes(other), keyDoes(other), keyDoes(other, true), passDoes(other), darkDoes(other)]), ...(who === 'bat' ? [] : everyWindowDoes()),
      // A way broken open for another, which is Dog's to do (dogBreaks.ts).
      ...(who === 'dachshund' ? CREW_NAMES.filter((other) => other !== who).flatMap((other) => (['stones', 'door'] as const).map((shut) => breakDoes(other, shut))) : []),
      // What is in another's way shifted out of it (dogsPlace.ts).
      ...(who === 'dachshund' ? WORKS_FOR.map(shiftDoes) : []),
      // A lift set going for another, which is Mouse's to do (liftLink.ts).
      ...(who === 'mouse' ? CREW_NAMES.filter(ridesLift).map(liftDoes).concat(CLOCK_DOES) : []),
      // A dinner sent up for the one who waits for it (dinner.ts).
      ...CREW_NAMES.map((other) => dinnerDoes(who, other)),
      ...(who === 'mouse' ? CREW_NAMES.filter((other) => other !== 'mouse').map(ridesDoes) : []),
      ...(who === 'dachshund' ? [STOPS_THE_MILL, HAULS_IT_OPEN] : []),
      ...(who === 'mouse' ? [PICKS_THE_VAULT] : []),
      ...SET_KINDS.map(gathers),
      // The water turned off under the guard who looks after a fountain (fountain.ts).
      ...(who === 'mouse' ? CREW_NAMES.map((other) => waterDoes(other)) : []),
      // A sleeping draught brewed for the next guard's cup (draught.ts).
      ...(who === 'mouse' ? CREW_NAMES.map((other) => draughtDoes(other)) : []),
    ];
    return [
      ...JOINS.filter((joins) => joins !== 'Last of all,').flatMap((joins) => does.flatMap((one) => everyForm(said(joins, who, one)))),
      ...GREAT_PRIZES.flatMap((prize) => FOR_THE_PRIZE.flatMap((one) => (['Last of all,', 'First,'] as const).flatMap((joins) => everyForm(said(joins, who, one.replace('*', thingName(prize))))))),
    ];
  });
}

/** At the door of the family's vault, one after another (allFour.ts). */
export const [PICKS_THE_VAULT, HAULS_IT_OPEN] = ['picks the lock of the vault', 'hauls the vault open'] as const;
/** Dog's, in a castle whose vault is behind the mill's water. */
export const STOPS_THE_MILL = 'stops the mill, for the river stands before the vault';

/** Of a walk that is there for the pieces of a set (sets.ts): what they are, and not the room it ends in. */
const gathers = (kind: ThingKind): string => `gathers the ${thingName(kind)}s`;

const isPrize = ({ item }: Beat) => item !== undefined && isGreatPrize(item.kind);

/** At one door, one after another, within the hour. */
const IN_TURN: ReadonlySet<string> = new Set(['lock', 'haul']);
/** Whether a beat begins no later than the one before it, by the plan's own hours. Its targets would not do: a minigame on the way makes one longer, and nothing begins sooner for that. */
export const isMeanwhile = (plan: Pick<Plan, 'beats'>, i: number): boolean => i > 0 && plan.beats[i].hour <= plan.beats[i - 1].hour && !IN_TURN.has(plan.beats[i].kind);

function joining(plan: Pick<Plan, 'beats' | 'seed'> & Partial<Pick<Plan, 'crew'>>, i: number): string {
  const { beats, seed } = plan;
  // *First* was the climb over the wall: the first beat's goal is told only when that is not Fox's, after it.
  if (isPrize(beats[endsWith({ beats }, i)])) return 'Last of all,';
  // For Fox alone there is nobody whose turn it was before.
  if (i === 0 && plan.crew && isFoxAlone(plan.crew)) return 'First,';
  if (isMeanwhile(plan, i)) return 'Meanwhile,';
  // In turn, from one that the seed chooses, so that no two on end are the same.
  return ['Next,', 'Then', 'Here'][(seed + i) % 3];
}

export function goalOf(plan: Pick<Plan, 'beats' | 'seed'> & Partial<Pick<Plan, 'crew' | 'windows' | 'doors' | 'set'>>, i: number, names: ReadonlyMap<string, NamedRoom>): Goal {
  // Of a walk in two parts, what the whole of it is for.
  const beat: Beat = plan.beats[endsWith(plan, i)];
  const { who, item, where } = beat;
  // But for a pot on the way, which is told of for whoever it is brewed for.
  const draught = plan.beats[i].draught ?? beat.draught;
  const rng = createRng(plan.seed * 31 + i * 7 + 5);
  rng();
  const any = (all: readonly string[]) => all[Math.floor(rng() * all.length)];
  const place = names.get(where.room);
  // Its floor is for the directions, which come later: "a great hall on the ground floor" is only "a great hall" here.
  const there = place ? called(place).replace(/ (on|under) the .*$/, '') : 'the next room';
  // A link's own scene says why, in Ed's form: "Meanwhile, our dog will unbar a door, so that the mouse can come through".
  const link = beat.kind === 'unbar' ? beat.links?.find(({ kind }) => kind === 'door') : undefined;
  // A scene that takes a key on its way says so, or it seems to come to nothing (#366: Dog's walk to the guard room).
  const key = beat.kind === 'key' || beat.kind === 'pass' || (beat.hand !== undefined && !beat.item && !beat.friend) ? beat.links?.find(({ kind }) => kind === 'key') : undefined;
  const hadKeys = plan.beats.slice(0, i).some(({ game }) => game?.name === 'paw' && !isPrizes(game.laid as Table | undefined));
  const dark = beat.links?.find(({ kind }) => kind === 'dark');
  const window = beat.kind === 'unlatch' ? beat.links?.find(({ kind }) => kind === 'window') : undefined;
  const lift = beat.kind === 'mend' ? beat.links?.find(({ kind }) => kind === 'lift') : undefined;
  // And Dog's, where she breaks a way open for them.
  const broken = beat.kind === 'break' ? beat.links?.find(({ kind }) => kind === 'door') : undefined;
  // And where she shifts what is in their way, but for what she has come for above all.
  const shifted = beat.game?.name === 'push' && !isPrize(beat) && !beat.friend ? beat.links?.find(({ kind }) => kind === 'door') : undefined;
  const does = broken && beat.game ? breakDoes(broken.for, (beat.game.laid as LaidRam).shut)
    : link ? doorDoes(link.for)
    : key ? (beat.kind === 'pass' ? passDoes(key.for) : keyDoes(key.for, hadKeys))
    : window ? windowDoes(window.for, plan.windows?.find(({ by }) => by === endsWith(plan, i))?.told)
    : dark ? darkDoes(dark.for)
    : shifted ? shiftDoes(shifted.for)
    : lift ? (plan.doors?.some((door) => door.lock === 'strongroom' && door.opener === 'clock' && door.by === endsWith(plan, i)) ? CLOCK_DOES : liftDoes(lift.for))
    : beat.kind === 'lock' ? PICKS_THE_VAULT
    : beat.kind === 'haul' ? HAULS_IT_OPEN
    // Before what she takes from the mill's chest, for without a word of why nobody knows what the mill is to them.
    : (beat.game?.name === 'sluice' || beat.game?.name === 'hoist') && (beat.game.laid as Pick<LaidSluice, 'isBeforeVault'> | undefined)?.isBeforeVault && !isPrize(beat) ? STOPS_THE_MILL
    : beat.dinner?.rides ? ridesDoes(beat.dinner.for)
    : beat.dinner ? dinnerDoes(who, beat.dinner.for)
    : beat.water ? waterDoes(beat.water.for)
    : draught && !isPrize(beat) && !beat.friend ? draughtDoes(draught.for)
    : beat.kind === 'out' ? 'gets out'
    : beat.friend ? springing(beat.friend.who)
    : beat.comesIn && plan.windows?.some(({ for: need }) => need === endsWith(plan, i)) ? any(AT_THE_WINDOW)
    : beat.comesIn?.name === 'glide' ? any(BY_AIR)
    : beat.comesIn?.name === 'over' ? any(beat.links?.some(({ kind }) => kind === 'rope') ? WITH_A_ROPE : OVER_THE_ROOFS)
    : item && isGreatPrize(item.kind) ? any(FOR_THE_PRIZE).replace('*', thingName(item.kind))
    : beat.game?.watch ? any(beat.game.watch.guards.length > 1 ? PAST_THE_GUARDS : PAST_A_GUARD)
    : item ? any(TAKES[who]).replace('*', `the ${thingName(item.kind)}`)
    : beat.game?.name === 'shot' ? any(WITH_A_SHOT)
    : plan.set && isEmptyScene(beat) && beat.round === plan.set.round && plan.set.pieces.some(({ room }) => room === where.room) ? gathers(plan.set.kind)
    : any(GOES[who]).replace('*', there);
  const joins = joining(plan, i);
  // By the seed and the beat, so that no two on end speak of the crew alike.
  return { joins, who, does, words: spokenOf(said(joins, who, does), plan.seed + i) };
}

/** What Ed has the opening say, in the air, before the fox is on the wall; only where there is a wall to climb. */
export const OPENING_GOAL: Goal = { joins: 'First,', who: 'fox', does: 'scales the wall', words: 'First, I’ll scale the wall.' };
/** Said on the way from the tavern, where it is always night, to a castle that is robbed by day. */
export const NEXT_DAY = 'Tomorrow, then, by daylight.';
/** What Fox says in the air: that it is another day, and what is first, where there is a wall to climb. */
export const inTheAir = (isDay: boolean, hasWall: boolean): string => [...(isDay ? [NEXT_DAY] : []), ...(hasWall ? [OPENING_GOAL.words] : [])].join(' ');
