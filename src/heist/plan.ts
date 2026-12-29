// A heist's plan, as plain data (docs/HEIST.md): the beats in the order they are played, each with who does it, where,
// at what hour, what to do, a target time, the facts it needs and leaves, and a slower way for each fact it needs and
// does not have. Nothing here draws or moves anything.
import type { GlideDown } from './glides';
import type { Strung } from '../ropes/stringing';
import type { OwnLeaf } from '../castle/ownLeaves';
import type { ThingKind } from '../play/carry';
import type { PlaceGiven } from '../floorplan/floorPlan';
import type { PlaceKind, WayIn, WayKind } from '../recipe/criticalRoute';
import type { Round as GameRound } from '../minigames/frame';
import type { Watch } from '../minigames/evade/place';
import type { DogsWork } from './dogsWork';
import type { Name } from '../minigames/minigame';
import type { VaultInHeists } from '../recipe/recipe';
import type { CrewName } from './ask';
import type { Friend } from './friend';
import type { Sign } from './signs';

/**
 * Something one beat leaves for a later one: a door left unlocked, a rope left hanging, a guard asleep. None are made yet;
 * the names are free text, and a plan is checked for their order.
 */
export type Fact = string;

/** Who does a beat. */
export type CrewMember = CrewName;

/** A room of the castle, as the plan names it. */
export interface PlanPlace {
  /** The plan's room id. */
  room: string;
  /** The floor the room is entered on. */
  floor: number;
}

/** A thing to be picked up, where it is: its kind, its foot in the drawing's coordinates, and what it stands on. */
export interface PlanItem {
  kind: ThingKind;
  at: { x: number; y: number; z: number };
  /** How far round it is turned. */
  turn?: number;
  /** What it stands on, as the words name it: "the long table". */
  on: string;
  /** Where to stand to reach it, in plan x and y: a few steps straight on from where its beat's way ends. */
  stand?: { x: number; y: number };
  /** Where one turns on the way from the end of the beat's way to there, if a table or a bed has to be walked round. */
  bends?: { x: number; y: number }[];
}

/** The way from where the beat before ended to where this one is, on the guards' graph. */
export interface PlanRoute {
  /** The places of the graph walked through, first to last. */
  path: number[];
  /** Its length in grid units, with the last few steps to a thing to pick up. */
  length: number;
  /** The rooms passed through on the way, in order, without the first and the last. */
  through: string[];
  /** How it is gone along, stretch by stretch (docs/WAYS.md), where any of it is not walked: from which of the path's places to which. Left out, all of it is walked. */
  stretches?: Stretch[];
}

/** A stretch of a way: walked, or by one of the castle's passages. Each begins at the place where the one before it ends. */
export interface Stretch { kind: WayKind; from: number; to: number; passage?: string }

/** What a beat makes so for a later one, as the plan on the table and the narrator tell it (docs/heist/links.md). */
export interface PlanLink {
  /** One short sentence: "Mouse has the key to the store room, for Dog." */
  words: string;
  for: CrewMember;
  /** What is drawn: a door unbarred, a key handed on, a room gone dark, a rope let down. A dinner sent up, a lift set going, a fountain stopped, or a draught in a guard's cup, is only said. */
  kind: 'door' | 'key' | 'dark' | 'rope' | 'dinner' | 'lift' | 'window' | 'water' | 'draught';
  /** The beat that needs it, by its place in `beats`. */
  beat: number;
  /** Where it works, in the drawing's coordinates: the door, the middle of the dark room, the window. */
  at: { x: number; y: number; z: number };
  /** For a rope pulled tight, `at` is the end that it was thrown from, and this the other. */
  till?: { x: number; y: number; z: number };
}

