// The heist on the page, while its switch is on (the cog's *Heist*, or `?heist`): a plan for each castle once it can be
// walked in, the clock from the gate, things picked up by walking up to them, and the one line at a time. Its things
// are drawn by the `heist` feature (live.ts joins the two).
import { wheelingIn, WHEEL_NAME, type LaidWheel } from '../minigames/wheel/onPage';
import { byGreatness } from './loot';
import { seenIn } from './scenes/lootShots';
import { atStake } from './scenes/lootWords';
import { clamp } from '../sums';
import { putTogether, trainIn } from '../castle/machines/clockTrain';
import { isFountainOff, pipesIn, turnBack } from '../castle/machines/pipeWall';
import { openAgain } from '../machines/live';
import type { OpenCastle } from '../castle/createCastle';
import { isRoom } from '../castle/storeys';
import { buildNavGraph, clearJoins, findPath, type NavGraph } from '../guards/navigation';
import { toldOf, wantsOf } from '../castle/shutPush';
import { isOnRoute, SHUT_SAID } from './shutInPlay';
import { metres } from '../scale';
import { SHUT_WORDS } from './shutWords';
import { type Player } from '../player/movement';
import type { PrototypeMode } from '../prototypes/mode';
import { playStage } from '../play/stage';
import { kindOf } from './beats';
import { atTheGate, startClock, tick, type Clock } from './clock';
import { beginScene, loseTime, runDown, sceneSeconds, startCountdown, shareBetween, warningBetween, type Countdown } from './countdown';
import { createHeistHud } from './hud';
import { chestBy, type ChestAt } from './chestBy';
import { isInJump } from './climbOut';
import { holeFor, HOLE_SAYS } from './holeWords';
import type { HoleSpot } from '../castle/holeEyes';
import { heistInPlay, setHeistInPlay, type DoorInPlay, type KeyInPlay, type Carried, type ThingToTake, type WindowInPlay } from './live';
import type { ShutWay } from '../castle/shutWays';
import { planFromAnswer, startsOf } from './fromAnswer';
import { triedOn, type Tried } from './tried';
import { RIDE_NAME, fallen, RIDER, type RideSought } from './ride';
import { beginsAt, placeScenes } from './watches';
import { awayByRope, zipLineOf } from './zipLine';
import type { LaidTray } from '../minigames/tray/onPage';
import { broughtBy } from '../minigames/shot/brought';
import { evading } from '../minigames/evade/onPage';
import { takeDown } from '../castle/ownLeaves';
import { standForHeist, withLiftKept } from './liftLink';
import { roomsWithHoles } from '../castle/mouseholes';
import { resetFloorLevers } from '../castle/floorLevers';
import { isStraightOn, withAllFour } from './allFour';
import { offItsHook } from './bellHook';
import { untilBrewed } from './draught';
import { TO_HIS_CUP } from './draughtWords';
import { doesJingle, outWords, withCarriedOut } from './carryOut';
import { createJingling, JINGLE, type Jingling } from './jingle';
import type { HeardAt } from '../sounds/ears';
import { gaolersHook } from '../castle/gaolersHook';
import { OUT } from '../minigames/paw/measures';
import { pawing } from '../minigames/paw/onPage';
import { isPrizes, placeAt, type Table } from '../minigames/paw/place';
import { setSays, setTakenWords, withSet } from './sets';
import { wayInWindow } from './wayInWindow';
import { withDarkLink, withLinks } from './links';
import { keysHeld, LINK_KINDS, type LinksNow, type LinkScene } from './linksInPlay';
import { withSomething } from './fuller';
import { isInReach } from './inReach';
import { SLEEPS_IN, createCaught } from './caughtInPlay';
import { createLeaving } from './leavingInPlay';
import { createSaid } from './saidInPlay';
import { createLevers } from '../machines/levers';
import { LEVERS, WINCH } from '../castle/drawnBridges';
import { throwingLever } from './leverScene';
import { carriersIn, SPEED } from '../castle/machines/lift';
import { aboutOf, heightOf } from '../castle/carriers';
import { asLiftSets, guardOnStairs, meetsGuard } from './stairGuard';
import { goingUp, WAITER_TRY } from './waiterScene';
import { cooksNow, hatchOf, isDinnerUp, keepDown } from './dinner';
import { machinesInPlay } from '../machines/live';
import { MOUSE_DOOR_TRY } from './mouseDoor';
import { isBeforePrize } from './beforePrize';
import { comesToDoor, VAULT_TRY, vaultOf } from './vault';
import { canTakeOff } from '../minigames/snatch/lay';
import { snatching } from '../minigames/snatch/onPage';
import { setGuardsInPlay } from '../guards/live';
import type { GuardBody } from '../guards/guards';
import { onwardSeconds, type LockedUp } from './lockedUp';
import type { CaptureView, Rescue } from './capture';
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
import { bearing, cue, firstLook, guideOn, sideFrom, type Guide, type Guiding } from './guide';
import { chooseCut, CUT_CHOICES, CUT_KINDS, CUT_NAMES, cutFromAddress, HURRIED, wipeFrom, type CutChoice, type CutKind } from './cuts';
import type { CutPhase } from './cutView';
import type { Doing } from '../crew/acts';
import type { CrewName } from './ask';
import { atTheBars, comingOut, gamesIn, goesOnFrom, isAtDoor, letOut, ON_A_LEVEL, WHISPERS, WINGS, type Freed, type Friend } from './friend';
import type { Beat, Plan, PlanRoute, Start } from './plan';
import { crewDeeds, endingHeadline, endOf, type HeistEnd, isRoundEnd, OFFER_RISK, offerTaken, outAct, offerWay, roundOf, won } from './rounds';
import type { OfferView, Told } from './hud';
import { roundShut } from './walledUp';
import { withoutEmpty } from './leftOut';
import { begunFrom, isGathered, shortOf, standsBeside } from './goingOn';
import type { Gaoler, Noise } from '../guards/gaoler';
import { asleepIn, gaolerOf, setDozing } from '../guards/live';
import { lastTouches } from './cutShort';
import { DOZING } from './dozing';
import { createLightSleeper, SLEEPER, SLEEPER_SAYS, stirCurtains, type LightSleeper, type SleeperSays } from './lightSleeper';
import { createScramble } from './blown';
import { createOfferChoice, type Answer } from './offering';
import type { ToSay } from '../narrator/turns';
import { guided, meanwhile, offered } from './spoken';
import { createSlips, TOO_LOUD } from './slips';
import { backupWords, NOTHING_LOST, slippedWords, WHY_NOT } from './scenes/wentWrong';
import { isGreatPrize, type ThingKind } from '../play/carry';
import type { Change } from './scenes/scenes';
import { isAnother, onSheet, progressOf } from './scenes/progress';
import { goalOf } from './scenes/goals';
import { our, the } from './crewNames';
import { towerOf } from './scenes/bellTower';
import { awayWords, caughtWords, doneWords, homeWords, laterWords, oursWords, OVER_THE_WALL } from './scenes/words';
import type { Blueprint } from '../castle/blueprint';

export interface HeistPlay {
  readonly isOn: boolean;
  /** A castle that can be walked in now. */
  open(castle: OpenCastle): void;
  /** Lets time pass, with the player where they are. While `before` is given, it is what is said, and the clock waits: they are still on their way in. `looksAside` is how far to the left of the way they face the picture looks. `isSpare`: nothing can be played (the tavern, the flight), and the plan has more of the picture. */
  advance(seconds: number, player: Player, before?: string, looksAside?: number, isSpare?: boolean): void;
  /** Another try, after one that was blown, begins inside with none of its opening: nor does Mouse climb out of her chest again. */
  beginsInside(): void;
  /** Whether a mousehole is what Mouse is there for now; and she tries one that is not, and says so. */
  isHoleTheWay(spot: HoleSpot): boolean;
  triesHole(spot: HoleSpot): void;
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
  /** Every thing to take, where it is and whether it has been, a set's pieces among them, for the checks. */
  readonly things: readonly ThingToTake[];
  /** The links' doors (links.ts), and how far each is open, for the checks. */
  readonly doors: readonly DoorInPlay[];
  /** The links' keys (links.ts), and how many hands each has reached, for the checks. */
  readonly keys: readonly KeyInPlay[];
  /** Those of them that somebody has, and who. */
  readonly keysHeld: ReturnType<typeof keysHeld>;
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
  /** For the browser checks: whether the castle's own great prize is drawn on its stand. */
  readonly isPrizeOnStand: boolean | undefined;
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
  /** Whoever is played pushes at something shut (castle/shutPush.ts), from where they stand: it is said what it wants, or that it is not on the way. */
  pushedAt(way: ShutWay, from: { readonly x: number; readonly y: number; readonly z: number }): void;
  /** One of the crew in a guard's hands, or lately out of them, in this scene: `heist-capture` on the window tells of each change of its phase. */
  readonly capture: CaptureView | undefined;
  /** For the browser checks: nobody is ever near enough to come up behind a guard, so that whoever is caught goes to a cell. */
  isNobodyNear: boolean;
  /** Guards who have been bonked, and sleep where they fell. */
  readonly asleep: readonly GuardBody[];
  /** Between two scenes, before one of the first two: their minigames are still being placed, and the plan stays for them (scenes.ts). */
  readonly isPlacing: boolean;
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
  /** What is walked out by whoever has it, and jingles; where it is drawn; and what is to be heard of it since last asked. */
  readonly isCarryingOut: ThingKind | undefined;
  carries(at: Carried | undefined): void;
  jingled(asked: number | undefined): readonly HeardAt[];
  /** Whether the plan is blown. */
  readonly isBlown: boolean;
  /** Seconds left of the scramble out of a plan that is blown, while there is one; and whether the castle's bell is struck now. */
  readonly scramble: number | undefined;
  readonly tolls: number;
  /** Whether whoever is played walks up to the great prize that their beat is for: the camera leans to show it. */
  isBeforePrize(player: Player): boolean;
  /** Once it is over, for home: what it came to, what was carried out, and what each of the crew did. */
  readonly story: { ending: string; headline: string; carried: readonly ThingKind[]; deeds: readonly string[]; left: number; /** Whether whoever was locked up here is out. Undefined where nobody was. */ freed?: boolean; /** Nobody got home: it was only thought of, and not tried. */ isBlown?: boolean } | undefined;
  /** Once it is over, for the escapes: which end it was, and how each of the crew got out, from where, with what. */
  readonly end: HeistEnd | undefined;
}

/** A cut, as the page needs it: the kind, whom it cuts to and from, and for a wipe the side the next picture comes from. */
export interface Cut { kind: CutKind; to: CrewName; from: CrewName | undefined; side: 'left' | 'right'; isPlaying: boolean; isTry: boolean }

