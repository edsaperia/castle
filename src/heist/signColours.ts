// The colours of a heist's signs (signs.ts), and which of them may hang in one room: only those that differ in how light
// they look, by day and by candlelight, to colour-blind eyes as well, for whom red and green are alike but for that.

import type { HouseName } from '../houses';
import { HOUSE_ARMS } from '../materials/houseArms';
import type { Colour } from '../materials/surface';

/** The colours by the words for them, and their paint. */
export const SIGN_PAINTS = { red: 0x801010, blue: 0x1f55d6, green: 0x29a642, gold: 0xfcba18, black: 0x101012, white: 0xffffff } as const;
export type SignColour = keyof typeof SIGN_PAINTS;
export const SIGN_COLOURS = Object.keys(SIGN_PAINTS) as SignColour[];

/** Two colours of one room differ by so much at least in lightness (CIE L*, from 0 for black to 100 for white). */
export const LIGHTER = 12;

/** Daylight, and the castle's flames (`FLAME_LIGHT` in src/castle/castleLight.ts). */
const LIGHTS = [0xffffff, 0xffae6a];
type Row = readonly [number, number, number];
/** What usual eyes see of red, green and blue light, and what those see that lack the cones for red, or for green (Machado and others, 2009). */
const EYES: readonly (readonly [Row, Row, Row])[] = [
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
];
/** How much of brightness is red, green and blue. */
const BRIGHT: Row = [0.2126, 0.7152, 0.0722];

const linear = (hex: number): Row => {
  const part = (shift: number) => {
    const c = ((hex >> shift) & 255) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return [part(16), part(8), part(0)];
};
const dot = (a: Row, b: Row) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** How light a paint looks in each light to each kind of eyes, against white in the same light. */
export function lightnesses(paint: number): number[] {
  const own = linear(paint);
  return LIGHTS.flatMap((light) => {
    const lamp = linear(light);
    const lit: Row = [own[0] * lamp[0], own[1] * lamp[1], own[2] * lamp[2]];
    return EYES.map((eyes) => {
      const seen = eyes.map((row) => Math.max(0, dot(row, lit))) as unknown as Row;
      const share = dot(BRIGHT, seen) / dot(BRIGHT, lamp);
      return share > 0.008856 ? 116 * Math.cbrt(share) - 16 : 903.3 * share;
    });
  });
}

/** Whether two colours can be told apart by how light they are, in any light and by any eyes. */
export function areUnlike(a: SignColour, b: SignColour): boolean {
  const other = lightnesses(SIGN_PAINTS[b]);
  return lightnesses(SIGN_PAINTS[a]).every((one, i) => Math.abs(one - other[i]) >= LIGHTER);
}

/** A sign is never so near a livery's colour as this, in the paint's red, green and blue (0 to 255 each). */
const LIKE_LIVERY = 80;

/**
 * The colours a castle's signs may be: in a castle that is somebody's, never the paint nearest its field, nor any as
 * near its second colour as `LIKE_LIVERY`, so that a sign stands out because everything else is one livery (#213).
 */
export function signColoursFor(house: HouseName | undefined): SignColour[] {
  if (!house) return SIGN_COLOURS;
  const { field, second } = HOUSE_ARMS[house];
  const rgb = (colour: SignColour): Colour => [(SIGN_PAINTS[colour] >> 16) & 255, (SIGN_PAINTS[colour] >> 8) & 255, SIGN_PAINTS[colour] & 255];
  const far = (a: Colour, b: Colour) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const [nearestField] = [...SIGN_COLOURS].sort((a, b) => far(rgb(a), field) - far(rgb(b), field));
  return SIGN_COLOURS.filter((colour) => colour !== nearestField && far(rgb(colour), field) >= LIKE_LIVERY && far(rgb(colour), second) >= LIKE_LIVERY);
}
