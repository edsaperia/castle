// What the page, the tavern, the campaign and the checks have of a heist while it is played (`createHeistPlay`, ../play.ts).
import type { OpenCastle } from '../../castle/createCastle';
import type { NavGraph } from '../../guards/navigation';
import type { Player, Wish } from '../../player/movement';
import type { Clock } from '../clock';
import type { Countdown } from '../countdown';
import type { HoleSpot } from '../../castle/holeEyes';
import type { DoorInPlay, KeyInPlay, Carried, ThingToTake, WindowInPlay } from '../live';
import type { ShutWay } from '../../castle/shutWays';
import type { HeardAt } from '../../sounds/ears';
import type { LatchedInPlay } from '../latched';
import type { keysHeld } from './links';
import type { GuardBody } from '../../guards/guards';
import type { CaptureView } from '../capture';
import type { OpeningClimb } from '../openingClimb';
import type { NamedRoom } from '../places';
import type { Guiding } from '../guide';
import type { CutPhase } from '../cutView';
import type { Doing } from '../../crew/acts';
import type { CrewName } from '../ask';
import type { Plan } from '../plan';
import type { HeistEnd } from '../rounds';
import type { Answer } from '../offering';
import type { ToSay } from '../../narrator/turns';
import type { ThingKind } from '../../play/carry';
import type { Change } from '../scenes/scenes';
import type { Cut, Spot } from './now';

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
  /** The doors that are only shut (latched.ts), and how far each is open. */
  readonly latched: readonly LatchedInPlay[];
  /** For the browser checks: the door of this beat is found shut, though they stand by it already. */
  shutNow(): void;
  /** Something looked for in the castle with all of those open. */
  asOpen<T>(work: () => T): T;
  /** Whether whoever is played stands at one: the camera leans to show it past them. */
  isAtDoor(player: Player): boolean;
  /** The guards of a scene that this walk has yet to come to, for whoever peeks at them; and that somebody does. */
  guardsAhead(): readonly GuardBody[];
  peeks(is: boolean): void;
  /** What is to be heard of them since last asked. */
  heardOfDoors(): readonly HeardAt[];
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
  /** A line of the heist as it is told just now: as it is written, or, while Fox is the only one in it, as he says it by himself (../alone.ts). */
  tells(line: string): string;
  /** Where the guide has the player, for the checks. */
  readonly guiding: Guiding | undefined;
  /** For the browser checks: whether the castle's own great prize is drawn on its stand. */
  readonly isPrizeOnStand: boolean | undefined;
  /** Bat's way down on his wings (docs/WAYS.md, *Over the edge*): whether he is in the air, and what the player wishes, as it is at the edge and in the air. */
  readonly isGliding: boolean;
  glides(player: Player, wish: Wish): Wish;
  /** Whether a jump from here is his going over the edge, which has its own button, on the same key. */
  isAtEdge(player: Player): boolean;
  /** Where the player was at the last picture. */
  readonly player: Player | undefined;
  /** For the browser checks: where a player stands to end a beat; where there are keys to fetch first, by them until they are taken; and for a beat in which a link's key comes to somebody, where it is to be had next. */
  endOf(beat: number): { x: number; y: number; z: number } | undefined;
  /** A cut to another of the crew, waiting for the page to copy its picture, or playing: what kind, and to whom. */
  readonly cut: Cut | undefined;
  /** A scene is done and the next is somebody else's: the change to it, for the page to play (scenes/scenes.ts), and until then the clock waits.  */
  changeWith(): Change | undefined;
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
