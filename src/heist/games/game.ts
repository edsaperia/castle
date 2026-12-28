// What a minigame gives a heist, for the heist to place it on somebody's way (docs/HEIST.md, *Minigames*). Each has a file
// of its own here and a line in `list.ts`; nothing else has to know of a new one. Plain data.
import type { DressedCastle } from '../../castle/dressCastle';
import type { Passage } from '../../floorplan/floorPlan';
import type { PassageKind } from '../../recipe/criticalRoute';
import type { NavGraph } from '../../guards/navigation';
import type { Round } from '../../minigames/frame';
import type { Name } from '../../minigames/minigame';
import type { Level } from '../../player/level';
import type { Beat, CrewMember } from '../plan';

/** The castle as the heist has it, with its furniture. */
export interface GameCastle { readonly dressed: DressedCastle; readonly level: Level; /** The ways through it, as the plan has them. */ readonly graph?: NavGraph }

/** Where one is asked for: a room that a beat goes through or ends in, how hard, and from which seed. */
export interface AskedPlace { readonly room: string; readonly round: Round; readonly seed: number; readonly beat: Beat; /** The passage that it is to go along, from which of its rooms to which, if the way has one of its kind (`goesBy`). */ readonly along?: { readonly passage: Passage; readonly from: string; readonly to: string }
  /** The room that its way goes on into from there, for one that is to be at that very doorway: a way can come through a room twice. */
  readonly onInto?: string;
  /** The plan's beats, with the minigames placed so far, `beat` among them: for one that comes of another, as the long shot's shot of its putting together. */
  readonly beats?: readonly Beat[] }

/** A place for it: the seconds it is meant to take, its task in a sentence, and, if it is to begin just as it was found, all of that, for its `beginLaid`. */
export interface GamePlace { readonly par: number; readonly task: string; readonly laid?: unknown; /** A better place than most, for a game that `hasBetter`. */ readonly isWorthMore?: true; /** What it makes so for everybody's way out, for the plan on the table: its words, and where. */ readonly opens?: { readonly words: string; readonly at: { readonly x: number; readonly y: number; readonly z: number } } }

export interface HeistGame {
  readonly name: Name;
  /** Whose it is: it is placed only in a beat of theirs. Without it, in anybody's. */
  readonly who?: CrewMember;
  /**
   * A new one, being tried where it will be played (Ed: "Put the rough puzzles in the game - better to test in situ"). Every
   * heist has one of these where its castle has a place for any, besides the rest; it can be left after half a minute, an
   * error in it ends it and not the heist, and its noises cost nothing.
   */
  readonly isRough?: boolean;
  /** What a castle is for, where it has a place for it: before anything else, in a heist whose walks are to be short too. */
  readonly isItsOwn?: boolean;
  /** It shuts the way its beat goes on by until it is done, from the heist's start: so nobody may go that way in a beat before. */
  readonly isInTheWay?: boolean;
  /** Some of its places are better than others: having found one, a heist goes on looking for a better, over all of its rounds. */
  readonly hasBetter?: true;
  /** The kind of way that it is played on (docs/WAYS.md): it is placed on every such stretch that a plan has, before any other minigame. */
  readonly goesBy?: PassageKind;
  /** The minigame's own rounds that each round of the heist may ask for, the wished one first. */
  readonly harder: readonly (readonly Round[])[];
  /**
   * Whether the room will do. It stops every few milliseconds, for a page that has pictures to draw meanwhile, and says no
   * as soon as it can: it is asked of many rooms. The same always gives the same.
   */
  place(castle: GameCastle, asked: AskedPlace): Generator<void, GamePlace | undefined>;
}