/** Within this of the end of one of an offer's ways (a gate, a window, the place further in), in grid units, one is at it: 2 m. */
/** How loud and how high the bell and the crown are. */
const JINGLES = { tinkles: { bell: { loud: 0.1, pitch: 2.9 }, crown: { loud: 0.3, pitch: 2.4 } }, rings: { bell: { loud: 0.45, pitch: 1.9 }, crown: { loud: 1.1, pitch: 1.7 } } } as const;
/** So far from one who sleeps on the floor he is out of sight. */
const AWAY_FROM_HIM = metres(14);
/** Out with it, at the end of the way within so much, or after so many seconds in the room. */
const WELL_IN = { near: metres(0.9), seconds: 1.6 } as const;
/** The steady paw begins with the player so near to where Fox stands for it, or to the keys. */
const PAW_FROM = 0.55;
/** Who stands so much over somebody locked up is still on the stairs down to them. */
const ON_ANOTHER = metres(1);
/** In the address, `try=bell`: the beat that lifts Belfry Crag's (bellHook.ts), and not an earlier one with the same game. */
const BELL_TRY = 'bell';
/** `?try=draught`: at the guard who has it in his cup. */
const DRAUGHT_TRY = 'draught';
const OUT_REACH = 1;
/** By no lever at all. */
const NOWHERE = { x: 1e6, y: 0, z: 1e6 };
/** And before the dumb waiter, whose shaft keeps her 0.4 from its middle. */
const WAITER_REACH = 0.7;

/** For the playtests (test/browser/heistPlaytest.ts): `?slack=600` puts that many seconds on the countdown to begin with. */
const SLACK = Number(new URLSearchParams(globalThis.location?.search ?? '').get('slack')) || undefined;

/** Somebody behind bars sees so far, 12 m, and past their own door; and waves for so long, in every so many seconds. */
const [SEES, THROUGH] = [6, 0.7];
/** The great prize is spoken of by whoever passes within so much of it, 5 m, before its time. */
const PRIZE_SEEN = 2.5;
const WAVES = { for: 1.8, every: 4.6 } as const;

/** Whoever is next stands this near to the one before, 2 m, or not beside them at all; and where that one steps to then, to the side and ahead. */
const CLOSE_BY = 1;
/** Who stands so near where another plays or goes is in the way of it (0.7 m); looked for so many places along a way. */
const [IN_THE_WAY, SOON] = [0.35, 12];
const BESIDE = [[0.6, 0.15], [-0.6, 0.15], [0.6, 0.5], [-0.6, 0.5], [0.45, -0.1], [-0.45, -0.1]] as const;
const LOOKING = { 'not yet': 'Looking for a place to try it.', 'no place': 'This castle has no place for it. Another is on its way.', nowhere: 'No place for it was found. Try another castle.' } as const;

/** A line of theirs is on the screen for so many seconds, or so many for each of its words if it is a long one: to be read as one walks. */
const [LINE_SHOWN, A_WORD] = [3, 0.42];
export const secondsToRead = (words: string): number => Math.max(LINE_SHOWN, words.split(' ').length * A_WORD);

/** How long a beat's place is said done, in seconds. */
const ARRIVED = 2;


/**
 * Tells the page's sounds of a cut: `heist-cut` on the window, its detail the kind (wipe, iris or straight), who from and
 * to, and the phase: 'start', 'switch' (the moment the picture changes: the drum's beat for a straight cut) or 'end'.
 */
const cutCue = ({ kind, from, to }: Cut, phase: CutPhase) => globalThis.dispatchEvent?.(new CustomEvent('heist-cut', { detail: { kind, from, to, phase } }));