export interface Beat {
  /** Its kind's name, from the list of kinds in `beats.ts`. */
  kind: string;
  who: CrewMember;
  /** The round it is played in, from 1. A plan made for a castle that was not built for it has no rounds. */
  round?: number;
  where: PlanPlace;
  /** The hour of the night it is set at, as a decimal hour: 23.5 is half past eleven. */
  hour: number;
  /** The first part of a long walk (docs/heist/short-walks.md): it ends in a room about in its middle where there is nothing to do, and they go on at once to where their next beat ends. It is neither told nor counted as a stop. */
  isHalfway?: true;
  /** Its way begins further on than where that one of the crew last was: the long walk there is cut, and the picture goes to where it begins (`endOfWay` in liftLink.ts). */
  isCut?: true;
  /** For a beat that picks something up. */
  item?: PlanItem;
  /** For a beat that springs somebody: who, and from where. From then on they are one of the crew. */
  friend?: Friend;
  /** One that the plan did not have: one of the crew was caught and locked up, and is sprung (lockedUp.ts). */
  isBackup?: true;
  /** A minigame on the way: it begins as the player comes into its room, which the way goes through or ends in. How hard it is, and the seed it is laid out from. */
  game?: { name: Name; round: GameRound; seed: number; room: string;
    /** What there is to do at it, in a sentence, as it was placed. */
    task?: string;
    /** For a scene past the guards, the whole of it, as it was found: it begins a little before its room. */
    watch?: Watch;
    /** The same with the guard at his dinner, his back to them, for when that has been sent up to him (dinner.ts); or at his fountain, once it has stopped (fountain.ts); or with a sleeping draught in his cup, once that is brewed (draught.ts). */
    fed?: Watch;
    /** The place as it was found, for one that begins just so (`Minigame.beginLaid`). */
    laid?: unknown;
    /** Where it begins, for one that begins somewhere in its room, as at a window: that place, on the floor there, how near one has to come, and the way one has to be turned, about, unless any will do. */
    from?: { x: number; y: number; z: number; within: number; yaw: number; isAnyWay?: true };
    /** One that is being tried: it can be left, and costs nothing but time (`games/game.ts`). */
    isRough?: true;
    /** For Dog's push on the castle's own cells, the work as it was laid (dogsPlace.ts). */
    work?: DogsWork };
  /** The guard on the landing of a stairwell that the way goes up by (stairGuard.ts), besides the minigame: met only by whoever comes up the steps to him. */
  onStairs?: { readonly round: GameRound; readonly seed: number; readonly room: string; readonly watch: Watch };
  /** A minigame that it begins with, before the way: the bat's flight in, as its first scene. Its end is where the way begins. */
  comesIn?: { name: Name; round: GameRound; seed: number };
  route: PlanRoute;
  /** Where Bat goes down on his wings, on this way (glides.ts). */
  glide?: GlideDown;
  /** Seconds, from the end of the beat before (or the gate, for the first). */
  target: number;
  needs: Fact[];
  leaves: Fact[];
  /** What it makes so for later ones. */
  links?: PlanLink[];
  /** In the kitchen, there is a dinner to get going, for whoever slips by the one who waits for it (dinner.ts). */
  dinner?: { for: CrewMember; /** And Mouse goes up with it, once it goes (waiterScene.ts). */ rides?: true };
  /** At the pipes, whom the water is turned off for (fountain.ts). */
  water?: { for: CrewMember };
  /** At the pot, for whom a guard is put to sleep with what is brewed (draught.ts). */
  draught?: { for: CrewMember };
  /** For each fact it needs: how much longer it takes without it. */
  slower: Record<Fact, number>;
  /** For a beat in which a link's key comes to somebody (links.ts): how many of its hands it must have reached for the beat to be done. */
  hand?: number;
  /** The whole way in one sentence, for the timeline page. */
  words: string;
  /** What the player is told, a stage at a time as they go: each room to reach, and its words. */
  stages: { room: string; words: string }[];
  /** What the words name, for the checks: rooms passed and the room arrived in, and the landmark there. */
  named: { rooms: string[]; landmark: string };
}

/**
 * A door that a link keeps shut until one of the crew opens it (links.ts): where it stands, as the dungeon's ways are
 * written, and on which side it is barred, by the room there.
 */
