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
import { DOOR_LINES, LINK_KEY, WINDOW_LINES, withDarkLink, withLinks } from './links';
import { barredNow, beenHere, darken, DOOR_REACH, handKeys, keyLine, openDoors, openWindows, swingDoors, type LinksNow } from './linksInPlay';
import { createLevers } from '../machines/levers';
import { LEVERS, WINCH } from '../castle/drawnBridges';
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
import { isSameRope } from '../ropes/ropes';
import { findBatsWayIn, isByRope, startsIn, withRopeKept, withWayIn, type BatRope } from './batRope';
import { gliding } from '../minigames/glide/onPage';
import { overRoofs } from '../minigames/roofs/overPage';
import { findOpeningClimb, OPENING_ROUND, startsOver, type OpeningClimb } from './openingClimb';
import type { MinigamePlay } from '../minigames/play';
import { minigameNamed } from '../minigames/minigames';
import { setStanding, type Standing } from '../minigames/standing';
import { HARDNESS, paced, type HardnessChoice } from './hardness';
import { HEIST, planningShare } from './measures';
import { called, clearOf, marksOf, nameRooms, type Mark, type NamedRoom } from './places';
import { bearing, cue, guideOn, sideWords, type Guiding, yawAlong } from './guide';
import { chooseCut, CUT_CHOICES, CUT_KINDS, CUT_NAMES, cutFromAddress, HURRIED, wipeFrom, type CutChoice, type CutKind } from './cuts';
import type { CutPhase } from './cutView';
import type { Doing } from '../crew/acts';
import type { CrewName } from './ask';
import { atTheBars, comingOut, isAtDoor, letOut, WHISPERS, type Freed, type Friend } from './friend';
import type { Beat, Plan, PlanRoute, Start } from './plan';
import { crewDeeds, endingHeadline, endingWords, endOf, type HeistEnd, furtherIn, inHandWords, isRoundEnd, leavingBeats, nextRoundThings, offerHeld, offerNext, offerTaken, outAct, outByWords, offerWay, offerWords, roundOf, springerOf, worth } from './rounds';
import type { OfferView } from './hud';
import { roundShut } from './walledUp';
import { begunFrom, isGathered, onwardFrom, shortOf, standsBeside } from './goingOn';
import { gaolerOf } from '../guards/live';
import { createLightSleeper, SLEEPER, SLEEPER_SAYS } from './lightSleeper';
import { createScramble } from './blown';
import { createOfferChoice, type Answer } from './offering';
import type { ToSay } from '../narrator/turns';
import { forTheEye, guided, meanwhile, offered, READS } from './spoken';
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
/** By no lever at all. */
const NOWHERE = { x: 1e6, y: 0, z: 1e6 };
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

