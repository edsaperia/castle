// Where in a castle the puzzle box is: on a block of stone, on a metre of clear floor in any room.
import type { OpenCastle } from '../../castle/createCastle';
import { metres } from '../../scale';
import { benchPlaceIn, type Bench, type BenchPlace } from '../bench';
import { EYE, STANDS, TOP } from './measures';

export type BoxPlace = BenchPlace;
export const BENCH: Bench = { clear: metres(0.42), top: TOP, stands: STANDS, eye: EYE };
export const boxPlaceIn = (castle: Pick<OpenCastle, 'dressed' | 'level'>, seed: number, inRoom?: string): BoxPlace | undefined => benchPlaceIn(castle, BENCH, seed, inRoom);
