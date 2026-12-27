// What the map's drawings are made of, in its own pencil: shapes that hide what is behind them, as paper does, towers, walls
// and windows. Everything is SVG as text, about a place of its own, with y downwards. The classes are map.css's.
import { curve, pencil, type Place } from './pencil';

export const path = (d: string, kind: string, more = '') => `<path class="${kind}" d="${d}"${more}/>`;
export const closed = (line: readonly Place[]) => `${line.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')}Z`;

/** Places from a run of numbers: x, y, x, y. */
export const places = (...at: readonly number[]): Place[] => Array.from({ length: at.length / 2 }, (_, i): Place => [at[i * 2], at[i * 2 + 1]]);
/** The same, the other way round about an upright line. */
export const mirrored = (at: readonly number[], about = 0): number[] => at.map((n, i) => (i % 2 ? n : 2 * about - n));

/** Straight strokes through places, as a drawing's own lines, and the fainter ones of the land. */
export const line = (...at: readonly number[]) => path(pencil(places(...at)), 'castle-lines');
export const faint = (...at: readonly number[]) => path(pencil(places(...at)), 'land');
/** A smooth one. */
export const bend = (...at: readonly number[]) => path(curve(places(...at)), 'castle-lines');
export const faintBend = (...at: readonly number[]) => path(curve(places(...at)), 'land');

/** A part that hides what is behind it: its outline filled, and its lines over that. */
export const solid = (outline: readonly Place[], lines: string) => path(closed(outline), 'solid') + path(lines, 'castle-lines');
/** One whose outline is all drawn. */
export const shape = (...at: readonly number[]) => { const all = places(...at); return solid(all, pencil([...all, all[0]])); };
/** One of smooth lines, that begins and ends in one place. */
export const blob = (...at: readonly number[]) => { const d = curve(places(...at, at[0], at[1])); return path(d, 'solid') + path(d, 'castle-lines'); };
export const ring = (x: number, y: number, r: number, kind = 'castle-lines', ry = r) => path(`M${x - r} ${y}a${r} ${ry} 0 1 0 ${r * 2} 0a${r} ${ry} 0 1 0 ${-r * 2} 0Z`, kind);

/** A lit window. */
export const lit = (x: number, y: number, wide = 6, high = 7) => `<rect class="window" x="${x - wide / 2}" y="${y - high / 2}" width="${wide}" height="${high}"/>`;
export const litRound = (x: number, y: number, r: number) => `<circle class="window" cx="${x}" cy="${y}" r="${r}"/>`;

/** A tower with straight sides and a pointed roof with eaves, standing on `y`: how far its eaves reach, and how high its roof is. */
export function tower(x: number, y: number, wide: number, high: number, roof = wide * 1.25, eaves = 3): string {
  const [l, r, top] = [x - wide / 2, x + wide / 2, y - high];
  return solid(places(l, y, l, top, l - eaves, top, x, top - roof, r + eaves, top, r, top, r, y),
    pencil(places(l, y, l, top, r, top, r, y), wide > 13) + pencil(places(l - eaves, top, x, top - roof, r + eaves, top, l - eaves, top)));
}
/** One with battlements that stand out a little. */
export function keep(x: number, y: number, wide: number, high: number, teeth = 3): string {
  const [l, r, top] = [x - wide / 2, x + wide / 2, y - high];
  const [from, each] = [l - 2, (wide + 4) / (teeth * 2 - 1)];
  const crown = Array.from({ length: teeth * 2 - 1 }, (_, i) => { const own = top - (i % 2 ? 0 : 5); return [from + each * i, own, from + each * (i + 1), own]; }).flat();
  return solid(places(l, y, l, top + 5, from, top + 5, ...crown, r + 2, top + 5, r, top + 5, r, y), pencil(places(l, y, l, top + 5, from, top + 5, ...crown, r + 2, top + 5, r, top + 5, r, y)) + pencil(places(l, top + 5, r, top + 5)));
}
/** A wall with battlements along any line of tops, from its foot on `y`. */
export function wall(y: number, ...tops: readonly number[]): string {
  const line = places(...tops);
  const crown = line.slice(1).flatMap(([bx, by], i): Place[] => {
    const [ax, ay] = line[i];
    const count = Math.max(1, Math.round((bx - ax) / 8)) | 1;
    return Array.from({ length: count }, (_, k): Place[] => {
      const at = (share: number): Place => [ax + (bx - ax) * share, ay + (by - ay) * share - (k % 2 ? 0 : 5)];
      return [at(k / count), at((k + 1) / count)];
    }).flat();
  });
  const [from, to] = [line[0][0], line[line.length - 1][0]];
  return solid([[from, y], ...crown, [to, y]], pencil([[from, y], [to, y]]) + pencil(crown) + pencil([[from, y], crown[0]]) + pencil([[to, y], crown[crown.length - 1]]));
}
/** An arched gate in the middle of a foot at 0,0, or elsewhere. */
export const gate = (x = 0, y = 0, half = 7, high = 20) => solid(places(x - half, y, x - half, y - high * 0.6, x, y - high, x + half, y - high * 0.6, x + half, y),
  pencil(places(x - half, y, x - half, y - high * 0.6)) + curve(places(x - half, y - high * 0.6, x - half * 0.6, y - high * 0.9, x, y - high, x + half * 0.6, y - high * 0.9, x + half, y - high * 0.6)) + pencil(places(x + half, y - high * 0.6, x + half, y)));
/** Slits, each a short stroke. */
export const slits = (...at: readonly number[]) => path(places(...at).map(([x, y]) => pencil(places(x, y, x, y + 8))).join(''), 'castle-lines');
/** Smoke, up from a place. */
export const smoke = (x: number, y: number, k = 1) => faintBend(x, y, x + 5 * k, y - 7 * k, x - 1 * k, y - 13 * k, x + 5 * k, y - 21 * k);
/** Little waves, each at a place. */
export const waves = (...at: readonly number[]) => path(places(...at).map(([x, y]) => curve(places(x - 9, y, x - 4, y - 3, x, y, x + 5, y - 3, x + 9, y))).join(''), 'land');
/** A small copy of a drawing somewhere. */
export const at = (x: number, y: number, drawn: string, size = 1) => `<g transform="translate(${x} ${y})${size === 1 ? '' : ` scale(${size})`}">${drawn}</g>`;
