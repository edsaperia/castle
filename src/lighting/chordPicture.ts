/** A picture as plain pixels: red, green, blue and alpha in sRGB, row 0 at the bottom. */
export interface Pixels { width: number; height: number; data: ArrayLike<number> }

export const CHORD_ANGLES = 64;
export const CHORD_OFFSETS = 128;
/** The furthest a line across a square of side 1 can be from its middle. */
export const FURTHEST = Math.SQRT1_2;

const toLight = Float32Array.from({ length: 256 }, (_, value) => {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});
const toPixel = (light: number) => 255 * (light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055);

/**
 * The average colour along every straight line across a picture, for a light shaft seen from the side: each line of
 * sight crosses the light of one such line of the window's glass.
 *
 * The picture is taken as a square of side 1. Row `a` holds the lines at `a / CHORD_ANGLES` of half a turn, anticlockwise
 * from level, the last row being the first turned right round. Along a row, lines go from `-FURTHEST` to `FURTHEST` from
 * the middle, on the side a quarter turn anticlockwise of the line's own direction.
 */
export function chordPicture({ width, height, data }: Pixels): { width: number; height: number; data: Uint8Array } {
  const result = new Uint8Array(CHORD_OFFSETS * (CHORD_ANGLES + 1) * 4);
  const steps = 48;
  for (let a = 0; a <= CHORD_ANGLES; a++) {
    const angle = (a / CHORD_ANGLES) * Math.PI;
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    for (let k = 0; k < CHORD_OFFSETS; k++) {
      const offset = (((k + 0.5) / CHORD_OFFSETS) * 2 - 1) * FURTHEST;
      // The line's nearest point to the middle, and how far each way from there it stays on the picture.
      const [x, y] = [0.5 - dy * offset, 0.5 + dx * offset];
      let [from, to] = [-1, 1];
      for (const [at, way] of [[x, dx], [y, dy]]) {
        if (Math.abs(way) < 1e-9) {
          if (at < 0 || at > 1) to = from;
          continue;
        }
        const [one, other] = [-at / way, (1 - at) / way];
        from = Math.max(from, Math.min(one, other));
        to = Math.min(to, Math.max(one, other));
      }
      const i = (a * CHORD_OFFSETS + k) * 4;
      result[i + 3] = 255;
      if (to <= from) continue;
      const sum = [0, 0, 0];
      for (let s = 0; s < steps; s++) {
        const t = from + ((s + 0.5) / steps) * (to - from);
        const column = Math.min(width - 1, Math.max(0, Math.floor((x + dx * t) * width)));
        const row = Math.min(height - 1, Math.max(0, Math.floor((y + dy * t) * height)));
        for (let c = 0; c < 3; c++) sum[c] += toLight[data[(row * width + column) * 4 + c]];
      }
      for (let c = 0; c < 3; c++) result[i + c] = Math.round(toPixel(sum[c] / steps));
    }
  }
  return { width: CHORD_OFFSETS, height: CHORD_ANGLES + 1, data: result };
}
