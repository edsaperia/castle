/** The average difference between each column of pixels and the next to its right, the last being the step from the right edge to the left. */
export function stepsAcross(pixels: Uint8ClampedArray, width: number, height: number, stride = width): number[] {
  return Array.from({ length: width }, (_, x) => {
    let sum = 0;
    for (let y = 0; y < height; y++) {
      for (let c = 0; c < 3; c++) sum += Math.abs(pixels[(y * stride + x) * 4 + c] - pixels[(y * stride + ((x + 1) % width)) * 4 + c]);
    }
    return sum / (height * 3);
  });
}

/** The same picture with rows and columns swapped, so that its bottom and top edges can be tested as left and right. */
export function turned(pixels: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  const result = new Uint8ClampedArray(pixels.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) for (let c = 0; c < 4; c++) result[(x * height + y) * 4 + c] = pixels[(y * width + x) * 4 + c];
  }
  return result;
}

/**
 * How big the step over the seam is beside the biggest of the four steps on each side of it. Where a picture
 * carries on over its edge the seam is a step like its neighbours; where it does not, the step stands out.
 * The eleven materials measured at most 1.44 over seeds 1 to 6, and those of seed 1 cut short at least 2.26,
 * so the line is drawn at 1.5, and the deliberately cut ones must pass 2.
 */
export const seam = (steps: readonly number[]) => steps[steps.length - 1] / Math.max(...steps.slice(-5, -1), ...steps.slice(0, 4));
