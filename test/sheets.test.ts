import { describe, expect, it } from 'vitest';
import { BOOKSHELF_KINDS, bookshelfSheet } from '../src/materials/bookshelves';
import { CARPET_DESIGNS, carpetBorder, carpetField } from '../src/materials/carpets';
import { GLAZING_DESIGNS, glazingSheet } from '../src/materials/glazing';
import { TAPESTRY_DESIGNS } from '../src/fitting';
import { tapestryField } from '../src/materials/tapestries';
import { pickVersions, versionBox, type Sheet } from '../src/materials/sheet';
import { normalMap, type Surface } from '../src/materials/surface';
import { seam, stepsAcross, turned } from './helpers/seams';

/** A small picture, as plain pixels. */
interface Picture { width: number; height: number; pixels: Uint8ClampedArray }

/** One version, cut out of its sheet. */
function versionOf({ surface, across, up }: Sheet, version: number): Picture {
  const [width, height] = [surface.width / across, surface.height / up];
  const pixels = new Uint8ClampedArray(width * height * 4);
  const [left, bottom] = [(version % across) * width, Math.floor(version / across) * height];
  for (let y = 0; y < height; y++) {
    const from = ((bottom + y) * surface.width + left) * 4;
    pixels.set(surface.colour.subarray(from, from + width * 4), y * width * 4);
  }
  return { width, height, pixels };
}
const pictureOf = ({ width, height, colour }: Surface): Picture => ({ width, height, pixels: colour });
const onItsSide = ({ width, height, pixels }: Picture): Picture => ({ width: height, height: width, pixels: turned(pixels, width, height) });

/** How much the step from one picture to another on its right stands out from the steps beside it, as `seam` measures it. */
function joint(left: Picture, right: Picture): number {
  const near = 8;
  const { height } = left;
  const pixels = new Uint8ClampedArray(near * 2 * height * 4);
  // The right one's first columns and then the left one's last, so that the joint is the step from the end to the start.
  for (let y = 0; y < height; y++) {
    pixels.set(right.pixels.subarray(y * right.width * 4, (y * right.width + near) * 4), y * near * 2 * 4);
    pixels.set(left.pixels.subarray(((y + 1) * left.width - near) * 4, (y + 1) * left.width * 4), (y * near * 2 + near) * 4);
  }
  return seam(stepsAcross(pixels, near * 2, height));
}

const expectSeamless = (pairs: readonly (readonly [Picture, Picture])[], most = 1.5) => {
  for (const [left, right] of pairs) expect(joint(left, right)).toBeLessThan(most);
};
const allPairs = (versions: readonly Picture[]) => versions.flatMap((a) => versions.map((b) => [a, b] as const));
const each = (count: number) => Array.from({ length: count }, (_, k) => k);

/** Whether two versions are the same all round their edges, `deep` pixels in. */
const sameEdges = (one: Picture, other: Picture, deep: number): boolean => one.pixels.every((value, i) => {
  const [x, y] = [Math.floor(i / 4) % one.width, Math.floor(i / 4 / one.width)];
  return Math.min(x, y, one.width - 1 - x, one.height - 1 - y) >= deep || value === other.pixels[i];
});

describe.each(CARPET_DESIGNS)('a %s carpet', (design) => {
  it.each([1, 2])('has a field whose every version carries on into every other, across and along (seed %i)', (seed) => {
    const sheet = carpetField(design, seed);
    const versions = each(6).map((k) => versionOf(sheet, k));
    expectSeamless(allPairs(versions));
    expectSeamless(allPairs(versions.map(onItsSide)));
  });

  it.each(['Large rug', 'Runner'] as const)('has a border that carries on along itself and round its corners (%s)', (kind) => {
    const { strip, corner } = carpetBorder(design, 1, kind);
    const versions = each(4).map((k) => versionOf(strip, k));
    expectSeamless(allPairs(versions));
    // A strip runs on to the right of the corner. The one above it is the same strip on its side, and so is the corner.
    const square = pictureOf(corner);
    expectSeamless(versions.map((version) => [square, version] as const));
    expect(onItsSide(square).pixels.every((value, i) => value === square.pixels[i])).toBe(true);
  });

  it('has the same edges in every version, though no two are alike', () => {
    const sheet = carpetField(design, 1);
    const [first, ...others] = each(6).map((k) => versionOf(sheet, k));
    for (const version of others) {
      expect(sameEdges(version, first, 10)).toBe(true);
      expect(version.pixels.every((value, i) => value === first.pixels[i])).toBe(false);
    }
  });

  it('shows a seam to this check when a piece is cut out of its middle', () => {
    const one = versionOf(carpetField(design, 1), 0);
    // Several cuts, as one may happen to fall where the pattern looks the same.
    const cuts = [[0.14, 0.31], [0.3, 0.63], [0.2, 0.77]].map((cut) => cut.map((share) => Math.round(one.width * share)));
    expect(Math.max(...cuts.flatMap(([from, to]) => [one, onItsSide(one)].map(({ height, pixels }) => {
      const width = to - from;
      const middle = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y++) middle.set(pixels.subarray((y * one.width + from) * 4, (y * one.width + to) * 4), y * width * 4);
      return joint({ width, height, pixels: middle }, { width, height, pixels: middle });
    })))).toBeGreaterThan(2);
  });
});

