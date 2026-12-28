// The things a heist's plan asks for, as the page has them, for their drawing to find: the page sets them (play.ts) and
// the `heist` feature's view draws them, each knowing nothing else of the other.
import type { ThingKind } from '../play/carry';
import type { Sign } from './signs';

/** A thing in somebody's paws, for as long as that is shown: where its foot is, how far it is turned, and its size beside its own. */
export interface Carried { x: number; y: number; z: number; turn: number; size: number }
export interface ThingToTake { kind: ThingKind; at: { x: number; y: number; z: number }; turn?: number; isTaken: boolean; /** It was taken, and has been lost again on the way out. */ isLost?: boolean; carried?: Carried }
export interface HeistInPlay { readonly dressed: object; readonly things: readonly ThingToTake[]; readonly signs: readonly Sign[] }

let current: HeistInPlay | undefined;
export const setHeistInPlay = (play: HeistInPlay | undefined): void => { current = play; };
export const heistInPlay = (dressed: object): HeistInPlay | undefined => (current?.dressed === dressed ? current : undefined);

