// The heist on the page, while its switch is on (the cog's *Heist*, or `?heist`): a plan for each castle once it can be
// walked in, the clock from the gate, things picked up by walking up to them, and the one line at a time. Its things
// are drawn by the `heist` feature (live.ts joins the two).
import { putTogether, trainIn } from '../castle/machines/clockTrain';
import { openAgain } from '../machines/live';
import type { OpenCastle } from '../castle/createCastle';
import { isRoom } from '../castle/storeys';
import { buildNavGraph, clearJoins, findPath, pathLength, type NavGraph } from '../guards/navigation';
import { type Player } from '../player/movement';
import type { PrototypeMode } from '../prototypes/mode';
import { playStage } from '../play/stage';
import { kindOf } from './beats';
import { atTheGate, startClock, tick, type Clock } from './clock';
import { beginScene, loseTime, runDown, sceneSeconds, startCountdown, takenOn, warningBetween, type Countdown, sceneStart } from './countdown';
import { createHeistHud } from './hud';
import { heistInPlay, setHeistInPlay, type DoorInPlay, type KeyInPlay, type ThingToTake, type WindowInPlay } from './live';
import type { ShutWay } from '../castle/shutWays';
import { planFromAnswer, startsOf } from './fromAnswer';
import { triedOn, type Tried } from './tried';
import { RIDE_NAME, fallen, laden, RIDER, rideFrom, seekRide, type RideSought } from './ride';
import { beginsAt, placeScenes } from './watches';
import { awayByRope, outByRope, zipLineOf } from './zipLine';
import type { LaidTray } from '../minigames/tray/onPage';
import { evading } from '../minigames/evade/onPage';
import { takeDown } from '../castle/ownLeaves';
import { lineAtClock, lineAtLift, standForHeist, withLift } from './liftLink';
import { roomsWithHoles } from '../castle/mouseholes';
import { resetFloorLevers } from '../castle/floorLevers';
import { DOOR_LINES, KEY_LINES, LINK_KEY, LINK_WINDOW, WINDOW_LINES, withDarkLink, withLinks } from './links';
import { createLevers } from '../machines/levers';
import { throwingLever } from './leverScene';
import { carriersIn, SPEED } from '../castle/machines/lift';
import { aboutOf, heightOf } from '../castle/carriers';
import { asLiftSets, guardOnStairs, meetsGuard } from './stairGuard';
import { goingUp, WAITER_TRY, WAITER_WORDS } from './waiterScene';
import { cooksNow, hatchOf, isDinnerUp } from './dinner';
import { LEVER_LINE } from './dinnerWords';
import { machinesInPlay } from '../machines/live';
import { MOUSE_DOOR_TRY, throughMouseDoor } from './mouseDoor';
import { canTakeOff } from '../minigames/snatch/lay';
import { snatching } from '../minigames/snatch/onPage';
import { bonking } from '../minigames/bonk/onPage';
import { setGuardsInPlay } from '../guards/live';
import type { GuardBody } from '../guards/guards';
import { leastFor, onwardSeconds, seekLockedUp, springSeconds, withBackup, type LockedUp } from './lockedUp';
import { placesToTake, RESCUE, rescuedSeconds, rescueSeconds, seekRescue, shareOf, type CaptureView, type Rescue } from './capture';
import type { BatFlight } from './batFlight';
import { findBatsWayIn, isByRope, startsIn, withWayIn, type BatRope } from './batRope';
import { gliding } from '../minigames/glide/onPage';
import { overRoofs } from '../minigames/roofs/overPage';
import { findOpeningClimb, OPENING_ROUND, startsOver, type OpeningClimb } from './openingClimb';
import type { MinigamePlay } from '../minigames/play';
import { minigameNamed } from '../minigames/minigames';
import { setStanding, type Standing } from '../minigames/standing';
import { HARDNESS, paced, type HardnessChoice } from './hardness';
import { HEIST, planningShare } from './measures';
import { called, clearOf, marksOf, nameRooms, type Mark, type NamedRoom } from './places';
import { bearing, guideOn, sideWords, type Cue, type Guiding, yawAlong } from './guide';
import { chooseCut, CUT_CHOICES, CUT_KINDS, CUT_NAMES, cutFromAddress, HURRIED, wipeFrom, type CutChoice, type CutKind } from './cuts';
import type { CutPhase } from './cutView';
import type { Doing } from '../crew/acts';
import type { CrewName } from './ask';
import { atTheBars, comingOut, isAtDoor, letOut, WHISPERS, type Freed, type Friend } from './friend';
import type { Beat, Plan, PlanRoute, Start } from './plan';
import { crewDeeds, endingHeadline, endingWords, endOf, type HeistEnd, furtherIn, inHandWords, isRoundEnd, leavingBeats, nextRoundThings, offerHeld, offerNext, offerTaken, outAct, outByWords, offerWay, offerWords, roundOf, springerOf, worth } from './rounds';
import type { OfferView } from './hud';
import { begunFrom, isGathered, onwardFrom, shortOf, standsBeside } from './goingOn';
import { gaolerOf } from '../guards/live';
import { createLightSleeper, SLEEPER, SLEEPER_SAYS } from './lightSleeper';
import { createScramble } from './blown';
import { createOfferChoice, type Answer } from './offering';
import type { ToSay } from '../narrator/turns';
import { guided, meanwhile, offered } from './spoken';
import { createSlips, TOO_LOUD } from './slips';
import { backupWords, NOTHING_LOST, RUN, WHY_NOT } from './scenes/wentWrong';
import { gatePlace, routeTo } from './route';
import type { ThingKind } from '../play/carry';
import type { Change } from './scenes/scenes';
import { isAnother, onSheet, progressOf } from './scenes/progress';
import { goalOf } from './scenes/goals';
import { CROWNED, NAMES } from './crewNames';
import { towerOf } from './scenes/bellTower';
import { awayWords, caughtWords, doneWords, homeWords, LATER, OVER_THE_WALL } from './scenes/words';
import type { Blueprint } from '../castle/blueprint';

export interface HeistPlay {
  readonly isOn: boolean;
  /** A castle that can be walked in now. */
  open(castle: OpenCastle): void;
  /** Lets time pass, with the player where they are. While `before` is given, it is what is said, and the clock waits: they are still on their way in. */
  advance(seconds: number, player: Player, before?: string): void;
  /** Where one of the crew starts, inside, or has been left since. */
  spotOf(who: CrewName): Spot | undefined;
  /** The climb that the heist opens with, once it has been looked for: undefined for a castle with none. */
  readonly openingClimb: OpeningClimb | 'looking' | undefined;
  /** One of the crew, whom the player has been so far, has got in, and is here, `late` seconds behind already. Whether the player goes on as them: else the picture cuts to whoever's beat is first. */
  arrive(who: CrewName, at: Player, late?: number): boolean;
  /** The plan from the start, the clock waiting at the gate, every thing back where it was. */
  reset(): void;
  /** For the browser checks: the plan and the clock, and where a beat's way ends, in the drawing's coordinates. */
  readonly plan: Plan | undefined;
  /** The castle's ways, which the plan's own are on. */
  readonly graph: NavGraph | undefined;
  /** Counts the goings at it: one more whenever everything is put back. */
  readonly attempt: number;
  /** Something was heard: the crew keep still until it is quiet again, which costs time. */
  noise(): void;
  /** Something else that home tells, after what each of the crew did. */
  tellAtHome(more: () => readonly string[]): void;
  readonly clock: Clock;
  /** The countdown: seconds left, and the last addition. At zero the plan is blown. */
  readonly countdown: Countdown;
  /** Whether the countdown is running now: only while the player plays, and never once the plan is blown. */
  readonly isCounting: boolean;
  /** Seconds left, for the music, and those that the scene being played was given. */
  readonly left: number;
  readonly given: number;
  /** What each of the castle's rooms is called, once there is a plan. */
  readonly names: ReadonlyMap<string, NamedRoom> | undefined;
  /** What has been taken so far. */
  readonly taken: readonly ThingKind[];
  /** The links' doors (links.ts), and how far each is open, for the checks. */
  readonly doors: readonly DoorInPlay[];
  /** The links' keys (links.ts), and how many hands each has reached, for the checks. */
  readonly keys: readonly KeyInPlay[];
  /** The links' windows (links.ts), and how far each is open, for the checks. */
  readonly windows: readonly WindowInPlay[];
  /** The rooms the links have left dark so far (links.ts), for the checks. */
  readonly dark: ReadonlySet<string>;
  /** The line about a link's key given in place of the way's in the last picture, and who is played, for the checks. */
  readonly keyLine: string | undefined;
  readonly playing: CrewName | undefined;
  /** The room the player is in, if any. */
  readonly room: string | undefined;
  /** The line the player is given now. */
  readonly stage: string | undefined;
  /** What the narrator has to say now, if anything. */
  readonly toSay: ToSay | undefined;
  /** Where the guide has the player, for the checks. */
  readonly guiding: Guiding | undefined;
  /** For the browser checks: whether the castle's own crown is drawn on its stand. */
  readonly isCrownOnStand: boolean | undefined;
  /** Where the player was at the last picture. */
  readonly player: Player | undefined;
  /** For the browser checks: where a player stands to end a beat; where there are keys to fetch first, by them until they are taken; and for a beat in which a link's key comes to somebody, where it is to be had next. */
  endOf(beat: number): { x: number; y: number; z: number } | undefined;
  /** A cut to another of the crew, waiting for the page to copy its picture, or playing: what kind, and to whom. */
  readonly cut: Cut | undefined;
  /** A scene is done and the next is somebody else's: the change to it, for the page to play (scenes/scenes.ts), and until then the clock waits. `extent` is the blueprint's. */
  changeWith(extent: Blueprint['extent']): Change | undefined;
  /** A change waits to be played, or is. */
  readonly isChanging: boolean;
  /** The player becomes the next of the crew, facing the way they are to go; and the change is over. */
  goOn(): void;
  changed(): void;
  /** Once the heist is over, whether the others are still being looked at, one after another. */
  readonly isLastLooking: boolean;
  /** While a cut waits or plays, the controls are let go and the clock waits. */
  readonly isCutting: boolean;
  /** The page has copied the last picture: the player becomes the next of the crew, where they are. */
  beginCut(): void;
  /** The page's word of how far the cut has got. */
  cutPhase(phase: CutPhase): void;
  /** For comparing the transitions: plays one at once, without changing who is played. */
  tryCut(): void;
  /** The crew who are not being played, where each is: waiting at their way in, or where their last beat left them. */
  others(): { who: CrewName; at: Spot; /** What they do besides standing there. */ doing?: Doing }[];
  /** At the bars of somebody who sees the player, by their face: for a light to see them by. */
  readonly atBars: { x: number; y: number; z: number } | undefined;
  /** Something one of the crew has to say now, once: a whisper through the bars. */
  takeLine(): { words: string; who: CrewName } | undefined;
  /** One of the crew in a guard's hands, or lately out of them, in this scene: `heist-capture` on the window tells of each change of its phase. */
  readonly capture: CaptureView | undefined;
  /** For the browser checks: nobody is ever near enough to come up behind a guard, so that whoever is caught goes to a cell. */
  isNobodyNear: boolean;
  /** Guards who have been bonked, and sleep where they fell. */
  readonly asleep: readonly GuardBody[];
  /** Where the guard on the stairs stands whom the beat goes by, if there is one. */
  readonly onLanding: { readonly x: number; readonly y: number; readonly z: number } | undefined;
  /** After a round, the offer to leave or go deeper, while it stands: what it says. */
  readonly offer: string | undefined;
  /** The offer answered on the plan. Whether the change being played goes on: else another is to begin, at once. */
  answer(way: Answer): boolean;
  /** The picture opens on whoever goes on: the first of their way is told from now, though the clock still waits. */
  opens(): void;
  /** The offer's two ways from where it was made, room by room, for the checks: once the guide is on each. */
  readonly offerWays: { out?: Guiding; deeper?: Guiding; outAt: { x: number; y: number; z: number }; deeperAt: { x: number; y: number; z: number } } | undefined;
  /** Leaving, after an offer taken or a plan blown. */
  readonly isLeaving: boolean;
  /** Seconds left of the scramble out of a plan that is blown, while there is one; and whether the castle's bell is struck now. */
  readonly scramble: number | undefined;
  readonly tolls: boolean;
  /** Once it is over, for home: what it came to, what was carried out, and what each of the crew did. */
  readonly story: { ending: string; headline: string; carried: readonly ThingKind[]; deeds: readonly string[]; left: number; /** Whether whoever was locked up here is out. Undefined where nobody was. */ freed?: boolean; /** Nobody got home: it was only thought of, and not tried. */ isBlown?: boolean } | undefined;
  /** Once it is over, for the escapes: which end it was, and how each of the crew got out, from where, with what. */
  readonly end: HeistEnd | undefined;
}

/** A cut, as the page needs it: the kind, whom it cuts to and from, and for a wipe the side the next picture comes from. */
export interface Cut { kind: CutKind; to: CrewName; from: CrewName | undefined; side: 'left' | 'right'; isPlaying: boolean; isTry: boolean }

/** Within this of the end of one of an offer's ways (a gate, a window, the place further in), in grid units, one is at it: 2 m. */
const OUT_REACH = 1;
/** A link's door is opened by coming within this of it, in grid units (1.2 m), and swings open in so many seconds. */
const [DOOR_REACH, DOOR_OPENS] = [0.6, 0.8];
/** How near a link's key, or one of the crew, the player comes to take it or hand it on; and how near to be told to. */
const [KEY_REACH, KEY_TOLD] = [LINK_KEY.reach, 4];
/** Mouse goes in at her own door from so near: 1.7 m. */
const MOUSE_REACH = 0.85;
/** And before the dumb waiter, whose shaft keeps her 0.4 from its middle. */
const WAITER_REACH = 0.7;

/** For the playtests (test/browser/heistPlaytest.ts): `?slack=600` puts that many seconds on the countdown to begin with. */
const SLACK = Number(new URLSearchParams(globalThis.location?.search ?? '').get('slack')) || undefined;

/** Somebody behind bars sees so far, 12 m, and past their own door; and waves for so long, in every so many seconds. */
const [SEES, THROUGH] = [6, 0.7];
/** The crown is spoken of by whoever passes within so much of it, 5 m, before its time. */
const CROWN_SEEN = 2.5;
const WAVES = { for: 1.8, every: 4.6 } as const;

/** What going deeper puts at stake, on its button. */
const OFFER_RISK = new URLSearchParams(globalThis.location?.search ?? '').has('castle') ? 'Out of time, and the castle is not won' : 'Out of time, and the plan is blown';

/** Whoever is next stands this near to the one before, 2 m, or not beside them at all; and where that one steps to then, to the side and ahead. */
const CLOSE_BY = 1;
const BESIDE = [[0.6, 0.15], [-0.6, 0.15], [0.6, 0.5], [-0.6, 0.5], [0.45, -0.1], [-0.45, -0.1]] as const;
const LOOKING = { 'not yet': 'Looking for a place to try it.', 'no place': 'This castle has no place for it. Another is on its way.', nowhere: 'No place for it was found. Try another castle.' } as const;

/** How long a line of theirs is on the screen, in seconds, as the page has it. */
const LINE_SHOWN = 3;

/** How long a beat's place is said done, in seconds. */
const ARRIVED = 2;

/**
 * Tells the page's sounds (#103) of a moment worth one: `heist-cue` on the window, its detail the cue: 'right' for a step
 * done, 'wrong' for a wrong turn, 'arrived' for a beat's place reached.
 */
const cue = (kind: Cue) => globalThis.dispatchEvent?.(new CustomEvent('heist-cue', { detail: kind }));

