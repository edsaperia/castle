// What the map's drawings are made of, in its own pen: shapes that hide what is behind them, as paper does, with a thin wash
// on their roofs and a shadow down their right sides, for the light on such maps is always from the left. Everything is SVG as
// text, about a place of its own, with y downwards. The classes are map.css's.
import { filled, pen, smooth, sweep, type Place } from './pen';

export const path = (d: string, kind: string, more = '') => `<path class="${kind}" d="${d}"${more}/>`;
/** Places from a run of numbers: x, y, x, y. */
export const places = (...at: readonly number[]): Place[] => Array.from({ length: at.length / 2 }, (_, i): Place => [at[i * 2], at[i * 2 + 1]]);

/** Straight strokes through places, as a drawing's own lines, and the finer ones of the land. */
export const line = (...at: readonly number[]) => path(pen(places(...at)), 'ink');
export const faint = (...at: readonly number[]) => path(pen(places(...at), 1.5), 'ink is-fine');
/** Smooth ones. */
export const bend = (...at: readonly number[]) => path(sweep(places(...at)), 'ink');
export const faintBend = (...at: readonly number[]) => path(sweep(places(...at), 1.5), 'ink is-fine');
/** Hatching: strokes that lean, side by side, from each place, so long. */
export const hatch = (long: number, lean: number, ...at: readonly number[]) => path(places(...at).map(([x, y]) => pen([[x, y], [x + lean, y + long]], 1.2)).join(''), 'ink is-fine');
/** A thin wash with no line round it. */
export const wash = (kind: string, ...at: readonly number[]) => path(filled(places(...at)), kind);

/** A part that hides what is behind it: its outline filled, and its lines over that. */
export const solid = (outline: readonly Place[], lines: string, kind = 'paper') => path(filled(outline), kind) + path(lines, 'ink');
/** One whose outline is all drawn, and one that is a roof. */
export const shape = (...at: readonly number[]) => { const all = places(...at); return solid(all, pen([...all, all[0]])); };
export const roof = (...at: readonly number[]) => { const all = places(...at); return solid(all, '', 'paper') + solid(all, pen([...all, all[0]]), 'roof'); };
/** One of smooth lines, that begins and ends in one place. */
const round = (kind: string) => (...at: readonly number[]) => { const all = places(...at, at[0], at[1]); return path(filled(smooth(all, 5)), 'paper') + solid(smooth(all, 5), sweep(all, 2, 5), kind); };
export const blob = round('paper');
export const dome = round('roof');
const circle = (x: number, y: number, r: number, ry: number) => Array.from({ length: 13 }, (_, i): Place => [x + r * Math.cos(i * Math.PI / 6 + 0.6), y + ry * Math.sin(i * Math.PI / 6 + 0.6)]);
export const ring = (x: number, y: number, r: number, kind = 'ink', ry = r) => (kind === 'ink' ? path(sweep(circle(x, y, r, ry), 1.8, 4), 'ink') : path(filled(smooth(circle(x, y, r, ry), 5)), kind));

/** A lit window. */
export const lit = (x: number, y: number, wide = 6, high = 7) => `<rect class="window" x="${x - wide / 2}" y="${y - high / 2}" width="${wide}" height="${high}"/>`;
export const litRound = (x: number, y: number, r: number) => `<circle class="window" cx="${x}" cy="${y}" r="${r}"/>`;

/** The shadow down the right side of something upright. */
export const shade = (right: number, foot: number, wide: number, high: number) => wash('shade', right - wide, foot, right - wide, foot - high, right, foot - high, right, foot);

/** A tower with straight sides and a pointed roof with eaves, standing on `y`: how far its eaves reach, and how high its roof is. */
export function tower(x: number, y: number, wide: number, high: number, tall = wide * 1.25, eaves = 3): string {
  const [l, r, top] = [x - wide / 2, x + wide / 2, y - high];
  return solid(places(l, y, l, top, r, top, r, y), pen(places(l, y, l, top)) + pen(places(r, top, r, y), 2.6)) + shade(r, y, wide * 0.36, high)
    + roof(l - eaves, top, x, top - tall, r + eaves, top) + wash('shade', x + wide * 0.1, top, x, top - tall, r + eaves, top);
}
/** One with battlements that stand out a little. */
export function keep(x: number, y: number, wide: number, high: number, teeth = 3): string {
  const [l, r, top] = [x - wide / 2, x + wide / 2, y - high];
  const [from, each] = [l - 2, (wide + 4) / (teeth * 2 - 1)];
  const crown = Array.from({ length: teeth * 2 - 1 }, (_, i) => { const own = top - (i % 2 ? 0 : 5); return [from + each * i, own, from + each * (i + 1), own]; }).flat();
  const all = places(l, y, l, top + 5, from, top + 5, ...crown, r + 2, top + 5, r, top + 5, r, y);
  return solid(all, pen(all)) + shade(r, y, wide * 0.34, high - 5);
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
  // A few of its stones.
  const stones = Array.from({ length: Math.round((to - from) / 13) }, (_, i): string => { const x = from + 6 + i * 13; const at = y - 5 - ((i * 7) % 11); return pen([[x, at], [x + 5, at]], 1.1); }).join('');
  return solid([[from, y], ...crown, [to, y]], pen([[from, y], [to, y]], 2.6) + pen(crown) + pen([[from, y], crown[0]]) + pen([[to, y], crown[crown.length - 1]])) + path(stones, 'ink is-fine');
}
/** An arched gate in the middle of a foot at 0,0, or elsewhere: dark within. */
export const gate = (x = 0, y = 0, half = 7, high = 20) => {
  const arch = smooth(places(x - half, y - high * 0.6, x - half * 0.6, y - high * 0.9, x, y - high, x + half * 0.6, y - high * 0.9, x + half, y - high * 0.6), 4);
  return solid([[x - half, y], ...arch, [x + half, y]], pen([[x - half, y], arch[0]]) + sweep(arch) + pen([arch[arch.length - 1], [x + half, y]]), 'dark');
};
/** Slits, each a short stroke. */
export const slits = (...at: readonly number[]) => path(places(...at).map(([x, y]) => pen(places(x, y, x, y + 8), 2.6)).join(''), 'ink');
/** Smoke, up from a place. */
export const smoke = (x: number, y: number, k = 1) => faintBend(x, y, x + 5 * k, y - 7 * k, x - 1 * k, y - 13 * k, x + 5 * k, y - 21 * k);
/** Little waves, each at a place. */
export const waves = (...at: readonly number[]) => path(places(...at).map(([x, y]) => sweep(places(x - 9, y, x - 4, y - 3, x, y, x + 5, y - 3, x + 9, y), 1.3, 4)).join(''), 'ink is-water');
/** A small copy of a drawing somewhere. */
export const at = (x: number, y: number, drawn: string, size = 1) => `<g transform="translate(${x} ${y})${size === 1 ? '' : ` scale(${size})`}">${drawn}</g>`;
