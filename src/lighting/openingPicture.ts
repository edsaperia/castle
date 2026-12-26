import type { Colour } from '../sky/colour';

/**
 * The light through a plain opening, for one with no glass picture of its own: one colour inside the outline and black
 * outside. The picture fills the outline's bounding box; row 0 is its bottom row.
 */
export function openingPicture(outline: readonly { x: number; y: number }[], colour: Colour, width = 64): { width: number; height: number; pixels: Uint8ClampedArray } {
  const [xs, ys] = [outline.map((p) => p.x), outline.map((p) => p.y)];
  const [left, bottom] = [Math.min(...xs), Math.min(...ys)];
  const [wide, high] = [Math.max(...xs) - left, Math.max(...ys) - bottom];
  const height = Math.max(1, Math.round((width * high) / wide));
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const [x, y] = [left + (((i % width) + 0.5) / width) * wide, bottom + ((Math.floor(i / width) + 0.5) / height) * high];
    // Inside if a line to the right crosses the outline an odd number of times.
    const inside = outline.reduce((is, a, k) => {
      const b = outline[(k + 1) % outline.length];
      return a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x) ? !is : is;
    }, false);
    pixels.set(inside ? [colour >> 16, (colour >> 8) & 255, colour & 255, 255] : [0, 0, 0, 255], i * 4);
  }
  return { width, height, pixels };
}