/**
 * Tells the page's sounds of a cut: `heist-cut` on the window, its detail the kind (wipe, iris or straight), who from and
 * to, and the phase: 'start', 'switch' (the moment the picture changes: the drum's beat for a straight cut) or 'end'.
 */
const cutCue = ({ kind, from, to }: Cut, phase: CutPhase) => globalThis.dispatchEvent?.(new CustomEvent('heist-cut', { detail: { kind, from, to, phase } }));

/** Whoever came to the rescue goes back to where they waited once the player is so far from them, 12 m, and nobody sees them go. */
const OUT_OF_THE_WAY = 6;
/** How lit a guard who sleeps on the floor is: his lantern is by him. */
const SLEEPS_IN = 0.8;

/** Where somebody stands, in the drawing's coordinates, and which way they face. */
export interface Spot { x: number; y: number; z: number; yaw: number }

/** So far from where they start, 0.6 m, the player is on the way, and the clock starts. */
const SET_OUT = 0.3;

/** Each picture gives at least so long, in milliseconds, to looking for the bat's way down, which the plan waits for. */
const SEEKING_SHARE = 9;

/**
 * `mode` is the heist's own switch, which this puts in the cog's panel `panel`, before `before`. `again` puts the player
 * back at the start, as the cog's *Start again* does. `playAs` makes the player one of the crew, at a spot in the drawing's
 * coordinates if there is one; with nobody named, the one they chose for themselves. `minigames` plays the beats that are
 * minigames.
 */
