import type { Colour } from '../sky/colour';
import type { Sky } from '../sky/sky';
import type { Direction } from '../sky/sun';

/** A place in plan coordinates, in grid units: x is east, y is north and z is up, as in the castle's plans. */
export interface Point { x: number; y: number; z: number }

/** The glass of a window that light can come through: the upright rectangle round its outline. */
export interface WindowPane {
  /** The middle of the rectangle's bottom edge. */
  foot: Point;
  /** The level way from the glass into the room, of length 1. */
  inward: { x: number; y: number };
  width: number;
  height: number;
  /** How far the glass is set back from the wall's inner face. The wall's thickness cuts off slanting light. */
  reveal: number;
}

/** The light a sky gives with a direction. `direction` points at the sun or moon. */
export type DirectLight = Pick<Sky['direct'], 'direction' | 'colour' | 'strength'>;

/** The light through one window. */
export interface Shaft {
  /** The way the light goes, down into the room. Length 1. */
  travel: Direction;
  colour: Colour;
  /** The light's own strength, as for a Three.js light. The glass dims and colours it after this. */
  strength: number;
  /** The part of the pane whose light clears the wall: 0 to 1 across (from the left, seen from the room) and up. */
  open: { left: number; right: number; bottom: number; top: number };
}

/** A place in a shaft: where on the pane its light came through, as `Shaft.open` measures it, and how far it has come since. */
export interface PlaceInShaft { across: number; up: number; along: number }

/** Light weaker than this is not worth drawing. */
const FAINTEST = 0.01;

export const minus = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const dot = (a: Point, b: Point): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a: Point, b: Point): Point => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
export const along = (a: Point, way: Point, distance: number): Point =>
  ({ x: a.x + way.x * distance, y: a.y + way.y * distance, z: a.z + way.z * distance });

/** The way to the right along a window's wall, as seen from the room. */
export const rightOf = ({ inward }: WindowPane): Point => ({ x: -inward.y, y: inward.x, z: 0 });

/** The shaft a window makes in this light, or none: when the light is below the horizon, behind the wall, or too faint. */
export function shaftThrough(pane: WindowPane, { direction, colour, strength }: DirectLight): Shaft | undefined {
  if (strength < FAINTEST || direction.z <= 0) return undefined;
  const travel: Direction = { x: -direction.x, y: -direction.y, z: -direction.z };
  const inwards = dot(travel, { ...pane.inward, z: 0 });
  if (inwards <= 0) return undefined;
  // By the time it leaves the wall the light has moved this far aside, and this far down.
  const deep = pane.reveal / inwards;
  const aside = (dot(travel, rightOf(pane)) * deep) / pane.width;
  const down = (-travel.z * deep) / pane.height;
  const open = { left: Math.max(0, -aside), right: Math.min(1, 1 - aside), bottom: down, top: 1 };
  if (open.left >= open.right || open.bottom >= open.top) return undefined;
  return { travel, colour, strength, open };
}

/** The place in the room that light reaches from `up` and `across` the pane after going `distance`. */
export function pointInShaft(pane: WindowPane, { travel }: Shaft, { across, up, along: distance }: PlaceInShaft): Point {
  const sill = along(pane.foot, rightOf(pane), (across - 0.5) * pane.width);
  return along({ ...sill, z: sill.z + up * pane.height }, travel, distance);
}

/** The opposite of `pointInShaft`: which place in the shaft a point of the room is. */
export function placeInShaft(pane: WindowPane, { travel }: Shaft, point: Point): PlaceInShaft {
  const inward = { ...pane.inward, z: 0 };
  const distance = dot(minus(point, pane.foot), inward) / dot(travel, inward);
  const onGlass = minus(along(point, travel, -distance), pane.foot);
  return { across: dot(onGlass, rightOf(pane)) / pane.width + 0.5, up: onGlass.z / pane.height, along: distance };
}

/** How brightly a window's glass shines, seen from the room: the sky behind it, and the sun or moon if it shines through. */
export function glassGlow(pane: WindowPane, { ambient, direct }: Sky): { colour: Colour; strength: number } {
  const shaft = shaftThrough(pane, direct);
  const through = shaft ? shaft.strength * 0.22 : 0;
  const strength = ambient.strength * 0.35 + through;
  return { colour: through > ambient.strength * 0.35 ? direct.colour : ambient.sky, strength };
}

/** Light from the whole sky on a clear day, which eyes are used to by day. */
const CLEAR_DAYLIGHT = 2.3;

/** How much brighter everything from outside looks to eyes used to a darker sky: 1 on a clear day, more than 2 on a clear night. */
export const eyesUsedTo = ({ ambient }: Pick<Sky, 'ambient'>): number => Math.max(1, CLEAR_DAYLIGHT / Math.max(ambient.strength, 0.5)) ** 0.9;