/** Whoever came to the rescue goes back to where they waited once the player is so far from them, 12 m, and nobody sees them go. */
const OUT_OF_THE_WAY = 6;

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
  /** How long the heist took of the last picture, in milliseconds: the rest of it is the page's own. */
  spent: number;
  /** The rooms that whoever plays the beat being played has been in since it began. */
  beenIn: { beat: number; rooms: Set<string> };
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
  /** The chest that the mouse came in, beside where she begins. */
  chest?: ChestAt;
  doors: DoorInPlay[];
  keys: KeyInPlay[];
  windows: WindowInPlay[];
  keyLineNow: string | undefined;
  /** The door that whoever is played came into this room by: a minigame there does not make them forget it. */
  cameIn?: Guide['cameIn'];
  ropeLeft: Plan['rope'];
  guiding: Guiding | undefined;
  arrived: { words: string; left: number; /** Of a set, a piece of which was just taken. */ pieces?: Told['pieces'] } | undefined;
  /** What was said of the shut thing last pushed at, for as long again as it stays said. */
  shutSaid: { words: string; left: number; /** What it is said of, if that is something that can open. */ way?: ShutWay } | undefined;
  metFor: number | undefined;
  starts: Start[];
  /** This try's opening is short, for the last was blown: until Mouse has been seen. */
  isShort: boolean;
  spots: Map<CrewName, Spot>;
  playing: CrewName | undefined;
  seen: Player | undefined;
  /** How far aside of the way they face the picture looks, to the left: *left* and *right* are the picture's. */
  looksAside: number;
  toSay: ToSay | undefined;
  here: string | undefined;
  game: { beat: number; isOver: boolean; /** Where those wait meanwhile who stood where it is played. */ aside?: ReadonlyMap<CrewName, Spot>; /** The guard on the stairs, who is met besides the beat's own. */ isMeeting?: boolean } | undefined;
  standing: Map<number, Standing>;
  shutNow: readonly ShutWay[];
  hasSeenPrize: boolean;
  cameFrom: { who: CrewName; at: Spot } | undefined;
  /** Whoever is asleep whom they have been told of, as they came to them. */
  warnedOf: Set<Gaoler>;
  warnedOfDozers: number;
  /** When the day was last let in on them, by the clock. */
  litAt: Map<Gaoler, number>;
  isCurtainTold: boolean;
  isSunTold: boolean;
  /** Seconds that Bat has been walked for, until it is told what his wings do. */
  batFor: number;
  tolls: number;
  seekingRescue: Generator<void, void> | undefined;
  rescue: Rescue | undefined;
  isNobodyNear: boolean;
  locked: LockedUp | undefined;
  asleep: readonly GuardBody[];
  /** Mouse has brewed her sleeping draught (draught.ts). */
  hasBrewed: boolean;
  metOnStairs: number | undefined;
  stairTime: number;
  isOnStairs: boolean;
  isLifted: boolean;
  taken: { caught: CrewName; rescuer: CrewName; /** His way with them. */ route: PlanRoute; rescue?: Rescue; phase: CaptureView['phase']; home: Spot | undefined; at(): { x: number; y: number; z: number }; /** A cut to the rescuer is under way. */ isComing: boolean } | undefined;
  onward: number;
  had: number;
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
  heist.spent = 0;
  heist.beenIn = { beat: -1, rooms: new Set() };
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
  heist.shutSaid = undefined;
  /** The beat for which whoever is met in it has been brought to where that is. */
  heist.metFor = undefined;
  /** For a castle built round its heist: where each of the crew starts, where each is now, and whose beat it is. */
  heist.starts = [];
  heist.isShort = false;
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
  /** Whether the great prize has been spoken of already, by one who only passed it; and where whoever is next stood until the offer was taken. */
  heist.hasSeenPrize = false;
  heist.cameFrom = undefined;
  /** Whoever is asleep at the dungeon's table, where he can be woken; and whether they have been told so. */
  /** Of each who can be woken, what they have heard and seen. */
  const sleepers = new Map<Gaoler, LightSleeper>();
  heist.warnedOf = new Set();
  heist.warnedOfDozers = 0;
  heist.litAt = new Map();
  heist.isCurtainTold = false;
  heist.isSunTold = false;
  heist.batFor = 0;
  const scramble = createScramble();
  /** The round for which those who nod off have done so. */
  let dozedIn: number | undefined;
  heist.tolls = 0;
  /** While a scene past the guards is played: who would come if they were caught there, once that is known. */
  heist.seekingRescue = undefined;
  heist.rescue = undefined;
  heist.isNobodyNear = false;
  /** And if nobody can, or whoever comes is too late, how they are locked up and sprung. */
  heist.locked = undefined;
  /** Somebody has been caught in it: how that goes, where the one who has come for them waited, and the guard who has them. */
  heist.asleep = [];
  heist.hasBrewed = false;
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
  /** What was left on the countdown as they were caught. */
  heist.had = Infinity;
  /** The cut waiting or playing; who has been met; after the great prize, the others still to be seen, and how long till the next. */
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
  /** The great prize as it is walked out, if it jingles, and what is still to be heard of it. */
  let jingling: { readonly own: Jingling; readonly thing: ThingToTake; heard: HeardAt[]; /** Which way the player would go, by the stick. */ asked?: number; /** Whether it has rung; and how long they have been in the room that it is walked out to. */ hasRung: boolean; inFor: number; /** The last noise of it, and seconds since. */ last?: { x: number; y: number; z: number; reach: number; since: number } } | undefined;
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
    // Nobody has been anywhere in this go of it.
    heist.beenIn = { beat: -1, rooms: new Set() };
    missed.clear();
    heist.hasBrewed = false;
    slips.clear();
    [heist.hasSeenPrize, heist.cameFrom, heist.isCurtainTold, heist.isSunTold, heist.batFor] = [false, undefined, false, false, 0];
    heist.warnedOf.clear();
    heist.warnedOfDozers = 0;
    heist.litAt.clear();
    sleepers.clear();
    scramble.stop();
    heist.tolls = 0;
    forgetCapture();
    [heist.seekingRide, heist.filmingRide] = [undefined, undefined];
    heist.clock = startClock();
    [heist.countdown, heist.isCounting] = [startCountdown(SLACK ?? HARDNESS[hardness.now].inHand), false];
    heist.plan = heist.made && paced(heist.made, hardness.times);
    heist.guiding = undefined;
    heist.arrived = undefined;
    [heist.cut, heist.changing, heist.offer, heist.leaving, heist.away, heist.hasOffered, heist.changes] = [undefined, undefined, undefined, undefined, new Set(), false, 0];
    jingling = undefined;
    heist.castle?.dungeon?.reset();
    heist.castle?.snuffed.clear();
    // The rest of the house too: some were woken, and one who sleeps soundly slept lightly by the end.
    if (heist.castle) for (const { own } of asleepIn(heist.castle.dressed)) own.reset();
    if (heist.castle) setDozing(heist.castle.dressed, undefined);
    dozedIn = undefined;
    if (heist.castle) {
      openAgain(heist.castle.dressed);
      const train = trainIn(heist.castle.dressed.machines);
      if (train) putTogether(train);
      const pipes = pipesIn(heist.castle.dressed.machines);
      if (pipes) turnBack(pipes);
      if (heist.plan) standForHeist(heist.plan, heist.castle.dressed);
    }
    heist.castle?.ropes.clear();
    heist.ropeLeft = undefined;
    emptyCells();
    [heist.metOnStairs, heist.stairTime] = [undefined, 0];
    if (heist.castle?.dungeon) for (const { friend } of heist.plan?.beats ?? []) if (friend) heist.prisoners.set(friend.who, friend.cell);
    heist.things = (heist.plan?.beats ?? []).flatMap(({ item }) => (item ? [{ kind: item.kind, at: item.at, turn: item.turn, isTaken: false }] : []));
    const hers = heist.plan?.beats.find(({ who }) => who === 'mouse')?.route.path ?? [];
    heist.chest = heist.castle && heist.graph && chestBy(heist.castle.level, heist.plan?.starts?.find(({ who }) => who === 'mouse'), hers.slice(0, 12).map((id) => ({ x: heist.graph!.x[id], z: -heist.graph!.y[id] })));
    // And a set's pieces, each on its piece of furniture (sets.ts).
    const set = heist.plan?.set;
    if (set) heist.things.push(...set.pieces.map(({ at, turn }) => ({ kind: set.kind, at, turn, isTaken: false })));
    // The links: their doors shut and barred again, their keys on their nails, their windows shut and their rooms lit.
    for (const kind of LINK_KINDS) kind.begin?.(heist, linksNow());
    levers.reset();
    ridden.clear();
    heist.castle?.greatDoors.again();
    heist.castle?.strongroom?.put(false);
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
    // Whoever is first looks to their first way out, for the picture it begins with.
    const begins = heist.plan?.beats[0]?.who;
    const at = begins && heist.spots.get(begins);
    if (at) heist.spots.set(begins, { ...at, yaw: wayFrom(begins, 0) });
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

  /** Whether whoever is locked up waits for the keys that Fox is still to have off the gaoler's hook. */
  const isWithHook = (who: CrewName): boolean => !heist.castle!.dungeon!.keys.isTaken && heist.plan?.beats.some(({ friend }) => friend?.who === who && isHooked(friend)) === true;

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
      // While Fox has the gaoler's keys to steal, nobody whispers over his chair: it is once they are had that it says where to go.
      if (isWithHook(who)) continue;
      if (!whispered.has(who)) speak(who, (dy < ON_ANOTHER ? ON_A_LEVEL[who] : undefined) ?? WHISPERS[who]);
      whispered.add(who);
    }
  }

  /** The great prize, passed before its time: it is for last, and whoever passes it says so, once. */
  function passThePrize({ x, y, z }: Player) {
    if (heist.hasSeenPrize || heist.leaving || !heist.playing || !heist.castle || heist.plan?.beats.slice(0, heist.clock.beat + 1).some(({ item }) => item && isGreatPrize(item.kind))) return;
    const prize = heist.things.find(({ kind, isTaken }) => isGreatPrize(kind) && !isTaken);
    if (!prize || Math.abs(prize.at.y - y) > 1.5) return;
    const [dx, dy, dz] = [prize.at.x - x, prize.at.y + 0.1 - (y + 0.7), prize.at.z - z];
    const far = Math.hypot(dx, dy, dz);
    // What it stands on may be in the way of its foot, but no wall.
    if (far > PRIZE_SEEN || heist.castle.level.cast?.(x, y + 0.7, z, dx / far, dy / far, dz / far, far - 0.3) !== undefined) return;
    heist.hasSeenPrize = true;
    speak(heist.playing, laterWords(prize.kind));
  }

  /** Who has nodded off by now (dozing.ts): those of each round as it begins, but never in the room that somebody is played in. */
  function nodOff(room: string | undefined) {
    const { plan, castle, clock } = heist;
    const round = plan?.beats[clock.beat]?.round ?? 1;
    if (!plan?.dozers?.length || !castle || heist.placing || dozedIn === round) return;
    dozedIn = round;
    setDozing(castle.dressed, plan.dozers.filter((one) => one.round <= round && one.room !== room));
  }
  /** By the gaoler's table, and by whoever else is asleep in the castle (docs/ASLEEP.md): whoever runs there rouses them, and whoever they see then is had up, for so many seconds. */
  function pastSleepers(player: Player, room: string | undefined, seconds: number) {
    if (!heist.playing || !heist.castle) return;
    const { dressed, dungeon } = heist.castle;
    const gaoler = dungeon && gaolerOf(dressed);
    for (const { room: theirs, own, says, curtains, isInLight, ears } of [...(gaoler ? [{ room: dungeon.room, own: gaoler, says: undefined, curtains: undefined, isInLight: false, ears: undefined }] : []), ...asleepIn(dressed)]) if (own.canWake || says) {
      if (curtains) {
        const { light, isBrushed, isLit } = stirCurtains(curtains, player, seconds);
        if (light > 0) {
          own.hears(light);
          heist.litAt.set(own, heist.clock.elapsed);
        }
        if (isBrushed && !heist.isCurtainTold) speak(heist.playing, SLEEPER_SAYS.curtain, true);
        else if (isLit && !heist.isSunTold) speak(heist.playing, SLEEPER_SAYS.sun, true);
        heist.isCurtainTold ||= isBrushed;
        heist.isSunTold ||= isLit;
      }
      pastOne(own, theirs, player, room, seconds, says, curtains !== undefined, curtains?.some(({ sun }) => sun), isInLight, ears);
    }
  }
  /** Whether whoever walks the great prize out has got to where the way ends, or been long enough in its room. */
  function isWellIn(player: Player, isInRoom: boolean, seconds: number) {
    const end = heist.graph && heist.plan?.beats[heist.clock.beat].route.path.at(-1);
    if (!jingling || end === undefined || !isInRoom) return false;
    jingling.inFor += seconds;
    return jingling.inFor > WELL_IN.seconds || Math.hypot(heist.graph!.x[end] - player.x, heist.graph!.y[end] + player.z) < WELL_IN.near;
  }
  /** The great prize on its way out, in the paws or on the head of whoever has it: what it does, and who hears it. */
  function jingle(player: Player, seconds: number) {
    if (!jingling || heist.leaving || heist.plan?.beats[heist.clock.beat]?.kind !== 'out') return;
    const does = jingling.own.tick(seconds, player, jingling.asked);
    if (jingling.last) jingling.last.since += seconds;
    if (!does) return;
    const at = { x: player.x, y: player.y + 0.5, z: player.z };
    jingling.hasRung ||= does === 'rings';
    // As with footsteps, not through a wall or a floor: whoever is told that somebody stirs is to see who it is.
    const reaches = (to: { x: number; y: number; z: number }) => {
      const [dx, dy, dz] = [to.x - at.x, to.y + 0.65 - at.y, to.z - at.z];
      const far = Math.hypot(dx, dy, dz);
      return far < 0.2 || heist.castle!.level.cast?.(at.x, at.y, at.z, dx / far, dy / far, dz / far, far - 0.1) === undefined;
    };
    const isBell = jingling.thing.kind === 'Jewelled bell';
    jingling.heard.push({ name: isBell ? 'bell rings' : 'armour clinks', at, ...JINGLES[does][isBell ? 'bell' : 'crown'] });
    jingling.last = { x: player.x, y: player.y, z: player.z, reach: JINGLE[does].carries, since: 0 };
    globalThis.dispatchEvent?.(new CustomEvent('heist-noise', { detail: { at, carries: JINGLE[does].carries, reaches } satisfies Noise }));
  }
  function pastOne(asleep: Gaoler, theirs: string, player: Player, room: string | undefined, seconds: number, says: SleeperSays = SLEEPER_SAYS, isInBedroom = false, isInSun = false, isInLight = false, ears?: number) {
    const { x, y, z } = asleep.body;
    const isClear = () => {
      // In a sleeper's own room only one who crouches has anything to be hidden by: what stands there is counted as high as its highest.
      if (isInBedroom && room === theirs && !player.crouching) return true;
      const [dx, dy, dz] = [player.x - x, player.y + (player.crouching ? 0.3 : 0.55) - (y + 0.65), player.z - z];
      const far = Math.hypot(dx, dy, dz);
      return heist.castle!.level.cast?.(x, y + 0.65, z, dx / far, dy / far, dz / far, far - 0.1) === undefined;
    };
    if (!heist.warnedOf.has(asleep) && (room === theirs || (ears !== undefined && Math.abs(player.y - y) < 1 && Math.hypot(player.x - x, player.z - z) < DOZING.warns && isClear()))) {
      // One who has nodded off is told of as soon as he is in plain sight, in time to slow down.
      heist.warnedOf.add(asleep);
      // Of those who have nodded off, why the first of them is there.
      speak(heist.playing!, isInSun ? SLEEPER_SAYS.nearSun : ears !== undefined && ++heist.warnedOfDozers > 1 ? SLEEPER_SAYS.near : says.near);
    }
    if (!sleepers.has(asleep)) sleepers.set(asleep, createLightSleeper(ears));
    const tells = sleepers.get(asleep)!.tick(seconds, asleep, player, isClear, room === theirs, isInLight ? SLEEPER.seesInLight : SLEEPER.sees);
    if (!tells) return;
    const isByDay = tells === 'stirs' && heist.clock.elapsed - (heist.litAt.get(asleep) ?? -Infinity) < 1;
    speak(heist.playing!, isByDay ? SLEEPER_SAYS.stirsByDay : says[tells], true);
    if (tells !== 'sees') return;
    heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + SLEEPER.costs };
    heist.countdown = loseTime(heist.countdown, SLEEPER.costs);
    // Out with the great prize, it is a dream to him, and he is seen to think so.
    if (jingling) asleep.settles();
  }

  /** Whether a beat's minigame is still to be met: not once it is over, nor once they are in its room by some other way, but for one that begins at a place in it. */
  const isGameToCome = ({ game: own }: Beat, room: string | undefined) => own !== undefined && heist.game?.beat !== heist.clock.beat && (own.from !== undefined || room !== own.room);

  /** With the keys in hand, or for Mouse in the jail with no need of them, where the door is that is left to find, from the door they came in by: there may be other cells. */
  function doorFrom({ friend }: Beat, { x, z, yaw }: Player): string | undefined {
    const dungeon = heist.castle?.dungeon;
    if (!friend || !dungeon || !(isPlayed(friend) && friend.by === 'lock' ? heist.here === dungeon.room : dungeon.keys.isTaken)) return undefined;
    const { door } = dungeon.cells[friend.cell];
    return sideFrom(heist.guiding && heist.guiding.room === heist.here ? heist.guiding.from : { x, y: -z, facing: yaw }, { x: door.x, y: -door.z });
  }

  /** Whether a cell is opened by a minigame; if that cannot be played where it is, the keys do. */
  const isPlayed = ({ by }: Friend) => (by === 'lock' || by === 'snatch') && !heist.isGameShut;
  /** Whether the keys are still to be had off the gaoler's hook, by the steady paw. */
  const isHooked = ({ by }: Friend) => by === 'paw' && !heist.isGameShut && heist.castle?.dungeon?.keys.isTaken === false;
  const hookOf = () => { const { plan, dungeon } = heist.castle!.dressed; return dungeon ? gaolersHook(plan, dungeon.places) : undefined; };

  /** Whether somebody is at the lock of the friend's cell now. */
  const isPicking = () => heist.game !== undefined && !heist.game.isOver && heist.plan?.beats[heist.game.beat]?.friend?.by === 'lock';

  /** Whether the player is where that begins: Mouse at the door, and Bat in the jail with the ring in the air before him. */
  function isToBegin(friend: Friend, player: Player): boolean {
    if (friend.by === 'paw') {
      const hook = hookOf();
      return hook !== undefined && [placeAt(hook, OUT.feet), heist.castle!.dungeon!.keys].some(({ x, z }) => heist.here === hook.room && Math.hypot(player.x - x, player.z - z) < PAW_FROM);
    }
    if (friend.by === 'lock') return isAtDoor(heist.castle!.dungeon!, friend, player);
    if (heist.here !== heist.castle!.dungeon!.room) return false;
    return canTakeOff(friend.ring!, heist.castle!.level, player) || isAtDoor(heist.castle!.dungeon!, friend, player);
  }

  /** Mouse at the lock of whoever is locked up, or Bat on the wing for the keys: at its end the door stands open. Or Fox behind the gaoler, who has the keys then. */
  function beginOpening({ who, cell, by, game: asked, ring }: Friend): void {
    const own: { beat: number; isOver: boolean } = { beat: heist.clock.beat, isOver: false };
    heist.game = own;
    const { dungeon } = heist.castle!;
    const isBegun = minigames.begin(by === 'lock' ? 'fit' : by === 'paw' ? (from) => pawing(from, hookOf()!) : () => snatching(ring!, dungeon!, our(who)), asked!.round, asked!.seed, ({ seconds, noises }) => {
      own.isOver = true;
      if (by === 'paw') dungeon!.keys.take();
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
    return own.sort((a, b) => byGreatness(a.kind, b.kind))[0];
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
      if (from !== undefined) next = begunFrom(heist.graph, next, from, hardness.times);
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

  /** Says that the time left has come down from `was` to a warning, or before those to a half or a quarter of what the scene began with. */
  function warnOf(was: number) {
    const { left } = heist.countdown;
    const [warning, share] = [warningBetween(was, left), shareBetween(was, heist.countdown)];
    if (warning || share) globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { warning, share: warning ? undefined : share, left } }));
  }

  /**
   * The countdown, in a picture of play: a scene just begun adds its time, then the time passes. At zero the plan is blown,
   * and the scramble out begins; leaving already, the leaving becomes the scramble. Once blown, it stops.
   */
  function count(seconds: number) {
    if (!heist.plan || heist.clock.state !== 'running' || heist.leaving?.isBlown) return;
    comeUp();
    const before = heist.countdown.scenes.length;
    heist.countdown = beginScene(heist.countdown, heist.plan, heist.clock.beat, keptNow(), jingling !== undefined);
    // For the music: the moment of each addition, and what is left then.
    if (heist.countdown.scenes.length > before && heist.countdown.added) globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { added: heist.countdown.added.seconds, left: heist.countdown.left } }));
    const was = heist.countdown.left;
    heist.countdown = runDown(heist.countdown, seconds);
    heist.isCounting = true;
    // The warnings, for the music and the sounds: half a minute left, and ten seconds.
    warnOf(was);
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
    if (heist.castle && heist.plan) setHeistInPlay({ dressed: heist.castle.dressed, things: heist.things, signs: heist.plan.signs ?? [], chest: heist.chest, doors: heist.doors, keys: heist.keys, windows: heist.windows });
  }

  /** A scene begun at a link (linksInPlay.ts): the beat's clock stands while it is played, and goes on by what it took. */
  function playAt({ make, notBegun, isAside }: LinkScene): boolean {
    const before = heist.game;
    const own = { beat: isAside ? -1 : heist.clock.beat, isOver: false };
    heist.game = own;
    const isBegun = minigames.begin(make, 1, heist.plan!.seed, ({ seconds }) => {
      own.isOver = true;
      if (isAside) heist.game = before;
      else heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + seconds };
      heist.guiding = undefined;
    });
    if (isBegun) hud.hide();
    else {
      own.isOver = true;
      if (isAside) heist.game = before;
      notBegun?.();
    }
    return isBegun;
  }

  /**
   * A set's pieces are taken by whoever passes one, in any scene, as a thing is by walking up to it; and it is said how many
   * of how many are had: "Two of six amber necklaces" (sets.ts).
   */
  function takeSet(player: Player) {
    const set = heist.plan?.set;
    if (!set) return;
    const pieces = heist.things.filter(({ kind, at }) => kind === set.kind && set.pieces.some((piece) => piece.at === at));
    for (const piece of pieces) {
      if (piece.isTaken || !heist.castle || !isInReach(player, piece.at, heist.castle.level)) continue;
      piece.isTaken = true;
      cue('right');
      const had = pieces.filter(({ isTaken }) => isTaken).length;
      heist.arrived = { words: setTakenWords(had, set), left: ARRIVED * 1.5, pieces: { had, all: pieces.length } };
      if (had === 1) speak('fox', setSays(set));
    }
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
    // It has gone up to show that it goes, and come down again: from then on it waits for her.
    keepDown(run, hatch);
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
  const isBridgeDown = () => heist.plan?.rope !== undefined && heist.clock.state !== 'done' && heist.clock.beat >= heist.plan.rope.by && heist.clock.beat <= heist.plan.rope.for && !heist.leaving;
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

  /** Whether two would stand in one another. */
  const isAt = (one: Pick<Spot, 'x' | 'y' | 'z'>, other: Pick<Spot, 'x' | 'y' | 'z'>) => Math.hypot(one.x - other.x, one.z - other.z) < IN_THE_WAY && Math.abs(one.y - other.y) < 0.3;
  /** Whether somebody stands in the way of a beat, soon after it begins. */
  function isOnTheWay(at: Spot, beat: number): boolean {
    const { graph, plan } = heist;
    const path = plan?.beats[beat]?.route.path.slice(0, SOON) ?? [];
    return graph !== undefined && path.some((id, k) => {
      if (k === 0) return false;
      const [ax, az, bx, bz] = [graph.x[path[k - 1]], -graph.y[path[k - 1]], graph.x[id], -graph.y[id]];
      const along = clamp(((at.x - ax) * (bx - ax) + (at.z - az) * (bz - az)) / Math.max(1e-6, (bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
      return isAt(at, { x: ax + (bx - ax) * along, y: Number.isNaN(graph.height[id]) ? at.y : graph.height[id], z: az + (bz - az) * along });
    });
  }

  /** The next beat is somebody else's: the one before stays where they are, and the player goes on as the other. */
  function goOnAs(who: CrewName, { x, y, z, yaw }: Player) {
    if (who !== heist.playing) heist.cameIn = undefined;
    if (heist.playing) heist.spots.set(heist.playing, { x, y, z, yaw });
    heist.playing = who;
    playAs(who, heist.spots.get(who));
  }

  /** The way one of the crew is to look from where they are, as a yaw: to their first way out (`firstLook`), or else along the first few steps of a beat's way. */
  function wayFrom(who: CrewName, beat: number): number {
    const at = heist.spots.get(who);
    const path = heist.plan?.beats[beat]?.route.path;
    if (!at || !path || !heist.graph) return at?.yaw ?? 0;
    // From whichever of its places they stand nearest: one who has stepped aside does not turn back to where it begins.
    const far = (id: number) => Math.hypot(heist.graph!.x[id] - at.x, heist.graph!.y[id] + at.z);
    const near = path.slice(0, 4).reduce((best, id, k) => (far(id) < far(path[best]) - 0.05 ? k : best), 0);
    const look = heist.castle && heist.names && firstLook({ graph: heist.graph, storeys: heist.castle.dressed.storeys, names: heist.names, marks: heist.marks }, heist.plan!.beats[beat].route, { x: at.x, y: -at.z });
    if (look) return Math.atan2(at.x - look.x, at.z + look.y);
    const step = path.slice(near + 1).find((id) => far(id) > 0.6) ?? path.at(-1)!;
    return Math.atan2(at.x - heist.graph.x[step], at.z + heist.graph.y[step]);
  }

  /** The one who is played goes on, under the plan, turned to the way they are to go. */
  /** Turned to the way on, or to something they are to go up to first. */
  function faceTheWay(to?: { x: number; z: number }): true {
    if (!heist.playing || !heist.seen) return true;
    const { x, y, z, yaw } = heist.seen;
    heist.spots.set(heist.playing, { x, y, z, yaw });
    playAs(heist.playing, { x, y, z, yaw: to ? Math.atan2(x - to.x, z - to.z) : wayFrom(heist.playing, heist.clock.beat) });
    return true;
  }

  /** Whether beat `i` of the plan is begun, and so left as it is by what is placed since. */
  const isBegun = (i: number) => heist.clock.state !== 'waiting' && i <= heist.clock.beat;

  /**
   * Whether beat `i` is to be as `now` has it, with what has been placed since: not begun; or being played, by the same way,
   * with no minigame begun in it and the rooms of its minigames not come to (#267).
   */
  function isToGive(i: number, now: Beat | undefined) {
    const was = heist.plan!.beats[i];
    if (!now || was.kind === 'out') return false;
    if (!isBegun(i)) return true;
    if (i !== heist.clock.beat || heist.clock.state !== 'running' || !now.game || heist.game?.beat === i) return false;
    if (was.where.room !== now.where.room || was.route.path.length !== now.route.path.length || was.route.path.some((node, k) => node !== now.route.path[k])) return false;
    const isCome = (room: string) => heist.here === room || (heist.beenIn.beat === i && heist.beenIn.rooms.has(room));
    return !isCome(now.game.room) && !(was.game && isCome(was.game.room));
  }

  /** A beat still to be played is given the minigame placed for it so far, as soon as it is placed (#267). */
  function giveSoFar(made: Plan) {
    const { beats } = paced(made, hardness.times);
    const toGive = heist.plan!.beats.flatMap((beat, i) => (beats[i]?.game && beats[i].game !== beat.game && beat.route.path.length === beats[i].route.path.length && beat.route.path.every((node, k) => node === beats[i].route.path[k]) && isToGive(i, beats[i]) ? [i] : []));
    if (!toGive.length) return;
    const [scene] = heist.countdown.scenes.slice(-1);
    const given = scene === undefined ? 0 : sceneSeconds(heist.plan!, scene);
    heist.plan = { ...heist.plan!, beats: heist.plan!.beats.map((beat, i) => (toGive.includes(i) ? beats[i] : beat)) };
    // And to the plan that the heist is paced from again, by another hardness or as it starts again: else those are lost.
    if (heist.made) heist.made = { ...heist.made, beats: heist.made.beats.map((beat, i) => (toGive.includes(i) ? made.beats[i] : beat)) };
    standThings();
    if (scene !== undefined) heist.countdown = { ...heist.countdown, left: heist.countdown.left + sceneSeconds(heist.plan, scene) - given };
  }

  /** Minigames are placed while the heist goes on, for it takes a phone a while; a beat already begun is left as it is. */
  function placeMore(share: number) {
    if (!heist.placing || !heist.plan) return;
    const until = performance.now() + share;
    let now = heist.placing.next();
    let soFar: Plan | undefined;
    while (!now.done && performance.now() < until) {
      soFar = now.value ?? soFar;
      now = heist.placing.next();
    }
    if (!now.done) {
      soFar = now.value ?? soFar;
      if (soFar) giveSoFar(soFar);
      return;
    }
    heist.placing = undefined;
    // With its shots placed, a room whose lamps one shoots out for another to cross (links.ts).
    heist.made = heist.graph && heist.castle ? withDarkLink(now.value, heist.graph, heist.castle.dressed.lamps) : now.value;
    if (heist.castle && heist.graph && heist.names) {
      // A scene that came to nothing is left out, and nobody goes back the way another came, for as long as nobody has set out: from then on the plan has the scenes it has.
      const isBegun = heist.clock.state !== 'waiting' || Boolean(tried.wants || heist.game || minigames.playing);
      const guide = { graph: heist.graph, storeys: heist.castle.dressed.storeys, names: heist.names, marks: marksOf(heist.castle.dressed, heist.made.signs) };
      const { beats } = heist.made;
      heist.made = lastTouches(isBegun ? heist.made : withoutEmpty(heist.made, guide), guide, heist.castle.dressed, heist.castle.level, isBegun);
      if (heist.made.beats !== beats) {
        heist.marks = marksOf(heist.castle.dressed, heist.made.signs);
        return reset(false);
      }
    }
    const { beats } = paced(heist.made, hardness.times);
    const darks = heist.made.darks?.filter(({ by }) => !isBegun(by));
    const [scene] = heist.countdown.scenes.slice(-1);
    const given = scene === undefined ? 0 : sceneSeconds(heist.plan, scene);
    // Leaving, the beats still to come are the ways out, which have no minigames.
    heist.plan = { ...heist.plan, beats: heist.plan.beats.map((beat, i) => (isToGive(i, beats[i]) ? beats[i] : beat)), ...(heist.made.signs && { signs: heist.made.signs }), ...(heist.made.dozers && { dozers: heist.made.dozers }), ...(heist.made.doors && heist.made.doors.every(({ by }, k) => k < (heist.plan!.doors?.length ?? 0) || !isBegun(by)) && { doors: heist.made.doors }), ...(heist.made.rope && !isBegun(heist.made.rope.for) && { rope: heist.made.rope }), ...(darks?.length ? { darks } : {}) };
    // The scenes past the guards have shields by their ways out.
    if (heist.castle) {
      heist.marks = marksOf(heist.castle.dressed, heist.plan.signs);
      showInPlay();
    }
    standThings();
    // A scene that has had its time already is given that of a minigame placed in it since.
    if (scene !== undefined) heist.countdown = { ...heist.countdown, left: heist.countdown.left + sceneSeconds(heist.plan, scene) - given };
  }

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

  /** Whoever sleeps by the way is in the picture until they are well away from him. */
  const isBySleeper = () => heist.asleep.some(({ x, y, z, state }) => state !== 'stunned' || !heist.seen || Math.hypot(heist.seen.x - x, (heist.seen.y - y) * 3, heist.seen.z - z) < AWAY_FROM_HIM);
  /** He goes his round on the landing for as long as a beat goes by him, and nobody plays with him or with anything else. */
  function standOnStairs(seconds: number) {
    heist.stairTime += seconds;
    const [lift] = heist.castle ? carriersIn(heist.castle.dressed) : [];
    const isTaken = lift !== undefined && lift.ride.speed > 0 && heist.seen !== undefined && aboutOf(lift, heist.seen).isOn;
    const own = !heist.leaving && !heist.taken && !isBySleeper() && !minigames.isPlaying ? heist.plan?.beats[heist.clock.beat]?.onStairs : undefined;
    if (own && lift && isTaken && !heist.isLifted) heist.stairTime = asLiftSets(own, heightOf(lift), SPEED);
    heist.isLifted = isTaken;
    if (own && heist.castle) setGuardsInPlay({ dressed: heist.castle.dressed, bodies: () => guardOnStairs(own, heist.stairTime), lightOf: () => SLEEPS_IN });
    else if (heist.isOnStairs && !minigames.isPlaying && !heist.taken && !isBySleeper()) setGuardsInPlay(undefined);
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
  /** The beat's minigame, begun as the player comes into its room. The clock stands meanwhile, and then goes on by what it took. */
  function beginGame(asked: NonNullable<Beat['game']>, isMeeting = false): void {
    const own: NonNullable<HeistNow['game']> = { beat: heist.clock.beat, isOver: false, isMeeting };
    heist.game = own;
    heist.asleep = [];
    const who = heist.playing;
    // With his dinner before him, or his fountain dry, he has his back to them; and with what Mouse brewed in his cup he is soon asleep.
    const watch = asked.fed && heist.castle && (asked.fed.cup ? heist.hasBrewed : asked.fed.fountain ? isFountainOff(heist.castle.dressed) : isDinnerUp(machinesInPlay(heist.castle.dressed))) ? asked.fed : asked.watch;
    // Past the guards, and at the wheel, where a crash brings one to look.
    if ((asked.watch || asked.name === WHEEL_NAME) && who) lookForRescue(who, asked.round, asked.seed);
    const canCome = () => heist.rescue !== undefined || heist.locked !== undefined;
    let lastSeen: () => readonly GuardBody[] = () => [];
    const isBegun = minigames.begin(watch ? (castle) => { const scene = evading(castle, watch, who && { who, canCome }); lastSeen = () => scene.others; return scene; } : asked.name === 'shot' && who && who !== 'fox' ? (castle) => broughtBy(castle, asked.round, asked.seed, asked.room, who)! : asked.name === WHEEL_NAME && who ? (castle) => wheelingIn(castle, asked.laid as LaidWheel, { who, canCome })! : asked.name, asked.round, asked.seed, ({ seconds, noises: heard, mistakes, lost: slipped = 0, isTaken, isMissed = false, isLeft }) => {
      own.isOver = true;
      // Whoever stepped aside for it stays there: back where they were, they might stand in the one who has played.
      for (const [who, at] of own.aside ?? []) heist.spots.set(who, at);
      // Past one who is by what they came for, he is there still as they take it.
      if (watch?.prize && !isTaken) heist.asleep = lastSeen();
      // And one who drank what was in his cup sleeps on where he dropped.
      else if (watch?.cup) heist.asleep = lastSeen().filter(({ state }) => state === 'stunned');
      if (asked.name === 'brew' && !isMissed && !isLeft) {
        heist.hasBrewed = true;
        if (heist.plan?.beats[own.beat]?.draught) speak('mouse', TO_HIS_CUP);
      }
      // However it went, the way on is open; but what the beat's own is played with is still to be played.
      if (!isMeeting) heist.standing.get(own.beat)?.open();
      // A clock left as it stood drives nothing, whatever the plan had it do.
      if ((isMissed || (isLeft && heist.plan?.beats[own.beat]?.kind === 'mend')) && !isMeeting) missed.add(own.beat);
      if (isMissed || (asked.watch && mistakes > 0 && !isTaken) || heard >= TOO_LOUD) slips.note(own.beat, asked.watch && mistakes > 0 && !isTaken ? 'seen' : isMissed ? 'missed' : 'loud');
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
    const body = isBegun ? minigames.playing?.body : undefined;
    if (body) own.aside = new Map([...heist.spots].flatMap(([who, at]) => (who !== heist.playing && !heist.prisoners.has(who) && isAt(at, body) ? [[who, stepAside(at, body)] as const] : [])));
    if (isBegun) hud.hide();
    else own.isOver = true;
  }

  /** Being caught, led off, come for and sprung (`caughtInPlay.ts`). */
  const { lookForRescue, forgetCapture, setPhase, captureView, lockUp, ledAway, goOnWith, comeUpBehind } = createCaught(heist, { hardness, minigames, hud, slips, ridden, whispered, whereEach, wayFrom, spotAt, placeOf, linksNow });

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
    // Mouse's own door is no game of a beat's: it is on the way of hers that opens it. Nor is the vault's, which the last scene goes in by.
    const vault = name === VAULT_TRY ? vaultOf(heist.plan) : undefined;
    const mouses = vault ?? (name === MOUSE_DOOR_TRY ? heist.plan!.doors?.find(({ isMouses }) => isMouses) : undefined);
    const i = vault ? comesToDoor(heist.plan!) : mouses ? mouses.by : heist.plan!.beats.findIndex((beat) => name === BELL_TRY ? isPrizes(beat.game?.laid as Table | undefined) : name === DRAUGHT_TRY ? beat.game?.fed?.cup !== undefined : gamesIn(beat).includes(name) || beat.comesIn?.name === name);
    const { game, who, route, comesIn, friend, where } = heist.plan!.beats[i] ?? {};
    // One that its beat begins with, from before the way.
    const isFirst = !mouses && comesIn?.name === name;
    const own = mouses ?? (isFirst ? { room: heist.graph?.room[route?.path[0] ?? -1] } : friend && where ? { room: where.room } : game);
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
    for (const kind of LINK_KINDS) kind.backTo?.(heist, i);
    for (const [beat, own] of heist.standing) if (beat < i) own.open();
    heist.hasBrewed = heist.plan!.beats.slice(0, i).some(({ draught }) => draught !== undefined);
    // A few steps before the room, or where the beat begins if that is nearer, facing along the way.
    const into = route.path.findIndex((id) => heist.graph!.room[id] === own.room);
    const at = vault ? 0 : shortOf(heist.graph, route.path, into);
    heist.clock = { state: 'running', beat: i, elapsed: 0, took: heist.plan!.beats.slice(0, i).map(({ target }) => target) };
    if ((comesIn && !isFirst) || heist.plan!.beats.slice(0, i).some((beat) => beat.comesIn)) heist.flown = 'done';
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
      // Too far to walk from there, or back the way that somebody has just come: a cut, to where the plan has the bat.
      const { route: { path: [first, second] }, isCut } = heist.plan?.beats[heist.clock.beat] ?? { route: { path: [] } };
      if (isCut && first !== undefined) heist.spots.set('bat', spotAt(first, second ?? first, true));
      if (node === undefined || isCut) playAs('bat', heist.spots.get('bat'));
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
    jingling = undefined;
    heist.gone = 'not yet';
    [heist.seekingRide, heist.graph, heist.clearing, heist.placing, heist.made, heist.plan, heist.names, heist.playing, heist.starts] = [undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, []];
    for (const kind of LINK_KINDS) kind.clear?.(heist, linksNow());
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
  hardness.listen(() => { if (heist.made && heist.clock.state === 'waiting') heist.plan = paced(heist.made, hardness.times); });

  /** The room the player is in, if any. */
  const roomOf = ({ x, y, z }: Player) => {
    const { storeys } = heist.castle!.dressed;
    const here = storeys.under(x, y, z);
    return isRoom(here) ? here.id : undefined;
  };

  /** The offer after a round, leaving, and the end (`leavingInPlay.ts`). */
  const { offerAfter, leave, goDeeper, getAway, ranOut, ending, isRiding, scrambleOn, placeRide } = createLeaving(heist, { minigames, tried, scramble, held, sprung, keptNow, placeOf, whereEach, roomOf });
  /** What is said in a picture of play, and when (`saidInPlay.ts`). */
  const { tell } = createSaid(heist, { hud, showCountdown, doorFrom, isGameToCome, isToGoUp, waysFor, linksNow, ending });

  const play: HeistPlay = {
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
      warnOf(was);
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
    get keysHeld() { return keysHeld(heist); },
    get windows() { return heist.windows; },
    get dark() { return dark; },
    get keyLine() { return heist.keyLineNow; },
    get playing() { return heist.playing; },
    get taken() { return held(); },
    get things() { return heist.things; },
    get room() { return heist.here; },
    get stage() { return heist.guiding?.words; },
    get toSay() { return heist.toSay; },
    get guiding() { return heist.guiding; },
    get player() { return heist.seen; },
    get isPrizeOnStand() { return playStage.prizeOnStand?.visible; },
    get cut() { return heist.cut; },
    get isCutting() { return heist.cut !== undefined || (heist.changing !== undefined && !heist.changing.end?.isOver); },
    get isChanging() { return heist.changing !== undefined; },
    changeWith(extent) {
      if (!heist.changing || heist.changing.isOn || heist.changing.end?.isOver || !heist.plan || !heist.playing || !heist.graph || !heist.names || !(heist.changing.player.standing || heist.changing.bend)) return undefined;
      const { beat, end, player, bend } = heist.changing;
      /** Where each of them is: the one played as they are, and the rest where they were left. */
      const standsAt = (who: CrewName) => (who === heist.playing ? player : heist.spots.get(who));
      /** What is said where a beat did not go by the plan, and the way that was walked, if that was another than the plan's. */
      // Said with what went wrong first, so that it is a backup for something (#366).
      const backup = () => {
        const [nth, why] = [slips.nthOf(beat), slips.whyOf(beat)];
        const said = nth === undefined ? undefined : backupWords(heist.plan!.seed, nth);
        return said && why ? slippedWords(why, minigameNamed(heist.plan!.beats[beat].game?.name ?? null)?.label, said) : said;
      };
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
          words: [[caughtWords(caught), backupWords(heist.plan.seed, bend.nth)].filter(Boolean).join(' '), meanwhile(rescuer).words],
        };
      }
      if (heist.changing.isTake) {
        const { item } = heist.plan.beats[beat];
        return {
          from: heist.playing, to: heist.playing, side: 'right', isLate: false, kind: 'straight', isTake: true, isKept: jingling !== undefined, holds: hardness.isLearning, thing: item && offItsHook(heist.things.find((one) => one.at === item.at), heist.plan.beats[beat], heist.changing.player),
          progress: progressOf(heist.plan, beat + 1, heist.graph, standsAt, extent, undefined, { isSeen: true }), words: [item && beat === heist.clock.beat ? oursWords(item.kind) : doneWords(heist.plan, beat, heist.names), ''],
        };
      }
      if (end && heist.leaving?.isBlown) {
        return { from: heist.playing, side: 'right', isLate: false, kind: 'straight', isStopped: true, progress: progressOf(heist.plan, heist.plan.beats.length, heist.graph, standsAt, extent, { blownOn: heist.leaving.blownOn }), words: [WHY_NOT, ''] };
      }
      if (end) {
        const { item } = heist.plan.beats[beat];
        const how = heist.leaving ? 'left' : 'prize';
        // The plan as it was before they turned back, with what they never got to.
        const beats = [...heist.plan.beats, ...(heist.made?.beats.slice(heist.plan.beats.filter(({ kind, isBackup }) => kind !== 'out' && !isBackup).length) ?? [])];
        return {
          from: heist.playing, side: 'right', isLate: false, kind: heist.choice !== 'moment' ? heist.choice : 'iris',
          isKept: jingling !== undefined, ...(jingling && !heist.leaving && { says: outWords(jingling.thing.kind, jingling.hasRung) }),
          holds: hardness.isLearning, thing: heist.leaving ? undefined : item && offItsHook(heist.things.find((one) => one.at === item.at), heist.plan.beats[beat], heist.changing.player),
          escapes: end.who.map((who) => ({ who, load: loadOf(who), words: awayByRope(zipLineOf(heist.plan, heist.castle!.ropes), who, awayWords(who)) })),
          progress: progressOf({ ...heist.plan, beats }, heist.plan.beats.length, heist.graph, standsAt, extent, {}),
          words: [how === 'prize' ? won(held()) : endingHeadline(held(), false, heist.leaving?.round ?? 1, heist.leaving?.rounds ?? 1, sprung()), homeWords(how, held().length + (sprung() ? 1 : 0), heist.plan.seed, slips.count > 0)],
        };
      }
      if (heist.changing.locks) {
        const { own: { caught, springer, cell }, from, begins, nth } = heist.changing.locks;
        const { door } = heist.castle!.dungeon!.cells[cell];
        return {
          from: heist.playing, to: springer, side: 'right', isLate: heist.countdown.left < HURRIED, before: heist.changes, kind: heist.choice !== 'moment' ? heist.choice : 'wipe', isSeen: true, tellsTheWay: true,
          progress: progressOf(heist.plan, beat + 1, heist.graph, (who) => (who === springer ? begins : standsAt(who)), extent, undefined, { isSeen: true, caught: { who: caught, at: from, to: door, isNew: true } }),
          // That there is a plan for it, and what it is: who comes, and for whom.
          words: [caughtWords(caught), [backupWords(heist.plan.seed, nth), goalOf(heist.plan, beat + 1, heist.names).words].filter(Boolean).join(' ')],
        };
      }
      if (!heist.changing.isOffer && !heist.changing.isFlown && beat >= 0) gather(beat + 1, player);
      if (heist.changing.isOffer && heist.offer) {
        const { item } = heist.plan.beats[beat];
        const line = ({ path }: PlanRoute) => path.map((id) => onSheet(heist.graph!.x[id], heist.graph!.y[id]));
        // Nobody is next yet: the same one goes on, one way or the other.
        const ahead = atStake(heist.plan, beat + 1, heist.names);
        const { next: _, ...far } = progressOf(heist.plan, beat + 1, heist.graph, standsAt, extent, undefined, besides());
        return {
          from: heist.playing, to: heist.playing, side: 'right', isLate: false, kind: heist.choice !== 'moment' ? heist.choice : 'wipe', isOffer: true,
          ...(ahead && { stake: { seen: seenIn(heist.castle!.dressed.storeys, ahead.shown[0].at!, ahead.shown[0].room), kind: ahead.shown[0].kind, turn: ahead.shown[0].turn, words: ahead.words, isPrize: ahead.shown[0].isPrize === true } }),
          holds: hardness.isLearning, thing: item && offItsHook(heist.things.find((one) => one.at === item.at), heist.plan.beats[beat], heist.changing.player), friend: heist.freed,
          progress: { ...far, offer: { who: heist.playing, out: line(heist.offer.out), deeper: line(heist.offer.deeper), title: heist.offer.view.title } },
          words: [doneWords(heist.hasBrewed ? heist.plan : untilBrewed(heist.plan), beat, heist.names, missed.has(beat), backup()), heist.offer.words],
          ...(answering.now === 'press' && { tellsTheWay: true, asks: { title: heist.offer.view.title, held: heist.offer.view.held, next: heist.offer.view.next, time: heist.offer.view.time, risk: OFFER_RISK } }),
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
        // Out of the chest that she came in, the first time that she is seen, if she is there still; and not on another try, whose opening is short.
        ...(heist.chest && to === 'mouse' && !heist.leaving && !heist.met.has(to) && !heist.isShort && at && isInJump(heist.chest, at) && { climbsOutOf: heist.chest }),
        from: heist.playing, to, side: at ? wipeFrom(wayFrom(to, beat + 1) - at.yaw) : 'right', isLate: heist.countdown.left < HURRIED, before: heist.changes,
        // Leaving, straight on to the next who is still inside.
        kind: heist.choice !== 'moment' ? heist.choice : heist.leaving ? 'straight' : chooseCut({ to, isFirstMeeting: !heist.met.has(to), left: heist.countdown.left, isSudden: false }),
        isSeen: heist.changing.isSeen, isFlown: heist.changing.isFlown, isStraightOn: !heist.leaving && beat >= 0 && isStraightOn(heist.plan.beats[beat]), tellsTheWay: heist.changing.isSeen && answering.now === 'press',
        holds: hardness.isLearning, thing: heist.leaving || heist.changing.isSeen ? undefined : item && heist.things.find((one) => one.at === item.at),
        ...(!heist.leaving && !heist.changing.isSeen && heist.freed ? { friend: heist.freed } : {}),
        // Whoever has walked out is seen to be away.
        ...(heist.leaving && { escapes: [{ who: heist.playing, load: loadOf(heist.playing), words: awayByRope(zipLineOf(heist.plan, heist.castle!.ropes), heist.playing, awayWords(heist.playing)) }] }),
        progress: came ? { ...progress, pawns: progress.pawns.map((one) => (one.who === to ? { ...one, at: came, goes: one.at } : one)) } : progress,
        words: [beat < 0 ? OVER_THE_WALL : doneWords(heist.hasBrewed ? heist.plan : untilBrewed(heist.plan), beat, heist.names, missed.has(beat), backup()), goalOf(heist.plan, beat + 1, heist.names).words],
      };
    },
    goOn() {
      // Seen to come out, they are where that has left them.
      if (heist.freed) heist.spots.set(heist.freed.who, heist.freed.to);
      if (heist.freed && heist.castle?.dungeon && heist.freed.who === heist.plan?.friend) heist.castle.dungeon.things.isGone = true;
      if (!heist.changing || heist.changing.isOn || !heist.plan || !heist.seen) return;
      heist.changing.isOn = true;
      if (heist.changing.isTake) {
        // Turned from the table to the way on, or to the waiter.
        faceTheWay(isToGoUp() ? hatchOf(heist.castle!.dressed)?.part.at : undefined);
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
      const beside = heist.spots.get(who);
      // Just let out, they are a few steps on their way already.
      const { graph, castle, freed } = heist;
      const on = at && freed?.who === who && graph && castle ? goesOnFrom(at, heist.plan.beats[heist.changing.beat + 1].route.path.map((id) => ({ x: graph.x[id], z: -graph.y[id] })), castle.level) : undefined;
      if (on) heist.spots.set(who, on);
      goOnAs(who, heist.seen);
      if (before && before !== who && isBeside) heist.spots.set(before, stepAside(heist.spots.get(before)!, beside!));
      // Nor in the way that the next is to go: beside it, and turned to whoever comes.
      else if (before && before !== who && isOnTheWay(heist.spots.get(before)!, heist.changing.beat + 1)) heist.spots.set(before, stepAside(heist.spots.get(before)!, heist.spots.get(before)!));
      heist.met.add(who);
      if (who === 'mouse') heist.isShort = false;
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
    get isPlacing() { return heist.placing !== undefined && heist.changing !== undefined && heist.changing.beat + 1 < 2 && !heist.plan?.beats[heist.changing.beat + 1]?.game; },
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
    get isCarryingOut() { return jingling && !heist.leaving && (heist.clock.state === 'running' ? !heist.changing : heist.changing?.end && !heist.changing.end.isOver) ? jingling.thing.kind : undefined; },
    carries(at) {
      if (!jingling) return;
      const { last, own, thing } = jingling;
      const share = last ? last.since / JINGLE.spreads : 1;
      thing.carried = at && { ...at, tips: own.tips, ...(last && share < 1 && { spreads: { x: last.x, y: last.y, z: last.z, reach: last.reach, share } }) };
    },
    jingled(asked) {
      if (!jingling) return [];
      const { heard } = jingling;
      [jingling.heard, jingling.asked] = [[], asked];
      return heard;
    },
    get isBlown() { return heist.leaving?.isBlown === true; },
    get scramble() { return heist.clock.state === 'running' && !heist.changing ? scramble.left : undefined; },
    get tolls() { return heist.tolls; },
    isBeforePrize: (player) => heist.clock.state === 'running' && !heist.leaving && !!heist.castle && isBeforePrize(heist.plan?.beats[heist.clock.beat], player, heist.castle.level),
    get end() {
      if (!heist.plan || heist.clock.state !== 'done') return undefined;
      const rounds = heist.leaving?.rounds ?? new Set(heist.plan.beats.map(roundOf)).size;
      const kind = !heist.leaving ? 'prize' : heist.leaving.isBlown ? 'blown' : 'left early';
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
        if (cell === undefined) return { who, at: (!heist.game?.isOver && heist.game?.aside?.get(who)) || at };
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
    pushedAt(way, from) {
      if (!heist.plan || !heist.graph) return;
      const beat = !heist.leaving && heist.clock.state === 'running' ? heist.plan.beats[heist.clock.beat] : undefined;
      // The door that somebody is sprung from is on the way, though the route ends before it; with the keys had it is about to open.
      const cell = beat?.friend && heist.castle?.dungeon?.cells[beat.friend.cell].door;
      const isTheirs = cell !== undefined && Math.hypot(way.at[0] - cell.x, way.at[1] + cell.z) < metres(0.8);
      if (isTheirs && heist.castle!.dungeon!.keys.isTaken) return;
      heist.shutSaid = { words: SHUT_WORDS[toldOf(wantsOf(way, from), !beat || isTheirs || isOnRoute(heist.graph, beat.route.path, way), heist.playing)], left: SHUT_SAID, way };
    },
    beginsInside() { heist.isShort = true; },
    isHoleTheWay: (spot) => heist.plan !== undefined && holeFor(heist.plan, heist.clock.beat, spot) === 'now',
    triesHole(spot) {
      const is = heist.plan && !heist.changing && !heist.offer ? holeFor(heist.plan, heist.clock.beat, spot) : 'now';
      if (is !== 'now') speak('mouse', HOLE_SAYS[is], true);
    },
    takeLine() {
      if (heist.lineLeft > 0) return undefined;
      const said = heist.lines.shift();
      if (said) heist.lineLeft = secondsToRead(said.words);
      return said;
    },
    open(next) {
      [heist.castle, heist.isShort] = [next, false];
      start();
    },
    spotOf: (who) => heist.spots.get(who),
    get openingClimb() { return heist.openingClimb; },
    arrive(who, { x, y, z, yaw }, late = 0) {
      [heist.owed, heist.isOver] = [late, heist.playing === who];
      if (!heist.plan?.beats.length || !heist.playing) return true;
      const isPlayed = heist.playing === who;
      heist.spots.set(who, { x, y, z, yaw });
      // In at the window, and turned to the first way out, which may be beside it.
      if (isPlayed && heist.plan.beats[0].who === who && heist.clock.state === 'waiting') playAs(who, { x, y, z, yaw: wayFrom(who, 0) });
      if (isPlayed) return true;
      [heist.playing, heist.met] = [who, new Set([who])];
      return false;
    },
    advance(seconds, player, before, looksAside = 0, isSpare = false) {
      heist.seen = player;
      heist.looksAside = looksAside;
      heist.tolls = 0;
      heist.lineLeft = Math.max(0, heist.lineLeft - seconds);
      heist.toSay = before ? { words: before, step: before } : undefined;
      const now = performance.now();
      // Until the plan is made, nothing of it can be played.
      const share = planningShare(now - heist.drawnAt, isSpare || !heist.plan, Math.max(0, now - heist.drawnAt - heist.spent));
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
          if (heist.made) heist.made = withRopeKept(heist.made, withLinks(heist.made, { graph: heist.graph, storeys: heist.castle.dressed.storeys, names: heist.names, marks: heist.marks, holes: roomsWithHoles(heist.castle.dressed) }, heist.castle.dressed.doors, clearOf(heist.castle.dressed, heist.castle.level), wayInWindow(heist.flight, heist.castle.dressed), heist.castle), heist.flight, heist.castle.dressed, heist.graph);
          // And a lift that Mouse sets going for another (liftLink.ts).
          if (heist.made) heist.made = withLiftKept(heist.made, { graph: heist.graph, storeys: heist.castle.dressed.storeys, names: heist.names, marks: heist.marks }, heist.castle, heist.flight);
          // Something to take in a scene that is left short and empty (fuller.ts).
          if (heist.made) heist.made = withRopeKept(heist.made, withSomething(heist.made, { graph: heist.graph, storeys: heist.castle.dressed.storeys, names: heist.names, marks: heist.marks }, heist.castle.level), heist.flight, heist.castle.dressed, heist.graph);
          // A set over a floor in the last round of a larger castle (sets.ts).
          if (heist.made) heist.made = withSet(heist.made, heist.castle.dressed, heist.graph);
          // And the last scene of the family's vault as the four that it is (allFour.ts).
          if (heist.made) heist.made = withAllFour(heist.made, { graph: heist.graph, storeys: heist.castle.dressed.storeys, names: heist.names, marks: heist.marks }, heist.castle.dressed, heist.castle.level, clearOf(heist.castle.dressed, heist.castle.level));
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
      for (const kind of LINK_KINDS) kind.swing?.(linksNow(), seconds);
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
          heist.guiding = guideOn({ graph: heist.graph!, storeys: heist.castle.dressed.storeys, names: heist.names!, marks: heist.marks, cameIn: heist.cameIn }, heist.guiding, heist.clock.beat, beat.route, act, { room: roomOf(player), floor, x: player.x, y: -player.z, yaw: player.yaw + heist.looksAside, height: player.y }, seconds).state;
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
        // And while what a scene has done is only looked at.
        const { playing: inPlay } = minigames;
        if (!heist.cut && !(inPlay?.isSettled && !inPlay.result)) count(seconds);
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
        hud.show(heist.plan, heist.clock, heist.clock.state === 'running' && !heist.cut.isTry ? { words: isBack ? (heist.cut.to === 'fox' ? 'Back to me…' : `Back to ${the(heist.cut.to)}…`) : `Meanwhile, ${the(heist.cut.to)}…`, mood: 'go', arrived: heist.arrived?.words } : heist.guiding && { words: heist.guiding.words, mood: heist.guiding.mood }, heist.clock.state === 'waiting' && !heist.cut.isTry ? `Meanwhile, ${the(heist.cut.to)}…` : before, ending());
        return;
      }
      // The offer stands: the clock waits, and the player walks one way or the other.
      if (heist.offer) {
        const room = heist.here = roomOf(player);
        const floor = Math.floor(player.y / 2 + 0.2) + 1;
        const spot = { room, floor, x: player.x, y: -player.z, yaw: player.yaw + heist.looksAside, height: player.y };
        const guide = { graph: heist.graph!, storeys: heist.castle.dressed.storeys, names: heist.names!, marks: heist.marks };
        const isAtEnd = ({ path }: PlanRoute) => Math.hypot(heist.graph!.x[path.at(-1)!] - player.x, heist.graph!.y[path.at(-1)!] + player.z) <= OUT_REACH;
        const end = heist.offer.out.path.at(-1)!;
        const wayAt = sideFrom(heist.offer.byOut?.from ?? { x: spot.x, y: spot.y, facing: spot.yaw }, { x: heist.graph!.x[end], y: heist.graph!.y[end] });
        heist.offer.byOut = guideOn(guide, heist.offer.byOut, -1, heist.offer.out, outAct(heist.offer.outBy, wayAt, isAtEnd(heist.offer.out)), spot, seconds).state;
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
          hud.show(heist.plan, heist.clock, { words: heist.offer.words, mood: 'go', arrived: heist.arrived?.words, pieces: heist.arrived?.pieces, offer: { ...heist.offer.view, way } });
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
      if (heist.beenIn.beat !== heist.clock.beat) heist.beenIn = { beat: heist.clock.beat, rooms: new Set() };
      if (room) heist.beenIn.rooms.add(room);
      if (heist.prisoners.size && before === undefined) lookOut(player, seconds);
      // The clock starts at the gate, on the first step into the castle's own rooms; or for one who starts inside, as they set out.
      if (heist.clock.state === 'waiting' && before === undefined && (heist.playing ? hasSetOut(player) || heist.isOver : room !== undefined)) {
        heist.clock = { ...atTheGate(heist.clock), elapsed: heist.owed };
        // What the climb took beyond its par comes off the time in hand.
        heist.countdown = runDown(heist.countdown, heist.owed);
      }
      if (heist.clock.state === 'running') {
        passThePrize(player);
        // Not in the dungeon, where there is no height to come down from, and somebody whispers.
        if (heist.playing === 'bat' && !minigames?.isPlaying && (!heist.castle?.dungeon || heist.here !== heist.castle.dungeon.room)) {
          const before = heist.batFor;
          heist.batFor += seconds;
          if (before < WINGS.after && heist.batFor >= WINGS.after) speak('bat', WINGS.says);
        }
        // Blown, all of them are up, and Fox says nothing of each.
        jingle(player, seconds);
        if (!heist.leaving?.isBlown) pastSleepers(player, room, seconds);
      }
      const isRidden = heist.game?.beat === heist.clock.beat && heist.plan.beats[heist.clock.beat]?.game?.name === RIDE_NAME;
      if (heist.leaving?.isBlown && heist.clock.state === 'running' && scrambleOn(seconds, player, isRidden)) return;
      const [beatBefore, wasRunning] = [heist.clock.beat, heist.clock.state === 'running'];
      if (heist.clock.state === 'running') {
        const beat = heist.plan.beats[heist.clock.beat];
        // The guard on the stairs is met besides whatever else the beat has, which may still come.
        if (heist.game?.isMeeting && heist.game.isOver && (heist.taken ? heist.taken.phase !== 'led off' && heist.taken.phase !== 'locked up' : !heist.rescue)) heist.game = undefined;
        if (beat.onStairs && heist.metOnStairs !== heist.clock.beat && meetsGuard(beat.onStairs, heist.castle.dressed, room, player)) {
          heist.metOnStairs = heist.clock.beat;
          beginGame({ name: 'evade', ...beat.onStairs }, true);
          if (!heist.game!.isOver) return;
        }
        if (beat.game && heist.game?.beat !== heist.clock.beat && beginsAt(beat.game, room, player)) {
          beginGame(beat.game);
          if (!heist.game!.isOver) return;
        }
        for (const kind of LINK_KINDS) kind.toBegin?.(heist, seconds);
        // At the links: a scene begun at one is all of the picture; else what is done to them by coming up to them.
        for (const scene of LINK_KINDS.flatMap((kind) => kind.scenes?.(heist, player) ?? [])) if (playAt(scene)) return;
        for (const kind of LINK_KINDS) kind.play?.(linksNow(), player, seconds);
        if (throwLever(player)) return;
        if (goUp(player)) return;
        // Whoever is locked up is let out by going up to their keys, and then to their door.
        let isFree = false;
        const { dungeon } = heist.castle;
        if (beat.friend && dungeon) {
          const hadKeys = dungeon.keys.isTaken;
          const isOpen = dungeon.cells[beat.friend.cell].door.share >= 1;
          if ((isPlayed(beat.friend) || isHooked(beat.friend)) && !isOpen && isToBegin(beat.friend, player)) {
            beginOpening(beat.friend);
            if (!heist.game!.isOver) return;
          }
          isFree = isPlayed(beat.friend) ? isOpen : letOut(dungeon, beat.friend, player, seconds, isHooked(beat.friend));
          if (dungeon.keys.isTaken && !hadKeys) cue('right');
          if (isFree) {
            heist.freed = comingOut(dungeon, beat.friend, heist.castle.level);
            heist.prisoners.delete(beat.friend.who);
            if (beat.isBackup && heist.taken) {
              goOnWith(onwardSeconds(heist.onward), heist.plan.beats[heist.clock.beat + 1].route.length);
              setPhase(heist.taken, 'sprung');
            }
          }
        }
        // A thing is taken by walking up to it.
        const thing = beat.item && heist.things.find(({ at }) => at === beat.item!.at);
        // The crown is lifted off its hook in the steady paw, and is in Fox's paws as that is over.
        const isLifted = beat.game?.name === 'paw' && isPrizes(beat.game.laid as Table | undefined) && heist.game?.beat === heist.clock.beat && heist.game.isOver;
        if (thing && !thing.isTaken && (isLifted || isInReach(player, thing.at, heist.castle.level))) {
          thing.isTaken = true;
          // It is seen to be taken as a beat ends. Where there is more to do in the same one, now.
          if (beat.dinner?.rides) {
            // There still, until paws are on it.
            thing.carried = { ...thing.at, turn: thing.turn ?? 0, size: 1 };
            heist.changing = { beat: heist.clock.beat, player, isOn: false, isTake: true };
            return;
          }
        }
        takeSet(player);
        // The countdown, not the running total, blows the plan.
        // A beat in which a link's key comes to somebody is done only once it has.
        const handed = LINK_KINDS.map((kind) => kind.handed?.(heist)).find((one) => one !== undefined);
        // Out with the great prize, not in its doorway, but once they are well in.
        const isInDoorway = jingling !== undefined && beat.kind === 'out' && !isWellIn(player, room === beat.where.room, seconds);
        const isDone = !isToGoUp() && !isInDoorway && kindOf(beat.kind).isDone(beat, { room, hasItem: thing?.isTaken ?? false, opened: LINK_KINDS.some((kind) => kind.isOpened?.(heist)), handed, isGameOver: heist.game?.beat === heist.clock.beat && heist.game.isOver && !heist.game.isMeeting, isFree }) && (beat.hand === undefined || (handed ?? 0) >= beat.hand);
        // What jingles is not out yet, though it is theirs: they walk on with it (carryOut.ts).
        if (isDone && !heist.leaving && !jingling && heist.clock.beat === heist.plan.beats.length - 1 && thing?.isTaken && doesJingle(thing.kind, heist.castle.dressed)) {
          const { dressed } = heist.castle;
          heist.plan = withCarriedOut(heist.plan, { graph: heist.graph!, storeys: dressed.storeys, names: heist.names!, marks: heist.marks }, placeOf(player, room) ?? placeOf(player), dressed.sleepers.asleep);
          if (heist.plan.beats.length > heist.clock.beat + 1) {
            jingling = { own: createJingling(), thing, heard: [], hasRung: false, inFor: 0 };
            heist.castle.greatDoors.open();
            // Whoever slept through its being lifted has nothing left to hold him now.
            for (const one of asleepIn(dressed)) one.own.lightens();
          }
        }
        heist.clock = tick(heist.plan, heist.clock, seconds, isDone, Infinity);
        // Once the beat with a link's shot is done, its room's lamps are out, and stay out.
        for (const kind of LINK_KINDS) kind.ticked?.(linksNow());
        nodOff(room);
        // Not in the picture a beat ends in: the next scene's time is added once the player is in it, where they see it added.
        if (heist.clock.beat === beatBefore) count(seconds);
      }
      heist.arrived = heist.arrived && heist.arrived.left > seconds ? { ...heist.arrived, left: heist.arrived.left - seconds } : undefined;
      // Only on the picture a beat ends in: once the heist is over, there is no beat to read.
      if (wasRunning && (heist.clock.beat !== beatBefore || heist.clock.state === 'done')) {
        // A door that was to be unbarred in it is open, however they got on: whoever it was for would be stuck before it.
        for (const kind of LINK_KINDS) kind.ended?.(heist, beatBefore);
        if (heist.plan.beats[beatBefore].game && heist.game?.beat !== beatBefore) {
          missed.add(beatBefore);
          slips.note(beatBefore, 'passed');
        }
        // A beat done: its place said for a moment, the bigger moment.
        const place = heist.names!.get(heist.plan.beats[beatBefore].where.room);
        // But the beat that the plan was blown on was not done.
        // Nor is halfway a place to have come to: the way goes on.
        if (heist.leaving?.blownOn === beatBefore || heist.plan.beats[beatBefore].isHalfway) heist.arrived = undefined;
        else {
          heist.arrived = { words: place ? `${called(place)[0].toUpperCase()}${called(place).slice(1)}` : 'There', left: ARRIVED };
          cue('arrived');
        }
        // The end of the heist: each of them getting away, whoever has the great prize last, but for those already seen to.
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
      tell(player, room, seconds, before);
    },
    reset: () => reset(),
    endOf(i) {
      const beat = heist.plan?.beats[i];
      if (!beat || !heist.graph) return undefined;
      const end = beat.route.path.at(-1)!;
      // Somebody is let out by the keys, and then at their door; Mouse goes to the door at once, for its lock.
      const [dungeon, { friend }] = [heist.castle?.dungeon, beat];
      if (friend && dungeon) {
        const hook = isHooked(friend) ? hookOf() : undefined;
        if (hook) return placeAt(hook, OUT.feet);
        const [{ x, z, yaw }, far] = dungeon.keys.isTaken || (isPlayed(friend) && friend.by === 'lock') ? [dungeon.cells[friend.cell].door, 0.6] : [dungeon.keys, 0.4];
        return { x: x - Math.sin(yaw) * far, y: dungeon.cells[friend.cell].door.y, z: z - Math.cos(yaw) * far };
      }
      // Mouse goes on from the landing to the clock that she sets going.
      // And Fox to behind the cousin, from where the crown is lifted off its hook.
      if ((beat.kind === 'mend' || isPrizes(beat.game?.laid as Table | undefined)) && beat.game?.from) return beat.game.from;
      const y = Number.isNaN(heist.graph.height[end]) ? (heist.graph.floor[end] - 1) * 2 : heist.graph.height[end];
      // With what she came for in her paws, Mouse goes on to the dinner's lift, and up with it.
      const hatch = i === heist.clock.beat && isToGoUp() ? hatchOf(heist.castle!.dressed)?.part : undefined;
      if (hatch) return { x: hatch.at.x + Math.sin(hatch.yaw) * WAITER_REACH * 0.7, y, z: hatch.at.z + Math.cos(hatch.yaw) * WAITER_REACH * 0.7 };
      const stand = beat.item?.stand;
      // At a link: a door to unbar, a window to open, or where a link's key is to be had next (linksInPlay.ts).
      const atLink = LINK_KINDS.map((kind) => kind.endOf?.(heist, beat, i, y)).find((one) => one !== undefined);
      if (atLink) return atLink;
      return stand ? { x: stand.x, y, z: -stand.y } : { x: heist.graph.x[end], y, z: -heist.graph.y[end] };
    },
  };
  // What the heist takes of each picture is kept, for the share of the next while nothing can be played (measures.ts).
  const { advance } = play;
  play.advance = (...asked) => {
    const began = performance.now();
    try {
      advance.apply(play, asked);
    } finally {
      heist.spent = performance.now() - began;
    }
  };
  return play;
}
