/**
 * The ground as a square of evenly spaced points, each with a height. Lengths are in the castle's unit, the edge
 * of an octagon. Point (0, 0) is a corner; the middle of the map is at x = 0, y = 0, and y grows with the row.
 */
export interface Heightfield {
  /** Points along each side. */
  size: number;
  /** Distance between neighbouring points. */
  spacing: number;
  /** Row by row, `size` × `size`. */
  heights: Float32Array;
  /**
   * The height of the sea, which comes in over all ground lower than it that can be reached from the map's edge. All
   * water then runs to the sea. Without one, water runs away over the edge.
   */
  seaLevel?: number;
}

export const pointIndex = (field: Heightfield, column: number, row: number) => row * field.size + column;

/** Where a column or a row lies on the map: its x or its y. */
export const positionOf = (field: Heightfield, columnOrRow: number) =>
  (columnOrRow - (field.size - 1) / 2) * field.spacing;

/** The value at a place between the points of any map laid out as the heightfield is. */
export function valueAt({ size, spacing }: Heightfield, values: Float32Array, x: number, y: number): number {
  const limit = size - 1.001;
  const u = Math.min(limit, Math.max(0, x / spacing + (size - 1) / 2));
  const v = Math.min(limit, Math.max(0, y / spacing + (size - 1) / 2));
  const column = Math.floor(u);
  const row = Math.floor(v);
  const i = row * size + column;
  const [s, t] = [u - column, v - row];
  return (values[i] * (1 - s) + values[i + 1] * s) * (1 - t) + (values[i + size] * (1 - s) + values[i + size + 1] * s) * t;
}

export const heightAt = (field: Heightfield, x: number, y: number) => valueAt(field, field.heights, x, y);

/** Rise over run at every point, by central differences. */
export function slopes({ size, spacing, heights }: Heightfield): Float32Array {
  const result = new Float32Array(size * size);
  for (let row = 0; row < size; row++) {
    const up = row > 0 ? size : 0;
    const down = row < size - 1 ? size : 0;
    for (let column = 0; column < size; column++) {
      const i = row * size + column;
      const dx = heights[column < size - 1 ? i + 1 : i] - heights[column > 0 ? i - 1 : i];
      const dy = heights[i + down] - heights[i - up];
      result[i] = Math.sqrt(dx * dx + dy * dy) / (2 * spacing);
    }
  }
  return result;
}