export function createHeistPlay(mode: PrototypeMode, panel: HTMLElement, before: Element | null, again: () => void, playAs: (who?: CrewName, spot?: Spot) => void, hardness: HardnessChoice, minigames: Pick<MinigamePlay, 'begin' | 'stop' | 'hold' | 'isHeld' | 'isPlaying' | 'playing'>, page: HTMLElement = document.body, tried: Tried = triedOn(globalThis.location?.search ?? '')): HeistPlay {
  const label = document.createElement('label');
  label.className = 'tick';
  label.innerHTML = '<input id="heist-switch" type="checkbox" /> Heist';
  panel.insertBefore(label, before);
  const toggle = label.querySelector('input')!;
  toggle.checked = mode.isOn();
  toggle.addEventListener('change', () => {
    toggle.blur();
    mode.set(toggle.checked);
  });
  // Which transitions to see, to compare them: by the moment, or always one; and one to try at once.
  const store = (() => { try { return localStorage; } catch { return undefined; } })();
  let choice: CutChoice = cutFromAddress(globalThis.location?.search ?? '') ?? (CUT_CHOICES.find((one) => one === store?.getItem('castle heist cuts')) ?? 'moment');
  const cuts = document.createElement('label');
  cuts.className = 'heist-cuts';
  cuts.innerHTML = `Cuts <select id="heist-cuts">${CUT_CHOICES.map((one) => `<option value="${one}">${one === 'moment' ? 'by the moment' : CUT_NAMES[one]}</option>`).join('')}</select> <button type="button" id="heist-try-cut">Try a cut</button>`;
  panel.insertBefore(cuts, before);
  const chooser = cuts.querySelector('select')!;
  chooser.value = choice;
  chooser.addEventListener('change', () => {
    choice = chooser.value as CutChoice;
    store?.setItem('castle heist cuts', choice);
    chooser.blur();
  });
  const answering = createOfferChoice(panel, before, store, globalThis.location?.search ?? '');
  cuts.querySelector('button')!.addEventListener('click', (event) => {
    (event.currentTarget as HTMLElement).blur();
    tryCut();
  });

  let castle: OpenCastle | undefined;
  let graph: NavGraph | undefined;
  let attempt = 0;
  let toldToo: () => readonly string[] = () => [];
  let clearing: ((ms: number) => boolean) | undefined;
  /** The search for the climb it opens with, while it goes on, and what it found. */
  let seeking: ReturnType<typeof findOpeningClimb> | undefined;
  /** When the last picture was drawn. */
  let drawnAt = performance.now();
  let openingClimb: OpeningClimb | 'looking' | undefined;
  /** The same for the bat's flight in; what became of it since the heist began. */
  let seekingFlight: ReturnType<typeof findBatsWayIn> | undefined;
  let flight: BatFlight | BatRope | undefined;
  let flown: 'not yet' | 'flying' | 'done' = 'not yet';
  /** Seconds that the way in cost, on the clock from its start. */
  let owed = 0;
  /** The player has come over the top as the one who goes first: the clock starts there. */
  let isOver = false;
  /** The minigames being placed in the plan, once it is told. */
  let placing: ReturnType<typeof placeScenes> | undefined;
  /** Leaving: Dog's ride down on her way out, being looked for. */
  let seekingRide: RideSought | undefined;
  let filmingRide: LaidTray['film'] | undefined;
  /** For `?try=`: whether the heist has gone to the beat with the minigame that is asked for, or its castle has no place for it. */
  let gone: 'not yet' | 'there' | 'no place' | 'nowhere' = 'not yet';
  /** As it was made, and as it is played, by how hard it is to be. */
  let made: Plan | undefined;
  let plan: Plan | undefined;
  let names: ReadonlyMap<string, NamedRoom> | undefined;
  let marks: ReadonlyMap<string, readonly Mark[]> | undefined;
  let clock = startClock();
  let countdown = startCountdown(0);
  /** Whether the countdown ran in the last picture. */
  let isCounting = false;
  let things: ThingToTake[] = [];
  /** The links' doors, and how far each is open. */
  let doors: DoorInPlay[] = [];
  /** The links' keys, and how many hands each has reached. */
  let keys: KeyInPlay[] = [];
  /** The links' windows, and how far each is open. */
  let windows: WindowInPlay[] = [];
  /** The rooms the links have left dark so far: their lamps shot out. */
  const dark = new Set<string>();
  /** The line about a link's key given in place of the way's, in the last picture, if any. */
  let keyLineNow: string | undefined;
  /** What a lever opens is found shut, until whoever is played comes up to it. */
  const levers = createLevers();
  /** The beats in which Mouse has gone up with the dinner. */
  const ridden = new Set<number>();
  let guiding: Guiding | undefined;
  /** The place of the beat just done, said for a moment as the next begins. */
  let arrived: { words: string; left: number } | undefined;
  /** For a castle built round its heist: where each of the crew starts, where each is now, and whose beat it is. */
  let starts: Start[] = [];
  let spots = new Map<CrewName, Spot>();
  let playing: CrewName | undefined;
  let seen: Player | undefined;
  let toSay: ToSay | undefined;
  let here: string | undefined;
  /** The beat whose minigame has begun, and whether it is over. */
  let game: { beat: number; isOver: boolean; /** The guard on the stairs, who is met besides the beat's own. */ isMeeting?: boolean } | undefined;
  /** What the plan's minigames are played with, by their beats, and what of it is shut now. */
  let standing = new Map<number, Standing>();
  let shutNow: readonly ShutWay[] = [];
  /** The beats done whose minigame was never met, or was gone round. */
  const missed = new Set<number>();
  const slips = createSlips();
  /** Whether the crown has been spoken of already, by one who only passed it; and where whoever is next stood until the offer was taken. */
  let hasSeenCrown = false;
  let cameFrom: { who: CrewName; at: Spot } | undefined;
  /** Whoever is asleep at the dungeon's table, where he can be woken; and whether they have been told so. */
  const sleeper = createLightSleeper();
  let isWarned = false;
  const scramble = createScramble();
  let tolls = false;
  /** While a scene past the guards is played: who would come if they were caught there, once that is known. */
  let seekingRescue: Generator<void, void> | undefined;
  let rescue: Rescue | undefined;
  let isNobodyNear = false;
  /** And if nobody can, or whoever comes is too late, how they are locked up and sprung. */
  let locked: LockedUp | undefined;
  /** Somebody has been caught in it: how that goes, where the one who has come for them waited, and the guard who has them. */
  let asleep: readonly GuardBody[] = [];
  /** The beat in which the guard on the stairs has been met, and how long he has gone his rounds; whether he is set out, and whether a lift takes the player up past him. */
  let metOnStairs: number | undefined;
  /** How long he has gone his round for. */
  let stairTime = 0;
  /** Whether he is there now; and whether somebody is being taken up past him. */
  let isOnStairs = false;
  let isLifted = false;
  let taken: { caught: CrewName; rescuer: CrewName; /** His way with them. */ route: PlanRoute; rescue?: Rescue; phase: CaptureView['phase']; home: Spot | undefined; at(): { x: number; y: number; z: number }; /** A cut to the rescuer is under way. */ isComing: boolean } | undefined;
  /** How much further the beat that was broken off is from the jail than from where they were caught. */
  let onward = 0;
  /** The cut waiting or playing; who has been met; after the crown, the others still to be seen, and how long till the next. */
  let cut: Cut | undefined;
  /** The scene done, by its beat, and whether the next of the crew is played already. */
  let changing: { beat: number; player: Player; isOn: boolean; /** Its thing has been seen to be taken already. */ isSeen?: boolean; /** The picture opens on them, and the first of the way is told. */ isOpening?: boolean; /** The offer, made on the plan: then the same one goes on. */ isOffer?: boolean; /** The next is the bat's first, which begins in the sky: a cut takes it there from over the castle. */ isFlown?: boolean; /** Somebody has been caught, and is being locked up: then who, from where, and where whoever springs them begins. */ locks?: { own: LockedUp; from: { x: number; z: number }; begins: Spot; /** Which slip of the heist it is. */ nth: number }; /** The end of the heist: then who is still to be seen getting away, and whether that has been shown. */ end?: { who: CrewName[]; isOver: boolean }; /** The middle of a scene: somebody was caught, and the plan has another line for that. */ bend?: { nth: number; rescue: Rescue } } | undefined;
  /** An offer has just been taken, to go deeper. */
  let hasOffered = false;
  /** How many changes there have been since the start. */
  let changes = 0;
  /** Who is out of the castle, and so is not drawn in it. */
  let away = new Set<CrewName>();
  /** Who is locked up, in which of the dungeon's cells. */
  let prisoners = new Map<CrewName, number>();
  /** The one who has just been let out, until that is seen; what is still to be said; who has seen the player; and for how long there has been waving. */
  let freed: Freed | undefined;
  let lines: { words: string; who: CrewName }[] = [];
  /** For how long the line just said is still on the screen, in seconds: the next waits for it, but for one that cannot wait. */
  let lineLeft = 0;
  const speak = (who: CrewName, words: string, isUrgent = false) => { [lines, lineLeft] = isUrgent ? [[{ who, words }], 0] : [[...lines, { who, words }], lineLeft]; };
  let seenBy = new Set<CrewName>();
  const whispered = new Set<CrewName>();
  let waved = 0;
  /** What opens the friend's cell cannot be played in this castle after all. */
  let isGameShut = false;
  let met = new Set<CrewName>();
  /**
   * After a round, the offer (rounds.ts): its words, and the guide along each way, out and deeper. Then, once taken or
   * blown, leaving: after which round, whether blown, and what was left further in.
   */
  let offer: { words: string; view: Omit<OfferView, 'way'>; out: PlanRoute; outBy: string; deeper: PlanRoute; deeperTo: string; byOut?: Guiding; byDeeper?: Guiding } | undefined;
  let leaving: { round: number; rounds: number; isBlown: boolean; left: ThingKind[]; blownOn?: number } | undefined;
  const hud = createHeistHud(page, () => names, () => {
    again();
    reset();
  });

  /** Nobody is locked up, or has lately been. A castle's cells go by number, and the next castle may have fewer. */
  function emptyCells() {
    [prisoners, freed, lines, lineLeft, seenBy, waved] = [new Map(), undefined, [], 0, new Set(), 0];
    whispered.clear();
    isGameShut = false;
  }

  function reset(isAgain = true) {
    attempt++;
    if ((game && !game.isOver) || flown === 'flying') minigames.stop();
    flown = 'not yet';
    [game, owed, isOver] = [undefined, 0, false];
    missed.clear();
    slips.clear();
    [hasSeenCrown, cameFrom, isWarned] = [false, undefined, false];
    sleeper.reset();
    scramble.stop();
    tolls = false;
    forgetCapture();
    [seekingRide, filmingRide] = [undefined, undefined];
    clock = startClock();
    [countdown, isCounting] = [startCountdown(SLACK ?? HARDNESS[hardness.now].inHand), false];
    plan = made && paced(made, HARDNESS[hardness.now].times);
    guiding = undefined;
    arrived = undefined;
    [cut, changing, offer, leaving, away, hasOffered, changes] = [undefined, undefined, undefined, undefined, new Set(), false, 0];
    castle?.dungeon?.reset();
    castle?.snuffed.clear();
    if (castle) {
      openAgain(castle.dressed);
      const train = trainIn(castle.dressed.machines);
      if (train) putTogether(train);
      if (plan) standForHeist(plan, castle.dressed);
    }
    castle?.ropes.clear();
    emptyCells();
    [metOnStairs, stairTime] = [undefined, 0];
    if (castle?.dungeon) for (const { friend } of plan?.beats ?? []) if (friend) prisoners.set(friend.who, friend.cell);
    things = (plan?.beats ?? []).flatMap(({ item }) => (item ? [{ kind: item.kind, at: item.at, turn: item.turn, isTaken: false }] : []));
    // The links' doors: shut and barred again, and solid (the castle's shut ways) until they are wholly open.
    for (const { door } of doors) castle?.shut.delete(door);
    doors = (plan?.doors ?? []).map((door) => ({ door, share: 0 }));
    for (const { door } of doors) castle?.shut.add(door);
    keys = (plan?.keys ?? []).map((key) => ({ key, handed: 0 }));
    windows = (plan?.windows ?? []).map((window) => ({ window, share: 0 }));
    dark.clear();
    levers.reset();
    ridden.clear();
    castle?.greatDoors.again();
    resetFloorLevers();
    // Those of the castle's own are drawn as they move, and not twice.
    takeDown('heist', castle?.dressed, doors.flatMap(({ door: { leaves = [] } }) => leaves.map(({ piece }) => piece)));
    showInPlay();
    standThings();
    toTheStart(isAgain);
  }

  /** Everybody at their way in, and the player as the first of them; or where they have got to, if they are already. */
  function toTheStart(isAgain = true) {
    spots = new Map(starts.map(({ who, at, yaw }) => [who, { ...at, yaw }]));
    for (const [who, cell] of prisoners) spots.set(who, atTheBars(castle!.dungeon!, cell, castle!.level));
    const first = plan?.beats[0]?.who ?? starts[0]?.who;
    if (!isAgain && first === playing) return;
    playing = first;
    met = new Set(playing ? [playing] : []);
    if (playing) playAs(playing, spots.get(playing));
  }

  /**
   * A cut to `to`, once the player stands (never in the air, on a rope or on a wall): its kind by the moment, or as asked.
   * The page then copies the picture and begins it.
   */
  function cutTo(to: CrewName, player: Player, kind?: CutKind) {
    if (!player.standing || !plan) return;
    const at = spots.get(to);
    const beat = plan.beats[clock.beat];
    // The side the next of the crew sets off to, by the first steps of their way as they face.
    const step = beat && beat.who === to && graph ? beat.route.path[Math.min(3, beat.route.path.length - 1)] : undefined;
    const side = at && step !== undefined && graph ? wipeFrom(bearing({ x: at.x, y: -at.z }, at.yaw, { x: graph.x[step], y: graph.y[step] })) : 'right';
    // Leaving, the cuts are quick.
    const chosen = choice !== 'moment' ? choice : kind ?? (leaving ? 'straight' : chooseCut({ to, isFirstMeeting: !met.has(to), left: countdown.left, isSudden: plan.beats[clock.beat - 1]?.kind === 'pick up' }));
    cut = { kind: chosen, to, from: playing, side, isPlaying: false, isTry: false };
  }

  /** Whoever was locked up here, once they are out. */
  const sprung = (): CrewName | undefined => (plan?.friend && castle?.dungeon && !prisoners.has(plan.friend) ? plan.friend : undefined);

  /** Those behind bars who see the player come: they wave, and the first time, whisper. */
  function lookOut(player: Player, seconds: number) {
    waved += seconds;
    for (const [who] of prisoners) {
      const at = spots.get(who);
      if (!at) continue;
      const [dx, dy, dz] = [player.x - at.x, player.y - at.y, player.z - at.z];
      const far = Math.hypot(dx, dz);
      if (Math.abs(dy) > 1.5 || far > SEES || far < 0.01) { seenBy.delete(who); continue; }
      // Between the bars, over the door's own solid.
      const [ux, uz] = [dx / far, dz / far];
      const past = Math.min(far, THROUGH);
      const isHidden = far > past && castle!.level.cast?.(at.x + ux * past, at.y + 0.6, at.z + uz * past, ux, 0, uz, far - past) !== undefined;
      if (isHidden) { seenBy.delete(who); continue; }
      if (!seenBy.has(who)) waved = 0;
      seenBy.add(who);
      if (!whispered.has(who)) speak(who, WHISPERS[who]);
      whispered.add(who);
    }
  }

  /** The crown, passed before its time: it is for last, and whoever passes it says so, once. */
  function passTheCrown({ x, y, z }: Player) {
    if (hasSeenCrown || leaving || !playing || !castle || plan?.beats.slice(0, clock.beat + 1).some(({ item }) => item?.kind === 'Crown')) return;
    const crown = things.find(({ kind, isTaken }) => kind === 'Crown' && !isTaken);
    if (!crown || Math.abs(crown.at.y - y) > 1.5) return;
    const [dx, dy, dz] = [crown.at.x - x, crown.at.y + 0.1 - (y + 0.7), crown.at.z - z];
    const far = Math.hypot(dx, dy, dz);
    // What it stands on may be in the way of its foot, but no wall.
    if (far > CROWN_SEEN || castle.level.cast?.(x, y + 0.7, z, dx / far, dy / far, dz / far, far - 0.3) !== undefined) return;
    hasSeenCrown = true;
    speak(playing, LATER);
  }

  /** By the gaoler's table: whoever runs there rouses him, and whoever he sees then is had up, for so many seconds. */
  function pastTheGaoler(player: Player, room: string | undefined, seconds: number) {
    const dungeon = castle?.dungeon;
    const gaoler = castle && gaolerOf(castle.dressed);
    if (!dungeon || !gaoler?.canWake || !playing || !castle) return;
    if (!isWarned && room === dungeon.room) {
      isWarned = true;
      speak(playing, SLEEPER_SAYS.near);
    }
    const { x, y, z } = gaoler.body;
    const isClear = () => {
      const [dx, dy, dz] = [player.x - x, player.y + (player.crouching ? 0.3 : 0.55) - (y + 0.65), player.z - z];
      const far = Math.hypot(dx, dy, dz);
      return castle!.level.cast?.(x, y + 0.65, z, dx / far, dy / far, dz / far, far - 0.1) === undefined;
    };
    const tells = sleeper.tick(seconds, gaoler, player, isClear);
    if (!tells) return;
    speak(playing, SLEEPER_SAYS[tells], true);
    if (tells !== 'sees') return;
    clock = { ...clock, elapsed: clock.elapsed + SLEEPER.costs };
    // Once the plan is blown there is no countdown to take it off.
    if (!leaving?.isBlown) countdown = loseTime(countdown, SLEEPER.costs);
  }

  /** Whether a beat's minigame is still to be met: not once it is over, nor once they are in its room by some other way, but for one that begins at a place in it. */
  const isGameToCome = ({ game: own }: Beat, room: string | undefined) => own !== undefined && game?.beat !== clock.beat && (own.from !== undefined || room !== own.room);

  /** With the keys in hand, or for Mouse in the jail with no need of them, where the door is that is left to find, as the player stands: there may be other cells. */
  function doorFrom({ friend }: Beat, { x, z, yaw }: Player): string | undefined {
    const dungeon = castle?.dungeon;
    if (!friend || !dungeon || !(isPlayed(friend) && friend.by === 'lock' ? here === dungeon.room : dungeon.keys.isTaken)) return undefined;
    const { door } = dungeon.cells[friend.cell];
    return sideWords(bearing({ x, y: -z }, yaw, { x: door.x, y: -door.z }));
  }

  /** Whether a cell is opened by a minigame; if that cannot be played where it is, the keys do. */
  const isPlayed = ({ by }: Friend) => by !== 'keys' && !isGameShut;

  /** Whether somebody is at the lock of the friend's cell now. */
  const isPicking = () => game !== undefined && !game.isOver && plan?.beats[game.beat]?.friend?.by === 'lock';

  /** Whether the player is where that begins: Mouse at the door, and Bat in the jail with the ring in the air before him. */
  function isToBegin(friend: Friend, player: Player): boolean {
    if (friend.by === 'lock') return isAtDoor(castle!.dungeon!, friend, player);
    if (here !== castle!.dungeon!.room) return false;
    return canTakeOff(friend.ring!, castle!.level, player) || isAtDoor(castle!.dungeon!, friend, player);
  }

  /** Mouse at the lock of whoever is locked up, or Bat on the wing for the keys: at its end the door stands open. */
  function beginOpening({ who, cell, by, game: asked, ring }: Friend): void {
    const own: { beat: number; isOver: boolean } = { beat: clock.beat, isOver: false };
    game = own;
    const { dungeon } = castle!;
    const isBegun = minigames.begin(by === 'lock' ? 'fit' : () => snatching(ring!, dungeon!, NAMES[who]), asked!.round, asked!.seed, ({ seconds, noises }) => {
      own.isOver = true;
      clock = { ...clock, elapsed: clock.elapsed + seconds + noises * HEIST.hush };
      countdown = runDown(countdown, noises * HEIST.hush);
      guiding = undefined;
    }, dungeon!.cells[cell].room);
    if (isBegun) hud.hide();
    else [own.isOver, isGameShut] = [true, true];
  }

  /** Holding on to the bars, until the door begins to go; and to whoever they see, waving through them. */
  function behindBars(who: CrewName): Doing {
    if (castle!.dungeon!.cells[prisoners.get(who)!].door.share > 0) return { feels: 'delighted' };
    if (!seenBy.has(who)) return { play: 'behind bars' };
    return { feels: 'delighted', play: waved % WAVES.every < WAVES.for ? 'waves through' : 'behind bars' };
  }

  /** The things picked up so far. */
  const held = (): ThingKind[] => things.filter(({ isTaken, isLost }) => isTaken && !isLost).map(({ kind }) => kind);

  /** The best of what one of the crew has taken. */
  function loadOf(who: CrewName): ThingToTake | undefined {
    const own = (plan?.beats ?? []).flatMap((beat) => (beat.who === who && beat.item ? things.filter((one) => one.isTaken && !one.isLost && one.at === beat.item!.at) : []));
    return own.sort((a, b) => worth([b.kind]) - worth([a.kind]))[0];
  }

  /** The place of the graph nearest the player, in their room. */
  function placeOf(player: { x: number; y: number; z: number }, room?: string): number | undefined {
    if (!graph) return undefined;
    const floor = Math.floor(player.y / 2 + 0.2) + 1;
    let best: number | undefined;
    for (let id = 0; id < graph.x.length; id++) {
      if (graph.kind[id] !== 'cell' || graph.floor[id] !== floor || !graph.next[id].length || (room !== undefined && graph.room[id] !== room)) continue;
      if (best === undefined || Math.hypot(graph.x[id] - player.x, graph.y[id] + player.z) < Math.hypot(graph.x[best] - player.x, graph.y[best] + player.z)) best = id;
    }
    return best;
  }

  /**
   * After the last beat of a round, `done`: the offer to the crew as a whole, made by the one played, by walking (Ed): their
   * way out, or the way towards the next round's first place. Undefined if either cannot be walked.
   */
  function offerAfter(done: number, player: Player): typeof offer {
    if (!plan || !graph || !playing) return undefined;
    const round = roundOf(plan.beats[done]);
    // Whoever was sprung goes out with the one who let them out.
    const own = playing === plan.friend ? springerOf(plan) : playing;
    const way = (plan.waysOut ?? []).filter((one) => one.who === own && one.round <= round).at(-1);
    const from = placeOf(player, here) ?? placeOf(player);
    const next = plan.beats[done + 1];
    const deeper = from !== undefined && next ? routeTo(graph, from, [next.route.path.at(-1)!]) : undefined;
    const out = from !== undefined && way ? routeTo(graph, from, [way.route.path.at(-1)!]) : undefined;
    if (!out || !deeper) return undefined;
    // Each way named by where it goes, for the two may start through the same door.
    const outBy = outByWords(way!);
    const place = names?.get(next.where.room);
    const [now, further, inHand] = [held(), nextRoundThings(plan, done), takenOn(countdown.left, keptNow())];
    const view = { held: offerHeld(now, sprung()), next: offerNext(further), time: inHandWords(inHand) };
    return { words: offerWords(now, further, inHand, sprung()), view, out, outBy, deeper, deeperTo: place ? called(place) : 'the next room' };
  }

  /** The place of the graph each of the crew stands nearest: the one played as they are, the rest where they were left. */
  function whereEach(): Map<CrewName, number> {
    const each = new Map<CrewName, number>();
    for (const [who, at] of spots) {
      const place = who === playing ? seen && placeOf(seen) : placeOf(at);
      if (place !== undefined) each.set(who, place);
    }
    if (playing && seen && !each.has(playing)) { const place = placeOf(seen); if (place !== undefined) each.set(playing, place); }
    return each;
  }

  /** Leaving: the beats from here are each of the crew getting out, after this round; blown, as a scramble. `end` is where the way out ends of the one played, if they are out by it already. */
  function leave(isBlown: boolean, end?: number) {
    if (!plan || !graph || !names) return;
    // Getting out, nobody is kept behind a door that was never opened: the crew unbar what is in their way.
    castle?.greatDoors.open();
    for (const one of doors) {
      one.share = 1;
      castle?.shut.delete(one.door);
    }
    for (const one of windows) one.share = 1;
    // Taken, the clock has moved on to the next round's first beat; blown, it is on the beat that was being played.
    const done = isBlown ? Math.min(clock.beat, plan.beats.length - 1) : Math.max(0, clock.beat - 1);
    const round = roundOf(plan.beats[done]);
    // Whoever came to the rescue leaves from there.
    if (taken) taken.home = undefined;
    leaving = { round, rounds: new Set(plan.beats.map(roundOf)).size, isBlown, left: furtherIn(plan, clock.beat - 1).filter((kind) => !held().includes(kind)) };
    // Whoever has yet to be played with what stands in a way is not to be, and the ways out may go by it.
    for (const own of standing.values()) own.open();
    const from = whereEach();
    if (playing && end !== undefined) from.set(playing, end);
    const guide = { graph, storeys: castle!.dressed.storeys, names, marks };
    const ways = leavingBeats(plan, round, playing, guide, plan.beats[done]?.hour ?? HEIST.firstHour, from);
    // After a hit with the long shot, down its rope, one after another; blown, or after a miss, the way there was before.
    const zip = isBlown ? undefined : zipLineOf(plan, castle!.ropes);
    const all = zip ? outByRope(ways, zip, guide, from, plan.seed) : ways;
    // Blown, whoever is played runs for it, and the rest are seen to get away after them.
    const outs = isBlown ? all.filter(({ who }) => who === playing) : all;
    if (isBlown) scramble.begin();
    // Blown part way through a beat, that beat is over, as long as it took: what came before still counts against the plan.
    if (isBlown && clock.elapsed > 0 && clock.beat < plan.beats.length) leaving.blownOn = clock.beat;
    if (isBlown && clock.elapsed > 0 && clock.beat < plan.beats.length) clock = { ...clock, beat: clock.beat + 1, took: [...clock.took, clock.elapsed], elapsed: 0 };
    plan = { ...plan, beats: [...plan.beats.slice(0, clock.beat), ...outs] };
    seekingRide = seekRide(plan, graph, castle!.level, clock.beat);
    // Everyone still at their way out (blown before anyone has gone far) is out at once.
    if (!outs.length) clock = { ...clock, state: 'done' };
    else if (isBlown) clock = { ...clock, state: 'running', elapsed: 0 };
    [offer, guiding] = [undefined, undefined];
  }

  /** Deeper it is: the offer is over, and whoever is next begins where it was taken. */
  function goDeeper() {
    [offer, guiding] = [undefined, undefined];
    hasOffered = playing !== undefined && plan?.beats[clock.beat]?.who !== playing;
  }

  /**
   * Whoever is next begins where their way does by the plan: where the last round ended, or further on, where it comes to
   * somewhere new, so that nobody walks the same way again. An offer answered by walking may have been taken elsewhere.
   */
  function gather(beat: number, at: Player) {
    if (!plan || !graph || leaving) return;
    let next = plan.beats[beat];
    const { who } = next;
    const own = spots.get(who);
    if (!own) return;
    if (isGathered(plan, beat) && next.route.path[0] === plan.beats[beat - 1].route.path.at(-1)) {
      const from = placeOf(at, here) ?? placeOf(at);
      if (from !== undefined) next = begunFrom(graph, next, from, HARDNESS[hardness.now].times);
      plan = { ...plan, beats: plan.beats.map((one, i) => (i === beat ? next : one)) };
    }
    const [first] = next.route.path;
    // Not if that is where they are already, or a step or two from it, by what they took.
    const left = plan.beats.slice(0, beat).filter((one) => one.who === who).at(-1)?.route.path.at(-1);
    if (who === playing || first === left || Math.hypot(graph.x[first] - own.x, graph.y[first] + own.z) < HEIST.reach * 2) return;
    const place = standsBeside(graph, next.route, at);
    cameFrom = { who, at: own };
    spots.set(who, { x: graph.x[place], y: Number.isNaN(graph.height[place]) ? at.y : graph.height[place], z: -graph.y[place], yaw: own.yaw });
  }

  /** The end of the heist, after a beat: each who is still inside is seen to get away. */
  function getAway(beat: number, player: Player) {
    // They are seen on the road from the gate.
    castle?.greatDoors.open(true);
    if (!playing) return;
    const others = [...spots.keys()].filter((who) => who !== playing && !away.has(who) && !prisoners.has(who));
    changing = { beat, player, isOn: false, end: { who: leaving ? [playing, ...others] : [...others, playing], isOver: false } };
    arrived = undefined;
  }

  /** Where a blown plan ran out of time, for whoever makes the next. */
  function ranOut(): string {
    const place = leaving?.blownOn === undefined ? undefined : names?.get(plan!.beats[leaving.blownOn].where.room);
    return place ? `That one ran out of time round about ${called(place)}.` : 'That one ran out of time on the way out.';
  }

  /** At the end, what was got away with and what was left. */
  function ending(): string | undefined {
    if (!plan || clock.state !== 'done') return undefined;
    const rounds = leaving?.rounds ?? new Set(plan.beats.map(roundOf)).size;
    return endingWords(held(), leaving?.left ?? [], leaving?.isBlown ?? false, leaving?.round ?? rounds, rounds, sprung());
  }

  /**
   * The countdown, in a picture of play: a scene just begun adds its time, then the time passes. At zero the plan is blown,
   * and the scramble out begins; leaving already, the leaving becomes the scramble. Once blown, it stops.
   */
  function count(seconds: number) {
    if (!plan || clock.state !== 'running' || leaving?.isBlown) return;
    comeUp();
    const before = countdown.scenes.length;
    countdown = beginScene(countdown, plan, clock.beat, keptNow());
    // For the music: the moment of each addition, and what is left then.
    if (countdown.scenes.length > before) globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { added: countdown.added!.seconds, left: countdown.left } }));
    const was = countdown.left;
    countdown = runDown(countdown, seconds);
    isCounting = true;
    // The warnings, for the music and the sounds: half a minute left, and ten seconds.
    const warning = warningBetween(was, countdown.left);
    if (warning) globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { warning, left: countdown.left } }));
    if (countdown.left > 0) return;
    // Dog's ride down is her run for it, and goes on.
    if (game && !game.isOver && !isRiding()) {
      minigames.stop();
      game = undefined;
    }
    // Whoever a guard has gets loose in the uproar.
    if (taken?.phase === 'locked up') {
      prisoners.delete(taken.caught);
      for (const { friend } of plan.beats) if (friend?.who === taken.caught) castle?.dungeon?.cells[friend.cell].door.open(1);
    }
    if (taken?.phase === 'led off' || taken?.phase === 'locked up') setPhase(taken, 'got loose');
    // Of those who are getting out already, too, only this one runs for it.
    if (leaving) {
      leaving.isBlown = true;
      plan = { ...plan, beats: plan.beats.slice(0, clock.beat + 1) };
      scramble.begin();
    }
    else leave(true);
  }

  /** The most that is taken on from scene to scene; for a playtest that was given more to begin with, all of it. */
  const keptNow = () => (SLACK ? Infinity : HARDNESS[hardness.now].kept);

  /** The countdown on the screen: while the clock runs, but not at the offer, which says it itself, nor once it is out. */
  function showCountdown() {
    const isShown = clock.state === 'running' && !offer && !leaving?.isBlown;
    hud.countdown(isShown ? { left: countdown.left, added: countdown.added, lost: countdown.lost, isFirst: countdown.scenes.length === 1 } : undefined);
  }

  /** Tells the castle all of the heist's that it draws. There is one place for it, for what is left out is not drawn. */
  function showInPlay() {
    if (castle && plan) setHeistInPlay({ dressed: castle.dressed, things, signs: plan.signs ?? [], doors, keys, windows });
  }

  /**
   * A link's door opens for whoever comes up to it from the side it is barred on: the bar lifted off, and the door
   * swung open over a moment, and open from then on. From the other side it stays shut.
   */
  function openDoors(player: Player, seconds: number) {
    for (const one of doors) {
      const { at: [x, y, z], out } = one.door;
      if (one.share > 0) continue;
      const [dx, dy] = [player.x - x, -player.z - y];
      // A locked one opens from either side, but only for whoever has its key, and in their own scene.
      const key = one.door.lock === 'key' ? keyOf(one) : undefined;
      const isOnItsSide = key ? key.handed === key.key.hands.length && key.key.hands.at(-1)!.who === playing : one.door.lock !== 'key' && dx * out[0] + dy * out[1] > 0;
      if (isOnItsSide && Math.hypot(dx, dy) <= DOOR_REACH && Math.abs(player.y - z) < 1.2) {
        one.share = Math.min(1, seconds / DOOR_OPENS);
        // A slow picture may open it wholly at once.
        if (one.share === 1) castle?.shut.delete(one.door);
        cue('right');
      }
    }
  }

  /** Mouse, come up to a door with a mouse door in it, from the side that it is not barred on: in she goes, and has the bar off. */
  function goIn(player: Player): boolean {
    const one = doors.find(({ door: { isMouses, by, at: [x, y, z], out }, share }) => isMouses && by === clock.beat && share === 0
      && Math.hypot(player.x - x, -player.z - y) <= MOUSE_REACH && (player.x - x) * out[0] + (-player.z - y) * out[1] < 0 && Math.abs(player.y - z) < 1.2);
    if (!one || !castle) return false;
    const own = { beat: clock.beat, isOver: false };
    game = own;
    const { level } = castle;
    const isBegun = minigames.begin(() => throughMouseDoor(one, level, player, plan!.beats[one.door.for].who as CrewName), 1, plan!.seed, ({ seconds }) => {
      own.isOver = true;
      clock = { ...clock, elapsed: clock.elapsed + seconds };
      guiding = undefined;
    });
    if (isBegun) hud.hide();
    else own.isOver = true;
    return isBegun;
  }

  /** Whether Mouse is in the kitchen with all that she came for, and the dinner going: up with it she goes, before the beat is over. */
  function isToGoUp(): boolean {
    const beat = plan?.beats[clock.beat];
    if (!castle || !beat?.dinner?.rides || playing !== 'mouse' || leaving || clock.state !== 'running' || ridden.has(clock.beat) || here !== beat.where.room) return false;
    const thing = beat.item && things.find(({ at }) => at === beat.item!.at);
    return (!thing || thing.isTaken) && isDinnerUp(machinesInPlay(castle.dressed));
  }
  /** Come up to the waiter then, she gets in. */
  function goUp(player: Player): boolean {
    if (!isToGoUp() || !castle) return false;
    const hatch = hatchOf(castle.dressed);
    const run = hatch && machinesInPlay(castle.dressed).find(({ machine }) => machine === hatch.machine);
    if (!hatch || !run) { ridden.add(clock.beat); return false; }
    if (Math.hypot(hatch.part.at.x - player.x, hatch.part.at.z - player.z) > WAITER_REACH) return false;
    ridden.add(clock.beat);
    const { level } = castle;
    const before = game;
    game = { beat: -1, isOver: false };
    const isBegun = minigames.begin(() => goingUp(hatch, run, level, player, plan!.seed), 1, plan!.seed, ({ seconds }) => {
      game = before;
      clock = { ...clock, elapsed: clock.elapsed + seconds };
      guiding = undefined;
    });
    if (isBegun) hud.hide();
    else game = before;
    return isBegun;
  }

  /** The links' doors that are still barred, by their places on the graph. */
  function barredNow(): Map<number, DoorInPlay> {
    const own = graph;
    return new Map(!own ? [] : doors.filter(({ share }) => share === 0).flatMap((one) => {
      const [x, y, z] = one.door.at;
      const id = own.kind.findIndex((kind, k) => kind === 'way' && own.floor[k] === Math.round(z / 2) + 1 && Math.hypot(own.x[k] - x, own.y[k] - y) < 0.01);
      return id < 0 ? [] : [[id, one] as const];
    }));
  }

  /** Whoever is played, come up to a machine's lever that is still to be thrown: up they jump, and hang on it till it goes over. */
  function throwLever(player: Player): boolean {
    const found = castle && levers.come(machinesInPlay(castle.dressed), player, cooksNow(plan!, clock) !== undefined);
    if (!castle || !found) return false;
    cue('right');
    const { level } = castle;
    // It is on their way, and no game of the beat's: that is still to come, or is over, as it was before.
    const before = game;
    const own = { beat: -1, isOver: false };
    game = own;
    const isBegun = minigames.begin(() => throwingLever(found, level, player), 1, plan!.seed, ({ seconds }) => {
      game = before;
      clock = { ...clock, elapsed: clock.elapsed + seconds };
      guiding = undefined;
    });
    if (isBegun) hud.hide();
    else {
      game = before;
      found.throws();
    }
    return isBegun;
  }

  /**
   * Once the beat with a link's shot is done, its room's lamps are out, and stay out till the castle begins anew: put out
   * where the castle keeps which of its candles are (snuffed.ts), as Bat's swoop puts them, so that the flames, the light on
   * the stone and the guards' eyes all know.
   */
  function darken() {
    if (!plan || !castle) return;
    for (const { room, by } of plan.darks ?? []) {
      if (clock.beat <= by || dark.has(room)) continue;
      dark.add(room);
      castle.snuffed.putRoom(room);
    }
  }

  /** The key of a locked door. */
  const keyOf = (one: DoorInPlay) => keys.find(({ key }) => plan?.doors?.[key.door] === one.door);

  /**
   * A link's key is taken by walking up to its nail, and handed on as two of its hands meet: in the scene it comes to the
   * next of them, whichever of the two is played walks up to the other, where they were left.
   */
  function handKeys(player: Player) {
    const near = (at: { x: number; y: number; z: number } | undefined, high = at?.y ?? 0) => at !== undefined && Math.hypot(at.x - player.x, at.z - player.z) <= KEY_REACH && Math.abs(high - player.y) < 1.2;
    for (const one of keys) {
      const { hands, at } = one.key;
      const next = hands[one.handed];
      if (!next || clock.beat < next.beat) continue;
      if (one.handed === 0 ? playing === next.who && near(at, at.y - LINK_KEY.high) : (playing === hands[one.handed - 1].who && near(spots.get(next.who))) || (playing === next.who && near(spots.get(hands[one.handed - 1].who)))) {
        one.handed++;
        cue('right');
      }
    }
  }

  /** What is done with a link's key, given in place of the way's own line while it is near: "We take the key.", "So the key goes to Dog.", "We unlock the door." */
  function keyLine(player: Player, room: string | undefined): string | undefined {
    const isNear = (at: { x: number; z: number } | undefined) => at !== undefined && Math.hypot(at.x - player.x, at.z - player.z) <= KEY_TOLD;
    for (const one of keys) {
      const { hands } = one.key;
      const next = hands[one.handed];
      if (!next) {
        const door = plan?.doors?.[one.key.door];
        const isShut = doors.some((own) => own.door === door && own.share === 0);
        if (door && isShut && playing === hands.at(-1)!.who && clock.beat === door.for && isNear({ x: door.at[0], z: -door.at[1] })) return KEY_LINES.open;
        continue;
      }
      if (clock.beat !== next.beat && !(one.handed === 0 && clock.beat >= next.beat)) continue;
      // In its room: not through its wall from the next.
      if (one.handed === 0 && playing === next.who && room === one.key.room) return KEY_LINES.near;
      if (one.handed > 0 && playing === next.who && isNear(spots.get(hands[one.handed - 1].who))) return KEY_LINES.near;
      if (one.handed > 0 && playing === hands[one.handed - 1].who && isNear(spots.get(next.who))) return KEY_LINES.give(next.who);
    }
    return undefined;
  }

  /** A door once begun swings on open in every picture, through a change too, for the scene often ends as it is opened. */
  function swingDoors(seconds: number) {
    for (const one of doors) {
      if (one.share <= 0 || one.share >= 1 || one.isHeld) continue;
      one.share = Math.min(1, one.share + seconds / DOOR_OPENS);
      if (one.share === 1) castle?.shut.delete(one.door);
    }
    for (const one of windows) if (one.share > 0 && one.share < 1) one.share = Math.min(1, one.share + seconds / DOOR_OPENS);
  }

  /** A link's window opens for whoever it was planned for, come up to it from inside in their own scene: its shutters swing back. */
  function openWindows(player: Player, seconds: number) {
    for (const one of windows) {
      const { inside, by } = one.window;
      if (one.share > 0 || clock.beat !== by || playing !== plan?.beats[by].who) continue;
      if (Math.hypot(player.x - inside.x, player.z - inside.z) <= LINK_WINDOW.reach && Math.abs(player.y - inside.y) < 1.2) {
        one.share = Math.min(1, seconds / DOOR_OPENS);
        cue('right');
      }
    }
  }

  function tryCut() {
    if (!playing || cut || !mode.isOn()) return;
    cut = { kind: choice === 'moment' ? CUT_KINDS[Math.floor(Math.random() * CUT_KINDS.length)] : choice, to: playing, from: playing, side: 'right', isPlaying: false, isTry: true };
  }

  /** Whether the player has gone from where the one they play started. */
  function hasSetOut({ x, z }: Player): boolean {
    const from = playing && spots.get(playing);
    return from !== undefined && Math.hypot(x - from.x, z - from.z) > SET_OUT;
  }

  /** Whoever another goes on from beside: a step to that one's side and turned to them, so as not to stand between them and the camera. */
  function stepAside(from: Spot, next: Spot): Spot {
    const { level } = castle!;
    const [ax, az] = [-Math.sin(next.yaw), -Math.cos(next.yaw)];
    for (const [side, ahead] of BESIDE) {
      const [x, z] = [next.x - az * side + ax * ahead, next.z + ax * side + az * ahead];
      const y = level.surfaceBelow(x, z, from.y + 0.2, from.y - 0.2);
      const far = Math.hypot(x - next.x, z - next.z);
      const isOpen = level.cast?.(next.x, next.y + 0.4, next.z, (x - next.x) / far, 0, (z - next.z) / far, far + 0.15) === undefined;
      if (y !== undefined && isOpen && !level.nearest(x, z, y + 0.2, y + 0.7, 0.16)) return { x, y, z, yaw: Math.atan2(x - next.x, z - next.z) };
    }
    return from;
  }

  /** The next beat is somebody else's: the one before stays where they are, and the player goes on as the other. */
  function goOnAs(who: CrewName, { x, y, z, yaw }: Player) {
    if (playing) spots.set(playing, { x, y, z, yaw });
    playing = who;
    playAs(who, spots.get(who));
  }

  /** The way one of the crew is to go from where they are, as a yaw: along the first few steps of a beat's way. */
  function wayFrom(who: CrewName, beat: number): number {
    const at = spots.get(who);
    const path = plan?.beats[beat]?.route.path;
    if (!at || !path || !graph) return at?.yaw ?? 0;
    const step = path.find((id) => Math.hypot(graph!.x[id] - at.x, graph!.y[id] + at.z) > 0.6) ?? path.at(-1)!;
    return Math.atan2(at.x - graph.x[step], at.z + graph.y[step]);
  }

  /** The one who is played goes on, under the plan, turned to the way they are to go. */
  function faceTheWay(): true {
    if (!playing || !seen) return true;
    const { x, y, z, yaw } = seen;
    spots.set(playing, { x, y, z, yaw });
    playAs(playing, { x, y, z, yaw: wayFrom(playing, clock.beat) });
    return true;
  }

  /** Minigames are placed while the heist goes on, for it takes a phone a while; a beat already begun is left as it is. */
  function placeMore(share: number) {
    if (!placing || !plan) return;
    const until = performance.now() + share;
    let now = placing.next();
    while (!now.done && performance.now() < until) now = placing.next();
    if (!now.done) return;
    placing = undefined;
    // With its shots placed, a room whose lamps one shoots out for another to cross (links.ts).
    made = graph && castle ? withDarkLink(now.value, graph, castle.dressed.lamps) : now.value;
    const { beats } = paced(made, HARDNESS[hardness.now].times);
    const isBegun = (i: number) => clock.state !== 'waiting' && i <= clock.beat;
    const darks = made.darks?.filter(({ by }) => !isBegun(by));
    const [scene] = countdown.scenes.slice(-1);
    const given = scene === undefined ? 0 : sceneSeconds(plan, scene);
    // Leaving, the beats still to come are the ways out, which have no minigames.
    plan = { ...plan, beats: plan.beats.map((beat, i) => (isBegun(i) || beat.kind === 'out' ? beat : beats[i])), ...(made.signs && { signs: made.signs }), ...(darks?.length ? { darks } : {}) };
    // The scenes past the guards have shields by their ways out.
    if (castle) {
      marks = marksOf(castle.dressed, plan.signs);
      showInPlay();
    }
    standThings();
    // A scene that has had its time already is given that of a minigame placed in it since.
    if (scene !== undefined) countdown = { ...countdown, left: countdown.left + sceneSeconds(plan, scene) - given };
  }

  /** Dog's ride keeps so far from what stands on either side, 1.1 m. */
  const RIDE_WIDE = 0.55;
  /** What the plan's minigames are played with stands in the castle from now on, as it was laid; but not round somebody who is there already. */
  function standThings() {
    standing = new Map();
    const here = seen && isCounting ? roomOf(seen) : undefined;
    plan?.beats.forEach(({ game: asked }, i) => {
      if (!asked?.laid || (clock.state !== 'waiting' && i < clock.beat) || asked.room === here) return;
      const own = minigameNamed(asked.name)?.stand?.(asked.laid, castle!);
      if (own) standing.set(i, own);
    });
    if (castle) setStanding(castle.dressed, [...standing.values()]);
    shutThings();
  }

  /** What is only there from its own round on comes as that begins: once they have gone deeper, and not while it is still offered. */
  function comeUp() {
    const beat = plan?.beats[clock.beat];
    if (!plan || !beat || leaving || offer || changing) return;
    for (const [i, own] of standing) if (roundOf(plan.beats[i]) <= roundOf(beat)) own.comes?.();
  }

  /** He goes his round on the landing for as long as a beat goes by him, and nobody plays with him or with anything else. */
  function standOnStairs(seconds: number) {
    stairTime += seconds;
    const [lift] = castle ? carriersIn(castle.dressed) : [];
    const isTaken = lift !== undefined && lift.ride.speed > 0 && seen !== undefined && aboutOf(lift, seen).isOn;
    const own = !leaving && !taken && !asleep.length && !minigames.isPlaying ? plan?.beats[clock.beat]?.onStairs : undefined;
    if (own && lift && isTaken && !isLifted) stairTime = asLiftSets(own, heightOf(lift), SPEED);
    isLifted = isTaken;
    if (own && castle) setGuardsInPlay({ dressed: castle.dressed, bodies: () => guardOnStairs(own, stairTime), lightOf: () => SLEEPS_IN });
    else if (isOnStairs && !minigames.isPlaying && !taken && !asleep.length) setGuardsInPlay(undefined);
    isOnStairs = own !== undefined;
  }

  /** Nobody walks through what stands to be played with, unless it is being played. */
  function shutThings() {
    const now = [...standing.values()].flatMap((own) => (own.isPlayed ? [] : own.shut()));
    if (!castle || (now.length === shutNow.length && now.every((way, i) => way === shutNow[i]))) return;
    for (const way of shutNow) castle.shut.delete(way);
    for (const way of now) castle.shut.add(way);
    shutNow = now;
  }

  /** Whether Dog is on her shield, or winding up to it. */
  const isRiding = () => game !== undefined && !game.isOver && leaving !== undefined && plan?.beats[game.beat]?.game?.name === RIDE_NAME;

  /** A picture of the scramble. `isRidden`: she has come down on her shield, and that was her run. Whether it is over, and the film has them out. */
  function scrambleOn(seconds: number, player: Player, isRidden = false): boolean {
    const now = scramble.tick(seconds, minigames.playing?.isUnstoppable);
    tolls = now.tolls;
    // Wherever they have got to: once they are down, if they are in the air.
    if (!(scramble.left === 0 || isRidden) || !player.standing) return false;
    if (game && !game.isOver) {
      minigames.stop();
      game = { ...game, isOver: true };
    }
    clock = { ...clock, state: 'done', took: [...clock.took, clock.elapsed] };
    getAway(clock.beat, player);
    return true;
  }

  /** Dog's ride down, once it is found: in her beat out, if that has not been gone too far with. */
  function placeRide(share: number) {
    if (!seekingRide && !filmingRide) return;
    // What stands to be played with is no hindrance to it: whatever she would come through is taken away before she does.
    for (const way of shutNow) castle?.shut.delete(way);
    seekOn(share);
    for (const way of shutNow) castle?.shut.add(way);
  }

  function seekOn(share: number) {
    // The camera's line down it is worked out while she walks there.
    if (filmingRide?.work(share)) filmingRide = undefined;
    if (!seekingRide || !plan) return;
    const until = performance.now() + share;
    let now = seekingRide.search.next();
    while (!now.done && performance.now() < until) now = seekingRide.search.next();
    if (!now.done) return;
    const { beat: i } = seekingRide;
    // One who has walked on meanwhile takes it from where they are.
    const found = now.value && i === clock.beat && playing === RIDER && seen ? rideFrom(now.value, seen, roomOf(seen)) : now.value;
    seekingRide = undefined;
    const laid = found?.laid as LaidTray | undefined;
    filmingRide = laid?.film;
    if (laid) for (const own of standing.values()) own.clear?.(({ x, y, z }) => laid.course.points.some((point) => Math.abs(point.y - y) < 0.5 && Math.hypot(point.x - x, point.z - z) < RIDE_WIDE));
    if (found && i >= clock.beat) plan = { ...plan, beats: plan.beats.map((beat, k) => (k === i ? { ...beat, game: laden(found, held()) } : beat)) };
    else if (tried.wants === RIDE_NAME) gone = tried.another() ? 'no place' : 'nowhere';
  }

  /** The beat's minigame, begun as the player comes into its room. The clock stands meanwhile, and then goes on by what it took. */
  function beginGame(asked: NonNullable<Beat['game']>, isMeeting = false): void {
    const own: NonNullable<typeof game> = { beat: clock.beat, isOver: false, isMeeting };
    game = own;
    asleep = [];
    const who = playing;
    // With his dinner before him, he has his back to them.
    const watch = asked.fed && castle && isDinnerUp(machinesInPlay(castle.dressed)) ? asked.fed : asked.watch;
    if (asked.watch && who) lookForRescue(who, asked.round, asked.seed);
    const isBegun = minigames.begin(watch ? (own) => evading(own, watch, who && { who, canCome: () => rescue !== undefined || locked !== undefined }) : asked.name, asked.round, asked.seed, ({ seconds, noises: heard, mistakes, lost: slipped = 0, isTaken, isMissed = false }) => {
      own.isOver = true;
      // However it went, the way on is open; but what the beat's own is played with is still to be played.
      if (!isMeeting) standing.get(own.beat)?.open();
      if (isMissed && !isMeeting) missed.add(own.beat);
      if (isMissed || (asked.watch && mistakes > 0 && !isTaken) || heard >= TOO_LOUD) slips.note(own.beat);
      // One that is being tried costs its time, and nothing else.
      const [noises, lost] = asked.isRough ? [0, 0] : [heard, slipped];
      // What fell off the shield is lost: the least of it first, as it lay there.
      if (asked.name === RIDE_NAME) for (const kind of fallen(asked, mistakes)) { const thing = things.find((one) => one.kind === kind && one.isTaken && !one.isLost); if (thing) thing.isLost = true; }
      clock = { ...clock, elapsed: clock.elapsed + seconds + noises * HEIST.hush };
      // The countdown ran while it was played: only the noises, and what was lost at one go, are taken off it now.
      countdown = runDown(countdown, noises * HEIST.hush + lost);
      // The directions begin again from wherever in the room the player stands now.
      guiding = undefined;
      if (isTaken && rescue) ledAway(rescue);
      else if (isTaken && locked) lockUp(locked);
      else [seekingRescue, rescue, locked] = [undefined, undefined, undefined];
    }, asked.room, asked);
    if (asked.isRough) tried.count(asked.name);
    if (isBegun) hud.hide();
    else own.isOver = true;
  }

  /** Begins to work out who would come for `who`, if a guard caught them in the scene that begins now. */
  function lookForRescue(who: CrewName, round: Rescue['lead']['round'], seed: number) {
    [seekingRescue, rescue, locked, taken, asleep] = [undefined, undefined, undefined, undefined, []];
    const each = whereEach();
    const from = each.get(who);
    if (!graph || !castle || from === undefined) return;
    // Whoever is still in the sky can't come, nor whoever is behind bars.
    for (const one of [who, ...away, ...prisoners.keys(), ...(flight && flown === 'not yet' ? ['bat' as const] : [])]) each.delete(one);
    const [own, { dressed, level }, broken] = [graph, castle, plan!.beats[clock.beat]];
    seekingRescue = (function* () {
      rescue = isNobodyNear ? undefined : yield* seekRescue(own, level, { caught: who, from, to: placesToTake(own, castle!.dungeon?.room, gatePlace(own, castle!.plan.gate), seed), others: each, round, seed });
      // Too late, whoever came is the nearest to the cell as well.
      const others = rescue ? new Map([[rescue.rescuer, each.get(rescue.rescuer)!]]) : each;
      locked = yield* seekLockedUp({ graph: own, dressed, level, names: names!, marks, caught: who, from, others, round, seed, full: new Set(prisoners.values()), barred: new Set(barredNow().keys()), broken, times: HARDNESS[hardness.now].times });
    })();
  }

  function forgetCapture() {
    if (taken) setGuardsInPlay(undefined);
    [seekingRescue, rescue, locked, taken, asleep] = [undefined, undefined, undefined, undefined, []];
  }

  function setPhase(own: NonNullable<typeof taken>, phase: CaptureView['phase']) {
    own.phase = phase;
    globalThis.dispatchEvent?.(new CustomEvent('heist-capture', { detail: captureView() }));
  }

  function captureView(): CaptureView | undefined {
    if (!taken || !graph) return undefined;
    const { caught, rescuer, route, phase, at } = taken;
    const own = (plan?.beats ?? []).flatMap((beat) => (beat.who === caught && beat.item && things.some((one) => one.isTaken && one.at === beat.item!.at) ? [beat.item.kind] : []));
    return { who: caught, rescuer, room: graph.room[route.path.at(-1)!], way: route.path, along: shareOf(graph, route, at()), phase, carrying: own };
  }

  /** He holds them up still in the picture that is cut away from. */
  function holdStill() {
    const guards: readonly GuardBody[] = [...(minigames.playing?.others ?? [])];
    setGuardsInPlay({ dressed: castle!.dressed, bodies: () => guards, lightOf: () => SLEEPS_IN });
  }

  /**
   * Whoever a guard has goes down to a cell, and the plan has its second way (lockedUp.ts): the picture goes over the plan
   * to whoever springs them, shortly before the jail, and the beat that was broken off goes on from there.
   */
  function lockUp(own: LockedUp) {
    if (!castle?.dungeon || !graph || !plan || !seen) return;
    const { dungeon } = castle;
    const { caught, springer, route, cell, beat } = own;
    const [i, from] = [clock.beat, route.path[0]];
    const isLedOff = taken !== undefined;
    const home = taken ? taken.home : spots.get(springer);
    const broken = plan.beats[i];
    const barred = barredNow();
    const on = wayOnFrom(broken, beat.friend!.node, new Set(barred.keys())) ?? broken.route;
    onward = Math.max(0, on.length - (wayOnFrom(broken, from)?.length ?? on.length));
    plan = withBackup(plan, i, beat, on);
    // The guard has been through with them: a barred door that there is no way round is left open. The rest are for later beats now.
    for (const id of [...beat.route.path, ...on.path]) {
      const one = barred.get(id);
      if (!one) continue;
      one.share = 1;
      castle.shut.delete(one.door);
    }
    doors.forEach((one, k) => {
      const isShut = castle!.shut.delete(one.door);
      one.door = plan!.doors![k];
      if (isShut) castle!.shut.add(one.door);
    });
    keys.forEach((one, k) => { one.key = plan!.keys![k]; });
    windows.forEach((one, k) => { one.window = plan!.windows![k]; });
    // Whatever is kept of the beats by their number.
    const moved = (one: number) => (one >= i ? one + 1 : one);
    slips.putIn(i);
    const rides = [...ridden].map(moved);
    ridden.clear();
    for (const one of rides) ridden.add(one);
    standing = new Map([...standing].map(([one, own]) => [moved(one), own]));
    // Both scenes have their time already, whoever played the one before: the one broken off had it as it began, and this one has only half of its own.
    countdown = { ...countdown, scenes: [...countdown.scenes, sceneStart(plan, i), i + 1] };
    give(Math.max(springSeconds(beat), leastFor(beat) - Math.floor(countdown.left)));
    [game, guiding, arrived] = [undefined, undefined, undefined];
    // The keys that shut them in are on their hook again, whoever had them before.
    dungeon.cells[cell].door.open(0);
    dungeon.keys.hang();
    prisoners.set(caught, cell);
    seenBy.delete(caught);
    whispered.delete(caught);
    const { door } = dungeon.cells[cell];
    taken = { caught, rescuer: springer, route, phase: 'led off', home, at: () => door, isComing: false };
    if (!isLedOff) {
      holdStill();
      setPhase(taken, 'led off');
    }
    setPhase(taken, 'locked up');
    const [first, second = first] = beat.route.path;
    changing = { beat: i - 1, player: { ...seen, standing: true }, isOn: false, isSeen: true, locks: { own, from: { x: graph.x[from], z: -graph.y[from] }, begins: spotAt(first, second, true), nth: slips.now() } };
  }

  /** One of the crew is caught, and led off: the plan has another line for that, whose it is that comes for them, some way behind. */
  function ledAway(own: Rescue) {
    if (!castle || !graph || !plan) return;
    const [first, second] = own.lead.way;
    const start = { ...first, yaw: Math.atan2(first.x - second.x, first.z - second.z) };
    taken = { caught: own.caught, rescuer: own.rescuer, route: own.route, rescue: own, phase: 'led off', home: spots.get(own.rescuer), at: () => first, isComing: true };
    spots.set(own.rescuer, start);
    holdStill();
    if (seen) changing = { beat: clock.beat, player: seen, isOn: false, bend: { nth: slips.now(), rescue: own } };
    setPhase(taken, 'led off');
  }

  function give(seconds: number) {
    if (seconds <= 0) return;
    countdown = { ...countdown, left: countdown.left + seconds, added: { seconds, ago: 0 } };
    globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { added: seconds, left: countdown.left } }));
  }

  /** Whoever comes is played now. Until the cut to them is over all of it is held still, as it will begin. */
  function comeUpBehind(own: NonNullable<typeof taken>) {
    const coming = own.rescue;
    if (!castle || !graph || !plan || !coming) return;
    const { caught, lead } = coming;
    own.isComing = false;
    const hung = spots.get(caught);
    if (hung) spots.set(caught, { ...hung, y: castle.level.surfaceBelow(hung.x, hung.z, hung.y, hung.y - 1) ?? hung.y });
    const scene = { beat: clock.beat, isOver: false };
    game = scene;
    hud.hide();
    let laid: ReturnType<typeof bonking> | undefined;
    const beat = plan.beats[clock.beat];
    const caughtAt = spots.get(caught);
    /** How much further the beat's way is from a spot than from where they were caught. */
    const further = (at: { x: number; y: number; z: number }) => Math.max(0, (wayOn(beat, at)?.length ?? 0) - (wayOn(beat, caughtAt ?? at)?.length ?? 0));
    give(rescueSeconds(coming));
    minigames.hold((open) => {
      laid = bonking(open, lead, caught, coming.rescuer, () => locked !== undefined);
      own.at = () => laid!.run.guard;
      return laid;
    }, ({ seconds: took }) => {
      scene.isOver = true;
      clock = { ...clock, elapsed: clock.elapsed + took };
      const { isFreed, friend, guard } = laid!.run;
      if (!isFreed && locked) return lockUp(locked);
      if (isFreed) give(rescuedSeconds(coming, took, further(friend)));
      else countdown = loseTime(countdown, RESCUE.missed);
      backTo(own, { x: friend.x, y: castle!.level.surfaceBelow(friend.x, friend.z, friend.y + 0.2, friend.y - 0.6) ?? guard.y, z: friend.z });
      // He sleeps where he fell. Whoever got loose has left theirs behind.
      const { dressed } = castle!;
      asleep = isFreed ? [guard] : [];
      if (isFreed) setGuardsInPlay({ dressed, bodies: () => [guard], lightOf: () => SLEEPS_IN });
      setPhase(own, isFreed ? 'freed on the way' : 'got loose');
    }, true);
    minigames.isHeld = true;
  }

  /** The way on for a beat from a spot: to where it ends, with the last steps to its thing, as before. */
  function wayOn(beat: Beat, at: { x: number; y: number; z: number }): PlanRoute | undefined {
    const from = placeOf(at);
    return from === undefined ? undefined : wayOnFrom(beat, from);
  }
  function wayOnFrom(beat: Beat, from: number, avoid?: ReadonlySet<number>): PlanRoute | undefined {
    const way = graph ? routeTo(graph, from, [beat.route.path.at(-1)!], avoid) : undefined;
    return way && { ...way, length: way.length + beat.route.length - pathLength(graph!, beat.route.path) };
  }

  /** Free again, they go on with their own beat from there, and the picture cuts back to them. */
  function backTo({ caught }: NonNullable<typeof taken>, at: { x: number; y: number; z: number }) {
    if (!plan || !graph) return;
    const beat = plan.beats[clock.beat];
    const route = wayOn(beat, at) ?? beat.route;
    plan = { ...plan, beats: plan.beats.map((one, i) => (i === clock.beat ? { ...one, route } : one)) };
    spots.set(caught, { ...at, yaw: 0 });
    spots.set(caught, { ...at, yaw: wayFrom(caught, clock.beat) });
    cut = { kind: choice !== 'moment' ? choice : 'straight', to: caught, from: playing, side: 'right', isPlaying: false, isTry: false };
    guiding = undefined;
  }

  /** Whoever came goes back to where they waited, once the player is gone from there: their own next scene begins where the plan has them. */
  function goHome(player?: Player) {
    if (!taken || taken.phase === 'led off' || taken.phase === 'locked up' || cut || playing === taken.rescuer) return;
    const { rescuer, home } = taken;
    const at = spots.get(rescuer);
    if (home && at && player && Math.hypot(at.x - player.x, at.z - player.z) < OUT_OF_THE_WAY && Math.abs(at.y - player.y) < 1) return;
    if (home) spots.set(rescuer, home);
    taken.home = undefined;
  }

  /** The heist as it would be at the beat with a minigame in it: who is where, what is taken, and the player just short of its room. */
  function goToTried(name: string) {
    if (name === RIDE_NAME) return goToRide();
    if (name === WAITER_TRY) return goToWaiter();
    // Mouse's own door is no game of a beat's: it is on the way of hers that opens it.
    const mouses = name === MOUSE_DOOR_TRY ? plan!.doors?.find(({ isMouses }) => isMouses) : undefined;
    const i = mouses ? mouses.by : plan!.beats.findIndex(({ game: own, comesIn: first }) => own?.name === name || first?.name === name);
    const { game, who, route, comesIn } = plan!.beats[i] ?? {};
    // One that its beat begins with, from before the way.
    const isFirst = !mouses && comesIn?.name === name;
    const own = mouses ?? (isFirst ? { room: graph?.room[route?.path[0] ?? -1] } : game);
    if (!own || !who || !route || !graph) {
      gone = tried.another() ? 'no place' : 'nowhere';
      return;
    }
    gone = 'there';
    for (const { who: other, route: { path }, item } of plan!.beats.slice(0, i)) {
      const end = path.at(-1)!;
      spots.set(other, spotAt(end, path.at(-2) ?? end));
      const thing = item && things.find(({ at }) => at === item.at);
      if (thing) thing.isTaken = true;
    }
    // A few steps before the room, or where the beat begins if that is nearer, facing along the way.
    const into = route.path.findIndex((id) => graph!.room[id] === own.room);
    const at = shortOf(graph, route.path, into);
    clock = { state: 'running', beat: i, elapsed: 0, took: plan!.beats.slice(0, i).map(({ target }) => target) };
    if (comesIn && !isFirst) flown = 'done';
    playing = who;
    met = new Set(spots.keys());
    spots.set(who, spotAt(route.path[at], route.path[Math.min(route.path.length - 1, at + 1)], true));
    playAs(who, spots.get(who));
    if (isFirst && flight) flyIn(false);
  }
  /** The heist as it would be with Mouse in the kitchen, before what she came for, and the dinner going. */
  function goToWaiter() {
    const i = plan!.beats.findIndex(({ dinner }) => dinner?.rides);
    const hatch = castle && hatchOf(castle.dressed);
    if (i < 0 || !hatch || !castle) {
      gone = tried.another() ? 'no place' : 'nowhere';
      return;
    }
    // The castle's machines go once it is drawn: looked for again in the next picture.
    if (!machinesInPlay(castle.dressed).length) return;
    gone = 'there';
    // What she came for is still to be taken.
    for (const [k, { who: other, route: { path }, item }] of plan!.beats.slice(0, i + 1).entries()) {
      spots.set(other, spotAt(path.at(-1)!, path.at(-2) ?? path.at(-1)!));
      const thing = k < i && item && things.find(({ at }) => at === item.at);
      if (thing) thing.isTaken = true;
    }
    clock = { state: 'running', beat: i, elapsed: 0, took: plan!.beats.slice(0, i).map(({ target }) => target) };
    flown = 'done';
    game = { beat: i, isOver: true };
    const lever = hatch.machine.parts.find(({ kind }) => kind === 'lever');
    const found = lever && levers.come(machinesInPlay(castle.dressed), lever.at, true);
    found?.throws();
    // All of it going, as it is once she has seen it go.
    found?.run.tick(5);
    playing = 'mouse';
    met = new Set(spots.keys());
    playAs('mouse', spots.get('mouse'));
  }
  /** The heist as it would be at its end, with everything taken and Dog the first to set off home. */
  function goToRide() {
    const own = plan!.beats.some(({ who }) => who === RIDER);
    if (!own || !graph) {
      gone = tried.another() ? 'no place' : 'nowhere';
      return;
    }
    gone = 'there';
    for (const { who, route: { path }, item } of plan!.beats) {
      const end = path.at(-1)!;
      spots.set(who, spotAt(end, path.at(-2) ?? end));
      const thing = item && things.find(({ at }) => at === item.at);
      if (thing) thing.isTaken = true;
    }
    clock = { state: 'running', beat: plan!.beats.length, elapsed: 0, took: plan!.beats.map(({ target }) => target) };
    flown = 'done';
    playing = RIDER;
    met = new Set(spots.keys());
    seen = undefined;
    leave(false);
    const { route } = plan!.beats.at(clock.beat) ?? {};
    if (route && route.path.length > 1) spots.set(RIDER, spotAt(route.path[0], route.path[1], true));
    playAs(RIDER, spots.get(RIDER));
  }
  /** On a place of the graph, facing another, or away from it. */
  function spotAt(id: number, other: number, isTowards = false): Spot {
    const { x, y: north, height, floor } = graph!;
    const [dx, dz] = [x[other] - x[id], -(north[other] - north[id])];
    return { x: x[id], y: Number.isNaN(height[id]) ? (floor[id] - 1) * 2 : height[id], z: -north[id], yaw: isTowards ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz) };
  }

  /** Where each of them starts, with the fox in at the window it climbs to. */
  function startsNow(): Start[] {
    const own = startsOf(castle!.dressed, graph!);
    return openingClimb && openingClimb !== 'looking' ? startsOver(own, openingClimb, graph!) : own;
  }

  /** The bat's first scene begins in the sky, or on the roofs. Until a cut to it is over it is held still, as it will begin. */
  function flyIn(isHeld: boolean) {
    const own = flight!;
    const { node } = own;
    flown = 'flying';
    asleep = [];
    hud.hide();
    minigames.hold(({ level, ropes }) => (isByRope(own) ? overRoofs(level, own.over, ropes) : gliding(own.glide)), ({ seconds, noises }) => {
      flown = 'done';
      const took = seconds + noises * HEIST.hush;
      if (clock.state === 'waiting') [owed, isOver] = [owed + took, true];
      else {
        clock = { ...clock, elapsed: clock.elapsed + took };
        // The countdown ran while the bat flew: only the noises are taken off it now.
        countdown = runDown(countdown, noises * HEIST.hush);
      }
      // What was said before the flight is long past.
      [guiding, arrived] = [undefined, undefined];
      // Too far to walk from there: a cut, to where the plan has the bat.
      if (node === undefined) playAs('bat', spots.get('bat'));
    }, true);
    minigames.isHeld = isHeld;
  }
  /** Not once they are leaving: then the bat is on its way out, wherever it is. */
  const isToFly = () => flight !== undefined && flown === 'not yet' && playing === 'bat' && !leaving;

  function start() {
    if ((game && !game.isOver) || flown === 'flying') minigames.stop();
    [game, flown, flight, seekingFlight] = [undefined, 'not yet', undefined, undefined];
    if (playing) playAs();
    forgetCapture();
    emptyCells();
    [seeking, openingClimb] = [undefined, undefined];
    [cut, changing, offer, leaving, away, hasOffered, changes] = [undefined, undefined, undefined, undefined, new Set(), false, 0];
    gone = 'not yet';
    [seekingRide, graph, clearing, placing, made, plan, names, playing, starts] = [undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, []];
    for (const { door } of doors) castle?.shut.delete(door);
    [doors, keys, windows] = [[], [], []];
    dark.clear();
    levers.reset();
    ridden.clear();
    takeDown('heist', undefined);
    setHeistInPlay(undefined);
    standThings();
    hud.hide();
    // A castle that was not built round a heist has none: with the switch just turned on, the page is making one that is.
    if (!castle?.plan.critical || !mode.isOn()) return;
    graph = buildNavGraph(castle.dressed.storeys);
    clearing = clearJoins(graph, castle.level);
    openingClimb = 'looking';
    // The player is in the castle before the plan is ready, which takes a phone a moment.
    starts = startsOf(castle.dressed, graph);
    toTheStart();
  }

  mode.listen((on) => {
    toggle.checked = on;
    start();
  });
  // Chosen at the table, where the plan may be ready already: its times are of the hardness it is played at.
  hardness.listen(() => { if (made && clock.state === 'waiting') plan = paced(made, HARDNESS[hardness.now].times); });

  /** The room the player is in, if any. */
  const roomOf = ({ x, y, z }: Player) => {
    const { storeys } = castle!.dressed;
    const here = storeys.under(x, y, z);
    return isRoom(here) ? here.id : undefined;
  };

  return {
    get isOn() { return mode.isOn(); },
    get plan() { return plan; },
    get graph() { return graph; },
    get attempt() { return attempt; },
    tellAtHome(more) { toldToo = more; },
    noise() {
      if (clock.state !== 'running') return;
      clock = { ...clock, elapsed: clock.elapsed + HEIST.hush };
      // Once the plan is blown there is no countdown to take it off.
      if (!isCounting) return;
      const was = countdown.left;
      countdown = loseTime(countdown, HEIST.hush);
      const warning = warningBetween(was, countdown.left);
      if (warning) globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { warning, left: countdown.left } }));
    },
    get clock() { return clock; },
    get countdown() { return countdown; },
    get isCounting() { return isCounting; },
    get left() { return countdown.left; },
    get given() { return countdown.added?.seconds ?? 0; },
    get names() { return names; },
    // As the castle draws them: what it was never told of is not there for a check either.
    get doors() { return (castle && heistInPlay(castle.dressed)?.doors) ?? []; },
    get keys() { return keys; },
    get windows() { return windows; },
    get dark() { return dark; },
    get keyLine() { return keyLineNow; },
    get playing() { return playing; },
    get taken() { return held(); },
    get room() { return here; },
    get stage() { return guiding?.words; },
    get toSay() { return toSay; },
    get guiding() { return guiding; },
    get player() { return seen; },
    get isCrownOnStand() { return playStage.crownOnStand?.visible; },
    get cut() { return cut; },
    get isCutting() { return cut !== undefined || (changing !== undefined && !changing.end?.isOver); },
    get isChanging() { return changing !== undefined; },
    changeWith(extent) {
      if (!changing || changing.isOn || changing.end?.isOver || !plan || !playing || !graph || !names || !(changing.player.standing || changing.bend)) return undefined;
      const { beat, end, player, bend } = changing;
      /** Where each of them is: the one played as they are, and the rest where they were left. */
      const standsAt = (who: CrewName) => (who === playing ? player : spots.get(who));
      /** What is said where a beat did not go by the plan, and the way that was walked, if that was another than the plan's. */
      const backup = () => { const nth = slips.nthOf(beat); return nth === undefined ? undefined : backupWords(plan!.seed, nth); };
      const besides = () => {
        const walked = slips.walked(beat);
        const isOther = slips.nthOf(beat) !== undefined && isAnother(walked, plan!.beats[beat].route.path.map((id) => onSheet(graph!.x[id], graph!.y[id])));
        return { isSeen: changing!.isSeen, ...(isOther && { walked }) };
      };
      if (bend) {
        const { rescue: { rescuer, caught, lead: { way } } } = bend;
        const lineOf = (path: readonly number[]) => path.map((id) => onSheet(graph!.x[id], graph!.y[id]));
        const [from, to] = [taken?.home ?? spots.get(rescuer)!, way[0]];
        const [first, last] = [placeOf(from), placeOf(to)];
        const path = (first !== undefined && last !== undefined && findPath(graph, first, last)) || [];
        const now = [onSheet(from.x, -from.z), ...lineOf(path), ...way.map(({ x, z }) => onSheet(x, -z))];
        return {
          from: playing, to: rescuer, side: 'right', isLate: false, kind: choice !== 'moment' ? choice : 'wipe', isBend: true,
          progress: { ...progressOf(plan, beat, graph, (who) => (who === rescuer ? from : standsAt(who)), extent, undefined, { isSeen: true }), bend: { was: { who: caught, line: lineOf(plan.beats[beat].route.path) }, now: { who: rescuer, line: now } } },
          words: [backupWords(plan.seed, bend.nth) ?? caughtWords(caught), meanwhile(rescuer).words],
        };
      }
      if (end && leaving?.isBlown) {
        return { from: playing, side: 'right', isLate: false, kind: 'straight', isStopped: true, progress: progressOf(plan, plan.beats.length, graph, standsAt, extent, { blownOn: leaving.blownOn }), words: [WHY_NOT, ''] };
      }
      if (end) {
        const { item } = plan.beats[beat];
        const how = leaving ? 'left' : 'crown';
        // The plan as it was before they turned back, with what they never got to.
        const beats = [...plan.beats, ...(made?.beats.slice(plan.beats.filter(({ kind, isBackup }) => kind !== 'out' && !isBackup).length) ?? [])];
        return {
          from: playing, side: 'right', isLate: false, kind: choice !== 'moment' ? choice : 'iris',
          thing: leaving ? undefined : item && things.find((one) => one.at === item.at),
          escapes: end.who.map((who) => ({ who, load: loadOf(who), words: awayByRope(zipLineOf(plan, castle!.ropes), who, awayWords(who)) })),
          progress: progressOf({ ...plan, beats }, plan.beats.length, graph, standsAt, extent, {}),
          words: [how === 'crown' ? CROWNED : endingHeadline(held(), false, leaving?.round ?? 1, leaving?.rounds ?? 1, sprung()), homeWords(how, held().length + (sprung() ? 1 : 0), plan.seed, slips.count > 0)],
        };
      }
      if (changing.locks) {
        const { own: { caught, springer, cell }, from, begins, nth } = changing.locks;
        const { door } = castle!.dungeon!.cells[cell];
        return {
          from: playing, to: springer, side: 'right', isLate: countdown.left < HURRIED, before: changes, kind: choice !== 'moment' ? choice : 'wipe', isSeen: true, tellsTheWay: true,
          progress: progressOf(plan, beat + 1, graph, (who) => (who === springer ? begins : standsAt(who)), extent, undefined, { isSeen: true, caught: { who: caught, at: from, to: door, isNew: true } }),
          words: [caughtWords(caught), backupWords(plan.seed, nth) ?? goalOf(plan, beat + 1, names).words],
        };
      }
      if (!changing.isOffer && !changing.isFlown && beat >= 0) gather(beat + 1, player);
      if (changing.isOffer && offer) {
        const { item } = plan.beats[beat];
        const line = ({ path }: PlanRoute) => path.map((id) => onSheet(graph!.x[id], graph!.y[id]));
        // Nobody is next yet: the same one goes on, one way or the other.
        const { next: _, ...far } = progressOf(plan, beat + 1, graph, standsAt, extent, undefined, besides());
        return {
          from: playing, to: playing, side: 'right', isLate: false, kind: choice !== 'moment' ? choice : 'wipe', isOffer: true,
          thing: item && things.find((one) => one.at === item.at), friend: freed,
          progress: { ...far, offer: { who: playing, out: line(offer.out), deeper: line(offer.deeper) } },
          words: [doneWords(plan, beat, names, missed.has(beat), backup()), offer.words],
          ...(answering.now === 'press' && { tellsTheWay: true, asks: { held: offer.view.held, next: offer.view.next, time: offer.view.time, risk: OFFER_RISK } }),
        };
      }
      const to = plan.beats[beat + 1].who;
      const item = plan.beats[beat]?.item;
      const at = spots.get(to);
      const progress = progressOf(plan, beat + 1, graph, standsAt, extent, undefined, beat < 0 ? { isSeen: changing.isSeen } : besides());
      // Their pawn goes over to where they begin.
      const came = cameFrom?.who === to ? onSheet(cameFrom.at.x, -cameFrom.at.z) : undefined;
      cameFrom = undefined;
      // The first time that somebody is on their way to the bells, those are seen first.
      const tower = !leaving && plan.beats.findIndex(({ where }) => where.room === castle!.dressed.bells?.room) === beat + 1 ? towerOf(castle!.dressed.bells!, plan.beats[beat + 1], graph) : undefined;
      return {
        ...(tower && { tower }),
        from: playing, to, side: at ? wipeFrom(wayFrom(to, beat + 1) - at.yaw) : 'right', isLate: countdown.left < HURRIED, before: changes,
        // Leaving, straight on to the next who is still inside.
        kind: choice !== 'moment' ? choice : leaving ? 'straight' : chooseCut({ to, isFirstMeeting: !met.has(to), left: countdown.left, isSudden: false }),
        isSeen: changing.isSeen, isFlown: changing.isFlown, tellsTheWay: changing.isSeen && answering.now === 'press',
        thing: leaving || changing.isSeen ? undefined : item && things.find((one) => one.at === item.at),
        ...(!leaving && !changing.isSeen && freed ? { friend: freed } : {}),
        // Whoever has walked out is seen to be away.
        ...(leaving && { escapes: [{ who: playing, load: loadOf(playing), words: awayByRope(zipLineOf(plan, castle!.ropes), playing, awayWords(playing)) }] }),
        progress: came ? { ...progress, pawns: progress.pawns.map((one) => (one.who === to ? { ...one, at: came, goes: one.at } : one)) } : progress,
        words: [beat < 0 ? OVER_THE_WALL : doneWords(plan, beat, names, missed.has(beat), backup()), goalOf(plan, beat + 1, names).words],
      };
    },
    goOn() {
      // Seen to come out, they are where that has left them.
      if (freed) spots.set(freed.who, freed.to);
      if (freed && castle?.dungeon && freed.who === plan?.friend) castle.dungeon.things.isGone = true;
      if (!changing || changing.isOn || !plan || !seen) return;
      changing.isOn = true;
      if (changing.bend) {
        // Held still under the plan, as it will begin.
        const { rescuer } = changing.bend.rescue;
        goOnAs(rescuer, seen);
        met.add(rescuer);
        guiding = undefined;
        if (taken?.isComing) comeUpBehind(taken);
        return;
      }
      if (changing.isOffer || changing.isFlown) return;
      if (changing.locks) {
        const { own: { caught, springer, cell }, begins } = changing.locks;
        setGuardsInPlay(undefined);
        spots.set(caught, atTheBars(castle!.dungeon!, cell, castle!.level));
        spots.set(springer, begins);
        playing = springer;
        playAs(springer, begins);
        met.add(springer);
        return;
      }
      const { who } = plan.beats[changing.beat + 1];
      const at = spots.get(who);
      if (at) spots.set(who, { ...at, yaw: wayFrom(who, changing.beat + 1) });
      if (leaving && playing) away.add(playing);
      const [before, isBeside] = [playing, at !== undefined && Math.hypot(at.x - seen.x, at.z - seen.z) < CLOSE_BY && Math.abs(at.y - seen.y) < 0.3];
      goOnAs(who, seen);
      if (before && before !== who && isBeside) spots.set(before, stepAside(spots.get(before)!, spots.get(who)!));
      met.add(who);
      guiding = undefined;
    },
    changed() {
      if (changing?.end) {
        for (const who of changing.end.who) away.add(who);
        changing.end.isOver = true;
      } else if (changing?.bend) {
        changing = undefined;
        minigames.isHeld = false;
      } else {
        freed = undefined;
        if (!changing?.isOffer) changes++;
        const wasFlown = changing?.isFlown;
        changing = undefined;
        if (wasFlown && seen) cutTo('bat', { ...seen, standing: true });
      }
    },
    get asleep() { return asleep; },
    get onLanding() { return !leaving ? plan?.beats[clock.beat]?.onStairs?.watch.guards[0].posts[0] : undefined; },
    get capture() { return captureView(); },
    get isNobodyNear() { return isNobodyNear; },
    set isNobodyNear(next) { isNobodyNear = next; },
    get offer() { return offer?.words; },
    opens() { if (changing) changing.isOpening = true; },
    answer(way) {
      if (!offer || !changing?.isOffer || !seen) return true;
      const { beat, player } = changing;
      if (way === 'out') {
        leave(false);
        // Nobody has any way left to go: they get away from where they are.
        if (clock.state !== 'done') return faceTheWay();
        getAway(beat, player);
        return false;
      }
      goDeeper();
      const next = plan!.beats[clock.beat].who;
      if (!hasOffered) {
        gather(clock.beat, player);
        return faceTheWay();
      }
      hasOffered = false;
      changing = { beat, player, isOn: false, isSeen: true, isFlown: next === 'bat' && flight !== undefined && flown === 'not yet' };
      return false;
    },
    get isLeaving() { return leaving !== undefined; },
    get scramble() { return clock.state === 'running' && !changing ? scramble.left : undefined; },
    get tolls() { return tolls; },
    get end() {
      if (!plan || clock.state !== 'done') return undefined;
      const rounds = leaving?.rounds ?? new Set(plan.beats.map(roundOf)).size;
      const kind = !leaving ? 'crown' : leaving.isBlown ? 'blown' : 'left early';
      return endOf(plan, clock.took.length, held(), kind, leaving?.round ?? rounds, leaving?.blownOn);
    },
    get story() {
      const words = ending();
      if (!plan || words === undefined) return undefined;
      const rounds = leaving?.rounds ?? new Set(plan.beats.map(roundOf)).size;
      const headline = endingHeadline(held(), leaving?.isBlown ?? false, leaving?.round ?? rounds, rounds, sprung());
      return { ending: words, headline, ...(plan.friend ? { freed: sprung() !== undefined } : {}), ...(leaving?.isBlown && { isBlown: true }), carried: held(), deeds: leaving?.isBlown ? [ranOut(), NOTHING_LOST] : [...crewDeeds(plan, clock.took.length, held(), leaving?.blownOn), ...toldToo()], left: countdown.left };
    },
    get offerWays() {
      if (!offer || !graph) return undefined;
      const { x, y: north, height, floor } = graph;
      const endOfWay = ({ path }: PlanRoute) => { const end = path.at(-1)!; return { x: x[end], y: Number.isNaN(height[end]) ? (floor[end] - 1) * 2 : height[end], z: -north[end] }; };
      return { out: offer.byOut, deeper: offer.byDeeper, outAt: endOfWay(offer.out), deeperAt: endOfWay(offer.deeper) };
    },
    get isLastLooking() { return changing?.end !== undefined && !changing.end.isOver; },
    beginCut() {
      if (!cut || cut.isPlaying) return;
      cut.isPlaying = true;
      cutCue(cut, 'start');
      if (!cut.isTry && seen) {
        goOnAs(cut.to, seen);
        met.add(cut.to);
        guiding = undefined;
        if (isToFly() && clock.state !== 'done') flyIn(true);
      }
    },
    cutPhase(phase) {
      if (!cut) return;
      cutCue(cut, phase);
      if (phase === 'end') {
        if (flown === 'flying') minigames.isHeld = false;
        cut = undefined;
      }
    },
    tryCut,
    others() {
      // Bat is not seen inside before he has flown in: at his window, he would be waiting for himself.
      return [...spots].filter(([who]) => who !== playing && !away.has(who) && !(who === 'bat' && flight && flown === 'not yet')).map(([who, at]) => {
        const cell = prisoners.get(who);
        if (cell === undefined) return { who, at };
        // With Mouse at the lock they step back from it, and look on.
        return isPicking() ? { who, at: castle!.dungeon!.cells[cell].captive, doing: { feels: 'delighted' as const } } : { who, at, doing: behindBars(who) };
      });
    },
    get atBars() {
      const [who] = seenBy;
      const cell = who && prisoners.get(who);
      if (cell === undefined) return undefined;
      const { door } = castle!.dungeon!.cells[cell];
      return { x: door.x - Math.sin(door.yaw) * 0.03, y: door.y + 0.62, z: door.z - Math.cos(door.yaw) * 0.03 };
    },
    takeLine() {
      if (lineLeft > 0) return undefined;
      const said = lines.shift();
      if (said) lineLeft = LINE_SHOWN;
      return said;
    },
    open(next) {
      castle = next;
      start();
    },
    spotOf: (who) => spots.get(who),
    get openingClimb() { return openingClimb; },
    arrive(who, { x, y, z, yaw }, late = 0) {
      [owed, isOver] = [late, playing === who];
      if (!plan?.beats.length || !playing || playing === who) return true;
      spots.set(who, { x, y, z, yaw });
      [playing, met] = [who, new Set([who])];
      return false;
    },
    advance(seconds, player, before) {
      seen = player;
      tolls = false;
      lineLeft = Math.max(0, lineLeft - seconds);
      toSay = before ? { words: before, step: before } : undefined;
      const now = performance.now();
      const share = planningShare(now - drawnAt);
      drawnAt = now;
      if (!mode.isOn() || !castle?.plan.critical) return;
      if ((clearing || seeking || seekingFlight) && graph) {
        if (clearing?.(share)) {
          clearing = undefined;
          seeking = findOpeningClimb(castle, graph, startsOf(castle.dressed, graph).find(({ who }) => who === 'fox'), OPENING_ROUND, castle.plan.seed);
        } else if (seeking) {
          let sought = seeking.next();
          while (!sought.done && performance.now() < now + share) sought = seeking.next();
          if (!sought.done) return hud.show(undefined, clock, [], undefined, before);
          const { value } = sought;
          [seeking, openingClimb] = [undefined, value];
          seekingFlight = findBatsWayIn(castle, graph, startsNow(), castle.plan.seed);
        } else if (seekingFlight) {
          let sought = seekingFlight.next();
          while (!sought.done && performance.now() < now + Math.max(SEEKING_SHARE, share)) sought = seekingFlight.next();
          if (!sought.done) return hud.show(undefined, clock, [], undefined, before);
          [seekingFlight, flight] = [undefined, sought.value];
          made = planFromAnswer(castle.dressed, graph, castle.level, startsIn(startsNow(), flight, graph), flight ? 'bat' : undefined, isByRope(flight))?.plan;
          if (made) made = withWayIn(made, flight);
          names = nameRooms(castle.dressed);
          marks = marksOf(castle.dressed, made?.signs);
          // The plan's parts linked: a door one of the crew opens for another (links.ts).
          if (made) made = withLinks(made, { graph, storeys: castle.dressed.storeys, names, marks, holes: roomsWithHoles(castle.dressed) }, castle.dressed.doors, clearOf(castle.dressed), flight && !isByRope(flight) ? flight.glide.course.window : undefined);
          // And a lift that Mouse sets going for another (liftLink.ts).
          if (made) made = withLift(made, { graph, storeys: castle.dressed.storeys, names, marks }, castle.dressed, castle.level);
          placing = made && placeScenes(made, castle.dressed, castle.level, names, graph, { seen: tried.seen(), wants: tried.wants });
          // The castle has been cleared since the starts were found, so that a spot in the furniture has given way to
          // another. Whoever has set out meanwhile is left where they are.
          const isOnTheWay = before === undefined && hasSetOut(player);
          starts = made?.starts ?? [];
          reset(!isOnTheWay);
        }
        hud.show(undefined, clock, [], undefined, before);
        return;
      }
      if (!plan) return;
      swingDoors(seconds);
      placeMore(share);
      shutThings();
      standOnStairs(seconds);
      placeRide(share);
      isCounting = false;
      // To the beat with the minigame that the address asks for, once it is placed; nobody sets out before.
      if (tried.wants && !placing && gone === 'not yet') goToTried(tried.wants);
      if (tried.wants && gone !== 'there') return hud.show(undefined, clock, [], undefined, LOOKING[gone]);
      if (!changing && !cut && clock.state === 'running' && plan.beats[clock.beat]?.who === playing) slips.walk(clock.beat, player);
      // Between two scenes: the clock and the guide wait for the change.
      if (changing) {
        if (!changing.isOn) changing.player = player;
        const beat = plan.beats[clock.beat];
        if (changing.isOpening && beat && clock.state === 'running') {
          const floor = Math.floor(player.y / 2 + 0.2) + 1;
          const act = kindOf(beat.kind).act(names!.get(beat.where.room)!, beat.item, beat.friend, doorFrom(beat, player));
          guiding = guideOn({ graph: graph!, storeys: castle.dressed.storeys, names: names!, marks }, guiding, clock.beat, beat.route, act, { room: roomOf(player), floor, x: player.x, y: -player.z, yaw: player.yaw, height: player.y }, seconds).state;
          toSay = guided(guiding, guiding.words, player.y);
          hud.show(plan, clock, held(), { words: guiding.words, mood: guiding.mood });
          return showCountdown();
        }
        hud.show(plan, clock, held(), undefined, changing.end?.isOver ? undefined : '', changing.end?.isOver ? ending() : undefined);
        showCountdown();
        return;
      }
      // A minigame inside a scene: the countdown runs on through it.
      if (game && !game.isOver) {
        if (seekingRescue) {
          const until = performance.now() + share;
          let sought = seekingRescue.next();
          while (!sought.done && performance.now() < until) sought = seekingRescue.next();
          if (sought.done) seekingRescue = undefined;
        }
        // While the picture cuts to whoever comes, it waits.
        // The scramble begins with the picture after the one it is blown in.
        const wasBlown = leaving?.isBlown;
        if (!cut) count(seconds);
        if (wasBlown && clock.state === 'running') scrambleOn(seconds, player);
        showCountdown();
        return;
      }
      goHome(player);
      // And through the bat's flight in, once the cut to it is over; but nobody is blown in the air: a second is kept to land with.
      if (flown === 'flying') {
        if (clock.state === 'running' && !minigames.isHeld) count(Math.min(seconds, Math.max(0, countdown.left - 1)));
        showCountdown();
        return;
      }
      showCountdown();
      // The bat goes first, with nobody to cut from.
      if (isToFly() && !cut && before === undefined && clock.state === 'waiting') return flyIn(false);
      // A cut waits for the page to copy the picture, then plays: the clock and the guide wait for it too.
      if (cut) {
        const isBack = cut.to === taken?.caught && playing !== undefined;
        if (!cut.isTry && !isBack && clock.state !== 'done') toSay = meanwhile(cut.to);
        hud.show(plan, clock, held(), clock.state === 'running' && !cut.isTry ? { words: isBack ? (cut.to === 'fox' ? 'Back to me…' : `Back to ${NAMES[cut.to]}…`) : `Meanwhile, ${NAMES[cut.to]}…`, mood: 'go', arrived: arrived?.words } : guiding && { words: guiding.words, mood: guiding.mood }, clock.state === 'waiting' && !cut.isTry ? `Meanwhile, ${NAMES[cut.to]}…` : before, ending());
        return;
      }
      // The offer stands: the clock waits, and the player walks one way or the other.
      if (offer) {
        const room = here = roomOf(player);
        const floor = Math.floor(player.y / 2 + 0.2) + 1;
        const spot = { room, floor, x: player.x, y: -player.z, yaw: player.yaw, height: player.y };
        const guide = { graph: graph!, storeys: castle.dressed.storeys, names: names!, marks };
        const isAtEnd = ({ path }: PlanRoute) => Math.hypot(graph!.x[path.at(-1)!] - player.x, graph!.y[path.at(-1)!] + player.z) <= OUT_REACH;
        const end = offer.out.path.at(-1)!;
        const turn = yawAlong(graph!.x[end] - spot.x, graph!.y[end] - spot.y) - (offer.byOut?.facing ?? spot.yaw);
        offer.byOut = guideOn(guide, offer.byOut, -1, offer.out, outAct(offer.outBy, sideWords(Math.atan2(Math.sin(turn), Math.cos(turn))), isAtEnd(offer.out)), spot, seconds).state;
        offer.byDeeper = guideOn(guide, offer.byDeeper, -2, offer.deeper, 'on', spot, seconds).state;
        const isOutside = room === undefined && !castle.dressed.storeys.isInside(castle.dressed.storeys.cellAt(player.x, -player.z));
        const taken = offerTaken({ ...offer.byOut, isAtEnd: isAtEnd(offer.out), isOutside }, { ...offer.byDeeper, isAtEnd: isAtEnd(offer.deeper) });
        if (taken === 'out') {
          leave(false, isOutside ? end : undefined);
          // Nobody has any way left to go: they get away from where they are.
          if (clock.state === 'done') return getAway(Math.max(0, clock.beat - 1), player);
        }
        else if (taken === 'deeper') goDeeper();
        else {
          const way = offerWay(offer.byOut, offer.byDeeper, offer.outBy, offer.deeperTo);
          toSay = offered(way, offer.byOut.still);
          hud.show(plan, clock, held(), { words: offer.words, mood: 'go', arrived: arrived?.words, offer: { ...offer.view, way } });
          return;
        }
      }
      // Whoever got in first is not whose beat is first.
      const first = plan.beats[0]?.who;
      if (clock.state === 'waiting' && before === undefined && playing && first && first !== playing) {
        // By the plan, as between any two scenes: no beat is done yet.
        changing = { beat: -1, player, isOn: false, isFlown: first === 'bat' && flight !== undefined && flown === 'not yet' };
        return;
      }
      const room = here = roomOf(player);
      if (prisoners.size && before === undefined) lookOut(player, seconds);
      // The clock starts at the gate, on the first step into the castle's own rooms; or for one who starts inside, as they set out.
      if (clock.state === 'waiting' && before === undefined && (playing ? hasSetOut(player) || isOver : room !== undefined)) {
        clock = { ...atTheGate(clock), elapsed: owed };
        // What the climb took beyond its par comes off the time in hand.
        countdown = runDown(countdown, owed);
      }
      if (clock.state === 'running') {
        passTheCrown(player);
        pastTheGaoler(player, room, seconds);
      }
      const isRidden = game?.beat === clock.beat && plan.beats[clock.beat]?.game?.name === RIDE_NAME;
      if (leaving?.isBlown && clock.state === 'running' && scrambleOn(seconds, player, isRidden)) return;
      const [beatBefore, wasRunning] = [clock.beat, clock.state === 'running'];
      if (clock.state === 'running') {
        const beat = plan.beats[clock.beat];
        // The guard on the stairs is met besides whatever else the beat has, which may still come.
        if (game?.isMeeting && game.isOver && !taken && !rescue) game = undefined;
        if (beat.onStairs && metOnStairs !== clock.beat && meetsGuard(beat.onStairs, castle.dressed, room, player)) {
          metOnStairs = clock.beat;
          beginGame({ name: 'evade', ...beat.onStairs }, true);
          if (!game!.isOver) return;
        }
        if (beat.game && game?.beat !== clock.beat && beginsAt(beat.game, room, player)) {
          beginGame(beat.game);
          if (!game!.isOver) return;
        }
        if (playing === 'mouse' && goIn(player)) return;
        handKeys(player);
        openWindows(player, seconds);
        openDoors(player, seconds);
        if (throwLever(player)) return;
        if (goUp(player)) return;
        // Whoever is locked up is let out by going up to their keys, and then to their door.
        let isFree = false;
        const { dungeon } = castle;
        if (beat.friend && dungeon) {
          const hadKeys = dungeon.keys.isTaken;
          const isOpen = dungeon.cells[beat.friend.cell].door.share >= 1;
          if (isPlayed(beat.friend) && !isOpen && isToBegin(beat.friend, player)) {
            beginOpening(beat.friend);
            if (!game!.isOver) return;
          }
          isFree = isPlayed(beat.friend) ? isOpen : letOut(dungeon, beat.friend, player, seconds);
          if (dungeon.keys.isTaken && !hadKeys) cue('right');
          if (isFree) {
            freed = comingOut(dungeon, beat.friend, castle.level);
            prisoners.delete(beat.friend.who);
            if (beat.isBackup && taken) {
              give(onwardSeconds(onward));
              setPhase(taken, 'sprung');
            }
          }
        }
        // A thing is taken by walking up to it.
        const thing = beat.item && things.find(({ at }) => at === beat.item!.at);
        if (thing && !thing.isTaken && Math.hypot(thing.at.x - player.x, thing.at.z - player.z) <= HEIST.reach && Math.abs(thing.at.y - player.y) < 1.2) thing.isTaken = true;
        // The countdown, not the running total, blows the plan.
        // A beat in which a link's key comes to somebody is done only once it has.
        const handed = keys.find(({ key }) => key.hands.some(({ beat: own }) => own === clock.beat))?.handed;
        const isDone = !isToGoUp() && kindOf(beat.kind).isDone(beat, { room, hasItem: thing?.isTaken ?? false, opened: doors.some(({ door, share, isHeld }) => door.by === clock.beat && share > 0 && !isHeld) || windows.some(({ window, share }) => window.by === clock.beat && share > 0), handed, isGameOver: game?.beat === clock.beat && game.isOver, isFree }) && (beat.hand === undefined || (handed ?? 0) >= beat.hand);
        clock = tick(plan, clock, seconds, isDone, Infinity);
        // Once the beat with a link's shot is done, its room's lamps are out, and stay out.
        darken();
        // Not in the picture a beat ends in: the next scene's time is added once the player is in it, where they see it added.
        if (clock.beat === beatBefore) count(seconds);
      }
      arrived = arrived && arrived.left > seconds ? { ...arrived, left: arrived.left - seconds } : undefined;
      // Only on the picture a beat ends in: once the heist is over, there is no beat to read.
      if (wasRunning && (clock.beat !== beatBefore || clock.state === 'done')) {
        // A door that was to be unbarred in it is open, however they got on: whoever it was for would be stuck before it.
        for (const one of doors) if (one.door.by === beatBefore && one.share === 0) {
          one.share = 1;
          castle?.shut.delete(one.door);
        }
        if (plan.beats[beatBefore].game && game?.beat !== beatBefore) {
          missed.add(beatBefore);
          slips.note(beatBefore);
        }
        // A beat done: its place said for a moment, the bigger moment.
        const place = names!.get(plan.beats[beatBefore].where.room);
        // But the beat that the plan was blown on was not done.
        if (leaving?.blownOn === beatBefore) arrived = undefined;
        else {
          arrived = { words: place ? `${called(place)[0].toUpperCase()}${called(place).slice(1)}` : 'There', left: ARRIVED };
          cue('arrived');
        }
        // The end of the heist: each of them getting away, whoever has the crown last, but for those already seen to.
        if (clock.state === 'done' && playing) {
          return getAway(beatBefore, player);
        }
        // The end of a round, and another after it: the offer to leave or go deeper.
        if (clock.state === 'running' && !leaving && isRoundEnd(plan, beatBefore)) offer = offerAfter(beatBefore, player);
        if (offer) {
          changing = { beat: beatBefore, player, isOn: false, isOffer: true };
          return;
        }
      }
      // The next beat is somebody else's: the player goes on as them, the place just reached still said.
      const next = plan.beats[clock.beat]?.who;
      if (playing && next && next !== playing && clock.state === 'running') {
        goHome();
        // Not the beat before this picture: at an offer the clock went on some pictures ago, and that scene's end was seen then.
        changing = { beat: clock.beat - 1, player, isOn: false, isSeen: hasOffered, isFlown: next === 'bat' && flight !== undefined && flown === 'not yet' && !leaving };
        hasOffered = false;
        arrived = undefined;
        return;
      }
      // Blown, there is no way that lets anybody out, so none is told: only to run.
      if (leaving?.isBlown && clock.state === 'running') {
        guiding = undefined;
        toSay = { words: RUN, step: 'blown' };
        hud.show(plan, clock, held(), { words: RUN, mood: 'go', isRun: true });
        return showCountdown();
      }
      // Before they set out, the first line, as the player stands and faces there: told anew each picture, for nothing is done yet.
      let setting: Guiding | undefined;
      if (clock.state === 'running' || (clock.state === 'waiting' && playing && before === undefined)) {
        const beat = plan.beats[clock.beat];
        const act = kindOf(beat.kind).act(names!.get(beat.where.room)!, beat.item, beat.friend, doorFrom(beat, player));
        const floor = Math.floor(player.y / 2 + 0.2) + 1;
        const told = guideOn({ graph: graph!, storeys: castle.dressed.storeys, names: names!, marks, onward: (from) => onwardFrom(graph!, beat, from, isGameToCome(beat, room)) }, clock.state === 'running' ? guiding : undefined, clock.beat, beat.route, act, { room, floor, x: player.x, y: -player.z, yaw: player.yaw, height: player.y }, seconds);
        if (clock.state === 'running') guiding = told.state;
        else setting = told.state;
        // A beat's place reached ends a walk at once: its own cue is the beat's.
        if (clock.state === 'running') for (const one of told.cues) if (one !== 'arrived') cue(one);
      }
      showCountdown();
      // In the room of a door to unbar, the line is that and no more: the door is there to be seen.
      // So for whoever opens one, sent for it or passing it anyway, while they are in the room it is barred from.
      const lineAtDoor = clock.state !== 'running' || leaving?.isBlown ? undefined : doors.flatMap(({ door, share }) => {
        if (door.by !== clock.beat || share > 0 || door.lock === 'key') return [];
        return door.isMouses && playing === 'mouse' && room === door.other ? [DOOR_LINES.mouses] : room === door.room ? [DOOR_LINES.near] : [];
      })[0] ?? (clock.state === 'running' && !leaving?.isBlown && windows.some(({ window, share }) => window.by === clock.beat && share === 0 && room === window.room) ? WINDOW_LINES.near : undefined);
      // And in the kitchen of a dinner that somebody waits for, the lever is told of until it is pulled.
      const cooks = cooksNow(plan, clock);
      const isToPull = !leaving && cooks !== undefined && room === cooks.where.room && !isDinnerUp(machinesInPlay(castle.dressed));
      const atLift = !leaving && clock.state === 'running' && plan.beats[clock.beat] ? lineAtLift(plan.beats[clock.beat], castle.dressed, room, player) : undefined;
      const atClock = !leaving && clock.state === 'running' && plan.beats[clock.beat] ? lineAtClock(plan.beats[clock.beat], room, player) : undefined;
      // And near a link's key, what is done with it.
      const keyWords = clock.state === 'running' && !leaving ? keyLine(player, room) : undefined;
      keyLineNow = keyWords;
      const near = keyWords ?? lineAtDoor ?? (isToPull ? LEVER_LINE : isToGoUp() ? WAITER_WORDS.near : undefined) ?? atClock ?? atLift;
      const words = guiding && (near ?? guiding.words);
      const shown = setting ?? (clock.state === 'running' ? guiding : undefined);
      if (shown) toSay = guided(shown, near ?? shown.words, player.y);
      hud.show(plan, clock, held(), (setting && { words: setting.words, mood: setting.mood }) ?? (guiding && { words: words!, mood: guiding.mood, ticked: guiding.ticked?.words, arrived: arrived?.words, floors: clock.state === 'running' ? plan.beats[clock.beat].where.floor - (Math.floor(player.y / 2 + 0.2) + 1) : 0 }), before, ending());
    },
    reset: () => reset(),
    endOf(i) {
      const beat = plan?.beats[i];
      if (!beat || !graph) return undefined;
      const end = beat.route.path.at(-1)!;
      // Somebody is let out by the keys, and then at their door; Mouse goes to the door at once, for its lock.
      const [dungeon, { friend }] = [castle?.dungeon, beat];
      if (friend && dungeon) {
        const [{ x, z, yaw }, far] = dungeon.keys.isTaken || (isPlayed(friend) && friend.by === 'lock') ? [dungeon.cells[friend.cell].door, 0.6] : [dungeon.keys, 0.4];
        return { x: x - Math.sin(yaw) * far, y: dungeon.cells[friend.cell].door.y, z: z - Math.cos(yaw) * far };
      }
      // Mouse goes on from the landing to the clock that she sets going.
      if (beat.kind === 'mend' && beat.game?.from) return beat.game.from;
      const y = Number.isNaN(graph.height[end]) ? (graph.floor[end] - 1) * 2 : graph.height[end];
      const stand = beat.item?.stand;
      // A door to unbar is reached on its barred side, close enough to lift the bar.
      const door = beat.kind === 'unbar' ? doors.find(({ door: own }) => own.by === i)?.door : undefined;
      if (door) return { x: door.at[0] + door.out[0] * DOOR_REACH * 0.6, y, z: -(door.at[1] + door.out[1] * DOOR_REACH * 0.6) };
      // A window to open is reached from inside, where Bat comes down.
      const window = beat.kind === 'unlatch' ? windows.find(({ window: own }) => own.by === i)?.window : undefined;
      if (window) return { ...window.inside };
      // Where a link's key is to be had next in this beat: under its nail, or where the one who has it, or the one it goes
      // to, was left. Once it has come to them, the beat's own end.
      const one = beat.hand !== undefined ? keys.find(({ key: own }) => own.hands.some(({ beat: at }) => at === i)) : undefined;
      if (one && one.handed < beat.hand!) {
        const { hands, at, facing } = one.key;
        if (one.handed === 0) return { x: at.x + facing[0] * 0.5, y: at.y - LINK_KEY.high, z: at.z - facing[1] * 0.5 };
        const [holder, next] = [hands[one.handed - 1].who, hands[one.handed].who];
        const spot = spots.get(beat.who === next ? holder : next);
        if (spot) return { x: spot.x, y: spot.y, z: spot.z };
      }
      return stand ? { x: stand.x, y, z: -stand.y } : { x: graph.x[end], y, z: -graph.y[end] };
    },
  };
}
