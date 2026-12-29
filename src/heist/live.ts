// The things a heist's plan asks for, as the page has them, for their drawing to find: the page sets them (play.ts) and
// the `heist` feature's view draws them, each knowing nothing else of the other.
import type { ThingKind } from '../play/carry';
import type { ChestAt } from './chestBy';
import type { LatchedInPlay } from './latched';
import type { LinkDoor, LinkKey, LinkWindow } from './plan';
import type { Sign } from './signs';

/** A thing in somebody's paws, for as long as that is shown: where its foot is, how far it is turned, and its size beside its own. */
export interface Carried { x: number; y: number; z: number; turn: number; size: number; /** How far it leans as it swings, in radians. */ tips?: number; /** A noise that it has just made, seen to spread over the floor from there: how far it is heard, and how much of that way it has come, from 0 to 1. */ spreads?: { x: number; y: number; z: number; reach: number; share: number } }
export interface ThingToTake { kind: ThingKind; at: { x: number; y: number; z: number }; turn?: number; isTaken: boolean; /** It was taken, and has been lost again on the way out. */ isLost?: boolean; carried?: Carried; /** It has been seen to be taken, though its scene goes on. */ isShown?: boolean }
/** A door that a link keeps shut (links.ts), and how far it is open: 0 shut and barred, 1 open. Solid until wholly open. */
export interface DoorInPlay { /** The same door all along; only the beats it is for can come later (lockedUp.ts). */ door: LinkDoor; share: number; /** Somebody has hold of its bar: it opens no further by itself. */ isHeld?: boolean; /** How far its mouse door is pushed open, from 0 to 1. */ flap?: number }
/** A key that a link hands on (links.ts), and how many of its hands it has reached: 0 still on its nail. */
export interface KeyInPlay { /** The same key all along; only the beats of its hands can come later (lockedUp.ts). */ key: LinkKey; handed: number; /** What of its own whoever is played has had before their eyes since they came by it (play/links.ts `keyLine`). */ sees?: { readonly x: number; readonly z: number }; /** Whoever has it, has it in their paws just now, and not at their belt. */ inPaws?: boolean; /** Just taken off its nail, it goes to their belt in so many seconds. */ toBelt?: number; /** Where it is drawn, once it is somebody's: the top of its ring; the page says so in each picture. Undefined where nobody who has it is seen. */ carried?: Carried }
/** A window that a link keeps shut (links.ts), and how far its shutters are open, from 0 to 1. */
export interface WindowInPlay { /** The same window all along; only the beats it is for can come later (lockedUp.ts). */ window: LinkWindow; share: number }
export interface HeistInPlay { readonly dressed: object; readonly things: readonly ThingToTake[]; readonly signs: readonly Sign[]; /** What the mouse came in. */ readonly chest?: ChestAt; readonly doors?: readonly DoorInPlay[]; readonly latched?: readonly LatchedInPlay[]; readonly keys?: readonly KeyInPlay[]; readonly windows?: readonly WindowInPlay[] }

let current: HeistInPlay | undefined;
export const setHeistInPlay = (play: HeistInPlay | undefined): void => { current = play; };
export const heistInPlay = (dressed: object): HeistInPlay | undefined => (current?.dressed === dressed ? current : undefined);

