// What a minigame is to the page that plays it (docs/minigames/shared.md): it finds a place in a castle, begins there at once,
// and then says, picture by picture, where the body is, what its paws do, where it is seen from and what is said.
import type { Deed } from '../deeds/deed';
import type { OpenCastle } from '../castle/createCastle';
import type { ShutWay } from '../castle/shutWays';
import type { Doing } from '../crew/acts';
import type { GuardBody } from '../guards/guards';
import type { Player } from '../player/movement';
import type { View } from '../player/walk';
import type { Asked, MinigameResult, Round } from './frame';
import type { HeardAt } from '../sounds/ears';
import type { ClubKind } from './bonk/view';
import type { Standing } from './standing';
import type { MinigameStage } from './stage';

export type Name = 'hoist' | 'stopped' | 'pipes' | 'bonk' | 'climb' | 'shot' | 'glide' | 'fit' | 'push' | 'evade' | 'drop' | 'snatch' | 'trap' | 'swoop' | 'barge' | 'bank' | 'topple' | 'swing' | 'box' | 'paw' | 'tray' | 'cogs' | 'echo' | 'roofs' | 'over' | 'brew' | 'tug' | 'sluice' | 'haul' | 'sweep' | 'balance' | 'walls' | 'longshot' | 'wheel' | 'ram';

/** Where it is seen from. With a `distance` of 0 the body is not drawn, as when the eye is where its head is; `body` is how much of it is, from 0 to 1, for a camera that comes close to it. */
export type Seen = View & { readonly distance?: number; readonly body?: number };

export interface Spot { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number }

/** One of the crew who is not played, by name as `src/crew/` has it: where they stand, and what they do. */
export interface Friend { readonly who: string; readonly at: Spot; readonly doing: Doing }

/** The body as the page draws it: its feet, the way it faces, and what its paws do. */
export interface Body extends Spot { readonly standing: boolean; readonly vy: number; readonly doing: Doing;
  /** For one that is walked, as in the castle: the pace, how far up they look, and whether they are crouched. `yaw` is then the way they look, and the body turns to the way it goes. */
  readonly walks?: { readonly vx: number; readonly vz: number; readonly pitch: number; readonly crouching: boolean };
  /** Where one that is walked faces, as a yaw, while it stands and waits to begin. */
  readonly faces?: number;
}

/** Words for the player: the first is the task, and `now` is what matters at this moment, if anything does. */
export interface Says { readonly task: string; readonly now?: string; /** What there is only so much of: "4 bolts". */ readonly left?: string }

/** How the stick and the button are to be used, shown on the page's own. */
export interface Shows { readonly right: number; readonly up: number; readonly isHeld: boolean }

