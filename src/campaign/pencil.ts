// Lines as a pencil draws them, for the map: a small wobble, ends that run a little over, some strokes gone over twice. It
// all comes from where a line is, so that the map is the same at every visit.
export type Place = readonly [x: number, y: number];

const [STRAYS, OVER, PIECE] = [1.5, 3, 26];

/** From 0 to 1, by a place and a number. */
export function chance([x, y]: Place, n: number): number {
  const s = Math.sin(Math.round(x * 4) * 12.9898 + Math.round(y * 4) * 78.233 + n * 37.719) * 43758.5453;
  return s - Math.floor(s);
}
const round = (x: number) => Math.round(x * 10) / 10;

function stroke(a: Place, b: Place, n: number): string {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (long < 0.5) return '';
  const [dx, dy] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const over = Math.min(OVER, long * 0.08);
  const [from, to] = [-over * chance(a, n + 1), long + over * chance(b, n + 2)];
  const count = Math.max(1, Math.round(long / PIECE));
  const bow = (chance([a[0] + b[0], a[1] + b[1]], n + 3) - 0.5) * 2 * STRAYS;
  const places = Array.from({ length: count + 1 }, (_, i): Place => {
    const k = i / count;
    const along = from + (to - from) * k;
    const off = bow * Math.sin(Math.PI * k) + (chance([a[0] + dx * along, a[1] + dy * along], n + 4) - 0.5) * STRAYS;
    return [round(a[0] + dx * along - dy * off), round(a[1] + dy * along + dx * off)];
  });
  return places.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');
}

/** A line through places, as the `d` of a path; `twice` goes over it again, a little beside. */
export function pencil(line: readonly Place[], twice = false): string {
  const once = (n: number) => line.slice(1).map((to, i) => stroke(line[i], to, n + i)).join('');
  return once(0) + (twice ? once(50) : '');
}

/** A smooth way through places, for the road, the water and the hills. */
export function curve(line: readonly Place[]): string {
  const at = (i: number) => line[Math.min(line.length - 1, Math.max(0, i))];
  return line.slice(1).reduce((d, to, i) => {
    const [before, from, after] = [at(i - 1), at(i), at(i + 2)];
    const [ax, ay] = [from[0] + (to[0] - before[0]) / 6, from[1] + (to[1] - before[1]) / 6];
    const [bx, by] = [to[0] - (after[0] - from[0]) / 6, to[1] - (after[1] - from[1]) / 6];
    return `${d}C${round(ax)} ${round(ay)} ${round(bx)} ${round(by)} ${round(to[0])} ${round(to[1])}`;
  }, `M${round(line[0][0])} ${round(line[0][1])}`);
}
