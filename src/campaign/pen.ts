// Lines as an old pen draws them, for the map: thick as it is pulled down, thin as it goes across, never quite straight, and
// running out at the ends. Each is an outline to be filled, as the `d` of a path. It all comes from where a line is, so
// that the map is the same at every visit.
export type Place = readonly [x: number, y: number];

/** From 0 to 1, by a place and a number. */
export function chance([x, y]: Place, n: number): number {
  const s = Math.sin(Math.round(x * 4) * 12.9898 + Math.round(y * 4) * 78.233 + n * 37.719) * 43758.5453;
  return s - Math.floor(s);
}
const round = (x: number) => Math.round(x * 10) / 10;
const NIB = 0.5;

/** The outline of a stroke along places that are near together. */
function stroke(line: readonly Place[], wide: number): string {
  if (line.length < 2) return '';
  const last = line.length - 1;
  const sides: [string[], string[]] = [[], []];
  line.forEach(([x, y], i) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(last, i + 1)]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const long = Math.hypot(dx, dy) || 1;
    const end = Math.min(i, last - i) === 0 ? 0.45 : 1;
    const half = (wide / 2) * end * (0.62 + 0.62 * Math.abs(Math.sin(Math.atan2(dy, dx) - NIB))) * (0.86 + 0.3 * chance([x, y], 9));
    sides[0].push(`${round(x - (dy / long) * half)} ${round(y + (dx / long) * half)}`);
    sides[1].push(`${round(x + (dy / long) * half)} ${round(y - (dx / long) * half)}`);
  });
  return `M${sides[0].join('L')}L${sides[1].reverse().join('L')}Z`;
}

/** Straight strokes through places, each with a small bow and a wobble. */
export function pen(line: readonly Place[], wide = 2): string {
  return line.slice(1).map((to, n) => {
    const from = line[n];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (long < 0.5) return '';
    const [dx, dy] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long];
    const over = Math.min(1.6, long * 0.06);
    const count = Math.max(2, Math.round(long / 15));
    const bow = (chance([from[0] + to[0], from[1] + to[1]], n + 3) - 0.5) * Math.min(3, long * 0.06);
    return stroke(Array.from({ length: count + 1 }, (_, i): Place => {
      const k = i / count;
      const along = -over + (long + 2 * over) * k;
      const off = bow * Math.sin(Math.PI * k) + (chance([from[0] + dx * along, from[1] + dy * along], n + 4) - 0.5) * 0.9;
      return [from[0] + dx * along - dy * off, from[1] + dy * along + dx * off];
    }), wide);
  }).join('');
}

/** Places near together on a smooth way through others. */
export function smooth(line: readonly Place[], step = 7): Place[] {
  const at = (i: number) => line[Math.min(line.length - 1, Math.max(0, i))];
  return [line[0], ...line.slice(1).flatMap((to, i) => {
    const [before, from, after] = [at(i - 1), at(i), at(i + 2)];
    const count = Math.max(2, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / step));
    return Array.from({ length: count }, (_, n): Place => {
      const t = (n + 1) / count;
      const [a, b, c, d] = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3];
      const on = (k: 0 | 1) => a * from[k] + b * (from[k] + (to[k] - before[k]) / 6) + c * (to[k] - (after[k] - from[k]) / 6) + d * to[k];
      return [on(0), on(1)];
    });
  })];
}
/** One smooth stroke through places. */
export const sweep = (line: readonly Place[], wide = 2, step = 7): string => stroke(smooth(line, step), wide);

/** A smooth way through places as a line to be drawn along, not an outline: for the road. */
export function curve(line: readonly Place[]): string {
  const at = (i: number) => line[Math.min(line.length - 1, Math.max(0, i))];
  return line.slice(1).reduce((d, to, i) => {
    const [before, from, after] = [at(i - 1), at(i), at(i + 2)];
    const [ax, ay] = [from[0] + (to[0] - before[0]) / 6, from[1] + (to[1] - before[1]) / 6];
    const [bx, by] = [to[0] - (after[0] - from[0]) / 6, to[1] - (after[1] - from[1]) / 6];
    return `${d}C${round(ax)} ${round(ay)} ${round(bx)} ${round(by)} ${round(to[0])} ${round(to[1])}`;
  }, `M${round(line[0][0])} ${round(line[0][1])}`);
}
/** An outline to be filled. */
export const filled = (line: readonly Place[]): string => `M${line.map(([x, y]) => `${round(x)} ${round(y)}`).join('L')}Z`;