/** A minigame under way. */
export interface Playing {
  /** For as long as it shows how it is played: the page's stick leans so by itself, while no thumb is on it, and its button is pressed or not. */
  readonly shows?: Shows;
  readonly round: Round;
  /** Which of the crew it takes, by name: one that only the bat can do. Without it, whoever the player is. */
  readonly who?: string;
  /** Played with fingers on the picture itself, or the mouse: the stick, the view and the button have none of them. */
  readonly isByTouch?: boolean;
  /** Lets one tick of the walk pass. */
  tick(seconds: number, asked: Asked): void;
  readonly body: Body;
  /** Where it is seen from, `seconds` after the last picture. */
  camera(seconds: number): Seen;
  /** The picture cuts to its camera at once, where it begins on the player's way: it opens with a look at something else. */
  readonly isCutTo?: boolean;
  /** Lets it go on from where the player was walking, for one that begins on their way. */
  joins?(player: Player): void;
  readonly says: Says;
  /** What is said first when a heist begins it, for the player was walking a moment ago. */
  readonly intro?: string;
  /** What Fox says aloud as it begins, in a heist, if not that: where the page tells the hands what to do, or has it already as the task. */
  readonly told?: string;
  /** In a heist, a rough one can be left after so many seconds, if that is sooner than others (`LEAVE_AFTER` in play.ts). */
  readonly leaveAfter?: number;
  /** What the button does now. Empty while there is nothing for it to do: then the scene only plays, unless it `isSteered`, and the page puts its controls away (onlyPlays.ts). */
  readonly button: string;
  /** All is done, and it is only shown: all its controls are put away, for they would do nothing (#466). */
  readonly isDone?: boolean;
  /** The stick points something in it, so the push of one who was walking as it began is not heard until it is let go. */
  readonly isPointed?: true;
  /** It is all in the button: there is no stick, which would do nothing. */
  readonly isAllButton?: true;
  /** It has no button, and is walked with the stick, crouched too. */
  readonly isSteered?: true;
  /** It is walked, crouched too, and has a button besides. */
  readonly walksToo?: true;
  /**
   * A finger on the picture that swipes is looking round, and not holding the button, though it went down as a press: so
   * that a swipe to look is never taken for a shot, and of two thumbs, one still on the button and the other swiping, the
   * still one is the one that holds.
   */
  readonly swipeLooks?: boolean;
  /**
   * What can be done now, each with a button at its own thing or under a thumb (docs/DEEDS.md): then the round button in the
   * corner is put away, and `tick` is told what was done of each, by its id (`Asked.deeds`). `button` still says whether
   * there is anything to do at all, and what a press of Space would, but for one that `isByDeeds`.
   */
  readonly deeds?: readonly Deed[];
  /** It has no button but those at its things: `button` is '', and while none of them is there, it is still its player's. */
  readonly isByDeeds?: true;
  /** Its button stays in the corner, under the thumb that flies, though there are `deeds` besides; and a press anywhere is that one's. */
  readonly keepsButton?: true;
  /** The buttons of its deeds are open in the middle: what they are on says what it is, better than a word. */
  readonly seesThrough?: true;
  /** Small buttons of its own besides, under the task, each with a key on a computer: "Begin again". */
  readonly actions?: readonly { readonly name: string; readonly label: string; readonly key: string; readonly isOff?: boolean }[];
  /** One of those pressed. */
  act?(name: string): void;
  /** From 0 to 1: the grip that is left, or the breath. Undefined shows none. */
  readonly meter: number | undefined;
  /** What a full one is: all of something that can run out, red as it does (without this); a danger, red as it fills; or a thing done, never red. */
  readonly meterIs?: 'a danger' | 'done';
  /** What the meter is of, in a word. */
  readonly meterName: string;
  readonly seconds: number;
  readonly par: number;
  /** Nothing hangs on how long it takes, so it is not said to be late: a heist's opening climb. */
  readonly isUnhurried?: boolean;
  /** Once it is under way it goes on to its end, though the heist's plan be blown meanwhile: nobody can stop on it. */
  readonly isUnstoppable?: boolean;
  /** What aims, if anything does, in the middle of the picture: how steady it is, whether it is on its mark, and how nearly ready, each from 0 to 1. */
  readonly aim?: { readonly steady: number; readonly isOn: boolean; readonly ready: number };
  /** What to call the same minigame somewhere else in the castle: "Another wall". */
  readonly another: string;
  /** What its clean moves and its mistakes are called, one and many. */
  readonly counts: { readonly clean: readonly [string, string]; readonly mistakes: readonly [string, string]; readonly noises?: readonly [string, string] };
  /** It has gone as it will, and what is left of it is only looked at: a heist's countdown waits. */
  readonly isSettled?: boolean;
  /** How well it went, once it is over. `verdict` says it in words, and `ends` is then where the player goes on from. */
  readonly result: MinigameResult | undefined;
  readonly verdict: string | undefined;
  readonly ends: Spot;
  /** Pressed now, its button would do what it is for: it lights up. */
  readonly isReady?: boolean;
  /** Pressed now, its button would do nothing: it is faint. */
  readonly isIdle?: boolean;
  /** What is said just now is at the foot of the picture, for one whose marks are where it would be. */
  readonly saysLow?: true;
  /** What the one who plays has in their right paw for it. */
  readonly club?: ClubKind;
  /** A way that is shut until it is over, or stopped: nobody walks through it, even while it waits to begin. */
  readonly shuts?: ShutWay;
  /** Anybody else in it, for the guards' drawing. */
  readonly others: readonly GuardBody[];
  /** Whoever of those is still there once it is over, until the next one begins. Without it, all of them are gone at its end. */
  readonly stays?: readonly GuardBody[];
  /** Those of the crew who are in it besides the player, drawn as the crew are. */
  readonly friends?: readonly Friend[];
  /** Where the page's one small warm light is to be, for somebody who has to be seen in the dark; and how strong, for one between near walls. */
  readonly shines?: { readonly x: number; readonly y: number; readonly z: number; readonly strength?: number };
  /** What it leaves behind once it is over, for the heist to keep and draw as it was left (agreed on #94). */
  readonly leaves?: MinigameLeaves;
  /** What is to be heard since it was last asked, with which of the crew plays it. Without it, it is silent. */
  heard?(animal: string): readonly HeardAt[];
  /** Draws what is its own. `paws` is between the paws of the body as it is drawn. */
  draw(stage: MinigameStage, seconds: number, paws: { x: number; y: number; z: number }): void;
  dispose(): void;
}

export interface Minigame {
  readonly name: Name;
  /** As a person would call it. */
  readonly label: string;
  /**
   * Begins it somewhere in the castle, in `room` if one is named, or says that the castle has no place for it. The same
   * castle, round and seed always give the same. `ask` is what the heist wants it to make so (#94); one that cannot is
   * played as if nothing were asked.
   */
  begin(castle: OpenCastle, round: Round, seed: number, room?: string, ask?: MinigameAsk): Playing | undefined;
  /** Begins it just where a heist found a place for it (`src/heist/games/`), so that nothing is looked for as it begins. */
  beginLaid?(castle: OpenCastle, laid: unknown): Playing | undefined;
  /** Stands what it is played with in the castle, where a heist found a place for it, until it is played there and after; nothing where that is the castle's own. */
  stand?(laid: unknown, castle: Pick<OpenCastle, 'dressed'>): Standing | undefined;
}

/** What a minigame leaves where it was played: things moved, plates held, and what is now so for a later beat. */
export interface MinigameLeaves {
  readonly room: string;
  /** Where each crate stands at the end, on the floor, in the drawing's coordinates. */
  readonly crates: readonly { readonly x: number; readonly y: number; readonly z: number }[];
  /** And each sack, on the castle's own cells. */
  readonly sacks?: readonly { readonly x: number; readonly y: number; readonly z: number }[];
  readonly plates: readonly { readonly at: { readonly x: number; readonly y: number; readonly z: number }; readonly held: boolean }[];
  readonly fact?: 'grille up' | 'way clear' | 'step built' | 'floor safe' | 'box open' | 'clock runs' | 'potion made' | 'has keys' | 'mill stopped' | 'fountain dry';
}

/**
 * What a heist can ask a minigame to make so, for a later beat (agreed on #94): a plate held down that lifts the grille
 * in a doorway, written as the castle writes an opening; a crate left as a step below a ledge; or a way through a room
 * cleared. Dog's push makes the first; the other two are not made yet.
 */
export type MinigameAsk =
  | { readonly kind: 'plate'; readonly grille: { readonly floor: number; readonly between: readonly [string, string] } }
  | { readonly kind: 'step'; readonly under: { readonly x: number; readonly y: number; readonly z: number } }
  | { readonly kind: 'clear'; readonly way: readonly string[] };
