// What a heist has, from one moment to the next, while it is played (`HeistNow`): the one object that every part of its
// play (the other files here) is given, reads and writes. `createHeistPlay` (../play.ts) makes it, and keeps the parts' order.
import { NO_DEEDS, type Deeds } from '../../deeds/deed';
import type { OpenCastle } from '../../castle/createCastle';
import type { NavGraph } from '../../guards/navigation';
import type { Player } from '../../player/movement';
import { startClock } from '../clock';
import { startCountdown } from '../countdown';
import type { ChestAt } from '../chestBy';
import type { DoorInPlay, KeyInPlay, ThingToTake, WindowInPlay } from '../live';
import type { ShutWay } from '../../castle/shutWays';
import type { RideSought } from '../ride';
import type { placeScenes } from '../watches';
import type { LaidTray } from '../../minigames/tray/onPage';
import type { Jingling } from '../jingle';
import type { HeardAt } from '../../sounds/ears';
import type { GuardBody } from '../../guards/guards';
import type { LockedUp } from '../lockedUp';
import type { CaptureView, Rescue } from '../capture';
import type { BatFlight } from '../batFlight';
import type { findBatsWayIn, BatRope } from '../batRope';
import type { findOpeningClimb, OpeningClimb } from '../openingClimb';
import type { MinigamePlay } from '../../minigames/play';
import type { Standing } from '../../minigames/standing';
import type { Mark, NamedRoom } from '../places';
import type { LatchedInPlay } from '../latched';
import type { Guide, Guiding } from '../guide';
import type { CutChoice, CutKind } from '../cuts';
import type { CrewName } from '../ask';
import type { Freed } from '../friend';
import type { Plan, PlanRoute, Start } from '../plan';
import type { OfferView, Told } from '../hud';
import type { Gaoler } from '../../guards/gaoler';
import type { ToSay } from '../../narrator/turns';
import type { ThingKind } from '../../play/carry';

/** A cut, as the page needs it: the kind, whom it cuts to and from, and for a wipe the side the next picture comes from. */
export interface Cut { kind: CutKind; to: CrewName; from: CrewName | undefined; side: 'left' | 'right'; isPlaying: boolean; isTry: boolean }

/** Where somebody stands, in the drawing's coordinates, and which way they face. */
export interface Spot { x: number; y: number; z: number; yaw: number }

/** What the heist has of the minigames: to begin and stop one, and to hold one still. */
export type HeistMinigames = Pick<MinigamePlay, 'begin' | 'stop' | 'hold' | 'isHeld' | 'isPlaying' | 'playing'>;

/** What a heist has, from one moment to the next: the one object that every part of its play is given, reads and writes. What a field is, is said here or where it is first set, in `heistNow`. */
export interface HeistNow {
  /** The buttons of what can be done on a walk (../walkDeeds.ts): each is offered in every picture in which it can be. */
  deeds: Deeds;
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
  latched: readonly LatchedInPlay[];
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
  /** Whether it has been told what Bat's wings do. */
  isWingsTold: boolean;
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
  changing: { beat: number; player: Player; isOn: boolean; /** Its thing has been seen to be taken already. */ isSeen?: boolean; /** The picture opens on them, and the first of the way is told. */ isOpening?: boolean; /** The offer, made on the plan: then the same one goes on. */ isOffer?: boolean; /** The next is the bat's first, which begins in the sky: a cut takes it there from over the castle. */ isFlown?: boolean; /** Somebody has been caught, and is being locked up: then who, from where, and where whoever springs them begins. */ locks?: { own: LockedUp; from: { x: number; y: number; z: number }; begins: Spot; /** Which slip of the heist it is. */ nth: number }; /** The end of the heist: then who is still to be seen getting away, and whether that has been shown. */ end?: { who: CrewName[]; isOver: boolean }; /** Something has been taken by one who goes straight on: only that is to be seen. */ isTake?: boolean; /** The middle of a scene: somebody was caught, and the plan has another line for that. */ bend?: { nth: number; rescue: Rescue } } | undefined;
  hasOffered: boolean;
  changes: number;
  away: Set<CrewName>;
  prisoners: Map<CrewName, number>;
  freed: Freed | undefined;
  lines: { words: string; who: CrewName }[];
  lineLeft: number;
  seenBy: Set<CrewName>;
  waved: number;
  /** The great prize as it is walked out, if it jingles, and what is still to be heard of it. */
  jingling: { readonly own: Jingling; readonly thing: ThingToTake; heard: HeardAt[]; /** Which way the player would go, by the stick. */ asked?: number; /** Whether it has rung; and how long they have been in the room that it is walked out to. */ hasRung: boolean; inFor: number; /** The last noise of it, and seconds since. */ last?: { x: number; y: number; z: number; reach: number; since: number } } | undefined;
  isGameShut: boolean;
  met: Set<CrewName>;
  offer: { words: string; view: Omit<OfferView, 'way'>; out: PlanRoute; outBy: string; deeper: PlanRoute; deeperTo: string; byOut?: Guiding; byDeeper?: Guiding } | undefined;
  leaving: { round: number; rounds: number; isBlown: boolean; left: ThingKind[]; blownOn?: number } | undefined;
  openWays: { of: NavGraph; beat: number; shut: readonly ShutWay[]; ways: NavGraph } | undefined;
  reading: { words: string; of: string; ago: number } | undefined;
}

/** A heist before anything of it is known: each field as it begins. */
export function heistNow(): HeistNow {
  const heist = {} as HeistNow;
  heist.deeds = NO_DEEDS;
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
  /** The doors that are only shut. */
  heist.latched = [];
  /** The links' keys, and how many hands each has reached. */
  heist.keys = [];
  /** The links' windows, and how far each is open. */
  heist.windows = [];
  /** The line about a link's key given in place of the way's, in the last picture, if any. */
  heist.keyLineNow = undefined;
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
  /** Whether the great prize has been spoken of already, by one who only passed it; and where whoever is next stood until the offer was taken. */
  heist.hasSeenPrize = false;
  heist.cameFrom = undefined;
  /** Whoever is asleep at the dungeon's table, where he can be woken; and whether they have been told so. */
  heist.warnedOf = new Set();
  heist.warnedOfDozers = 0;
  heist.litAt = new Map();
  heist.isCurtainTold = false;
  heist.isSunTold = false;
  heist.isWingsTold = false;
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
  heist.seenBy = new Set<CrewName>();
  heist.jingling = undefined;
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
  /** The ways as they are for whoever plays a beat, kept for as long as the same are shut. */
  heist.openWays = undefined;
  /** The line on the screen, which does not change under their eyes at each step. */
  heist.reading = undefined;
  return heist;
}
