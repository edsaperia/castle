// The chequered floors of the castle's halls, as numbers: large tiles laid cornerwise to the grid, three to the way from a
// main cell's middle to a gap cell's. So a tile's middle is under every cell's, and every slanted doorway, which is every
// doorway there is, has a row of tiles running straight out through its middle.
import { H, type Point } from './grid';

/** A tile's side, in grid units: 1.14 m. */
export const TILE = (H * Math.SQRT2) / 3;
/** The picture that the floor is painted with is so many tiles across; its corner is the middle of one. */
export const CHEQUER = 4;
export const CHEQUER_SPAN = CHEQUER * TILE;

/** The tile a place is on, by its column and row along the two slants. */
export const tileOver = ([x, y]: Point): readonly [column: number, row: number] => [Math.round((x + y) / Math.SQRT2 / TILE), Math.round((x - y) / Math.SQRT2 / TILE)];
/** The middle of a tile. */
export const tileMiddle = (column: number, row: number): Point => [((column + row) * TILE) / Math.SQRT2, ((column - row) * TILE) / Math.SQRT2];
/** The dark ones and the light ones by turns, as they are painted. */
export const isDarkTile = (column: number, row: number): boolean => (column + row) % 2 === 0;
