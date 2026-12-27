// One livery for each castle that is somebody's (Ed, 2026-12-27: "We should stick to one livery (flags, banners, etc) for
// each castle (that of the animal) except where something is used to guide the way"; #213, piece 1).
import { afterEach, describe, expect, it } from 'vitest';
import { HOUSE_NAMES, nameHouse, namedHouses } from '../src/houses';
import { dyesOf } from '../src/materials/carpets';
import { housesOf, liveryArms } from '../src/materials/flags';
import { tapestryField } from '../src/materials/tapestries';
import { bannerCloth } from '../src/materials/heraldry';
import { HOUSE_ARMS } from '../src/materials/houseArms';
import { liveryDyes, redye } from '../src/materials/livery';
import { createSurface, type Colour } from '../src/materials/surface';
import { SIGN_PAINTS, signColoursFor } from '../src/heist/signColours';

afterEach(() => { for (const [seed] of namedHouses()) nameHouse(seed); });

const near = (a: Colour, b: Colour, by: number) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= by;

describe('a castle with no house', () => {
  it('keeps the arms it had, rolled from its seed', () => {
    // Recorded from the code before this change, for seeds 1 and 7: three houses, their fields, metals and divisions.
    expect(housesOf(1).map(({ field, metal, division, tail }) => [field, metal, division, tail])).toEqual([
      [[30, 84, 56], [214, 170, 74], 'halves', 'three points'], [[92, 36, 88], [214, 170, 74], 'plain', 'forked'], [[40, 36, 40], [214, 170, 74], 'plain', 'pointed'],
    ]);
    expect(housesOf(7).map(({ field, second, division }) => [field, second, division])).toEqual([
      [[138, 28, 34], [92, 36, 88], 'plain'], [[30, 84, 56], [40, 36, 40], 'stripe'], [[92, 36, 88], [40, 36, 40], 'halves'],
    ]);
  });
});

describe("a castle that is somebody's", () => {
  it('carries only its house’s arms, in more than one form', () => {
    for (const house of HOUSE_NAMES) {
      nameHouse(11, house);
      const { field, second, metal } = HOUSE_ARMS[house];
      const all = housesOf(11);
      for (const arms of all) {
        // The field is the house's, or the same colour deeper; the metal is the house's; the second is the house's or the field deeper.
        expect(near(arms.field, field, 1) || near(arms.field, liveryDyes(house).ground, 1), `${house} field ${arms.field}`).toBe(true);
        expect(arms.metal, house).toEqual(metal);
        expect(near(arms.second, second, 1) || arms.second[0] <= field[0] + 1 && arms.second[1] <= field[1] + 1 && arms.second[2] <= field[2] + 1, `${house} second ${arms.second}`).toBe(true);
      }
      // Not all the same picture: the divisions differ.
      expect(new Set(all.map(({ division }) => division)).size, house).toBe(all.length);
    }
  });

  it('hangs banners indoors in its own colours', () => {
    // Light blue for the mice: most of a banner is the field, and none of it is any of the other heraldic colours.
    nameHouse(11, 'crumb');
    const cloth = bannerCloth(1, housesOf(11)[0]);
    const { field } = HOUSE_ARMS.crumb;
    let fieldLike = 0;
    for (let i = 0; i < cloth.colour.length; i += 4 * 13) {
      const colour: Colour = [cloth.colour[i], cloth.colour[i + 1], cloth.colour[i + 2]];
      // Under wear and brushwork the field's blue is still its hue: blue above red by a third of the field's own margin.
      if (colour[2] - colour[0] > (field[2] - field[0]) / 3) fieldLike++;
    }
    expect(fieldLike / (cloth.colour.length / 4 / 13)).toBeGreaterThan(0.5);
    // A castle with no house keeps the banner of the library's seed.
    expect(bannerCloth(1).colour).toEqual(bannerCloth(1, undefined).colour);
  });

  it('dyes its cloth from the house: each dye of the old set becomes the house’s, light and shade kept', () => {
    const from = dyesOf(1);
    const to = liveryDyes('crumb');
    const surface = createSurface(4, 1, 1);
    // Each pixel a dye of the old set, the last at 0.7 of its light. (At half its light the ground is as near the dark
    // dye at full light, and either reading is fair: the test was first written with half, and changed for that.)
    [from.ground, from.second, from.figure, from.ground].forEach((colour, i) => {
      const light = i === 3 ? 0.7 : 1;
      for (let c = 0; c < 3; c++) surface.colour[i * 4 + c] = colour[c] * light;
    });
    redye(surface, from, to);
    const at = (i: number): Colour => [surface.colour[i * 4], surface.colour[i * 4 + 1], surface.colour[i * 4 + 2]];
    expect(near(at(0), to.ground, 2)).toBe(true);
    expect(near(at(1), to.second, 2)).toBe(true);
    expect(near(at(2), to.figure, 2)).toBe(true);
    expect(near(at(3), to.ground.map((c) => c * 0.7) as unknown as Colour, 3)).toBe(true);
    // The house's ground is its field, older and deeper: the same hue, darker.
    const { field } = HOUSE_ARMS.crumb;
    expect(to.ground[2] - to.ground[0]).toBeGreaterThan(0);
    expect(to.ground[0] + to.ground[1] + to.ground[2]).toBeLessThan(field[0] + field[1] + field[2]);
  });
});

describe('a heraldic tapestry in a castle that is somebody’s', () => {
  it('carries the house’s beast on its shields, not a star or a tower', () => {
    // The same dyes, the arms of two houses: if the arms were not used the two would be the same picture. A pixel differs
    // where the two are more than 40 apart in red, green and blue together.
    const dyes = liveryDyes('crumb');
    const [mice, hounds] = [tapestryField('Heraldic', 1, liveryArms('crumb', 2), dyes), tapestryField('Heraldic', 1, liveryArms('drool', 2), dyes)];
    let differ = 0;
    for (let i = 0; i < mice.surface.colour.length; i += 4) {
      const [a, b] = [mice.surface.colour, hounds.surface.colour];
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) differ++;
    }
    // Measured 0.21 (the shields' fields and beasts); with the arms ignored, 0.
    expect(differ / (mice.surface.colour.length / 4)).toBeGreaterThan(0.1);
  });
});

describe('the signs at the forks', () => {
  it('are never in the livery’s own colours', () => {
    // The sign paint nearest each house's field, worked out by eye from HOUSE_ARMS and SIGN_PAINTS: the mice's light blue
    // and the hounds' blue are blue, the geese's red is red, the owls' white is white, the foxes' near-black is black.
    const expected: Partial<Record<(typeof HOUSE_NAMES)[number], keyof typeof SIGN_PAINTS>> = { crumb: 'blue', drool: 'blue', honk: 'red', hoot: 'white', swank: 'black', fleece: 'green' };
    for (const [house, colour] of Object.entries(expected)) expect(signColoursFor(house as (typeof HOUSE_NAMES)[number]), house).not.toContain(colour);
    // With no house, every colour may be used.
    expect(signColoursFor(undefined).length).toBe(Object.keys(SIGN_PAINTS).length);
    // Enough are left for two unlike signs in one room.
    for (const house of HOUSE_NAMES) expect(signColoursFor(house).length, house).toBeGreaterThanOrEqual(4);
  });
});
