// A house's arms on the map: a small shield in its colours with its beast, the very one that is on its flags.
import type { HouseName } from '../houses';
import { BEAST_SIZE, HOUSE_ARMS } from '../materials/houseArms';

const [WIDE, HIGH] = [34, 40];
const colour = (rgb: readonly number[]) => `rgb(${rgb.join(' ')})`;

/** The beast's dots as the `d` of a path, a run of them at a time, on a square of `BEAST_SIZE`. */
export function beastPath(house: HouseName): string {
  const bytes = Uint8Array.from(atob(HOUSE_ARMS[house].beast), (one) => one.charCodeAt(0));
  const isOn = (x: number, y: number) => x < BEAST_SIZE && ((bytes[(y * BEAST_SIZE + x) >> 3] >> (7 - ((y * BEAST_SIZE + x) & 7))) & 1) === 1;
  let d = '';
  for (let y = 0; y < BEAST_SIZE; y++) {
    for (let x = 0; x < BEAST_SIZE; x++) {
      if (!isOn(x, y)) continue;
      const from = x;
      while (isOn(x, y)) x++;
      d += `M${from} ${y}h${x - from}v1.1h${from - x}z`;
    }
  }
  return d;
}

const OUTLINE = `M${-WIDE / 2} ${-HIGH / 2}H${WIDE / 2}V${HIGH * 0.1}Q${WIDE / 2} ${HIGH * 0.36} 0 ${HIGH / 2}Q${-WIDE / 2} ${HIGH * 0.36} ${-WIDE / 2} ${HIGH * 0.1}Z`;
/** The shield of a house that is not known yet. */
export const unknownShield = (x: number, y: number): string => `<g class="unknown" transform="translate(${x} ${y})"><path class="shield" d="${OUTLINE}"/><text y="9">?</text></g>`;

/** A shield whose middle is at a place. */
export function shield(house: HouseName, x: number, y: number): string {
  const { field, metal, second } = HOUSE_ARMS[house];
  const size = WIDE * 0.86;
  return `<g class="arms" transform="translate(${x} ${y})"><path class="shield" style="fill:${colour(field)}" d="${OUTLINE}"/>`
    + `<path class="beast" style="fill:${colour(metal[0] + metal[1] + metal[2] > 700 && field[0] + field[1] + field[2] > 700 ? second : metal)}" transform="translate(${-size / 2} ${-size / 2 - 3}) scale(${size / BEAST_SIZE})" d="${beastPath(house)}"/></g>`;
}
