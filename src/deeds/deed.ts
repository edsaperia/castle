// A deed: something that can be done here and now, offered as plain data by a walk or a minigame (docs/DEEDS.md). The page
// has one part that draws, places and hears the button of every one (`board.ts`, `onPage.ts`): whoever offers it says where
// it is, its word or shape and its gesture, and is told what the thumb has done of it.

/** A place in the castle, in the drawing's coordinates. */
export interface Place { readonly x: number; readonly y: number; readonly z: number }
/** A place on the page as it is drawn, in its pixels: x to the right and y down. */
export interface OnPage { readonly x: number; readonly y: number }

/** Which way something points in the picture: one of four, or whichever way a place is from the deed's own. */
export type Way = 'left' | 'right' | 'up' | 'down' | Place;

/** What is drawn on it in place of a word, where the deed is a direction, or a look. */
export type Shape =
  | { readonly kind: 'arrow'; readonly way: Way }
  /** For turning something, seen from above. */
  | { readonly kind: 'bent arrow'; readonly turns: 'left' | 'right' }
  | { readonly kind: 'eye' };

/** What the thumb does, always the same for one kind of deed. */
export type Gesture =
  /** Done as it goes down. */
  | { readonly kind: 'press' }
  /** Down for as long as it takes. With `seconds` it is done after so long, and what has been done of it is lost again in `sinks`, or stays without; with none, whoever offers it has `isHeld`, and says how full the ring is. */
  | { readonly kind: 'hold'; readonly seconds?: number; readonly sinks?: number }
  /** Along a line, from its own place to another in the castle, or a way across the page. `from` is how much of it is behind them already, as of a door left ajar. */
  | { readonly kind: 'drag'; readonly to: Way; readonly from?: number }
  /** Wherever the thumb goes, for as long as it is down (`thumb`). */
  | { readonly kind: 'steer' }
  /** So many presses, one after another; what has been done of it is lost again in `sinks` seconds. */
  | { readonly kind: 'rapid'; readonly presses: number; readonly sinks?: number }
  /** A press at a moment, `in` so many seconds: a second ring closes on the rim until then. */
  | { readonly kind: 'timed'; readonly in: number };

export interface Deed {
  /** The same for as long as it is the same deed, from picture to picture and from a walk into its scene: by this a thumb keeps it. */
  readonly id: string;
  /** At its thing in the castle; or under a thumb, whichever way the view turns, for one whose eyes are needed elsewhere. */
  readonly at: Place | 'right thumb' | 'left thumb';
  /** It stands beside its thing and not on it, for a thing that is to be seen. */
  readonly isBeside?: boolean;
  /** One word, or two short ones; or a shape, and then `word` says it aloud, for whoever hears the page. */
  readonly word: string;
  readonly shape?: Shape;
  readonly gesture: Gesture;
  /** How far off its thing is, as a share of the reach: up to 1 it comes up, and up to `SLACK` it stays. Without it, it is in reach for as long as it is offered. */
  readonly far?: number;
  /** The rim, from 0 to 1, where whoever offers it has a better measure than its gesture: as it `fills` something gets done, and as it `runs out` something is used up. */
  readonly ring?: { readonly share: number; readonly is: 'fills' | 'runs out' };
  /** Its key on a computer, by where it is (`KeyboardEvent.code`). Of two with the same, the nearer has it. */
  readonly key?: string;
  /** Under a thumb: a press anywhere on that thumb's half of the picture is one on it. */
  readonly isAnywhere?: boolean;
  /** Pressed now it would do little: it is faint. */
  readonly isIdle?: boolean;
  /** It is on, as a crouch is until it is pressed again. */
  readonly isOn?: boolean;
}

/** What has been done of one, since it was last offered. */
export interface Done {
  /** Its button is there to be pressed. */
  readonly isShown: boolean;
  /** It went down; it is down; it was let go. */
  readonly isPressed: boolean;
  readonly isHeld: boolean;
  readonly isLetGo: boolean;
  /** For how long it has been down, or was, in seconds. */
  readonly heldFor: number;
  /** Let go at once and where it went down, though it wants more than a press: a door shoved, and not drawn open. */
  readonly isTap: boolean;
  /** How far its gesture has come, from 0 to 1; and that it has come to its end, which is said once. */
  readonly share: number;
  readonly isDone: boolean;
  /** Of a `timed` one as it is pressed: how long before its moment that was, in seconds, or after it, below 0. */
  readonly early?: number;
  /** Where the thumb that has it is, and how far it has gone from where it went down, in halves of the picture's height, x to the right and y up, as a minigame's `Touch` is. */
  readonly thumb?: { readonly x: number; readonly y: number; readonly right: number; readonly up: number };
}
export const NOTHING_DONE: Done = { isShown: false, isPressed: false, isHeld: false, isLetGo: false, heldFor: 0, isTap: false, share: 0, isDone: false };

/** What a walk or a minigame has of the buttons. */
export interface Deeds {
  /** Offers one, in each picture in which it can be done; one that is not offered goes. Gives what has been done of it since the last picture. */
  offer(deed: Deed): Done;
}
/** Nobody to press anything. */
export const NO_DEEDS: Deeds = { offer: () => NOTHING_DONE };

/** Once it is there, a deed stays up to so much further than its reach, or it would flicker at the edge of it. */
export const SLACK = 1.2;
/** The key of a look round a corner, on a computer. */
export const PEEK_KEY = 'KeyQ';
/** The key of what is done with the paws, on a computer. */
export const PAWS_KEY = 'KeyE';