export interface LinkDoor {
  /** The middle of its foot, in plan x and y and the height of the floor; `out` faces into the barred side. */
  at: [number, number, number];
  out: [number, number];
  half: number;
  high: number;
  thick: number;
  /** The room on the barred side, from which it is opened, and the other. */
  room: string;
  other: string;
  /** It has a mouse door at its foot (Ed, 2026-12-27): Mouse goes in by that, from the side that whoever needs it comes to, and lifts the bar. */
  isMouses?: true;
  /** The castle's own leaves at that doorway, one or a pair, if they stand there: they are this door, shut, and open to where they stood. */
  leaves?: OwnLeaf[];
  /** The beat that opens it, and the one that needs it open. */
  by: number;
  for: number;
  /**
   * How it is kept shut: barred on one side (the default), locked, to be opened from either side by whoever has its key, or
   * walled up or jammed, for Dog's ram, which draws it and has it solid by itself (`dogBreaks.ts`), or the strongroom's
   * great door, which the castle draws and has solid by itself, and which opens when what `by` sets going opens it (`src/castle/strongroom.ts`).
   */
  lock?: 'bar' | 'key' | 'ram' | 'strongroom';
  /** What opens the strongroom's, by which it is told (`vaultWords.ts`). */
  opener?: VaultInHeists;
}

/**
 * A key that a link hands on (links.ts): where it hangs until it is taken, and who has it in turn. The first takes it from
 * its nail; each after gets it from the one before, as the two meet; the last opens its door with it. A thing can so pass
 * through as many of the crew as the plan likes: through Bat, wherever Bat is one of them (Ed, 2026-12-27).
 */
export interface LinkKey {
  /** Where it hangs, in the drawing's coordinates, and the way the wall there faces: into its room. */
  at: { x: number; y: number; z: number };
  facing: [number, number];
  room: string;
  /** Who has it, in turn, and the beat in which it comes to each. */
  hands: { who: CrewMember; beat: number }[];
  /** The door it opens, by its place in the plan's `doors`. */
  door: number;
}

/** Where one of the crew is when the heist begins: inside, where their way in leads. */
export interface Start {
  who: CrewMember;
  by: WayIn;
  where: PlanPlace;
  /** The place of the graph, and the same in the drawing's coordinates, on the floor. */
  node: number;
  at: { x: number; y: number; z: number };
  /** The way they face: in from the wall or the window, or to the door they will leave by. */
  yaw: number;
}

/** How one of the crew gets out from where they are at the end of a round. */
export interface WayOut {
  who: CrewMember;
  round: number;
  /** The gate, the wall, or for one who came in by a window or a passage, the same again. */
  by: 'gate' | WayIn;
  route: PlanRoute;
  /** Seconds for the walk alone. */
  target: number;
}

/** A place where the ways of two of the crew cross (docs/CRITICAL_ROUTE.md): in which room, in which beats, and what it offers a minigame. */
export interface PlanPlaceShared {
  id: string;
  /** A crossing, or the castle's own grand feature. */
  is: PlaceKind;
  room: string;
  floor: number;
  /** Who comes there, in the order they do, in which beat: it ends there, or its way goes through. */
  by: { who: CrewMember; beat: number; endsThere: boolean }[];
  offers: PlaceGiven['offers'];
  /** Its cells that are on nobody's way, in or out, all joined to each other: where a puzzle can have things put aside. */
  aside: string[];
  /** Its cells that nothing stands on, if it was to be clear. */
  clear?: readonly string[];
  /** Who looks down into it, from which room, whose door is on a gallery in this one, and the beat that ends in that room. */
  overlooked?: { who: CrewMember; room: string; beat: number };
}

export interface Plan {
  /** The castle's seed: the same castle and seed always give the same plan. */
  seed: number;
  /** Those who come in. */
  crew: CrewMember[];
  /** Who is locked up here, to join them. */
  friend?: CrewMember;
  beats: Beat[];
  /** For a castle built round its heist: where each of the crew starts. Without it, there is only the fox, at the gate. */
  starts?: Start[];
  /** For the same: what hangs by the ways out at forks that words alone can't tell plainly. */
  signs?: Sign[];
  /** For the same: where the ways of two of them cross, if it was asked for and the beats came out so. */
  places?: PlanPlaceShared[];
  /** For the same: each one's way out after each round, for the offer to leave or go deeper. */
  waysOut?: WayOut[];
  /** A rope that one of the crew leaves over the let-down bridge at the end of a beat, and the beat that goes along it. Only where a plan has this is the bridge down. */
  rope?: { /** The bridge, by its name among the castle's machines, and the lever on the far side, which brings it up. */ bridge: string; lever: string; strung: Strung; by: number; for: number };
  /** The doors that links keep shut until they are opened (links.ts). */
  doors?: LinkDoor[];
  /** The keys that links hand on (links.ts). */
  keys?: LinkKey[];
  /** The rooms that links leave dark (links.ts). */
  darks?: LinkDark[];
  /** The windows that links keep shut until they are opened from inside (links.ts). */
  windows?: LinkWindow[];
  /** One prize in several pieces over the rooms of a floor or two, in the last round of a larger castle (sets.ts). */
  set?: PlanSet;
  /** The guards who have nodded off on the floor (dozing.ts), each from a round on. */
  dozers?: PlanDozer[];
}

