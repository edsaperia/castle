// Lines as a pencil draws them by hand (Ed, 2026-12-27: "more pencil-sketch like, as if drawn by hand"): a little wobble,
// strokes that overrun at the corners, and more or less pressure along the way. It all comes from where the line is, so that
// the same line is the same in every picture and does not shimmer. Plain numbers, on the blueprint's sheet.
import type { OnSheet } from '../telling/strokes';

/** A piece of a stroke with one pressure: 0 light, 1, or 2 firm. */
export interface Piece { readonly points: readonly OnSheet[]; readonly press: 0 | 1 | 2 }

/** How far a line strays, how far it runs over at a corner, and how long a piece with one pressure is, in grid units. */
const [STRAYS, OVER, PIECE] = [0.055, 0.2, 0.75];

/** From 0 to 1, by a place and a number. */
function chance(u: number, v: number, n: number): number {
  const s = Math.sin(Math.round(u * 50) * 12.9898 + Math.round(v * 50) * 78.233 + n * 37.719) * 43758.5453;
  return s - Math.floor(s);
}
const key = ([u, v]: OnSheet) => `${Math.round(u * 100)} ${Math.round(v * 100)}`;
const direction = ([a, b]: readonly [OnSheet, OnSheet]) => { const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / long, (b[1] - a[1]) / long] as const; };

/** Pieces of wall that go straight on from one to the next, as one stroke each: nobody draws a wall a stone at a time. */
export function joined(lines: readonly (readonly OnSheet[])[]): [OnSheet, OnSheet][] {
  const left = new Set(lines.filter((line) => line.length === 2).map(([a, b]): [OnSheet, OnSheet] => [a, b]));
  const at = new Map<string, [OnSheet, OnSheet][]>();
  for (const line of left) for (const end of line) at.set(key(end), [...(at.get(key(end)) ?? []), line]);
  const runs: [OnSheet, OnSheet][] = [];
  for (const line of left) {
    left.delete(line);
    const [du, dv] = direction(line);
    const ends: [OnSheet, OnSheet] = [line[0], line[1]];
    for (const side of [0, 1] as const) {
      for (;;) {
        const next = at.get(key(ends[side]))?.find((one) => left.has(one) && Math.abs(direction(one)[0] * dv - direction(one)[1] * du) < 0.02);
        if (!next) break;
        left.delete(next);
        ends[side] = key(next[0]) === key(ends[side]) ? next[1] : next[0];
      }
    }
    runs.push(ends);
  }
  return runs;
}

/** One straight stroke by hand; `n` tells apart strokes over the same place. */
export function pencilled([a, b]: readonly [OnSheet, OnSheet], n = 0, over = OVER): Piece[] {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (long < 1e-6) return [];
  const [du, dv] = direction([a, b]);
  const [from, to] = [-over * chance(a[0], a[1], n + 1), long + over * chance(b[0], b[1], n + 2)];
  const count = Math.max(1, Math.round((to - from) / PIECE));
  // A slow bow over the whole stroke, and a tremble at each place along it.
  const bow = (chance(a[0] + b[0], a[1] + b[1], n + 3) - 0.5) * 2 * STRAYS;
  const place = (i: number): OnSheet => {
    const k = i / (count * 2);
    const along = from + (to - from) * k;
    const off = bow * Math.sin(Math.PI * k) + (chance(a[0] + du * along, a[1] + dv * along, n + 4) - 0.5) * STRAYS * 1.2;
    return [a[0] + du * along - dv * off, a[1] + dv * along + du * off];
  };
  return Array.from({ length: count }, (_, i) => ({
    points: [place(i * 2), place(i * 2 + 1), place(i * 2 + 2)],
    press: (count > 1 && (i === 0 || i === count - 1) ? 0 : chance(a[0] + i, b[1] - i, n + 5) < 0.3 ? 0 : chance(b[0] - i, a[1] + i, n + 6) < 0.55 ? 1 : 2) as Piece['press'],
  }));
}

/** Walls by hand: each stroke gone over a second time in places. */
export const sketched = (lines: readonly (readonly OnSheet[])[]): Piece[] =>
  joined(lines).flatMap((run) => [...pencilled(run), ...(chance(run[0][0], run[1][1], 9) < 0.45 ? pencilled(run, 20, OVER * 1.5).map((piece) => ({ ...piece, press: 0 as const })) : [])]);

/** A way by hand: one line that goes round its corners, a little unsteady. */
export function wandering(whole: readonly OnSheet[]): OnSheet[] {
  // A place told twice is one place, or the last of it would not be its end.
  const line = whole.filter(([u, v], i) => i === 0 || Math.hypot(u - whole[i - 1][0], v - whole[i - 1][1]) > 1e-6);
  const points: OnSheet[] = [];
  line.forEach((to, i) => {
    if (i === 0) return void points.push(to);
    const from = line[i - 1];
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const [du, dv] = direction([from, to]);
    const steps = Math.max(1, Math.round(long / 0.6));
    for (let k = 1; k <= steps; k++) {
      const along = (long * k) / steps;
      const [u, v] = [from[0] + du * along, from[1] + dv * along];
      const off = k === steps && i === line.length - 1 ? 0 : (chance(u, v, 7) - 0.5) * STRAYS * 3.2;
      points.push([u - dv * off, v + du * off]);
    }
  });
  return points;
}

/** The wheel of a stair by hand: a ring that does not quite meet itself, and its spokes. */
export function wheel([u, v]: OnSheet, radius: number): Piece[] {
  const round = (turn: number, n: number): OnSheet => {
    const far = radius * (1 + (chance(u + n, v - n, 11) - 0.5) * 0.16);
    return [u + Math.cos(turn) * far, v + Math.sin(turn) * far];
  };
  const begins = chance(u, v, 12) * 6;
  const ring = Array.from({ length: 9 }, (_, i): Piece => ({
    points: [0, 1, 2].map((k) => round(begins + ((i * 2 + k) * Math.PI) / 8.4, i * 2 + k)), press: (chance(u + i, v, 13) < 0.4 ? 0 : 1),
  }));
  return [...ring, ...[0, 1, 2, 3].flatMap((k) => {
    const [du, dv] = [Math.cos((k * Math.PI) / 4) * radius, Math.sin((k * Math.PI) / 4) * radius];
    return pencilled([[u - du, v - dv], [u + du, v + dv]], k, 0).map((piece) => ({ ...piece, press: 0 as const }));
  })];
}

/** A way in coloured pencil, the same as it wanders, and gone over once more a little beside it. */
export const goneOver = (line: readonly OnSheet[]): OnSheet[] => line.map(([u, v], k): OnSheet => [u + 0.07 * Math.sin(k * 2.3), v + 0.07 * Math.cos(k * 1.7)]);

/** How strong a line is, by how hard the pencil is pressed; and how thick, of its usual. */
export const PRESSED = [0.58, 0.76, 0.95] as const;
export const thickAt = (press: number): number => 0.85 + 0.12 * press;
