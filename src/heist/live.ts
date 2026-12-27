// The things a heist's plan asks for, as the page has them, for their drawing to find: the page sets them (play.ts) and
// the `heist` feature's view draws them, each knowing nothing else of the other.
import type { ThingKind } from '../play/carry';
import type { LinkDoor, LinkKey } from './plan';
import type { Sign } from './signs';

/** A thing in somebody's paws, for as long as that is shown: where its foot is, how far it is turned, and its size beside its own. */
export interface Carried { x: number; y: number; z: number; turn: number; size: number }
export interface ThingToTake { kind: ThingKind; at: { x: number; y: number; z: number }; turn?: number; isTaken: boolean; carried?: Carried }
/** A door that a link keeps shut (links.ts), and how far it is open: 0 shut and barred, 1 open. Solid until wholly open. */
export interface DoorInPlay { readonly door: LinkDoor; share: number }
/** A key that a link hands on (links.ts), and how many of its hands it has reached: 0 still on its nail. */
export interface KeyInPlay { readonly key: LinkKey; handed: number }
export interface HeistInPlay { readonly dressed: object; readonly things: readonly ThingToTake[]; readonly signs: readonly Sign[]; readonly doors?: readonly DoorInPlay[]; readonly keys?: readonly KeyInPlay[];
  /** The rooms that links have left dark so far (links.ts): their lamps out. */
  readonly dark?: ReadonlySet<string> }

let current: HeistInPlay | undefined;
export const setHeistInPlay = (play: HeistInPlay | undefined): void => { current = play; };
export const heistInPlay = (dressed: object): HeistInPlay | undefined => (current?.dressed === dressed ? current : undefined);