/** One of them, in the drawing's coordinates. */
export interface PlanDozer { readonly room: string; readonly round: number; readonly at: { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number } }

/** A set (Ed: "Six solid gold candlesticks spread throughout the sixth floor"): pieces of one kind, each on furniture in a room that somebody's way in the round goes through. Whoever passes one takes it. */
export interface PlanSet {
  kind: ThingKind;
  round: number;
  pieces: { at: { x: number; y: number; z: number }; turn: number; room: string; floor: number }[];
}

/**
 * A window that one of the crew opens from inside, so that another can come in at it later (links.ts): Bat's, that he
 * glides in at. Shut until the beat `by` opens it; the beat `for` comes in by it.
 */
export interface LinkWindow {
  /** The middle of the opening, in the drawing's coordinates; the level way out of it (x, z); its width, and the heights of its sill and its head. */
  at: { x: number; y: number; z: number };
  out: readonly [x: number, z: number];
  width: number;
  foot: number;
  top: number;
  room: string;
  /** Where one stands inside to open it, on the floor, in the drawing's coordinates. */
  inside: { x: number; y: number; z: number };
  by: number;
  for: number;
  /** Which of the ways of telling it is told (`windowDoes`), so that the plan and the goal say the same. */
  told?: number;
}

/** A room whose lamps one of the crew shoots out, so that another can cross it unseen (links.ts): dark once that beat is done. */
export interface LinkDark {
  room: string;
  /** The beat with the shot, and the later one, of another, that goes through the room. */
  by: number;
  for: number;
}

/** The plan's whole target, in seconds. */
export const totalTarget = (plan: Plan): number => plan.beats.reduce((sum, { target }) => sum + target, 0);

/** Who is of the crew once so many of the plan's beats are done: those who came in, and whoever has been sprung by then. The beat it was blown on was not done. */
export const crewAfter = ({ crew, beats }: Pick<Plan, 'crew' | 'beats'>, done: number, blownOn?: number): CrewMember[] =>
  [...crew, ...beats.slice(0, done).flatMap(({ friend }, i) => (friend && i !== blownOn && !crew.includes(friend.who) ? [friend.who] : []))];

/** Which beat a walk ends in that beat `i` is of: itself, or, for the first part of one, the next of whoever walks it. */
export function endsWith({ beats }: Pick<Plan, 'beats'>, i: number): number {
  if (!beats[i].isHalfway) return i;
  const next = beats.findIndex((beat, k) => k > i && beat.who === beats[i].who && beat.round === beats[i].round);
  return next < 0 ? i : endsWith({ beats }, next);
}

/** The plan's stops, each with the time it was meant to take and took, a walk in two parts as one; `took` is undefined for one that was not done. */
export function stopsOf(plan: Pick<Plan, 'beats'>, took: readonly (number | undefined)[]): { beat: Beat; target: number; took: number | undefined }[] {
  const stops = new Map<number, { beat: Beat; target: number; took: number | undefined }>();
  plan.beats.forEach((beat, i) => {
    const end = endsWith(plan, i);
    const before = stops.get(end);
    const [own, last] = [took[i], took[end]];
    stops.set(end, { beat: plan.beats[end], target: (before?.target ?? 0) + beat.target, took: last === undefined || own === undefined ? undefined : (before?.took ?? 0) + own });
  });
  return [...stops].sort(([a], [b]) => a - b).map(([, stop]) => stop);
}