describe.each(TAPESTRY_DESIGNS)('a tapestry of %s', (design) => {
  const sheet = tapestryField(design, 1);
  const versions = each(6).map((k) => versionOf(sheet, k));

  it('has the same edges in every version, though no two are alike', () => {
    for (const version of versions.slice(1)) {
      expect(sameEdges(version, versions[0], 8)).toBe(true);
      expect(version.pixels.every((value, i) => value === versions[0].pixels[i])).toBe(false);
    }
  });

  it('carries on from every version to the next, across and up', () => {
    const pairs = versions.map((version, k) => [version, versions[(k + 1) % 6]] as const);
    expectSeamless(pairs);
    expectSeamless(pairs.map(([a, b]) => [onItsSide(a), onItsSide(b)] as const));
  });
});

describe.each(BOOKSHELF_KINDS)('bookshelves of %s', (kind) => {
  it('have the same wood at the edges of every version, and carry on from bay to bay', () => {
    const versions = each(12).map((k) => versionOf(bookshelves, k));
    const [first] = versions;
    for (const version of versions) expect(sameEdges(version, first, 3)).toBe(true);
    expectSeamless(versions.map((version, k) => [version, versions[(k + 1) % 12]] as const));
    // Yet no two hold the same books.
    for (const version of versions.slice(1)) expect(version.pixels.every((value, i) => value === first.pixels[i])).toBe(false);
  });
  const bookshelves = bookshelfSheet(kind, 1);
});

describe.each(GLAZING_DESIGNS)('glazing of %s', (design) => {
  it('is leaded all round, so that any panel may stand on any other', () => {
    const sheet = glazingSheet(design, 1);
    const { width, height, glow } = sheet.surface;
    // A light is 192 pixels wide and a panel 288 high; there are four across and two up.
    expect([width, height]).toEqual([768, 576]);
    const brightness = (x: number, y: number) => glow![(y * width + x) * 4] + glow![(y * width + x) * 4 + 1] + glow![(y * width + x) * 4 + 2];
    const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
    const glass = mean(each(width * height).map((i) => brightness(i % width, Math.floor(i / width))));
    expect(glass).toBeGreaterThan(120);
    // Lead lets no light through, but for a little that the brush carries over it.
    for (const y of [0, 287, 288, 575]) expect(mean(each(width).map((x) => brightness(x, y)))).toBeLessThan(glass / 4);
    for (const x of [0, 191, 192, 383, 384, 767]) expect(mean(each(height).map((y) => brightness(x, y)))).toBeLessThan(glass / 4);
  });
});

describe('every sheet', () => {
  const make: Record<string, (seed: number) => Surface> = {
    'carpet field': (seed) => carpetField('Floral', seed).surface,
    'carpet border': (seed) => carpetBorder('Floral', seed, 'Runner').strip.surface,
    'carpet corner': (seed) => carpetBorder('Lattice', seed, 'Large rug').corner,
    tapestry: (seed) => tapestryField('Hunting scenes', seed).surface,
    bookshelf: (seed) => bookshelfSheet('Books and scrolls', seed).surface,
    glazing: (seed) => glazingSheet('Figures', seed).surface,
  };
  it.each(Object.entries(make))('is the same for the same seed and different for another: %s', (_, sheet) => {
    const all = (seed: number) => {
      const surface = sheet(seed);
      return [surface.colour, normalMap(surface), surface.glow ?? new Uint8ClampedArray()];
    };
    const [first, second, other] = [all(7), all(7), all(8)];
    first.forEach((pixels, k) => expect(pixels.every((value, i) => value === second[k][i])).toBe(true));
    expect(first[0].every((value, i) => value === other[0][i])).toBe(false);
  });
});

describe('the versions picked for a piece', () => {
  it.each([[1, 1, 4], [19, 1, 4], [19, 29, 6], [3, 40, 8], [10, 15, 12]])('never touch their like: %i by %i of %i', (across, up, count) => {
    const picked = pickVersions(3, across, up, count);
    expect(picked).toHaveLength(across * up);
    picked.forEach((version, k) => {
      expect(version).toBeGreaterThanOrEqual(0);
      expect(version).toBeLessThan(count);
      const [column, row] = [k % across, Math.floor(k / across)];
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
        if (column + dx < 0 || column + dx >= across || row + dy >= up) continue;
        // With four versions a block of four can hold them all, so the rule needs five to hold at corners too.
        if (count < 5 && dx && dy) continue;
        expect(picked[(row + dy) * across + column + dx]).not.toBe(version);
      }
    });
    expect(pickVersions(3, across, up, count)).toEqual(picked);
  });

  it('use every version much alike, and follow no simple order', () => {
    const picked = pickVersions(1, 20, 30, 6);
    for (let version = 0; version < 6; version++) {
      const share = picked.filter((one) => one === version).length / 600;
      expect(share).toBeGreaterThan(0.12);
      expect(share).toBeLessThan(0.22);
    }
    // How often a version is followed by the same one as last time: 1 in 5 by chance, always in a repeating order.
    const next = new Map<number, number>();
    const same = picked.slice(0, -1).filter((version, k) => {
      const was = next.get(version);
      next.set(version, picked[k + 1]);
      return was === picked[k + 1];
    });
    expect(same.length / 600).toBeLessThan(0.4);
  });

  it('are found on their sheet by row and column', () => {
    expect(versionBox({ across: 3, up: 2 }, 0)).toEqual([0, 0, 1 / 3, 1 / 2]);
    expect(versionBox({ across: 3, up: 2 }, 4)).toEqual([1 / 3, 1 / 2, 1 / 3, 1 / 2]);
  });
});