/** What a heist has, from one moment to the next: the fields of `heist` in `createHeistPlay`, each said of where it is set there; for its parts in other files to be given (#386). */
export interface HeistNow {
  choice: CutChoice;
  castle: OpenCastle | undefined;
  graph: NavGraph | undefined;
  attempt: number;
  toldToo: () => readonly string[];
  clearing: ((ms: number) => boolean) | undefined;
  seeking: ReturnType<typeof findOpeningClimb> | undefined;
  drawnAt: ReturnType<typeof performance.now>;
  openingClimb: OpeningClimb | 'looking' | undefined;
  seekingFlight: ReturnType<typeof findBatsWayIn> | undefined;
  flight: BatFlight | BatRope | undefined;
  flown: 'not yet' | 'flying' | 'done';
  owed: number;
  isOver: boolean;
  placing: ReturnType<typeof placeScenes> | undefined;
  seekingRide: RideSought | undefined;
  filmingRide: LaidTray['film'] | undefined;
  gone: 'not yet' | 'there' | 'no place' | 'nowhere';
  made: Plan | undefined;
  plan: Plan | undefined;
  names: ReadonlyMap<string, NamedRoom> | undefined;
  marks: ReadonlyMap<string, readonly Mark[]> | undefined;
  clock: ReturnType<typeof startClock>;
  countdown: ReturnType<typeof startCountdown>;
  isCounting: boolean;
  things: ThingToTake[];
  doors: DoorInPlay[];
  keys: KeyInPlay[];
  windows: WindowInPlay[];
  keyLineNow: string | undefined;
  ropeLeft: Plan['rope'];
  guiding: Guiding | undefined;
  arrived: { words: string; left: number } | undefined;
  starts: Start[];
  spots: Map<CrewName, Spot>;
  playing: CrewName | undefined;
  seen: Player | undefined;
  toSay: ToSay | undefined;
  here: string | undefined;
  game: { beat: number; isOver: boolean; /** The guard on the stairs, who is met besides the beat's own. */ isMeeting?: boolean } | undefined;
  standing: Map<number, Standing>;
  shutNow: readonly ShutWay[];
  hasSeenCrown: boolean;
  cameFrom: { who: CrewName; at: Spot } | undefined;
  isWarned: boolean;
  tolls: boolean;
  seekingRescue: Generator<void, void> | undefined;
  rescue: Rescue | undefined;
  isNobodyNear: boolean;
  locked: LockedUp | undefined;
  asleep: readonly GuardBody[];
  metOnStairs: number | undefined;
  stairTime: number;
  isOnStairs: boolean;
  isLifted: boolean;
  taken: { caught: CrewName; rescuer: CrewName; /** His way with them. */ route: PlanRoute; rescue?: Rescue; phase: CaptureView['phase']; home: Spot | undefined; at(): { x: number; y: number; z: number }; /** A cut to the rescuer is under way. */ isComing: boolean } | undefined;
  onward: number;
  cut: Cut | undefined;
  changing: { beat: number; player: Player; isOn: boolean; /** Its thing has been seen to be taken already. */ isSeen?: boolean; /** The picture opens on them, and the first of the way is told. */ isOpening?: boolean; /** The offer, made on the plan: then the same one goes on. */ isOffer?: boolean; /** The next is the bat's first, which begins in the sky: a cut takes it there from over the castle. */ isFlown?: boolean; /** Somebody has been caught, and is being locked up: then who, from where, and where whoever springs them begins. */ locks?: { own: LockedUp; from: { x: number; z: number }; begins: Spot; /** Which slip of the heist it is. */ nth: number }; /** The end of the heist: then who is still to be seen getting away, and whether that has been shown. */ end?: { who: CrewName[]; isOver: boolean }; /** Something has been taken by one who goes straight on: only that is to be seen. */ isTake?: boolean; /** The middle of a scene: somebody was caught, and the plan has another line for that. */ bend?: { nth: number; rescue: Rescue } } | undefined;
  hasOffered: boolean;
  changes: number;
  away: Set<CrewName>;
  prisoners: Map<CrewName, number>;
  freed: Freed | undefined;
  lines: { words: string; who: CrewName }[];
  lineLeft: number;
  seenBy: Set<CrewName>;
  waved: number;
  isGameShut: boolean;
  met: Set<CrewName>;
  offer: { words: string; view: Omit<OfferView, 'way'>; out: PlanRoute; outBy: string; deeper: PlanRoute; deeperTo: string; byOut?: Guiding; byDeeper?: Guiding } | undefined;
  leaving: { round: number; rounds: number; isBlown: boolean; left: ThingKind[]; blownOn?: number } | undefined;
  openWays: { of: NavGraph; beat: number; shut: readonly ShutWay[]; ways: NavGraph } | undefined;
  reading: { words: string; of: string; ago: number } | undefined;
}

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
  /** What the heist has now: each field is set where it is first said what it is (#386). */
  const heist = {} as HeistNow;

  heist.choice = cutFromAddress(globalThis.location?.search ?? '') ?? (CUT_CHOICES.find((one) => one === store?.getItem('castle heist cuts')) ?? 'moment');
  const cuts = document.createElement('label');
  cuts.className = 'heist-cuts';
  cuts.innerHTML = `Cuts <select id="heist-cuts">${CUT_CHOICES.map((one) => `<option value="${one}">${one === 'moment' ? 'by the moment' : CUT_NAMES[one]}</option>`).join('')}</select> <button type="button" id="heist-try-cut">Try a cut</button>`;
  panel.insertBefore(cuts, before);
  const chooser = cuts.querySelector('select')!;
  chooser.value = heist.choice;
  chooser.addEventListener('change', () => {
    heist.choice = chooser.value as CutChoice;
    store?.setItem('castle heist cuts', heist.choice);
    chooser.blur();
  });
  const answering = createOfferChoice(panel, before, store, globalThis.location?.search ?? '');
  cuts.querySelector('button')!.addEventListener('click', (event) => {
    (event.currentTarget as HTMLElement).blur();
    tryCut();
  });

  heist.castle = undefined;
  heist.graph = undefined;
  heist.attempt = 0;
  heist.toldToo = () => [];
  heist.clearing = undefined;
  /** The search for the climb it opens with, while it goes on, and what it found. */
  heist.seeking = undefined;
  /** When the last picture was drawn. */
  heist.drawnAt = performance.now();
  heist.openingClimb = undefined;
  /** The same for the bat's flight in; what became of it since the heist began. */
  heist.seekingFlight = undefined;
  heist.flight = undefined;
  heist.flown = 'not yet';
  /** Seconds that the way in cost, on the clock from its start. */
  heist.owed = 0;
  /** The player has come over the top as the one who goes first: the clock starts there. */
  heist.isOver = false;
  /** The minigames being placed in the plan, once it is told. */
  heist.placing = undefined;
  /** Leaving: Dog's ride down on her way out, being looked for. */
  heist.seekingRide = undefined;
  heist.filmingRide = undefined;
  /** For `?try=`: whether the heist has gone to the beat with the minigame that is asked for, or its castle has no place for it. */
  heist.gone = 'not yet';
  /** As it was made, and as it is played, by how hard it is to be. */
  heist.made = undefined;
  heist.plan = undefined;
  heist.names = undefined;
  heist.marks = undefined;
  heist.clock = startClock();
  heist.countdown = startCountdown(0);
  /** Whether the countdown ran in the last picture. */
  heist.isCounting = false;
  heist.things = [];
  /** The links' doors, and how far each is open. */
  heist.doors = [];
  /** The links' keys, and how many hands each has reached. */
  heist.keys = [];
  /** The links' windows, and how far each is open. */
  heist.windows = [];
  /** The rooms the links have left dark so far: their lamps shot out. */
  const dark = new Set<string>();
  /** The line about a link's key given in place of the way's, in the last picture, if any. */
  heist.keyLineNow = undefined;
  /** What a lever opens is found shut, until whoever is played comes up to it. */
  const levers = createLevers();
  /** The beats in which Mouse has gone up with the dinner. */
  const ridden = new Set<number>();
  /** The plan's rope, once it is there. */
  heist.ropeLeft = undefined;
  heist.guiding = undefined;
  /** The place of the beat just done, said for a moment as the next begins. */
  heist.arrived = undefined;
  /** For a castle built round its heist: where each of the crew starts, where each is now, and whose beat it is. */
  heist.starts = [];
  heist.spots = new Map<CrewName, Spot>();
  heist.playing = undefined;
  heist.seen = undefined;
  heist.toSay = undefined;
  heist.here = undefined;
  /** The beat whose minigame has begun, and whether it is over. */
  heist.game = undefined;
  /** What the plan's minigames are played with, by their beats, and what of it is shut now. */
  heist.standing = new Map<number, Standing>();
  heist.shutNow = [];
  /** The beats done whose minigame was never met, or was gone round. */
  const missed = new Set<number>();
  const slips = createSlips();
  /** Whether the crown has been spoken of already, by one who only passed it; and where whoever is next stood until the offer was taken. */
  heist.hasSeenCrown = false;
  heist.cameFrom = undefined;
  /** Whoever is asleep at the dungeon's table, where he can be woken; and whether they have been told so. */
  const sleeper = createLightSleeper();
  heist.isWarned = false;
  const scramble = createScramble();
  heist.tolls = false;
  /** While a scene past the guards is played: who would come if they were caught there, once that is known. */
  heist.seekingRescue = undefined;
  heist.rescue = undefined;
  heist.isNobodyNear = false;
  /** And if nobody can, or whoever comes is too late, how they are locked up and sprung. */
  heist.locked = undefined;
  /** Somebody has been caught in it: how that goes, where the one who has come for them waited, and the guard who has them. */
  heist.asleep = [];
  /** The beat in which the guard on the stairs has been met. */
  heist.metOnStairs = undefined;
  /** How long he has gone his round for. */
  heist.stairTime = 0;
  /** Whether he is there now; and whether somebody is being taken up past him. */
  heist.isOnStairs = false;
  heist.isLifted = false;
  heist.taken = undefined;
  /** How much further the beat that was broken off is from the jail than from where they were caught. */
  heist.onward = 0;
  /** The cut waiting or playing; who has been met; after the crown, the others still to be seen, and how long till the next. */
  heist.cut = undefined;
  /** The scene done, by its beat, and whether the next of the crew is played already. */
  heist.changing = undefined;
  /** An offer has just been taken, to go deeper. */
  heist.hasOffered = false;
  /** How many changes there have been since the start. */
  heist.changes = 0;
  /** Who is out of the castle, and so is not drawn in it. */
  heist.away = new Set<CrewName>();
  /** Who is locked up, in which of the dungeon's cells. */
  heist.prisoners = new Map<CrewName, number>();
  /** The one who has just been let out, until that is seen; what is still to be said; who has seen the player; and for how long there has been waving. */
  heist.freed = undefined;
  heist.lines = [];
  /** For how long the line just said is still on the screen, in seconds: the next waits for it, but for one that cannot wait. */
  heist.lineLeft = 0;
  const speak = (who: CrewName, words: string, isUrgent = false) => { [heist.lines, heist.lineLeft] = isUrgent ? [[{ who, words }], 0] : [[...heist.lines, { who, words }], heist.lineLeft]; };
  heist.seenBy = new Set<CrewName>();
  const whispered = new Set<CrewName>();
  heist.waved = 0;
  /** What opens the friend's cell cannot be played in this castle after all. */
  heist.isGameShut = false;
  heist.met = new Set<CrewName>();
  /**
   * After a round, the offer (rounds.ts): its words, and the guide along each way, out and deeper. Then, once taken or
   * blown, leaving: after which round, whether blown, and what was left further in.
   */
  heist.offer = undefined;
  heist.leaving = undefined;
  const hud = createHeistHud(page, () => heist.names, () => {
    again();
    reset();
  });

  /** Nobody is locked up, or has lately been. A castle's cells go by number, and the next castle may have fewer. */
  function emptyCells() {
    [heist.prisoners, heist.freed, heist.lines, heist.lineLeft, heist.seenBy, heist.waved] = [new Map(), undefined, [], 0, new Set(), 0];
    whispered.clear();
    heist.isGameShut = false;
  }

  function reset(isAgain = true) {
    heist.attempt++;
    if ((heist.game && !heist.game.isOver) || heist.flown === 'flying') minigames.stop();
    heist.flown = 'not yet';
    [heist.game, heist.owed, heist.isOver] = [undefined, 0, false];
    missed.clear();
    slips.clear();
    [heist.hasSeenCrown, heist.cameFrom, heist.isWarned] = [false, undefined, false];
    sleeper.reset();
    scramble.stop();
    heist.tolls = false;
    forgetCapture();
    [heist.seekingRide, heist.filmingRide] = [undefined, undefined];
    heist.clock = startClock();
    [heist.countdown, heist.isCounting] = [startCountdown(SLACK ?? HARDNESS[hardness.now].inHand), false];
    heist.plan = heist.made && paced(heist.made, HARDNESS[hardness.now].times);
    heist.guiding = undefined;
    heist.arrived = undefined;
    [heist.cut, heist.changing, heist.offer, heist.leaving, heist.away, heist.hasOffered, heist.changes] = [undefined, undefined, undefined, undefined, new Set(), false, 0];
    heist.castle?.dungeon?.reset();
    heist.castle?.snuffed.clear();
    if (heist.castle) {
      openAgain(heist.castle.dressed);
      const train = trainIn(heist.castle.dressed.machines);
      if (train) putTogether(train);
      if (heist.plan) standForHeist(heist.plan, heist.castle.dressed);
    }
    heist.castle?.ropes.clear();
    heist.ropeLeft = undefined;
    emptyCells();
    [heist.metOnStairs, heist.stairTime] = [undefined, 0];
    if (heist.castle?.dungeon) for (const { friend } of heist.plan?.beats ?? []) if (friend) heist.prisoners.set(friend.who, friend.cell);
    heist.things = (heist.plan?.beats ?? []).flatMap(({ item }) => (item ? [{ kind: item.kind, at: item.at, turn: item.turn, isTaken: false }] : []));
    // The links' doors: shut and barred again, and solid (the castle's shut ways) until they are wholly open.
    for (const { door } of heist.doors) heist.castle?.shut.delete(door);
    // What Dog is to ram stands there by itself, and is solid until she is through (dogBreaks.ts).
    heist.doors = (heist.plan?.doors ?? []).filter(({ lock }) => lock !== 'ram').map((door) => ({ door, share: 0 }));
    for (const { door } of heist.doors) heist.castle?.shut.add(door);
    heist.keys = (heist.plan?.keys ?? []).map((key) => ({ key, handed: 0 }));
    heist.windows = (heist.plan?.windows ?? []).map((window) => ({ window, share: 0 }));
    dark.clear();
    levers.reset();
    ridden.clear();
    heist.castle?.greatDoors.again();
    resetFloorLevers();
    // Those of the castle's own are drawn as they move, and not twice.
    takeDown('heist', heist.castle?.dressed, heist.doors.flatMap(({ door: { leaves = [] } }) => leaves.map(({ piece }) => piece)));
    showInPlay();
    standThings();
    toTheStart(isAgain);
  }

  /** Everybody at their way in, and the player as the first of them; or where they have got to, if they are already. */
  function toTheStart(isAgain = true) {
    heist.spots = new Map(heist.starts.map(({ who, at, yaw }) => [who, { ...at, yaw }]));
    for (const [who, cell] of heist.prisoners) heist.spots.set(who, atTheBars(heist.castle!.dungeon!, cell, heist.castle!.level));
    const first = heist.plan?.beats[0]?.who ?? heist.starts[0]?.who;
    if (!isAgain && first === heist.playing) return;
    heist.playing = first;
    heist.met = new Set(heist.playing ? [heist.playing] : []);
    if (heist.playing) playAs(heist.playing, heist.spots.get(heist.playing));
  }

  /**
   * A cut to `to`, once the player stands (never in the air, on a rope or on a wall): its kind by the moment, or as asked.
   * The page then copies the picture and begins it.
   */
  function cutTo(to: CrewName, player: Player, kind?: CutKind) {
    if (!player.standing || !heist.plan) return;
    const at = heist.spots.get(to);
    const beat = heist.plan.beats[heist.clock.beat];
    // The side the next of the crew sets off to, by the first steps of their way as they face.
    const step = beat && beat.who === to && heist.graph ? beat.route.path[Math.min(3, beat.route.path.length - 1)] : undefined;
    const side = at && step !== undefined && heist.graph ? wipeFrom(bearing({ x: at.x, y: -at.z }, at.yaw, { x: heist.graph.x[step], y: heist.graph.y[step] })) : 'right';
    // Leaving, the cuts are quick.
    const chosen = heist.choice !== 'moment' ? heist.choice : kind ?? (heist.leaving ? 'straight' : chooseCut({ to, isFirstMeeting: !heist.met.has(to), left: heist.countdown.left, isSudden: heist.plan.beats[heist.clock.beat - 1]?.kind === 'pick up' }));
    heist.cut = { kind: chosen, to, from: heist.playing, side, isPlaying: false, isTry: false };
  }

  /** Whoever was locked up here, once they are out. */
  const sprung = (): CrewName | undefined => (heist.plan?.friend && heist.castle?.dungeon && !heist.prisoners.has(heist.plan.friend) ? heist.plan.friend : undefined);

  /** Those behind bars who see the player come: they wave, and the first time, whisper. */
  function lookOut(player: Player, seconds: number) {
    heist.waved += seconds;
    for (const [who] of heist.prisoners) {
      const at = heist.spots.get(who);
      if (!at) continue;
      const [dx, dy, dz] = [player.x - at.x, player.y - at.y, player.z - at.z];
      const far = Math.hypot(dx, dz);
      if (Math.abs(dy) > 1.5 || far > SEES || far < 0.01) { heist.seenBy.delete(who); continue; }
      // Between the bars, over the door's own solid.
      const [ux, uz] = [dx / far, dz / far];
      const past = Math.min(far, THROUGH);
      const isHidden = far > past && heist.castle!.level.cast?.(at.x + ux * past, at.y + 0.6, at.z + uz * past, ux, 0, uz, far - past) !== undefined;
      if (isHidden) { heist.seenBy.delete(who); continue; }
      if (!heist.seenBy.has(who)) heist.waved = 0;
      heist.seenBy.add(who);
      if (!whispered.has(who)) speak(who, WHISPERS[who]);
      whispered.add(who);
    }
  }

  /** The crown, passed before its time: it is for last, and whoever passes it says so, once. */
  function passTheCrown({ x, y, z }: Player) {
    if (heist.hasSeenCrown || heist.leaving || !heist.playing || !heist.castle || heist.plan?.beats.slice(0, heist.clock.beat + 1).some(({ item }) => item?.kind === 'Crown')) return;
    const crown = heist.things.find(({ kind, isTaken }) => kind === 'Crown' && !isTaken);
    if (!crown || Math.abs(crown.at.y - y) > 1.5) return;
    const [dx, dy, dz] = [crown.at.x - x, crown.at.y + 0.1 - (y + 0.7), crown.at.z - z];
    const far = Math.hypot(dx, dy, dz);
    // What it stands on may be in the way of its foot, but no wall.
    if (far > CROWN_SEEN || heist.castle.level.cast?.(x, y + 0.7, z, dx / far, dy / far, dz / far, far - 0.3) !== undefined) return;
    heist.hasSeenCrown = true;
    speak(heist.playing, LATER);
  }

  /** By the gaoler's table: whoever runs there rouses him, and whoever he sees then is had up, for so many seconds. */
  function pastTheGaoler(player: Player, room: string | undefined, seconds: number) {
    const dungeon = heist.castle?.dungeon;
    const gaoler = heist.castle && gaolerOf(heist.castle.dressed);
    if (!dungeon || !gaoler?.canWake || !heist.playing || !heist.castle) return;
    if (!heist.isWarned && room === dungeon.room) {
      heist.isWarned = true;
      speak(heist.playing, SLEEPER_SAYS.near);
    }
    const { x, y, z } = gaoler.body;
    const isClear = () => {
      const [dx, dy, dz] = [player.x - x, player.y + (player.crouching ? 0.3 : 0.55) - (y + 0.65), player.z - z];
      const far = Math.hypot(dx, dy, dz);
      return heist.castle!.level.cast?.(x, y + 0.65, z, dx / far, dy / far, dz / far, far - 0.1) === undefined;
    };
    const tells = sleeper.tick(seconds, gaoler, player, isClear);
    if (!tells) return;
    speak(heist.playing, SLEEPER_SAYS[tells], true);
    if (tells !== 'sees') return;
    heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + SLEEPER.costs };
    // Once the plan is blown there is no countdown to take it off.
    if (!heist.leaving?.isBlown) heist.countdown = loseTime(heist.countdown, SLEEPER.costs);
  }

  /** Whether a beat's minigame is still to be met: not once it is over, nor once they are in its room by some other way, but for one that begins at a place in it. */
  const isGameToCome = ({ game: own }: Beat, room: string | undefined) => own !== undefined && heist.game?.beat !== heist.clock.beat && (own.from !== undefined || room !== own.room);

  /** With the keys in hand, or for Mouse in the jail with no need of them, where the door is that is left to find, as the player stands: there may be other cells. */
  function doorFrom({ friend }: Beat, { x, z, yaw }: Player): string | undefined {
    const dungeon = heist.castle?.dungeon;
    if (!friend || !dungeon || !(isPlayed(friend) && friend.by === 'lock' ? heist.here === dungeon.room : dungeon.keys.isTaken)) return undefined;
    const { door } = dungeon.cells[friend.cell];
    return sideWords(bearing({ x, y: -z }, yaw, { x: door.x, y: -door.z }));
  }

  /** Whether a cell is opened by a minigame; if that cannot be played where it is, the keys do. */
  const isPlayed = ({ by }: Friend) => by !== 'keys' && !heist.isGameShut;

  /** Whether somebody is at the lock of the friend's cell now. */
  const isPicking = () => heist.game !== undefined && !heist.game.isOver && heist.plan?.beats[heist.game.beat]?.friend?.by === 'lock';

  /** Whether the player is where that begins: Mouse at the door, and Bat in the jail with the ring in the air before him. */
  function isToBegin(friend: Friend, player: Player): boolean {
    if (friend.by === 'lock') return isAtDoor(heist.castle!.dungeon!, friend, player);
    if (heist.here !== heist.castle!.dungeon!.room) return false;
    return canTakeOff(friend.ring!, heist.castle!.level, player) || isAtDoor(heist.castle!.dungeon!, friend, player);
  }

  /** Mouse at the lock of whoever is locked up, or Bat on the wing for the keys: at its end the door stands open. */
  function beginOpening({ who, cell, by, game: asked, ring }: Friend): void {
    const own: { beat: number; isOver: boolean } = { beat: heist.clock.beat, isOver: false };
    heist.game = own;
    const { dungeon } = heist.castle!;
    const isBegun = minigames.begin(by === 'lock' ? 'fit' : () => snatching(ring!, dungeon!, NAMES[who]), asked!.round, asked!.seed, ({ seconds, noises }) => {
      own.isOver = true;
      heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + seconds + noises * HEIST.hush };
      heist.countdown = runDown(heist.countdown, noises * HEIST.hush);
      heist.guiding = undefined;
    }, dungeon!.cells[cell].room);
    if (isBegun) hud.hide();
    else [own.isOver, heist.isGameShut] = [true, true];
  }

  /** Holding on to the bars, until the door begins to go; and to whoever they see, waving through them. */
  function behindBars(who: CrewName): Doing {
    if (heist.castle!.dungeon!.cells[heist.prisoners.get(who)!].door.share > 0) return { feels: 'delighted' };
    if (!heist.seenBy.has(who)) return { play: 'behind bars' };
    return { feels: 'delighted', play: heist.waved % WAVES.every < WAVES.for ? 'waves through' : 'behind bars' };
  }

  /** The things picked up so far. */
  const held = (): ThingKind[] => heist.things.filter(({ isTaken, isLost }) => isTaken && !isLost).map(({ kind }) => kind);

  /** The best of what one of the crew has taken. */
  function loadOf(who: CrewName): ThingToTake | undefined {
    const own = (heist.plan?.beats ?? []).flatMap((beat) => (beat.who === who && beat.item ? heist.things.filter((one) => one.isTaken && !one.isLost && one.at === beat.item!.at) : []));
    return own.sort((a, b) => worth([b.kind]) - worth([a.kind]))[0];
  }

  /** The place of the graph nearest the player, in their room. */
  function placeOf(player: { x: number; y: number; z: number }, room?: string): number | undefined {
    if (!heist.graph) return undefined;
    const floor = Math.floor(player.y / 2 + 0.2) + 1;
    let best: number | undefined;
    for (let id = 0; id < heist.graph.x.length; id++) {
      if (heist.graph.kind[id] !== 'cell' || heist.graph.floor[id] !== floor || !heist.graph.next[id].length || (room !== undefined && heist.graph.room[id] !== room)) continue;
      if (best === undefined || Math.hypot(heist.graph.x[id] - player.x, heist.graph.y[id] + player.z) < Math.hypot(heist.graph.x[best] - player.x, heist.graph.y[best] + player.z)) best = id;
    }
    return best;
  }

  /**
   * After the last beat of a round, `done`: the offer to the crew as a whole, made by the one played, by walking (Ed): their
   * way out, or the way towards the next round's first place. Undefined if either cannot be walked.
   */
  function offerAfter(done: number, player: Player): typeof heist.offer {
    if (!heist.plan || !heist.graph || !heist.playing) return undefined;
    const round = roundOf(heist.plan.beats[done]);
    // Whoever was sprung goes out with the one who let them out.
    const own = heist.playing === heist.plan.friend ? springerOf(heist.plan) : heist.playing;
    const way = (heist.plan.waysOut ?? []).filter((one) => one.who === own && one.round <= round).at(-1);
    const from = placeOf(player, heist.here) ?? placeOf(player);
    const next = heist.plan.beats[done + 1];
    const deeper = from !== undefined && next ? routeTo(heist.graph, from, [next.route.path.at(-1)!]) : undefined;
    const out = from !== undefined && way ? routeTo(heist.graph, from, [way.route.path.at(-1)!]) : undefined;
    if (!out || !deeper) return undefined;
    // Each way named by where it goes, for the two may start through the same door.
    const outBy = outByWords(way!);
    const place = heist.names?.get(next.where.room);
    const [now, further, inHand] = [held(), nextRoundThings(heist.plan, done), takenOn(heist.countdown.left, keptNow())];
    const view = { held: offerHeld(now, sprung()), next: offerNext(further), time: inHandWords(inHand) };
    return { words: offerWords(now, further, inHand, sprung()), view, out, outBy, deeper, deeperTo: place ? called(place) : 'the next room' };
  }

  /** The place of the graph each of the crew stands nearest: the one played as they are, the rest where they were left. */
  function whereEach(): Map<CrewName, number> {
    const each = new Map<CrewName, number>();
    for (const [who, at] of heist.spots) {
      const place = who === heist.playing ? heist.seen && placeOf(heist.seen) : placeOf(at);
      if (place !== undefined) each.set(who, place);
    }
    if (heist.playing && heist.seen && !each.has(heist.playing)) { const place = placeOf(heist.seen); if (place !== undefined) each.set(heist.playing, place); }
    return each;
  }

  /** Leaving: the beats from here are each of the crew getting out, after this round; blown, as a scramble. `end` is where the way out ends of the one played, if they are out by it already. */
  function leave(isBlown: boolean, end?: number) {
    if (!heist.plan || !heist.graph || !heist.names) return;
    // Getting out, nobody is kept behind a door that was never opened: the crew unbar what is in their way.
    heist.castle?.greatDoors.open();
    for (const one of heist.doors) {
      one.share = 1;
      heist.castle?.shut.delete(one.door);
    }
    for (const one of heist.windows) one.share = 1;
    // Taken, the clock has moved on to the next round's first beat; blown, it is on the beat that was being played.
    const done = isBlown ? Math.min(heist.clock.beat, heist.plan.beats.length - 1) : Math.max(0, heist.clock.beat - 1);
    const round = roundOf(heist.plan.beats[done]);
    // Whoever came to the rescue leaves from there.
    if (heist.taken) heist.taken.home = undefined;
    heist.leaving = { round, rounds: new Set(heist.plan.beats.map(roundOf)).size, isBlown, left: furtherIn(heist.plan, heist.clock.beat - 1).filter((kind) => !held().includes(kind)) };
    // Whoever has yet to be played with what stands in a way is not to be, and the ways out may go by it.
    for (const own of heist.standing.values()) own.open();
    const from = whereEach();
    if (heist.playing && end !== undefined) from.set(heist.playing, end);
    const guide = { graph: heist.graph, storeys: heist.castle!.dressed.storeys, names: heist.names, marks: heist.marks };
    const ways = leavingBeats(heist.plan, round, heist.playing, guide, heist.plan.beats[done]?.hour ?? HEIST.firstHour, from);
    // After a hit with the long shot, down its rope, one after another; blown, or after a miss, the way there was before.
    const zip = isBlown ? undefined : zipLineOf(heist.plan, heist.castle!.ropes);
    const all = zip ? outByRope(ways, zip, guide, from, heist.plan.seed) : ways;
    // Blown, whoever is played runs for it, and the rest are seen to get away after them.
    const outs = isBlown ? all.filter(({ who }) => who === heist.playing) : all;
    if (isBlown) scramble.begin();
    // Blown part way through a beat, that beat is over, as long as it took: what came before still counts against the plan.
    if (isBlown && heist.clock.elapsed > 0 && heist.clock.beat < heist.plan.beats.length) heist.leaving.blownOn = heist.clock.beat;
    if (isBlown && heist.clock.elapsed > 0 && heist.clock.beat < heist.plan.beats.length) heist.clock = { ...heist.clock, beat: heist.clock.beat + 1, took: [...heist.clock.took, heist.clock.elapsed], elapsed: 0 };
    heist.plan = { ...heist.plan, beats: [...heist.plan.beats.slice(0, heist.clock.beat), ...outs] };
    heist.seekingRide = seekRide(heist.plan, heist.graph, heist.castle!.level, heist.clock.beat);
    // Everyone still at their way out (blown before anyone has gone far) is out at once.
    if (!outs.length) heist.clock = { ...heist.clock, state: 'done' };
    else if (isBlown) heist.clock = { ...heist.clock, state: 'running', elapsed: 0 };
    [heist.offer, heist.guiding] = [undefined, undefined];
  }

  /** Deeper it is: the offer is over, and whoever is next begins where it was taken. */
  function goDeeper() {
    [heist.offer, heist.guiding] = [undefined, undefined];
    heist.hasOffered = heist.playing !== undefined && heist.plan?.beats[heist.clock.beat]?.who !== heist.playing;
  }

  /**
   * Whoever is next begins where their way does by the plan: where the last round ended, or further on, where it comes to
   * somewhere new, so that nobody walks the same way again. An offer answered by walking may have been taken elsewhere.
   */
  function gather(beat: number, at: Player) {
    if (!heist.plan || !heist.graph || heist.leaving) return;
    let next = heist.plan.beats[beat];
    const { who } = next;
    const own = heist.spots.get(who);
    if (!own) return;
    if (isGathered(heist.plan, beat) && next.route.path[0] === heist.plan.beats[beat - 1].route.path.at(-1)) {
      const from = placeOf(at, heist.here) ?? placeOf(at);
      if (from !== undefined) next = begunFrom(heist.graph, next, from, HARDNESS[hardness.now].times);
      heist.plan = { ...heist.plan, beats: heist.plan.beats.map((one, i) => (i === beat ? next : one)) };
    }
    const [first] = next.route.path;
    // Not if that is where they are already, or a step or two from it, by what they took.
    const left = heist.plan.beats.slice(0, beat).filter((one) => one.who === who).at(-1)?.route.path.at(-1);
    if (who === heist.playing || first === left || Math.hypot(heist.graph.x[first] - own.x, heist.graph.y[first] + own.z) < HEIST.reach * 2) return;
    const place = standsBeside(heist.graph, next.route, at);
    heist.cameFrom = { who, at: own };
    heist.spots.set(who, { x: heist.graph.x[place], y: Number.isNaN(heist.graph.height[place]) ? at.y : heist.graph.height[place], z: -heist.graph.y[place], yaw: own.yaw });
  }

  /** The end of the heist, after a beat: each who is still inside is seen to get away. */
  function getAway(beat: number, player: Player) {
    // They are seen on the road from the gate.
    heist.castle?.greatDoors.open(true);
    if (!heist.playing) return;
    const others = [...heist.spots.keys()].filter((who) => who !== heist.playing && !heist.away.has(who) && !heist.prisoners.has(who));
    heist.changing = { beat, player, isOn: false, end: { who: heist.leaving ? [heist.playing, ...others] : [...others, heist.playing], isOver: false } };
    heist.arrived = undefined;
  }

  /** Where a blown plan ran out of time, for whoever makes the next. */
  function ranOut(): string {
    const place = heist.leaving?.blownOn === undefined ? undefined : heist.names?.get(heist.plan!.beats[heist.leaving.blownOn].where.room);
    return place ? `That one ran out of time round about ${called(place)}.` : 'That one ran out of time on the way out.';
  }

  /** At the end, what was got away with and what was left. */
  function ending(): string | undefined {
    if (!heist.plan || heist.clock.state !== 'done') return undefined;
    const rounds = heist.leaving?.rounds ?? new Set(heist.plan.beats.map(roundOf)).size;
    return endingWords(held(), heist.leaving?.left ?? [], heist.leaving?.isBlown ?? false, heist.leaving?.round ?? rounds, rounds, sprung());
  }

  /**
   * The countdown, in a picture of play: a scene just begun adds its time, then the time passes. At zero the plan is blown,
   * and the scramble out begins; leaving already, the leaving becomes the scramble. Once blown, it stops.
   */
  function count(seconds: number) {
    if (!heist.plan || heist.clock.state !== 'running' || heist.leaving?.isBlown) return;
    comeUp();
    const before = heist.countdown.scenes.length;
    heist.countdown = beginScene(heist.countdown, heist.plan, heist.clock.beat, keptNow());
    // For the music: the moment of each addition, and what is left then.
    if (heist.countdown.scenes.length > before) globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { added: heist.countdown.added!.seconds, left: heist.countdown.left } }));
    const was = heist.countdown.left;
    heist.countdown = runDown(heist.countdown, seconds);
    heist.isCounting = true;
    // The warnings, for the music and the sounds: half a minute left, and ten seconds.
    const warning = warningBetween(was, heist.countdown.left);
    if (warning) globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { warning, left: heist.countdown.left } }));
    if (heist.countdown.left > 0) return;
    // Dog's ride down is her run for it, and goes on.
    if (heist.game && !heist.game.isOver && !isRiding()) {
      minigames.stop();
      heist.game = undefined;
    }
    // Whoever a guard has gets loose in the uproar.
    if (heist.taken?.phase === 'locked up') {
      heist.prisoners.delete(heist.taken.caught);
      for (const { friend } of heist.plan.beats) if (friend?.who === heist.taken.caught) heist.castle?.dungeon?.cells[friend.cell].door.open(1);
    }
    if (heist.taken?.phase === 'led off' || heist.taken?.phase === 'locked up') setPhase(heist.taken, 'got loose');
    // Of those who are getting out already, too, only this one runs for it.
    if (heist.leaving) {
      heist.leaving.isBlown = true;
      heist.plan = { ...heist.plan, beats: heist.plan.beats.slice(0, heist.clock.beat + 1) };
      scramble.begin();
    }
    else leave(true);
  }

  /** The most that is taken on from scene to scene; for a playtest that was given more to begin with, all of it. */
  const keptNow = () => (SLACK ? Infinity : HARDNESS[hardness.now].kept);

  /** The countdown on the screen: while the clock runs, but not at the offer, which says it itself, nor once it is out. */
  function showCountdown() {
    const isShown = heist.clock.state === 'running' && !heist.offer && !heist.leaving?.isBlown;
    hud.countdown(isShown ? { left: heist.countdown.left, added: heist.countdown.added, lost: heist.countdown.lost, isFirst: heist.countdown.scenes.length === 1 } : undefined);
  }

  /** Tells the castle all of the heist's that it draws. There is one place for it, for what is left out is not drawn. */
  /** What the links are played with, just now (`linksInPlay.ts`). */
  const linksNow = (): LinksNow => ({ plan: heist.plan, castle: heist.castle, graph: heist.graph, doors: heist.doors, keys: heist.keys, windows: heist.windows, dark, clock: heist.clock, playing: heist.playing, spots: heist.spots });

  function showInPlay() {
    if (heist.castle && heist.plan) setHeistInPlay({ dressed: heist.castle.dressed, things: heist.things, signs: heist.plan.signs ?? [], doors: heist.doors, keys: heist.keys, windows: heist.windows });
  }

  /** Mouse, come up to a door with a mouse door in it, from the side that it is not barred on: in she goes, and has the bar off. */
  function goIn(player: Player): boolean {
    const one = heist.doors.find(({ door: { isMouses, by, at: [x, y, z], out }, share }) => isMouses && by === heist.clock.beat && share === 0
      && Math.hypot(player.x - x, -player.z - y) <= MOUSE_REACH && (player.x - x) * out[0] + (-player.z - y) * out[1] < 0 && Math.abs(player.y - z) < 1.2);
    if (!one || !heist.castle) return false;
    const own = { beat: heist.clock.beat, isOver: false };
    heist.game = own;
    const { level } = heist.castle;
    const isBegun = minigames.begin(() => throughMouseDoor(one, level, player, heist.plan!.beats[one.door.for].who as CrewName), 1, heist.plan!.seed, ({ seconds }) => {
      own.isOver = true;
      heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + seconds };
      heist.guiding = undefined;
    });
    if (isBegun) hud.hide();
    else own.isOver = true;
    return isBegun;
  }

  /** Whether Mouse is in the kitchen with all that she came for, and the dinner going: up with it she goes, before the beat is over. */
  function isToGoUp(): boolean {
    const beat = heist.plan?.beats[heist.clock.beat];
    if (!heist.castle || !beat?.dinner?.rides || heist.playing !== 'mouse' || heist.leaving || heist.clock.state !== 'running' || ridden.has(heist.clock.beat) || heist.here !== beat.where.room) return false;
    const thing = beat.item && heist.things.find(({ at }) => at === beat.item!.at);
    return (!thing || thing.isTaken) && isDinnerUp(machinesInPlay(heist.castle.dressed));
  }
  /** Come up to the waiter then, she gets in. */
  function goUp(player: Player): boolean {
    if (!isToGoUp() || !heist.castle) return false;
    const hatch = hatchOf(heist.castle.dressed);
    const run = hatch && machinesInPlay(heist.castle.dressed).find(({ machine }) => machine === hatch.machine);
    if (!hatch || !run) { ridden.add(heist.clock.beat); return false; }
    if (Math.hypot(hatch.part.at.x - player.x, hatch.part.at.z - player.z) > WAITER_REACH) return false;
    ridden.add(heist.clock.beat);
    const { level } = heist.castle;
    const before = heist.game;
    heist.game = { beat: -1, isOver: false };
    const isBegun = minigames.begin(() => goingUp(hatch, run, level, player, heist.plan!.seed), 1, heist.plan!.seed, ({ seconds }) => {
      heist.game = before;
      heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + seconds };
      heist.guiding = undefined;
    });
    if (isBegun) hud.hide();
    else heist.game = before;
    return isBegun;
  }
  /** A high bridge is let down only for a rope over it, and until whoever walks that has been over; and nobody who leaves finds it so. */
  const isBridgeDown = () => heist.plan?.rope !== undefined && heist.clock.state !== 'done' && heist.clock.beat <= heist.plan.rope.for && !heist.leaving;
  /** The rope is there from the end of the scene that leaves it; and the bridge comes up by itself where nobody has thrown its lever in time. */
  function tendBridge() {
    if (!heist.castle || !heist.plan) return;
    if (heist.plan.rope && heist.clock.beat > heist.plan.rope.by && heist.ropeLeft !== heist.plan.rope) {
      heist.ropeLeft = heist.plan.rope;
      const { strung } = heist.plan.rope;
      // Where he has strung it himself, it is there already.
      if (!heist.castle.ropes.all.some((one) => isSameRope(one, strung))) heist.castle.ropes.leave(strung);
    }
    if (isBridgeDown()) {
      // The lever on the near side let it down: it is over already, and stays so.
      const run = machinesInPlay(heist.castle.dressed).find(({ machine: { name } }) => name === heist.plan!.rope!.bridge);
      const near = LEVERS.find((id) => id !== heist.plan!.rope!.lever)!;
      // Down from the first, though nobody has walked anywhere yet: Bat comes to it over the roofs.
      if (run) levers.come([run], NOWHERE, false);
      if (run && !run.faultOf(near)) run.fail(near, 'jammed');
      if (run?.movedOf(near) !== 1) run?.put(near, 1);
      return;
    }
    for (const run of machinesInPlay(heist.castle.dressed)) if (run.machine.parts.some(({ id }) => id === WINCH) && (run.faultOf(WINCH) === 'shut' || LEVERS.some((id) => run.faultOf(id)))) for (const id of [WINCH, ...LEVERS]) run.mend(id);
  }

  /** Whoever is played, come up to a machine's lever that is still to be thrown: up they jump, and hang on it till it goes over. */
  function throwLever(player: Player): boolean {
    const found = heist.castle && levers.come(machinesInPlay(heist.castle.dressed).filter(({ machine: { name, parts } }) => !parts.some(({ id }) => id === WINCH) || (name === heist.plan?.rope?.bridge && isBridgeDown())), player, cooksNow(heist.plan!, heist.clock) !== undefined || heist.plan?.rope?.for === heist.clock.beat);
    if (!heist.castle || !found) return false;
    cue('right');
    const { level } = heist.castle;
    // It is on their way, and no game of the beat's: that is still to come, or is over, as it was before.
    const before = heist.game;
    const own = { beat: -1, isOver: false };
    heist.game = own;
    const isBegun = minigames.begin(() => throwingLever(found, level, player), 1, heist.plan!.seed, ({ seconds }) => {
      heist.game = before;
      heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + seconds };
      heist.guiding = undefined;
    });
    if (isBegun) hud.hide();
    else {
      heist.game = before;
      found.throws();
    }
    return isBegun;
  }

  function tryCut() {
    if (!heist.playing || heist.cut || !mode.isOn()) return;
    heist.cut = { kind: heist.choice === 'moment' ? CUT_KINDS[Math.floor(Math.random() * CUT_KINDS.length)] : heist.choice, to: heist.playing, from: heist.playing, side: 'right', isPlaying: false, isTry: true };
  }

  /** Whether the player has gone from where the one they play started. */
  function hasSetOut({ x, z }: Player): boolean {
    const from = heist.playing && heist.spots.get(heist.playing);
    return from !== undefined && Math.hypot(x - from.x, z - from.z) > SET_OUT;
  }

  /** Whoever another goes on from beside: a step to that one's side and turned to them, so as not to stand between them and the camera. */
  function stepAside(from: Spot, next: Spot): Spot {
    const { level } = heist.castle!;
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
    if (heist.playing) heist.spots.set(heist.playing, { x, y, z, yaw });
    heist.playing = who;
    playAs(who, heist.spots.get(who));
  }

  /** The way one of the crew is to go from where they are, as a yaw: along the first few steps of a beat's way. */
  function wayFrom(who: CrewName, beat: number): number {
    const at = heist.spots.get(who);
    const path = heist.plan?.beats[beat]?.route.path;
    if (!at || !path || !heist.graph) return at?.yaw ?? 0;
    const step = path.find((id) => Math.hypot(heist.graph!.x[id] - at.x, heist.graph!.y[id] + at.z) > 0.6) ?? path.at(-1)!;
    return Math.atan2(at.x - heist.graph.x[step], at.z + heist.graph.y[step]);
  }

  /** The one who is played goes on, under the plan, turned to the way they are to go. */
  function faceTheWay(): true {
    if (!heist.playing || !heist.seen) return true;
    const { x, y, z, yaw } = heist.seen;
    heist.spots.set(heist.playing, { x, y, z, yaw });
    playAs(heist.playing, { x, y, z, yaw: wayFrom(heist.playing, heist.clock.beat) });
    return true;
  }

  /** Minigames are placed while the heist goes on, for it takes a phone a while; a beat already begun is left as it is. */
  function placeMore(share: number) {
    if (!heist.placing || !heist.plan) return;
    const until = performance.now() + share;
    let now = heist.placing.next();
    while (!now.done && performance.now() < until) now = heist.placing.next();
    if (!now.done) return;
    heist.placing = undefined;
    // With its shots placed, a room whose lamps one shoots out for another to cross (links.ts).
    heist.made = heist.graph && heist.castle ? withDarkLink(now.value, heist.graph, heist.castle.dressed.lamps) : now.value;
    const { beats } = paced(heist.made, HARDNESS[hardness.now].times);
    const isBegun = (i: number) => heist.clock.state !== 'waiting' && i <= heist.clock.beat;
    const darks = heist.made.darks?.filter(({ by }) => !isBegun(by));
    const [scene] = heist.countdown.scenes.slice(-1);
    const given = scene === undefined ? 0 : sceneSeconds(heist.plan, scene);
    // Leaving, the beats still to come are the ways out, which have no minigames.
    heist.plan = { ...heist.plan, beats: heist.plan.beats.map((beat, i) => (isBegun(i) || beat.kind === 'out' ? beat : beats[i])), ...(heist.made.signs && { signs: heist.made.signs }), ...(heist.made.rope && !isBegun(heist.made.rope.for) && { rope: heist.made.rope }), ...(darks?.length ? { darks } : {}) };
    // The scenes past the guards have shields by their ways out.
    if (heist.castle) {
      heist.marks = marksOf(heist.castle.dressed, heist.plan.signs);
      showInPlay();
    }
    standThings();
    // A scene that has had its time already is given that of a minigame placed in it since.
    if (scene !== undefined) heist.countdown = { ...heist.countdown, left: heist.countdown.left + sceneSeconds(heist.plan, scene) - given };
  }

  /** Dog's ride keeps so far from what stands on either side, 1.1 m. */
  const RIDE_WIDE = 0.55;
  /** What the plan's minigames are played with stands in the castle from now on, as it was laid; but not round somebody who is there already. */
  function standThings() {
    heist.standing = new Map();
    const here = heist.seen && heist.isCounting ? roomOf(heist.seen) : undefined;
    heist.plan?.beats.forEach(({ game: asked }, i) => {
      if (!asked?.laid || (heist.clock.state !== 'waiting' && i < heist.clock.beat) || asked.room === here) return;
      const own = minigameNamed(asked.name)?.stand?.(asked.laid, heist.castle!);
      if (own) heist.standing.set(i, own);
    });
    if (heist.castle) setStanding(heist.castle.dressed, [...heist.standing.values()]);
    shutThings();
  }

  /** What is only there from its own round on comes as that begins: once they have gone deeper, and not while it is still offered. */
  function comeUp() {
    const beat = heist.plan?.beats[heist.clock.beat];
    if (!heist.plan || !beat || heist.leaving || heist.offer || heist.changing) return;
    for (const [i, own] of heist.standing) if (roundOf(heist.plan.beats[i]) <= roundOf(beat)) own.comes?.();
  }

  /** He goes his round on the landing for as long as a beat goes by him, and nobody plays with him or with anything else. */
  function standOnStairs(seconds: number) {
    heist.stairTime += seconds;
    const [lift] = heist.castle ? carriersIn(heist.castle.dressed) : [];
    const isTaken = lift !== undefined && lift.ride.speed > 0 && heist.seen !== undefined && aboutOf(lift, heist.seen).isOn;
    const own = !heist.leaving && !heist.taken && !heist.asleep.length && !minigames.isPlaying ? heist.plan?.beats[heist.clock.beat]?.onStairs : undefined;
    if (own && lift && isTaken && !heist.isLifted) heist.stairTime = asLiftSets(own, heightOf(lift), SPEED);
    heist.isLifted = isTaken;
    if (own && heist.castle) setGuardsInPlay({ dressed: heist.castle.dressed, bodies: () => guardOnStairs(own, heist.stairTime), lightOf: () => SLEEPS_IN });
    else if (heist.isOnStairs && !minigames.isPlaying && !heist.taken && !heist.asleep.length) setGuardsInPlay(undefined);
    heist.isOnStairs = own !== undefined;
  }

  /** Nobody walks through what stands to be played with, unless it is being played. */
  function shutThings() {
    const now = [...heist.standing.values()].flatMap((own) => (own.isPlayed ? [] : own.shut()));
    if (!heist.castle || (now.length === heist.shutNow.length && now.every((way, i) => way === heist.shutNow[i]))) return;
    for (const way of heist.shutNow) heist.castle.shut.delete(way);
    for (const way of now) heist.castle.shut.add(way);
    heist.shutNow = now;
  }

  /** The ways as they are for whoever plays a beat: not through what another's minigame still shuts. That beat's own is come to. */
  heist.openWays = undefined;
  function waysFor(beat: number): NavGraph {
    const of = heist.graph!;
    if (heist.openWays?.of !== of || heist.openWays.beat !== beat || heist.openWays.shut !== heist.shutNow) {
      const own = heist.standing.get(beat)?.shut() ?? [];
      heist.openWays = { of, beat, shut: heist.shutNow, ways: roundShut(of, heist.shutNow.filter((way) => !own.includes(way))) };
    }
    return heist.openWays.ways;
  }

  /** The line on the screen: a few words for one on the move, which do not change under their eyes at each step; and all of it for one who stands still. */
  heist.reading = undefined;
  function read({ words, still, at, mood }: Guiding, seconds: number): string {
    const whole = still >= READS.after;
    const now = whole ? words : forTheEye(words);
    // Another room, a wrong turn or a stop to read: at once.
    const of = `${heist.clock.beat} ${at} ${mood} ${whole}`;
    const ago = (heist.reading?.ago ?? 0) + seconds;
    if (!heist.reading || heist.reading.of !== of || (now !== heist.reading.words && ago >= READS.stays)) heist.reading = { words: now, of, ago: 0 };
    else heist.reading = { ...heist.reading, ago };
    return heist.reading.words;
  }

  /** Whether Dog is on her shield, or winding up to it. */
  const isRiding = () => heist.game !== undefined && !heist.game.isOver && heist.leaving !== undefined && heist.plan?.beats[heist.game.beat]?.game?.name === RIDE_NAME;

  /** A picture of the scramble. `isRidden`: she has come down on her shield, and that was her run. Whether it is over, and the film has them out. */
  function scrambleOn(seconds: number, player: Player, isRidden = false): boolean {
    const now = scramble.tick(seconds, minigames.playing?.isUnstoppable);
    heist.tolls = now.tolls;
    // Wherever they have got to: once they are down, if they are in the air.
    if (!(scramble.left === 0 || isRidden) || !player.standing) return false;
    if (heist.game && !heist.game.isOver) {
      minigames.stop();
      heist.game = { ...heist.game, isOver: true };
    }
    heist.clock = { ...heist.clock, state: 'done', took: [...heist.clock.took, heist.clock.elapsed] };
    getAway(heist.clock.beat, player);
    return true;
  }

  /** Dog's ride down, once it is found: in her beat out, if that has not been gone too far with. */
  function placeRide(share: number) {
    if (!heist.seekingRide && !heist.filmingRide) return;
    // What stands to be played with is no hindrance to it: whatever she would come through is taken away before she does.
    for (const way of heist.shutNow) heist.castle?.shut.delete(way);
    seekOn(share);
    for (const way of heist.shutNow) heist.castle?.shut.add(way);
  }

  function seekOn(share: number) {
    // The camera's line down it is worked out while she walks there.
    if (heist.filmingRide?.work(share)) heist.filmingRide = undefined;
    if (!heist.seekingRide || !heist.plan) return;
    const until = performance.now() + share;
    let now = heist.seekingRide.search.next();
    while (!now.done && performance.now() < until) now = heist.seekingRide.search.next();
    if (!now.done) return;
    const { beat: i } = heist.seekingRide;
    // One who has walked on meanwhile takes it from where they are.
    const found = now.value && i === heist.clock.beat && heist.playing === RIDER && heist.seen ? rideFrom(now.value, heist.seen, roomOf(heist.seen)) : now.value;
    heist.seekingRide = undefined;
    const laid = found?.laid as LaidTray | undefined;
    heist.filmingRide = laid?.film;
    if (laid) for (const own of heist.standing.values()) own.clear?.(({ x, y, z }) => laid.course.points.some((point) => Math.abs(point.y - y) < 0.5 && Math.hypot(point.x - x, point.z - z) < RIDE_WIDE));
    if (found && i >= heist.clock.beat) heist.plan = { ...heist.plan, beats: heist.plan.beats.map((beat, k) => (k === i ? { ...beat, game: laden(found, held()) } : beat)) };
    else if (tried.wants === RIDE_NAME) heist.gone = tried.another() ? 'no place' : 'nowhere';
  }

  /** The beat's minigame, begun as the player comes into its room. The clock stands meanwhile, and then goes on by what it took. */
  function beginGame(asked: NonNullable<Beat['game']>, isMeeting = false): void {
    const own: NonNullable<typeof heist.game> = { beat: heist.clock.beat, isOver: false, isMeeting };
    heist.game = own;
    heist.asleep = [];
    const who = heist.playing;
    // With his dinner before him, he has his back to them.
    const watch = asked.fed && heist.castle && isDinnerUp(machinesInPlay(heist.castle.dressed)) ? asked.fed : asked.watch;
    if (asked.watch && who) lookForRescue(who, asked.round, asked.seed);
    const isBegun = minigames.begin(watch ? (own) => evading(own, watch, who && { who, canCome: () => heist.rescue !== undefined || heist.locked !== undefined }) : asked.name, asked.round, asked.seed, ({ seconds, noises: heard, mistakes, lost: slipped = 0, isTaken, isMissed = false }) => {
      own.isOver = true;
      // However it went, the way on is open; but what the beat's own is played with is still to be played.
      if (!isMeeting) heist.standing.get(own.beat)?.open();
      if (isMissed && !isMeeting) missed.add(own.beat);
      if (isMissed || (asked.watch && mistakes > 0 && !isTaken) || heard >= TOO_LOUD) slips.note(own.beat);
      // One that is being tried costs its time, and nothing else.
      const [noises, lost] = asked.isRough ? [0, 0] : [heard, slipped];
      // What fell off the shield is lost: the least of it first, as it lay there.
      if (asked.name === RIDE_NAME) for (const kind of fallen(asked, mistakes)) { const thing = heist.things.find((one) => one.kind === kind && one.isTaken && !one.isLost); if (thing) thing.isLost = true; }
      heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + seconds + noises * HEIST.hush };
      // The countdown ran while it was played: only the noises, and what was lost at one go, are taken off it now.
      heist.countdown = runDown(heist.countdown, noises * HEIST.hush + lost);
      // The directions begin again from wherever in the room the player stands now.
      heist.guiding = undefined;
      if (isTaken && heist.rescue) ledAway(heist.rescue);
      else if (isTaken && heist.locked) lockUp(heist.locked);
      else [heist.seekingRescue, heist.rescue, heist.locked] = [undefined, undefined, undefined];
    }, asked.room, asked);
    if (asked.isRough) tried.count(asked.name);
    if (isBegun) hud.hide();
    else own.isOver = true;
  }

  /** Begins to work out who would come for `who`, if a guard caught them in the scene that begins now. */
  function lookForRescue(who: CrewName, round: Rescue['lead']['round'], seed: number) {
    [heist.seekingRescue, heist.rescue, heist.locked, heist.taken, heist.asleep] = [undefined, undefined, undefined, undefined, []];
    const each = whereEach();
    const from = each.get(who);
    if (!heist.graph || !heist.castle || from === undefined) return;
    // Whoever is still in the sky can't come, nor whoever is behind bars.
    for (const one of [who, ...heist.away, ...heist.prisoners.keys(), ...(heist.flight && heist.flown === 'not yet' ? ['bat' as const] : [])]) each.delete(one);
    const [own, { dressed, level }, broken] = [heist.graph, heist.castle, heist.plan!.beats[heist.clock.beat]];
    heist.seekingRescue = (function* () {
      heist.rescue = heist.isNobodyNear ? undefined : yield* seekRescue(own, level, { caught: who, from, to: placesToTake(own, heist.castle!.dungeon?.room, gatePlace(own, heist.castle!.plan.gate), seed), others: each, round, seed });
      // Too late, whoever came is the nearest to the cell as well.
      const others = heist.rescue ? new Map([[heist.rescue.rescuer, each.get(heist.rescue.rescuer)!]]) : each;
      heist.locked = yield* seekLockedUp({ graph: own, dressed, level, names: heist.names!, marks: heist.marks, caught: who, from, others, round, seed, full: new Set(heist.prisoners.values()), barred: new Set(barredNow(linksNow()).keys()), broken, times: HARDNESS[hardness.now].times });
    })();
  }

  function forgetCapture() {
    if (heist.taken) setGuardsInPlay(undefined);
    [heist.seekingRescue, heist.rescue, heist.locked, heist.taken, heist.asleep] = [undefined, undefined, undefined, undefined, []];
  }

  function setPhase(own: NonNullable<typeof heist.taken>, phase: CaptureView['phase']) {
    own.phase = phase;
    globalThis.dispatchEvent?.(new CustomEvent('heist-capture', { detail: captureView() }));
  }

  function captureView(): CaptureView | undefined {
    if (!heist.taken || !heist.graph) return undefined;
    const { caught, rescuer, route, phase, at } = heist.taken;
    const own = (heist.plan?.beats ?? []).flatMap((beat) => (beat.who === caught && beat.item && heist.things.some((one) => one.isTaken && one.at === beat.item!.at) ? [beat.item.kind] : []));
    return { who: caught, rescuer, room: heist.graph.room[route.path.at(-1)!], way: route.path, along: shareOf(heist.graph, route, at()), phase, carrying: own };
  }

  /** He holds them up still in the picture that is cut away from. */
  function holdStill() {
    const guards: readonly GuardBody[] = [...(minigames.playing?.others ?? [])];
    setGuardsInPlay({ dressed: heist.castle!.dressed, bodies: () => guards, lightOf: () => SLEEPS_IN });
  }

  /**
   * Whoever a guard has goes down to a cell, and the plan has its second way (lockedUp.ts): the picture goes over the plan
   * to whoever springs them, shortly before the jail, and the beat that was broken off goes on from there.
   */
  function lockUp(own: LockedUp) {
    if (!heist.castle?.dungeon || !heist.graph || !heist.plan || !heist.seen) return;
    const { dungeon } = heist.castle;
    const { caught, springer, route, cell, beat } = own;
    const [i, from] = [heist.clock.beat, route.path[0]];
    const isLedOff = heist.taken !== undefined;
    const home = heist.taken ? heist.taken.home : heist.spots.get(springer);
    const broken = heist.plan.beats[i];
    const barred = barredNow(linksNow());
    const on = wayOnFrom(broken, beat.friend!.node, new Set(barred.keys())) ?? broken.route;
    heist.onward = Math.max(0, on.length - (wayOnFrom(broken, from)?.length ?? on.length));
    heist.plan = withBackup(heist.plan, i, beat, on);
    // The guard has been through with them: a barred door that there is no way round is left open. The rest are for later beats now.
    for (const id of [...beat.route.path, ...on.path]) {
      const one = barred.get(id);
      if (!one) continue;
      one.share = 1;
      heist.castle.shut.delete(one.door);
    }
    heist.doors.forEach((one, k) => {
      const isShut = heist.castle!.shut.delete(one.door);
      one.door = heist.plan!.doors![k];
      if (isShut) heist.castle!.shut.add(one.door);
    });
    heist.keys.forEach((one, k) => { one.key = heist.plan!.keys![k]; });
    heist.windows.forEach((one, k) => { one.window = heist.plan!.windows![k]; });
    // Whatever is kept of the beats by their number.
    const moved = (one: number) => (one >= i ? one + 1 : one);
    slips.putIn(i);
    const rides = [...ridden].map(moved);
    ridden.clear();
    for (const one of rides) ridden.add(one);
    heist.standing = new Map([...heist.standing].map(([one, own]) => [moved(one), own]));
    // Both scenes have their time already, whoever played the one before: the one broken off had it as it began, and this one has only half of its own.
    heist.countdown = { ...heist.countdown, scenes: [...heist.countdown.scenes, sceneStart(heist.plan, i), i + 1] };
    give(Math.max(springSeconds(beat), leastFor(beat) - Math.floor(heist.countdown.left)));
    [heist.game, heist.guiding, heist.arrived] = [undefined, undefined, undefined];
    // The keys that shut them in are on their hook again, whoever had them before.
    dungeon.cells[cell].door.open(0);
    dungeon.keys.hang();
    heist.prisoners.set(caught, cell);
    heist.seenBy.delete(caught);
    whispered.delete(caught);
    const { door } = dungeon.cells[cell];
    heist.taken = { caught, rescuer: springer, route, phase: 'led off', home, at: () => door, isComing: false };
    if (!isLedOff) {
      holdStill();
      setPhase(heist.taken, 'led off');
    }
    setPhase(heist.taken, 'locked up');
    const [first, second = first] = beat.route.path;
    heist.changing = { beat: i - 1, player: { ...heist.seen, standing: true }, isOn: false, isSeen: true, locks: { own, from: { x: heist.graph.x[from], z: -heist.graph.y[from] }, begins: spotAt(first, second, true), nth: slips.now() } };
  }

  /** One of the crew is caught, and led off: the plan has another line for that, whose it is that comes for them, some way behind. */
  function ledAway(own: Rescue) {
    if (!heist.castle || !heist.graph || !heist.plan) return;
    const [first, second] = own.lead.way;
    const start = { ...first, yaw: Math.atan2(first.x - second.x, first.z - second.z) };
    heist.taken = { caught: own.caught, rescuer: own.rescuer, route: own.route, rescue: own, phase: 'led off', home: heist.spots.get(own.rescuer), at: () => first, isComing: true };
    heist.spots.set(own.rescuer, start);
    holdStill();
    if (heist.seen) heist.changing = { beat: heist.clock.beat, player: heist.seen, isOn: false, bend: { nth: slips.now(), rescue: own } };
    setPhase(heist.taken, 'led off');
  }

  function give(seconds: number) {
    if (seconds <= 0) return;
    heist.countdown = { ...heist.countdown, left: heist.countdown.left + seconds, added: { seconds, ago: 0 } };
    globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { added: seconds, left: heist.countdown.left } }));
  }

  /** Whoever comes is played now. Until the cut to them is over all of it is held still, as it will begin. */
  function comeUpBehind(own: NonNullable<typeof heist.taken>) {
    const coming = own.rescue;
    if (!heist.castle || !heist.graph || !heist.plan || !coming) return;
    const { caught, lead } = coming;
    own.isComing = false;
    const hung = heist.spots.get(caught);
    if (hung) heist.spots.set(caught, { ...hung, y: heist.castle.level.surfaceBelow(hung.x, hung.z, hung.y, hung.y - 1) ?? hung.y });
    const scene = { beat: heist.clock.beat, isOver: false };
    heist.game = scene;
    hud.hide();
    let laid: ReturnType<typeof bonking> | undefined;
    const beat = heist.plan.beats[heist.clock.beat];
    const caughtAt = heist.spots.get(caught);
    /** How much further the beat's way is from a spot than from where they were caught. */
    const further = (at: { x: number; y: number; z: number }) => Math.max(0, (wayOn(beat, at)?.length ?? 0) - (wayOn(beat, caughtAt ?? at)?.length ?? 0));
    give(rescueSeconds(coming));
    minigames.hold((open) => {
      laid = bonking(open, lead, caught, coming.rescuer, () => heist.locked !== undefined);
      own.at = () => laid!.run.guard;
      return laid;
    }, ({ seconds: took }) => {
      scene.isOver = true;
      heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + took };
      const { isFreed, friend, guard } = laid!.run;
      if (!isFreed && heist.locked) return lockUp(heist.locked);
      if (isFreed) give(rescuedSeconds(coming, took, further(friend)));
      else heist.countdown = loseTime(heist.countdown, RESCUE.missed);
      backTo(own, { x: friend.x, y: heist.castle!.level.surfaceBelow(friend.x, friend.z, friend.y + 0.2, friend.y - 0.6) ?? guard.y, z: friend.z });
      // He sleeps where he fell. Whoever got loose has left theirs behind.
      const { dressed } = heist.castle!;
      heist.asleep = isFreed ? [guard] : [];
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
    const way = heist.graph ? routeTo(heist.graph, from, [beat.route.path.at(-1)!], avoid) : undefined;
    return way && { ...way, length: way.length + beat.route.length - pathLength(heist.graph!, beat.route.path) };
  }

  /** Free again, they go on with their own beat from there, and the picture cuts back to them. */
  function backTo({ caught }: NonNullable<typeof heist.taken>, at: { x: number; y: number; z: number }) {
    if (!heist.plan || !heist.graph) return;
    const beat = heist.plan.beats[heist.clock.beat];
    const route = wayOn(beat, at) ?? beat.route;
    heist.plan = { ...heist.plan, beats: heist.plan.beats.map((one, i) => (i === heist.clock.beat ? { ...one, route } : one)) };
    heist.spots.set(caught, { ...at, yaw: 0 });
    heist.spots.set(caught, { ...at, yaw: wayFrom(caught, heist.clock.beat) });
    heist.cut = { kind: heist.choice !== 'moment' ? heist.choice : 'straight', to: caught, from: heist.playing, side: 'right', isPlaying: false, isTry: false };
    heist.guiding = undefined;
  }

  /** Whoever came goes back to where they waited, once the player is gone from there: their own next scene begins where the plan has them. */
  function goHome(player?: Player) {
    if (!heist.taken || heist.taken.phase === 'led off' || heist.taken.phase === 'locked up' || heist.cut || heist.playing === heist.taken.rescuer) return;
    const { rescuer, home } = heist.taken;
    const at = heist.spots.get(rescuer);
    if (home && at && player && Math.hypot(at.x - player.x, at.z - player.z) < OUT_OF_THE_WAY && Math.abs(at.y - player.y) < 1) return;
    if (home) heist.spots.set(rescuer, home);
    heist.taken.home = undefined;
  }

  /** The heist as it would be at the beat with a minigame in it: who is where, what is taken, and the player just short of its room. */
  function goToTried(name: string) {
    if (name === RIDE_NAME) return goToRide();
    if (name === WAITER_TRY) return goToWaiter();
    // Mouse's own door is no game of a beat's: it is on the way of hers that opens it.
    const mouses = name === MOUSE_DOOR_TRY ? heist.plan!.doors?.find(({ isMouses }) => isMouses) : undefined;
    const i = mouses ? mouses.by : heist.plan!.beats.findIndex(({ game: own, comesIn: first }) => own?.name === name || first?.name === name);
    const { game, who, route, comesIn } = heist.plan!.beats[i] ?? {};
    // One that its beat begins with, from before the way.
    const isFirst = !mouses && comesIn?.name === name;
    const own = mouses ?? (isFirst ? { room: heist.graph?.room[route?.path[0] ?? -1] } : game);
    if (!own || !who || !route || !heist.graph) {
      heist.gone = tried.another() ? 'no place' : 'nowhere';
      return;
    }
    heist.gone = 'there';
    for (const { who: other, route: { path }, item } of heist.plan!.beats.slice(0, i)) {
      const end = path.at(-1)!;
      heist.spots.set(other, spotAt(end, path.at(-2) ?? end));
      const thing = item && heist.things.find(({ at }) => at === item.at);
      if (thing) thing.isTaken = true;
    }
    // And whatever those beats open is open: the links' doors, with their keys handed on, and what stood to be played with.
    for (const one of heist.doors) if (one.door.by < i) {
      one.share = 1;
      heist.castle?.shut.delete(one.door);
    }
    for (const one of heist.keys) one.handed = one.key.hands.filter(({ beat }) => beat < i).length;
    for (const [beat, own] of heist.standing) if (beat < i) own.open();
    // A few steps before the room, or where the beat begins if that is nearer, facing along the way.
    const into = route.path.findIndex((id) => heist.graph!.room[id] === own.room);
    const at = shortOf(heist.graph, route.path, into);
    heist.clock = { state: 'running', beat: i, elapsed: 0, took: heist.plan!.beats.slice(0, i).map(({ target }) => target) };
    if (comesIn && !isFirst) heist.flown = 'done';
    heist.playing = who;
    heist.met = new Set(heist.spots.keys());
    heist.spots.set(who, spotAt(route.path[at], route.path[Math.min(route.path.length - 1, at + 1)], true));
    playAs(who, heist.spots.get(who));
    // What the scenes before it are played with is done with, and shuts nobody's way.
    standThings();
    if (isFirst && heist.flight) flyIn(false);
  }
  /** The heist as it would be with Mouse in the kitchen, before what she came for, and the dinner going. */
  function goToWaiter() {
    const i = heist.plan!.beats.findIndex(({ dinner }) => dinner?.rides);
    const hatch = heist.castle && hatchOf(heist.castle.dressed);
    if (i < 0 || !hatch || !heist.castle) {
      heist.gone = tried.another() ? 'no place' : 'nowhere';
      return;
    }
    // The castle's machines go once it is drawn: looked for again in the next picture.
    if (!machinesInPlay(heist.castle.dressed).length) return;
    heist.gone = 'there';
    // What she came for is still to be taken.
    for (const [k, { who: other, route: { path }, item }] of heist.plan!.beats.slice(0, i + 1).entries()) {
      heist.spots.set(other, spotAt(path.at(-1)!, path.at(-2) ?? path.at(-1)!));
      const thing = k < i && item && heist.things.find(({ at }) => at === item.at);
      if (thing) thing.isTaken = true;
    }
    heist.clock = { state: 'running', beat: i, elapsed: 0, took: heist.plan!.beats.slice(0, i).map(({ target }) => target) };
    heist.flown = 'done';
    heist.game = { beat: i, isOver: true };
    const lever = hatch.machine.parts.find(({ kind }) => kind === 'lever');
    const found = lever && levers.come(machinesInPlay(heist.castle.dressed), lever.at, true);
    found?.throws();
    // All of it going, as it is once she has seen it go.
    found?.run.tick(5);
    heist.playing = 'mouse';
    heist.met = new Set(heist.spots.keys());
    playAs('mouse', heist.spots.get('mouse'));
  }
  /** The heist as it would be at its end, with everything taken and Dog the first to set off home. */
  function goToRide() {
    const own = heist.plan!.beats.some(({ who }) => who === RIDER);
    if (!own || !heist.graph) {
      heist.gone = tried.another() ? 'no place' : 'nowhere';
      return;
    }
    heist.gone = 'there';
    for (const { who, route: { path }, item } of heist.plan!.beats) {
      const end = path.at(-1)!;
      heist.spots.set(who, spotAt(end, path.at(-2) ?? end));
      const thing = item && heist.things.find(({ at }) => at === item.at);
      if (thing) thing.isTaken = true;
    }
    heist.clock = { state: 'running', beat: heist.plan!.beats.length, elapsed: 0, took: heist.plan!.beats.map(({ target }) => target) };
    heist.flown = 'done';
    heist.playing = RIDER;
    heist.met = new Set(heist.spots.keys());
    heist.seen = undefined;
    leave(false);
    const { route } = heist.plan!.beats.at(heist.clock.beat) ?? {};
    if (route && route.path.length > 1) heist.spots.set(RIDER, spotAt(route.path[0], route.path[1], true));
    playAs(RIDER, heist.spots.get(RIDER));
  }
  /** On a place of the graph, facing another, or away from it. */
  function spotAt(id: number, other: number, isTowards = false): Spot {
    const { x, y: north, height, floor } = heist.graph!;
    const [dx, dz] = [x[other] - x[id], -(north[other] - north[id])];
    return { x: x[id], y: Number.isNaN(height[id]) ? (floor[id] - 1) * 2 : height[id], z: -north[id], yaw: isTowards ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz) };
  }

  /** Where each of them starts, with the fox in at the window it climbs to. */
  function startsNow(): Start[] {
    const own = startsOf(heist.castle!.dressed, heist.graph!);
    return heist.openingClimb && heist.openingClimb !== 'looking' ? startsOver(own, heist.openingClimb, heist.graph!) : own;
  }

  /** The bat's first scene begins in the sky, or on the roofs. Until a cut to it is over it is held still, as it will begin. */
  function flyIn(isHeld: boolean) {
    const own = heist.flight!;
    const { node } = own;
    heist.flown = 'flying';
    heist.asleep = [];
    hud.hide();
    minigames.hold(({ level, ropes }) => (isByRope(own) ? overRoofs(level, own.over, ropes) : gliding(own.glide)), ({ seconds, noises }) => {
      heist.flown = 'done';
      const took = seconds + noises * HEIST.hush;
      if (heist.clock.state === 'waiting') [heist.owed, heist.isOver] = [heist.owed + took, true];
      else {
        heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + took };
        // The countdown ran while the bat flew: only the noises are taken off it now.
        heist.countdown = runDown(heist.countdown, noises * HEIST.hush);
      }
      // What was said before the flight is long past.
      [heist.guiding, heist.arrived] = [undefined, undefined];
      // Too far to walk from there: a cut, to where the plan has the bat.
      if (node === undefined) playAs('bat', heist.spots.get('bat'));
    }, true);
    minigames.isHeld = isHeld;
  }
  /** Not once they are leaving: then the bat is on its way out, wherever it is. */
  const isToFly = () => heist.flight !== undefined && heist.flown === 'not yet' && heist.playing === 'bat' && !heist.leaving;

  function start() {
    if ((heist.game && !heist.game.isOver) || heist.flown === 'flying') minigames.stop();
    [heist.game, heist.flown, heist.flight, heist.seekingFlight] = [undefined, 'not yet', undefined, undefined];
    if (heist.playing) playAs();
    forgetCapture();
    emptyCells();
    [heist.seeking, heist.openingClimb] = [undefined, undefined];
    [heist.cut, heist.changing, heist.offer, heist.leaving, heist.away, heist.hasOffered, heist.changes] = [undefined, undefined, undefined, undefined, new Set(), false, 0];
    heist.gone = 'not yet';
    [heist.seekingRide, heist.graph, heist.clearing, heist.placing, heist.made, heist.plan, heist.names, heist.playing, heist.starts] = [undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, []];
    for (const { door } of heist.doors) heist.castle?.shut.delete(door);
    [heist.doors, heist.keys, heist.windows] = [[], [], []];
    dark.clear();
    levers.reset();
    ridden.clear();
    takeDown('heist', undefined);
    setHeistInPlay(undefined);
    standThings();
    hud.hide();
    // A castle that was not built round a heist has none: with the switch just turned on, the page is making one that is.
    if (!heist.castle?.plan.critical || !mode.isOn()) return;
    heist.graph = buildNavGraph(heist.castle.dressed.storeys);
    heist.clearing = clearJoins(heist.graph, heist.castle.level);
    heist.openingClimb = 'looking';
    // The player is in the castle before the plan is ready, which takes a phone a moment.
    heist.starts = startsOf(heist.castle.dressed, heist.graph);
    toTheStart();
  }

  mode.listen((on) => {
    toggle.checked = on;
    start();
  });
  // Chosen at the table, where the plan may be ready already: its times are of the hardness it is played at.
  hardness.listen(() => { if (heist.made && heist.clock.state === 'waiting') heist.plan = paced(heist.made, HARDNESS[hardness.now].times); });

  /** The room the player is in, if any. */
  const roomOf = ({ x, y, z }: Player) => {
    const { storeys } = heist.castle!.dressed;
    const here = storeys.under(x, y, z);
    return isRoom(here) ? here.id : undefined;
  };

  return {
    get isOn() { return mode.isOn(); },
    get plan() { return heist.plan; },
    get graph() { return heist.graph; },
    get attempt() { return heist.attempt; },
    tellAtHome(more) { heist.toldToo = more; },
    noise() {
      if (heist.clock.state !== 'running') return;
      heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + HEIST.hush };
      // Once the plan is blown there is no countdown to take it off.
      if (!heist.isCounting) return;
      const was = heist.countdown.left;
      heist.countdown = loseTime(heist.countdown, HEIST.hush);
      const warning = warningBetween(was, heist.countdown.left);
      if (warning) globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { warning, left: heist.countdown.left } }));
    },
    get clock() { return heist.clock; },
    get countdown() { return heist.countdown; },
    get isCounting() { return heist.isCounting; },
    get left() { return heist.countdown.left; },
    get given() { return heist.countdown.added?.seconds ?? 0; },
    get names() { return heist.names; },
    // As the castle draws them: what it was never told of is not there for a check either.
    get doors() { return (heist.castle && heistInPlay(heist.castle.dressed)?.doors) ?? []; },
    get keys() { return heist.keys; },
    get windows() { return heist.windows; },
    get dark() { return dark; },
    get keyLine() { return heist.keyLineNow; },
    get playing() { return heist.playing; },
    get taken() { return held(); },
    get room() { return heist.here; },
    get stage() { return heist.guiding?.words; },
    get toSay() { return heist.toSay; },
    get guiding() { return heist.guiding; },
    get player() { return heist.seen; },
    get isCrownOnStand() { return playStage.crownOnStand?.visible; },
    get cut() { return heist.cut; },
    get isCutting() { return heist.cut !== undefined || (heist.changing !== undefined && !heist.changing.end?.isOver); },
    get isChanging() { return heist.changing !== undefined; },
    changeWith(extent) {
      if (!heist.changing || heist.changing.isOn || heist.changing.end?.isOver || !heist.plan || !heist.playing || !heist.graph || !heist.names || !(heist.changing.player.standing || heist.changing.bend)) return undefined;
      const { beat, end, player, bend } = heist.changing;
      /** Where each of them is: the one played as they are, and the rest where they were left. */
      const standsAt = (who: CrewName) => (who === heist.playing ? player : heist.spots.get(who));
      /** What is said where a beat did not go by the plan, and the way that was walked, if that was another than the plan's. */
      const backup = () => { const nth = slips.nthOf(beat); return nth === undefined ? undefined : backupWords(heist.plan!.seed, nth); };
      const besides = () => {
        const walked = slips.walked(beat);
        const isOther = slips.nthOf(beat) !== undefined && isAnother(walked, heist.plan!.beats[beat].route.path.map((id) => onSheet(heist.graph!.x[id], heist.graph!.y[id])));
        return { isSeen: heist.changing!.isSeen, ...(isOther && { walked }) };
      };
      if (bend) {
        const { rescue: { rescuer, caught, lead: { way } } } = bend;
        const lineOf = (path: readonly number[]) => path.map((id) => onSheet(heist.graph!.x[id], heist.graph!.y[id]));
        const [from, to] = [heist.taken?.home ?? heist.spots.get(rescuer)!, way[0]];
        const [first, last] = [placeOf(from), placeOf(to)];
        const path = (first !== undefined && last !== undefined && findPath(heist.graph, first, last)) || [];
        const now = [onSheet(from.x, -from.z), ...lineOf(path), ...way.map(({ x, z }) => onSheet(x, -z))];
        return {
          from: heist.playing, to: rescuer, side: 'right', isLate: false, kind: heist.choice !== 'moment' ? heist.choice : 'wipe', isBend: true,
          progress: { ...progressOf(heist.plan, beat, heist.graph, (who) => (who === rescuer ? from : standsAt(who)), extent, undefined, { isSeen: true }), bend: { was: { who: caught, line: lineOf(heist.plan.beats[beat].route.path) }, now: { who: rescuer, line: now } } },
          words: [backupWords(heist.plan.seed, bend.nth) ?? caughtWords(caught), meanwhile(rescuer).words],
        };
      }
      if (heist.changing.isTake) {
        const { item } = heist.plan.beats[beat];
        return {
          from: heist.playing, to: heist.playing, side: 'right', isLate: false, kind: 'straight', isTake: true, thing: item && heist.things.find((one) => one.at === item.at),
          progress: progressOf(heist.plan, beat + 1, heist.graph, standsAt, extent, undefined, { isSeen: true }), words: [doneWords(heist.plan, beat, heist.names), ''],
        };
      }
      if (end && heist.leaving?.isBlown) {
        return { from: heist.playing, side: 'right', isLate: false, kind: 'straight', isStopped: true, progress: progressOf(heist.plan, heist.plan.beats.length, heist.graph, standsAt, extent, { blownOn: heist.leaving.blownOn }), words: [WHY_NOT, ''] };
      }
      if (end) {
        const { item } = heist.plan.beats[beat];
        const how = heist.leaving ? 'left' : 'crown';
        // The plan as it was before they turned back, with what they never got to.
        const beats = [...heist.plan.beats, ...(heist.made?.beats.slice(heist.plan.beats.filter(({ kind, isBackup }) => kind !== 'out' && !isBackup).length) ?? [])];
        return {
          from: heist.playing, side: 'right', isLate: false, kind: heist.choice !== 'moment' ? heist.choice : 'iris',
          thing: heist.leaving ? undefined : item && heist.things.find((one) => one.at === item.at),
          escapes: end.who.map((who) => ({ who, load: loadOf(who), words: awayByRope(zipLineOf(heist.plan, heist.castle!.ropes), who, awayWords(who)) })),
          progress: progressOf({ ...heist.plan, beats }, heist.plan.beats.length, heist.graph, standsAt, extent, {}),
          words: [how === 'crown' ? CROWNED : endingHeadline(held(), false, heist.leaving?.round ?? 1, heist.leaving?.rounds ?? 1, sprung()), homeWords(how, held().length + (sprung() ? 1 : 0), heist.plan.seed, slips.count > 0)],
        };
      }
      if (heist.changing.locks) {
        const { own: { caught, springer, cell }, from, begins, nth } = heist.changing.locks;
        const { door } = heist.castle!.dungeon!.cells[cell];
        return {
          from: heist.playing, to: springer, side: 'right', isLate: heist.countdown.left < HURRIED, before: heist.changes, kind: heist.choice !== 'moment' ? heist.choice : 'wipe', isSeen: true, tellsTheWay: true,
          progress: progressOf(heist.plan, beat + 1, heist.graph, (who) => (who === springer ? begins : standsAt(who)), extent, undefined, { isSeen: true, caught: { who: caught, at: from, to: door, isNew: true } }),
          words: [caughtWords(caught), backupWords(heist.plan.seed, nth) ?? goalOf(heist.plan, beat + 1, heist.names).words],
        };
      }
      if (!heist.changing.isOffer && !heist.changing.isFlown && beat >= 0) gather(beat + 1, player);
      if (heist.changing.isOffer && heist.offer) {
        const { item } = heist.plan.beats[beat];
        const line = ({ path }: PlanRoute) => path.map((id) => onSheet(heist.graph!.x[id], heist.graph!.y[id]));
        // Nobody is next yet: the same one goes on, one way or the other.
        const { next: _, ...far } = progressOf(heist.plan, beat + 1, heist.graph, standsAt, extent, undefined, besides());
        return {
          from: heist.playing, to: heist.playing, side: 'right', isLate: false, kind: heist.choice !== 'moment' ? heist.choice : 'wipe', isOffer: true,
          thing: item && heist.things.find((one) => one.at === item.at), friend: heist.freed,
          progress: { ...far, offer: { who: heist.playing, out: line(heist.offer.out), deeper: line(heist.offer.deeper) } },
          words: [doneWords(heist.plan, beat, heist.names, missed.has(beat), backup()), heist.offer.words],
          ...(answering.now === 'press' && { tellsTheWay: true, asks: { held: heist.offer.view.held, next: heist.offer.view.next, time: heist.offer.view.time, risk: OFFER_RISK } }),
        };
      }
      const to = heist.plan.beats[beat + 1].who;
      const item = heist.plan.beats[beat]?.item;
      const at = heist.spots.get(to);
      const progress = progressOf(heist.plan, beat + 1, heist.graph, standsAt, extent, undefined, beat < 0 ? { isSeen: heist.changing.isSeen } : besides());
      // Their pawn goes over to where they begin.
      const came = heist.cameFrom?.who === to ? onSheet(heist.cameFrom.at.x, -heist.cameFrom.at.z) : undefined;
      heist.cameFrom = undefined;
      // The first time that somebody is on their way to the bells, those are seen first.
      const tower = !heist.leaving && heist.plan.beats.findIndex(({ where }) => where.room === heist.castle!.dressed.bells?.room) === beat + 1 ? towerOf(heist.castle!.dressed.bells!, heist.plan.beats[beat + 1], heist.graph) : undefined;
      return {
        ...(tower && { tower }),
        from: heist.playing, to, side: at ? wipeFrom(wayFrom(to, beat + 1) - at.yaw) : 'right', isLate: heist.countdown.left < HURRIED, before: heist.changes,
        // Leaving, straight on to the next who is still inside.
        kind: heist.choice !== 'moment' ? heist.choice : heist.leaving ? 'straight' : chooseCut({ to, isFirstMeeting: !heist.met.has(to), left: heist.countdown.left, isSudden: false }),
        isSeen: heist.changing.isSeen, isFlown: heist.changing.isFlown, tellsTheWay: heist.changing.isSeen && answering.now === 'press',
        thing: heist.leaving || heist.changing.isSeen ? undefined : item && heist.things.find((one) => one.at === item.at),
        ...(!heist.leaving && !heist.changing.isSeen && heist.freed ? { friend: heist.freed } : {}),
        // Whoever has walked out is seen to be away.
        ...(heist.leaving && { escapes: [{ who: heist.playing, load: loadOf(heist.playing), words: awayByRope(zipLineOf(heist.plan, heist.castle!.ropes), heist.playing, awayWords(heist.playing)) }] }),
        progress: came ? { ...progress, pawns: progress.pawns.map((one) => (one.who === to ? { ...one, at: came, goes: one.at } : one)) } : progress,
        words: [beat < 0 ? OVER_THE_WALL : doneWords(heist.plan, beat, heist.names, missed.has(beat), backup()), goalOf(heist.plan, beat + 1, heist.names).words],
      };
    },
    goOn() {
      // Seen to come out, they are where that has left them.
      if (heist.freed) heist.spots.set(heist.freed.who, heist.freed.to);
      if (heist.freed && heist.castle?.dungeon && heist.freed.who === heist.plan?.friend) heist.castle.dungeon.things.isGone = true;
      if (!heist.changing || heist.changing.isOn || !heist.plan || !heist.seen) return;
      heist.changing.isOn = true;
      if (heist.changing.isTake) {
        // Turned from the table to the way on.
        faceTheWay();
        heist.guiding = undefined;
        return;
      }
      if (heist.changing.bend) {
        // Held still under the plan, as it will begin.
        const { rescuer } = heist.changing.bend.rescue;
        goOnAs(rescuer, heist.seen);
        heist.met.add(rescuer);
        heist.guiding = undefined;
        if (heist.taken?.isComing) comeUpBehind(heist.taken);
        return;
      }
      if (heist.changing.isOffer || heist.changing.isFlown) return;
      if (heist.changing.locks) {
        const { own: { caught, springer, cell }, begins } = heist.changing.locks;
        setGuardsInPlay(undefined);
        heist.spots.set(caught, atTheBars(heist.castle!.dungeon!, cell, heist.castle!.level));
        heist.spots.set(springer, begins);
        heist.playing = springer;
        playAs(springer, begins);
        heist.met.add(springer);
        return;
      }
      const { who } = heist.plan.beats[heist.changing.beat + 1];
      const at = heist.spots.get(who);
      if (at) heist.spots.set(who, { ...at, yaw: wayFrom(who, heist.changing.beat + 1) });
      if (heist.leaving && heist.playing) heist.away.add(heist.playing);
      const [before, isBeside] = [heist.playing, at !== undefined && Math.hypot(at.x - heist.seen.x, at.z - heist.seen.z) < CLOSE_BY && Math.abs(at.y - heist.seen.y) < 0.3];
      goOnAs(who, heist.seen);
      if (before && before !== who && isBeside) heist.spots.set(before, stepAside(heist.spots.get(before)!, heist.spots.get(who)!));
      heist.met.add(who);
      heist.guiding = undefined;
    },
    changed() {
      if (heist.changing?.end) {
        for (const who of heist.changing.end.who) heist.away.add(who);
        heist.changing.end.isOver = true;
      } else if (heist.changing?.bend) {
        heist.changing = undefined;
        minigames.isHeld = false;
      } else {
        heist.freed = undefined;
        if (!heist.changing?.isOffer && !heist.changing?.isTake) heist.changes++;
        const wasFlown = heist.changing?.isFlown;
        heist.changing = undefined;
        if (wasFlown && heist.seen) cutTo('bat', { ...heist.seen, standing: true });
      }
    },
    get asleep() { return heist.asleep; },
    get onLanding() { return !heist.leaving ? heist.plan?.beats[heist.clock.beat]?.onStairs?.watch.guards[0].posts[0] : undefined; },
    get capture() { return captureView(); },
    get isNobodyNear() { return heist.isNobodyNear; },
    set isNobodyNear(next) { heist.isNobodyNear = next; },
    get offer() { return heist.offer?.words; },
    opens() { if (heist.changing) heist.changing.isOpening = true; },
    answer(way) {
      if (!heist.offer || !heist.changing?.isOffer || !heist.seen) return true;
      const { beat, player } = heist.changing;
      if (way === 'out') {
        leave(false);
        // Nobody has any way left to go: they get away from where they are.
        if (heist.clock.state !== 'done') return faceTheWay();
        getAway(beat, player);
        return false;
      }
      goDeeper();
      const next = heist.plan!.beats[heist.clock.beat].who;
      if (!heist.hasOffered) {
        gather(heist.clock.beat, player);
        return faceTheWay();
      }
      heist.hasOffered = false;
      heist.changing = { beat, player, isOn: false, isSeen: true, isFlown: next === 'bat' && heist.flight !== undefined && heist.flown === 'not yet' };
      return false;
    },
    get isLeaving() { return heist.leaving !== undefined; },
    get scramble() { return heist.clock.state === 'running' && !heist.changing ? scramble.left : undefined; },
    get tolls() { return heist.tolls; },
    get end() {
      if (!heist.plan || heist.clock.state !== 'done') return undefined;
      const rounds = heist.leaving?.rounds ?? new Set(heist.plan.beats.map(roundOf)).size;
      const kind = !heist.leaving ? 'crown' : heist.leaving.isBlown ? 'blown' : 'left early';
      return endOf(heist.plan, heist.clock.took.length, held(), kind, heist.leaving?.round ?? rounds, heist.leaving?.blownOn);
    },
    get story() {
      const words = ending();
      if (!heist.plan || words === undefined) return undefined;
      const rounds = heist.leaving?.rounds ?? new Set(heist.plan.beats.map(roundOf)).size;
      const headline = endingHeadline(held(), heist.leaving?.isBlown ?? false, heist.leaving?.round ?? rounds, rounds, sprung());
      return { ending: words, headline, ...(heist.plan.friend ? { freed: sprung() !== undefined } : {}), ...(heist.leaving?.isBlown && { isBlown: true }), carried: held(), deeds: heist.leaving?.isBlown ? [ranOut(), NOTHING_LOST] : [...crewDeeds(heist.plan, heist.clock.took.length, held(), heist.leaving?.blownOn), ...heist.toldToo()], left: heist.countdown.left };
    },
    get offerWays() {
      if (!heist.offer || !heist.graph) return undefined;
      const { x, y: north, height, floor } = heist.graph;
      const endOfWay = ({ path }: PlanRoute) => { const end = path.at(-1)!; return { x: x[end], y: Number.isNaN(height[end]) ? (floor[end] - 1) * 2 : height[end], z: -north[end] }; };
      return { out: heist.offer.byOut, deeper: heist.offer.byDeeper, outAt: endOfWay(heist.offer.out), deeperAt: endOfWay(heist.offer.deeper) };
    },
    get isLastLooking() { return heist.changing?.end !== undefined && !heist.changing.end.isOver; },
    beginCut() {
      if (!heist.cut || heist.cut.isPlaying) return;
      heist.cut.isPlaying = true;
      cutCue(heist.cut, 'start');
      if (!heist.cut.isTry && heist.seen) {
        goOnAs(heist.cut.to, heist.seen);
        heist.met.add(heist.cut.to);
        heist.guiding = undefined;
        if (isToFly() && heist.clock.state !== 'done') flyIn(true);
      }
    },
    cutPhase(phase) {
      if (!heist.cut) return;
      cutCue(heist.cut, phase);
      if (phase === 'end') {
        if (heist.flown === 'flying') minigames.isHeld = false;
        heist.cut = undefined;
      }
    },
    tryCut,
    others() {
      // Bat is not seen inside before he has flown in: at his window, he would be waiting for himself.
      return [...heist.spots].filter(([who]) => who !== heist.playing && !heist.away.has(who) && !(who === 'bat' && heist.flight && heist.flown === 'not yet')).map(([who, at]) => {
        const cell = heist.prisoners.get(who);
        if (cell === undefined) return { who, at };
        // With Mouse at the lock they step back from it, and look on.
        return isPicking() ? { who, at: heist.castle!.dungeon!.cells[cell].captive, doing: { feels: 'delighted' as const } } : { who, at, doing: behindBars(who) };
      });
    },
    get atBars() {
      const [who] = heist.seenBy;
      const cell = who && heist.prisoners.get(who);
      if (cell === undefined) return undefined;
      const { door } = heist.castle!.dungeon!.cells[cell];
      return { x: door.x - Math.sin(door.yaw) * 0.03, y: door.y + 0.62, z: door.z - Math.cos(door.yaw) * 0.03 };
    },
    takeLine() {
      if (heist.lineLeft > 0) return undefined;
      const said = heist.lines.shift();
      if (said) heist.lineLeft = LINE_SHOWN;
      return said;
    },
    open(next) {
      heist.castle = next;
      start();
    },
    spotOf: (who) => heist.spots.get(who),
    get openingClimb() { return heist.openingClimb; },
    arrive(who, { x, y, z, yaw }, late = 0) {
      [heist.owed, heist.isOver] = [late, heist.playing === who];
      if (!heist.plan?.beats.length || !heist.playing || heist.playing === who) return true;
      heist.spots.set(who, { x, y, z, yaw });
      [heist.playing, heist.met] = [who, new Set([who])];
      return false;
    },
    advance(seconds, player, before) {
      heist.seen = player;
      heist.tolls = false;
      heist.lineLeft = Math.max(0, heist.lineLeft - seconds);
      heist.toSay = before ? { words: before, step: before } : undefined;
      const now = performance.now();
      const share = planningShare(now - heist.drawnAt);
      heist.drawnAt = now;
      if (!mode.isOn() || !heist.castle?.plan.critical) return;
      if ((heist.clearing || heist.seeking || heist.seekingFlight) && heist.graph) {
        if (heist.clearing?.(share)) {
          heist.clearing = undefined;
          heist.seeking = findOpeningClimb(heist.castle, heist.graph, startsOf(heist.castle.dressed, heist.graph).find(({ who }) => who === 'fox'), OPENING_ROUND, heist.castle.plan.seed);
        } else if (heist.seeking) {
          let sought = heist.seeking.next();
          while (!sought.done && performance.now() < now + share) sought = heist.seeking.next();
          if (!sought.done) return hud.show(undefined, heist.clock, undefined, before);
          const { value } = sought;
          [heist.seeking, heist.openingClimb] = [undefined, value];
          heist.seekingFlight = findBatsWayIn(heist.castle, heist.graph, startsNow(), heist.castle.plan.seed);
        } else if (heist.seekingFlight) {
          let sought = heist.seekingFlight.next();
          while (!sought.done && performance.now() < now + Math.max(SEEKING_SHARE, share)) sought = heist.seekingFlight.next();
          if (!sought.done) return hud.show(undefined, heist.clock, undefined, before);
          [heist.seekingFlight, heist.flight] = [undefined, sought.value];
          heist.made = planFromAnswer(heist.castle.dressed, heist.graph, heist.castle.level, startsIn(startsNow(), heist.flight, heist.graph), heist.flight ? 'bat' : undefined, isByRope(heist.flight) && heist.flight.passage !== undefined)?.plan;
          if (heist.made) heist.made = withWayIn(heist.made, heist.flight);
          heist.names = nameRooms(heist.castle.dressed);
          heist.marks = marksOf(heist.castle.dressed, heist.made?.signs);
          // The plan's parts linked: a door one of the crew opens for another (links.ts).
          if (heist.made) heist.made = withRopeKept(heist.made, withLinks(heist.made, { graph: heist.graph, storeys: heist.castle.dressed.storeys, names: heist.names, marks: heist.marks, holes: roomsWithHoles(heist.castle.dressed) }, heist.castle.dressed.doors, clearOf(heist.castle.dressed), heist.flight && !isByRope(heist.flight) ? heist.flight.glide.course.window : undefined, heist.castle), heist.flight, heist.castle.dressed, heist.graph);
          // And a lift that Mouse sets going for another (liftLink.ts).
          if (heist.made) heist.made = withRopeKept(heist.made, withLift(heist.made, { graph: heist.graph, storeys: heist.castle.dressed.storeys, names: heist.names, marks: heist.marks }, heist.castle.dressed, heist.castle.level), heist.flight, heist.castle.dressed, heist.graph);
          heist.placing = heist.made && placeScenes(heist.made, heist.castle.dressed, heist.castle.level, heist.names, heist.graph, { seen: tried.seen(), wants: tried.wants });
          // The castle has been cleared since the starts were found, so that a spot in the furniture has given way to
          // another. Whoever has set out meanwhile is left where they are.
          const isOnTheWay = before === undefined && hasSetOut(player);
          heist.starts = heist.made?.starts ?? [];
          reset(!isOnTheWay);
        }
        hud.show(undefined, heist.clock, undefined, before);
        return;
      }
      if (!heist.plan) return;
      tendBridge();
      swingDoors(linksNow(), seconds);
      placeMore(share);
      shutThings();
      standOnStairs(seconds);
      placeRide(share);
      heist.isCounting = false;
      // To the beat with the minigame that the address asks for, once it is placed; nobody sets out before.
      if (tried.wants && !heist.placing && heist.gone === 'not yet') goToTried(tried.wants);
      if (tried.wants && heist.gone !== 'there') return hud.show(undefined, heist.clock, undefined, LOOKING[heist.gone]);
      if (!heist.changing && !heist.cut && heist.clock.state === 'running' && heist.plan.beats[heist.clock.beat]?.who === heist.playing) slips.walk(heist.clock.beat, player);
      // Between two scenes: the clock and the guide wait for the change.
      if (heist.changing) {
        if (!heist.changing.isOn) heist.changing.player = player;
        const beat = heist.plan.beats[heist.clock.beat];
        if (heist.changing.isOpening && beat && heist.clock.state === 'running') {
          const floor = Math.floor(player.y / 2 + 0.2) + 1;
          const act = kindOf(beat.kind).act(heist.names!.get(beat.where.room)!, beat.item, beat.friend, doorFrom(beat, player));
          heist.guiding = guideOn({ graph: heist.graph!, storeys: heist.castle.dressed.storeys, names: heist.names!, marks: heist.marks }, heist.guiding, heist.clock.beat, beat.route, act, { room: roomOf(player), floor, x: player.x, y: -player.z, yaw: player.yaw, height: player.y }, seconds).state;
          heist.toSay = guided(heist.guiding, heist.guiding.words, player.y);
          hud.show(heist.plan, heist.clock, { words: heist.guiding.words, mood: heist.guiding.mood });
          return showCountdown();
        }
        hud.show(heist.plan, heist.clock, undefined, heist.changing.end?.isOver ? undefined : '', heist.changing.end?.isOver ? ending() : undefined);
        showCountdown();
        return;
      }
      // A minigame inside a scene: the countdown runs on through it.
      if (heist.game && !heist.game.isOver) {
        if (heist.seekingRescue) {
          const until = performance.now() + share;
          let sought = heist.seekingRescue.next();
          while (!sought.done && performance.now() < until) sought = heist.seekingRescue.next();
          if (sought.done) heist.seekingRescue = undefined;
        }
        // While the picture cuts to whoever comes, it waits.
        // The scramble begins with the picture after the one it is blown in.
        const wasBlown = heist.leaving?.isBlown;
        if (!heist.cut) count(seconds);
        if (wasBlown && heist.clock.state === 'running') scrambleOn(seconds, player);
        showCountdown();
        return;
      }
      goHome(player);
      // And through the bat's flight in, once the cut to it is over; but nobody is blown in the air: a second is kept to land with.
      if (heist.flown === 'flying') {
        if (heist.clock.state === 'running' && !minigames.isHeld) count(Math.min(seconds, Math.max(0, heist.countdown.left - 1)));
        showCountdown();
        return;
      }
      showCountdown();
      // The bat goes first, with nobody to cut from.
      if (isToFly() && !heist.cut && before === undefined && heist.clock.state === 'waiting') return flyIn(false);
      // A cut waits for the page to copy the picture, then plays: the clock and the guide wait for it too.
      if (heist.cut) {
        const isBack = heist.cut.to === heist.taken?.caught && heist.playing !== undefined;
        if (!heist.cut.isTry && !isBack && heist.clock.state !== 'done') heist.toSay = meanwhile(heist.cut.to);
        hud.show(heist.plan, heist.clock, heist.clock.state === 'running' && !heist.cut.isTry ? { words: isBack ? (heist.cut.to === 'fox' ? 'Back to me…' : `Back to ${NAMES[heist.cut.to]}…`) : `Meanwhile, ${NAMES[heist.cut.to]}…`, mood: 'go', arrived: heist.arrived?.words } : heist.guiding && { words: heist.guiding.words, mood: heist.guiding.mood }, heist.clock.state === 'waiting' && !heist.cut.isTry ? `Meanwhile, ${NAMES[heist.cut.to]}…` : before, ending());
        return;
      }
      // The offer stands: the clock waits, and the player walks one way or the other.
      if (heist.offer) {
        const room = heist.here = roomOf(player);
        const floor = Math.floor(player.y / 2 + 0.2) + 1;
        const spot = { room, floor, x: player.x, y: -player.z, yaw: player.yaw, height: player.y };
        const guide = { graph: heist.graph!, storeys: heist.castle.dressed.storeys, names: heist.names!, marks: heist.marks };
        const isAtEnd = ({ path }: PlanRoute) => Math.hypot(heist.graph!.x[path.at(-1)!] - player.x, heist.graph!.y[path.at(-1)!] + player.z) <= OUT_REACH;
        const end = heist.offer.out.path.at(-1)!;
        const turn = yawAlong(heist.graph!.x[end] - spot.x, heist.graph!.y[end] - spot.y) - (heist.offer.byOut?.facing ?? spot.yaw);
        heist.offer.byOut = guideOn(guide, heist.offer.byOut, -1, heist.offer.out, outAct(heist.offer.outBy, sideWords(Math.atan2(Math.sin(turn), Math.cos(turn))), isAtEnd(heist.offer.out)), spot, seconds).state;
        heist.offer.byDeeper = guideOn(guide, heist.offer.byDeeper, -2, heist.offer.deeper, 'on', spot, seconds).state;
        const isOutside = room === undefined && !heist.castle.dressed.storeys.isInside(heist.castle.dressed.storeys.cellAt(player.x, -player.z));
        const taken = offerTaken({ ...heist.offer.byOut, isAtEnd: isAtEnd(heist.offer.out), isOutside }, { ...heist.offer.byDeeper, isAtEnd: isAtEnd(heist.offer.deeper) });
        if (taken === 'out') {
          leave(false, isOutside ? end : undefined);
          // Nobody has any way left to go: they get away from where they are.
          if (heist.clock.state === 'done') return getAway(Math.max(0, heist.clock.beat - 1), player);
        }
        else if (taken === 'deeper') goDeeper();
        else {
          const way = offerWay(heist.offer.byOut, heist.offer.byDeeper, heist.offer.outBy, heist.offer.deeperTo);
          heist.toSay = offered(way, heist.offer.byOut.still);
          hud.show(heist.plan, heist.clock, { words: heist.offer.words, mood: 'go', arrived: heist.arrived?.words, offer: { ...heist.offer.view, way } });
          return;
        }
      }
      // Whoever got in first is not whose beat is first.
      const first = heist.plan.beats[0]?.who;
      if (heist.clock.state === 'waiting' && before === undefined && heist.playing && first && first !== heist.playing) {
        // By the plan, as between any two scenes: no beat is done yet.
        heist.changing = { beat: -1, player, isOn: false, isFlown: first === 'bat' && heist.flight !== undefined && heist.flown === 'not yet' };
        return;
      }
      const room = heist.here = roomOf(player);
      if (heist.prisoners.size && before === undefined) lookOut(player, seconds);
      // The clock starts at the gate, on the first step into the castle's own rooms; or for one who starts inside, as they set out.
      if (heist.clock.state === 'waiting' && before === undefined && (heist.playing ? hasSetOut(player) || heist.isOver : room !== undefined)) {
        heist.clock = { ...atTheGate(heist.clock), elapsed: heist.owed };
        // What the climb took beyond its par comes off the time in hand.
        heist.countdown = runDown(heist.countdown, heist.owed);
      }
      if (heist.clock.state === 'running') {
        passTheCrown(player);
        pastTheGaoler(player, room, seconds);
      }
      const isRidden = heist.game?.beat === heist.clock.beat && heist.plan.beats[heist.clock.beat]?.game?.name === RIDE_NAME;
      if (heist.leaving?.isBlown && heist.clock.state === 'running' && scrambleOn(seconds, player, isRidden)) return;
      const [beatBefore, wasRunning] = [heist.clock.beat, heist.clock.state === 'running'];
      if (heist.clock.state === 'running') {
        const beat = heist.plan.beats[heist.clock.beat];
        // The guard on the stairs is met besides whatever else the beat has, which may still come.
        if (heist.game?.isMeeting && heist.game.isOver && !heist.taken && !heist.rescue) heist.game = undefined;
        if (beat.onStairs && heist.metOnStairs !== heist.clock.beat && meetsGuard(beat.onStairs, heist.castle.dressed, room, player)) {
          heist.metOnStairs = heist.clock.beat;
          beginGame({ name: 'evade', ...beat.onStairs }, true);
          if (!heist.game!.isOver) return;
        }
        if (beat.game && heist.game?.beat !== heist.clock.beat && beginsAt(beat.game, room, player)) {
          beginGame(beat.game);
          if (!heist.game!.isOver) return;
        }
        if (heist.playing === 'mouse' && goIn(player)) return;
        handKeys(linksNow(), player);
        openWindows(linksNow(), player, seconds);
        openDoors(linksNow(), player, seconds);
        if (throwLever(player)) return;
        if (goUp(player)) return;
        // Whoever is locked up is let out by going up to their keys, and then to their door.
        let isFree = false;
        const { dungeon } = heist.castle;
        if (beat.friend && dungeon) {
          const hadKeys = dungeon.keys.isTaken;
          const isOpen = dungeon.cells[beat.friend.cell].door.share >= 1;
          if (isPlayed(beat.friend) && !isOpen && isToBegin(beat.friend, player)) {
            beginOpening(beat.friend);
            if (!heist.game!.isOver) return;
          }
          isFree = isPlayed(beat.friend) ? isOpen : letOut(dungeon, beat.friend, player, seconds);
          if (dungeon.keys.isTaken && !hadKeys) cue('right');
          if (isFree) {
            heist.freed = comingOut(dungeon, beat.friend, heist.castle.level);
            heist.prisoners.delete(beat.friend.who);
            if (beat.isBackup && heist.taken) {
              give(onwardSeconds(heist.onward));
              setPhase(heist.taken, 'sprung');
            }
          }
        }
        // A thing is taken by walking up to it.
        const thing = beat.item && heist.things.find(({ at }) => at === beat.item!.at);
        if (thing && !thing.isTaken && Math.hypot(thing.at.x - player.x, thing.at.z - player.z) <= HEIST.reach && Math.abs(thing.at.y - player.y) < 1.2) thing.isTaken = true;
        // The countdown, not the running total, blows the plan.
        // A beat in which a link's key comes to somebody is done only once it has.
        const handed = heist.keys.find(({ key }) => key.hands.some(({ beat: own }) => own === heist.clock.beat))?.handed;
        const isDone = !isToGoUp() && kindOf(beat.kind).isDone(beat, { room, hasItem: thing?.isTaken ?? false, opened: heist.doors.some(({ door, share, isHeld }) => door.by === heist.clock.beat && share > 0 && !isHeld) || heist.windows.some(({ window, share }) => window.by === heist.clock.beat && share > 0), handed, isGameOver: heist.game?.beat === heist.clock.beat && heist.game.isOver, isFree }) && (beat.hand === undefined || (handed ?? 0) >= beat.hand);
        heist.clock = tick(heist.plan, heist.clock, seconds, isDone, Infinity);
        // Once the beat with a link's shot is done, its room's lamps are out, and stay out.
        darken(linksNow());
        // Not in the picture a beat ends in: the next scene's time is added once the player is in it, where they see it added.
        if (heist.clock.beat === beatBefore) count(seconds);
      }
      heist.arrived = heist.arrived && heist.arrived.left > seconds ? { ...heist.arrived, left: heist.arrived.left - seconds } : undefined;
      // Only on the picture a beat ends in: once the heist is over, there is no beat to read.
      if (wasRunning && (heist.clock.beat !== beatBefore || heist.clock.state === 'done')) {
        // A door that was to be unbarred in it is open, however they got on: whoever it was for would be stuck before it.
        for (const one of heist.doors) if (one.door.by === beatBefore && one.share === 0) {
          one.share = 1;
          heist.castle?.shut.delete(one.door);
        }
        if (heist.plan.beats[beatBefore].game && heist.game?.beat !== beatBefore) {
          missed.add(beatBefore);
          slips.note(beatBefore);
        }
        // A beat done: its place said for a moment, the bigger moment.
        const place = heist.names!.get(heist.plan.beats[beatBefore].where.room);
        // But the beat that the plan was blown on was not done.
        if (heist.leaving?.blownOn === beatBefore) heist.arrived = undefined;
        else {
          heist.arrived = { words: place ? `${called(place)[0].toUpperCase()}${called(place).slice(1)}` : 'There', left: ARRIVED };
          cue('arrived');
        }
        // The end of the heist: each of them getting away, whoever has the crown last, but for those already seen to.
        if (heist.clock.state === 'done' && heist.playing) {
          return getAway(beatBefore, player);
        }
        // The end of a round, and another after it: the offer to leave or go deeper.
        if (heist.clock.state === 'running' && !heist.leaving && isRoundEnd(heist.plan, beatBefore)) heist.offer = offerAfter(beatBefore, player);
        if (heist.offer) {
          heist.changing = { beat: beatBefore, player, isOn: false, isOffer: true };
          return;
        }
      }
      // Taken, and straight on: what one came for is seen to be taken, though nobody else is next.
      const got = wasRunning && heist.clock.state === 'running' && heist.clock.beat > beatBefore && !heist.offer && heist.plan.beats[heist.clock.beat]?.who === heist.playing ? heist.plan.beats[beatBefore].item : undefined;
      if (got && heist.things.some((one) => one.at === got.at && one.isTaken)) {
        heist.changing = { beat: beatBefore, player, isOn: false, isTake: true };
        return;
      }
      // The next beat is somebody else's: the player goes on as them, the place just reached still said.
      const next = heist.plan.beats[heist.clock.beat]?.who;
      if (heist.playing && next && next !== heist.playing && heist.clock.state === 'running') {
        goHome();
        // Not the beat before this picture: at an offer the clock went on some pictures ago, and that scene's end was seen then.
        heist.changing = { beat: heist.clock.beat - 1, player, isOn: false, isSeen: heist.hasOffered, isFlown: next === 'bat' && heist.flight !== undefined && heist.flown === 'not yet' && !heist.leaving };
        heist.hasOffered = false;
        heist.arrived = undefined;
        return;
      }
      // Blown, there is no way that lets anybody out, so none is told: only to run.
      if (heist.leaving?.isBlown && heist.clock.state === 'running') {
        heist.guiding = undefined;
        heist.toSay = { words: RUN, step: 'blown' };
        hud.show(heist.plan, heist.clock, { words: RUN, mood: 'go', isRun: true });
        return showCountdown();
      }
      // Before they set out, the first line, as the player stands and faces there: told anew each picture, for nothing is done yet.
      let setting: Guiding | undefined;
      if (heist.clock.state === 'running' || (heist.clock.state === 'waiting' && heist.playing && before === undefined)) {
        const beat = heist.plan.beats[heist.clock.beat];
        const act = kindOf(beat.kind).act(heist.names!.get(beat.where.room)!, beat.item, beat.friend, doorFrom(beat, player));
        const floor = Math.floor(player.y / 2 + 0.2) + 1;
        const ways = waysFor(heist.clock.beat);
        const told = guideOn({ graph: ways, storeys: heist.castle.dressed.storeys, names: heist.names!, marks: heist.marks, onward: (from) => onwardFrom(ways, beat, from, isGameToCome(beat, room)) }, heist.clock.state === 'running' ? heist.guiding : undefined, heist.clock.beat, beat.route, act, { room, floor, x: player.x, y: -player.z, yaw: player.yaw, height: player.y }, seconds);
        if (heist.clock.state === 'running') heist.guiding = told.state;
        else setting = told.state;
        // A beat's place reached ends a walk at once: its own cue is the beat's.
        if (heist.clock.state === 'running') for (const one of told.cues) if (one !== 'arrived') cue(one);
      }
      showCountdown();
      // In the room of a door to unbar, the line is that and no more: the door is there to be seen.
      // So for whoever opens one, sent for it or passing it anyway, while they are in the room it is barred from.
      const lineAtDoor = heist.clock.state !== 'running' || heist.leaving?.isBlown ? undefined : heist.doors.flatMap(({ door, share }) => {
        if (door.by !== heist.clock.beat || share > 0 || door.lock === 'key') return [];
        return door.isMouses && heist.playing === 'mouse' && room === door.other ? [DOOR_LINES.mouses] : room === door.room ? [DOOR_LINES.near] : [];
      })[0] ?? (heist.clock.state === 'running' && !heist.leaving?.isBlown && heist.windows.some(({ window, share }) => window.by === heist.clock.beat && share === 0 && room === window.room) ? WINDOW_LINES.near : undefined);
      // Whoever comes after her sees whose work the way is.
      const broken = heist.clock.state === 'running' && !heist.leaving?.isBlown ? beenHere(linksNow(), player, room) : undefined;
      // And in the kitchen of a dinner that somebody waits for, the lever is told of until it is pulled.
      const cooks = cooksNow(heist.plan, heist.clock);
      const isToPull = !heist.leaving && cooks !== undefined && room === cooks.where.room && !isDinnerUp(machinesInPlay(heist.castle.dressed));
      const atLift = !heist.leaving && heist.clock.state === 'running' && heist.plan.beats[heist.clock.beat] ? lineAtLift(heist.plan.beats[heist.clock.beat], heist.castle.dressed, room, player) : undefined;
      const atClock = !heist.leaving && heist.clock.state === 'running' && heist.plan.beats[heist.clock.beat] ? lineAtClock(heist.plan.beats[heist.clock.beat], room, player) : undefined;
      // And near a link's key, what is done with it.
      const keyWords = heist.clock.state === 'running' && !heist.leaving ? keyLine(linksNow(), player, room) : undefined;
      heist.keyLineNow = keyWords;
      const near = keyWords ?? lineAtDoor ?? broken ?? (isToPull ? LEVER_LINE : isToGoUp() ? WAITER_WORDS.near : undefined) ?? atClock ?? atLift;
      const words = heist.guiding && (near ?? read(heist.guiding, seconds));
      const shown = setting ?? (heist.clock.state === 'running' ? heist.guiding : undefined);
      if (shown) heist.toSay = guided(shown, near ?? shown.words, player.y);
      hud.show(heist.plan, heist.clock, (setting && { words: setting.words, mood: setting.mood }) ?? (heist.guiding && { words: words!, mood: heist.guiding.mood, ticked: heist.guiding.ticked?.words, arrived: heist.arrived?.words, floors: heist.clock.state === 'running' ? heist.plan.beats[heist.clock.beat].where.floor - (Math.floor(player.y / 2 + 0.2) + 1) : 0 }), before, ending());
    },
    reset: () => reset(),
    endOf(i) {
      const beat = heist.plan?.beats[i];
      if (!beat || !heist.graph) return undefined;
      const end = beat.route.path.at(-1)!;
      // Somebody is let out by the keys, and then at their door; Mouse goes to the door at once, for its lock.
      const [dungeon, { friend }] = [heist.castle?.dungeon, beat];
      if (friend && dungeon) {
        const [{ x, z, yaw }, far] = dungeon.keys.isTaken || (isPlayed(friend) && friend.by === 'lock') ? [dungeon.cells[friend.cell].door, 0.6] : [dungeon.keys, 0.4];
        return { x: x - Math.sin(yaw) * far, y: dungeon.cells[friend.cell].door.y, z: z - Math.cos(yaw) * far };
      }
      // Mouse goes on from the landing to the clock that she sets going.
      if (beat.kind === 'mend' && beat.game?.from) return beat.game.from;
      const y = Number.isNaN(heist.graph.height[end]) ? (heist.graph.floor[end] - 1) * 2 : heist.graph.height[end];
      const stand = beat.item?.stand;
      // A door to unbar is reached on its barred side, close enough to lift the bar.
      const door = beat.kind === 'unbar' ? heist.doors.find(({ door: own }) => own.by === i)?.door : undefined;
      if (door) return { x: door.at[0] + door.out[0] * DOOR_REACH * 0.6, y, z: -(door.at[1] + door.out[1] * DOOR_REACH * 0.6) };
      // A window to open is reached from inside, where Bat comes down.
      const window = beat.kind === 'unlatch' ? heist.windows.find(({ window: own }) => own.by === i)?.window : undefined;
      if (window) return { ...window.inside };
      // Where a link's key is to be had next in this beat: under its nail, or where the one who has it, or the one it goes
      // to, was left. Once it has come to them, the beat's own end.
      const one = beat.hand !== undefined ? heist.keys.find(({ key: own }) => own.hands.some(({ beat: at }) => at === i)) : undefined;
      if (one && one.handed < beat.hand!) {
        const { hands, at, facing } = one.key;
        if (one.handed === 0) return { x: at.x + facing[0] * 0.5, y: at.y - LINK_KEY.high, z: at.z - facing[1] * 0.5 };
        const [holder, next] = [hands[one.handed - 1].who, hands[one.handed].who];
        const spot = heist.spots.get(beat.who === next ? holder : next);
        if (spot) return { x: spot.x, y: spot.y, z: spot.z };
      }
      return stand ? { x: stand.x, y, z: -stand.y } : { x: heist.graph.x[end], y, z: -heist.graph.y[end] };
    },
  };
}
