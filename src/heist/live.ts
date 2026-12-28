// The things a heist's plan asks for, as the page has them, for their drawing to find: the page sets them (play.ts) and
// the `heist` feature's view draws them, each knowing nothing else of the other.
import type { ThingKind } from '../play/carry';
import type { LinkDoor, LinkKey } from './plan';
import type { Sign } from './signs';

/** A thing in somebody's paws, for as long as that is shown: where its foot is, how far it is turned, and its size beside its own. */
export interface Carried { x: number; y: number; z: number; turn: number; size: number }
export interface ThingToTake { kind: ThingKind; at: { x: number; y: number; z: number }; turn?: number; isTaken: boolean; /** It was taken, and has been lost again on the way out. */ isLost?: boolean; carried?: Carried }
/** A door that a link keeps shut (links.ts), and how far it is open: 0 shut and barred, 1 open. Solid until wholly open. */
export interface DoorInPlay { readonly door: LinkDoor; share: number }
/** A key that a link hands on (links.ts), and how many of its hands it has reached: 0 still on its nail. */
export interface KeyInPlay { readonly key: LinkKey; handed: number }
export interface HeistInPlay { readonly dressed: object; readonly things: readonly ThingToTake[]; readonly signs: readonly Sign[]; readonly doors?: readonly DoorInPlay[]; readonly keys?: readonly KeyInPlay[] }

let current: HeistInPlay | undefined;
export const setHeistInPlay = (play: HeistInPlay | undefined): void => { current = play; };
export const heistInPlay = (dressed: object): HeistInPlay | undefined => (current?.dressed === dressed ? current : undefined);

/** Dog's things on the castle's own cells (#94), where they stand now: drawn by the castle while Dog's push is not being played. */
export interface DogsThings {
  readonly crates: readonly { x: number; y: number; z: number }[];
  readonly sacks: readonly { x: number; y: number; z: number }[];
  /** Which way they stand square to, as a turn about the upright. */
  readonly yaw: number;
  readonly plates: readonly { readonly at: { x: number; y: number; z: number }; readonly held: boolean }[];
  /** The grille the plate lifts: the middle of its doorway's foot, the way across it, the doorway, and whether it is up. */
  readonly grille?: { readonly at: { x: number; y: number; z: number }; readonly yaw: number; readonly way: { width: number; springing: number; top: number }; readonly isUp: boolean };
  /** While the push is played, which draws them itself. */
  readonly isHidden: boolean;
}

let dogs: { dressed: object; things: DogsThings } | undefined;
export const setDogsInPlay = (dressed: object, things: DogsThings | undefined): void => { dogs = things && { dressed, things }; };
export const dogsInPlay = (dressed: object): DogsThings | undefined => (dogs?.dressed === dressed ? dogs.things : undefined);
