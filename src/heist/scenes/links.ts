// What is drawn on the plan of what one of the crew has made so for another, and of who is behind bars: a door standing
// open, a room gone dark, a rope over the wall, the bars of a cell, a ring round a friend. All of it by hand, and the same in
// every picture. Where things are is on the blueprint's sheet; the pen is a canvas's, in the page's pixels.
import type { Line } from '../../castle/blueprint';
import { partOf, type OnSheet } from './progress';
import type { OnPicture } from './table';

type At = (place: OnSheet, high?: number) => { readonly at: OnPicture; readonly unit: number } | undefined;

/** Grid units: a door's leaf, how far round its middle a room is shaded, how far out over the wall a rope goes, and how far it then lies along it. */
const [LEAF, SHADED, OUT, ALONG] = [1.3, 2.3, 3, 8];
/** And no smaller than this in the page's pixels, for with the whole sheet in sight a door is a dot. */
const [LEAST_LEAF, LEAST_SHADED] = [21, 19];
/** A rope goes this far out at the least. */
const NEAREST = 0.8;
const noLess = (own: number, least: number, unit = 1) => Math.max(own, least / unit);
const HEMP = ['#1a1208', '#b98d52', '#e8c88f'] as const;
const SHADE = '#081427';

function path(pen: CanvasRenderingContext2D, at: At, line: readonly OnSheet[]) {
  pen.beginPath();
  line.forEach((place, i) => { const to = at(place)?.at; if (to) pen[i ? 'lineTo' : 'moveTo'](to[0], to[1]); });
}

/** Which way the wall runs that a door is in: along the nearest line there is. */
export function alongWall([u, v]: OnSheet, walls: readonly Line[]): OnSheet {
  let [nearest, along]: [number, OnSheet] = [Infinity, [1, 0]];
  for (const [[au, av], [bu, bv]] of walls) {
    const [du, dv] = [bu - au, bv - av];
    const long = Math.hypot(du, dv);
    if (long < 1e-6) continue;
    const k = Math.min(1, Math.max(0, ((u - au) * du + (v - av) * dv) / (long * long)));
    const far = Math.hypot(au + du * k - u, av + dv * k - v);
    if (far < nearest) [nearest, along] = [far, [du / long, dv / long]];
  }
  return along;
}

/** A door as an architect draws one that is open: its leaf, and the way it has swung. */
export function drawDoor(pen: CanvasRenderingContext2D, at: At, place: OnSheet, walls: readonly Line[], ink: string, thick: number, share: number) {
  if (share <= 0) return;
  const [du, dv] = alongWall(place, walls);
  const leaf = noLess(LEAF, LEAST_LEAF, at(place)?.unit);
  const hinge: OnSheet = [place[0] - (du * leaf) / 2, place[1] - (dv * leaf) / 2];
  const swung = (k: number): OnSheet => { const a = (k * Math.PI) / 2; return [hinge[0] + leaf * (du * Math.cos(a) - dv * Math.sin(a)), hinge[1] + leaf * (dv * Math.cos(a) + du * Math.sin(a))]; };
  const arc = Array.from({ length: 13 }, (_, i) => swung((i / 12) * share));
  for (const [colour, wide] of [['#142a4a', 2.6], [ink, 1.5]] as const) {
    [pen.strokeStyle, pen.globalAlpha] = [colour, 0.95];
    pen.lineWidth = thick * wide * 0.7;
    path(pen, at, arc);
    pen.stroke();
    pen.lineWidth = thick * wide * 1.3;
    path(pen, at, [hinge, swung(share)]);
    pen.stroke();
  }
}

/** The strokes that shade a room, side by side aslant, each a little longer or shorter than the last. */
export const shading = ([u, v]: OnSheet, radius = SHADED): OnSheet[][] => Array.from({ length: 13 }, (_, i) => {
  const across = ((i - 6) / 6.5) * radius;
  const half = Math.sqrt(radius * radius - across * across) * (1 + 0.14 * Math.sin(i * 2.7));
  const [side, along] = [Math.SQRT1_2 * across, Math.SQRT1_2 * half];
  return [[u + side - along, v - side - along], [u + side + along, v - side + along]];
});
export function drawDark(pen: CanvasRenderingContext2D, at: At, place: OnSheet, share: number) {
  const unit = at(place)?.unit ?? 1;
  const radius = noLess(SHADED, LEAST_SHADED, unit);
  const all = shading(place, radius);
  // To and fro, as a hand shades.
  all.forEach((line, i) => {
    const part = Math.min(1, share * all.length - i);
    if (part <= 0) return;
    path(pen, at, partOf(i % 2 ? [line[1], line[0]] : line, part));
    [pen.strokeStyle, pen.lineWidth, pen.globalAlpha] = [SHADE, unit * radius * 0.13, 0.7];
    pen.stroke();
  });
}

/** A rope from a window: out over the wall, away from the castle's middle, and then along the outside of it to the viewer's side, where it is seen; lying as string does. */
export function ropeFrom([u, v]: OnSheet, [mu, mv]: OnSheet, leftmost = -Infinity): OnSheet[] {
  const far = Math.hypot(u - mu, v - mv) || 1;
  const [du, dv] = far > 1e-6 ? [(u - mu) / far, (v - mv) / far] : [0, -1];
  const side = du > 0 ? -1 : 1;
  // Not so far out as to lie over what is beside the castle on the sheet.
  const most = du < 0 ? Math.min(OUT, Math.max(NEAREST, (u - leftmost) / -du)) : OUT;
  return Array.from({ length: 33 }, (_, i) => {
    const k = i / 32;
    const out = most * Math.min(1, 1 - (1 - Math.min(1, k * 2)) ** 2) + 0.5 * (most / OUT) * Math.sin(k * 9) * k;
    const along = ALONG * k * k * side;
    return [u + du * out - dv * along, v + dv * out + du * along];
  });
}
export function drawRope(pen: CanvasRenderingContext2D, at: At, line: readonly OnSheet[], share: number) {
  if (share <= 0) return;
  const thick = Math.max(3, (at(line[0])?.unit ?? 1) * 0.36);
  path(pen, at, partOf(line, share));
  pen.globalAlpha = 1;
  [pen.strokeStyle, pen.lineWidth] = [HEMP[0], thick * 1.5];
  pen.stroke();
  [pen.strokeStyle, pen.lineWidth] = [HEMP[1], thick];
  pen.stroke();
  // Its twist.
  pen.setLineDash([thick * 0.7, thick * 0.9]);
  pen.lineCap = 'butt';
  [pen.strokeStyle, pen.lineWidth] = [HEMP[2], thick * 0.62];
  pen.stroke();
  pen.setLineDash([]);
  pen.lineCap = 'round';
}

/** Words on the picture, in its pixels: from where to where, how high up their middle is, and how large. */
export interface Label { readonly left: number; readonly right: number; readonly y: number; readonly size: number }
/** A label moved up, no further than it must be, so that it is over none of the others. */
export function clearOf(label: Label, others: readonly Label[]): Label {
  // From the lowest up, so that clearing one does not put it over the next.
  return [...others].sort((a, b) => b.y - a.y).reduce((own, { left, right, y, size }) => {
    const apart = ((own.size + size) / 2) * 1.15;
    return own.left < right && own.right > left && Math.abs(own.y - y) < apart ? { ...own, y: y - apart } : own;
  }, label);
}

/** What a pawn hides of the sheet behind it, in metres of the table: so far to each side of its foot, before it and beyond it. */
const HIDES = { aside: 0.045, before: 0.02, beyond: 0.105 } as const;
/** Whether a pawn stands over a place, `scale` metres of the table to a grid unit. */
export const isHidden = ([u, v]: OnSheet, [pu, pv]: OnSheet, scale: number) => Math.abs(u - pu) * scale < HIDES.aside && (v - pv) * scale > -HIDES.before && (v - pv) * scale < HIDES.beyond;

/** A ring round somebody, by hand: it goes a little more than all the way. */
export function drawRing(pen: CanvasRenderingContext2D, at: At, [u, v]: OnSheet, radius: number, ink: string, thick: number, share: number) {
  if (share <= 0) return;
  path(pen, at, Array.from({ length: Math.max(2, Math.round(34 * share)) }, (_, k) => { const a = -1.2 + (k / 30) * 2 * Math.PI; const r = radius * (1 + 0.004 * k); return [u + r * Math.cos(a), v + r * Math.sin(a)]; }));
  [pen.strokeStyle, pen.lineWidth, pen.globalAlpha] = [ink, thick, 0.95];
  pen.stroke();
}

/** Bars before whoever is in a cell, one after another, in the page's pixels: `size` is how high they stand. */
export function drawBars(pen: CanvasRenderingContext2D, [x, y]: OnPicture, size: number, share: number) {
  const bars = 4;
  for (const [colour, wide] of [['#0c1a30', 0.07], ['#dbe9f5', 0.034]] as const) {
    [pen.strokeStyle, pen.lineWidth, pen.globalAlpha] = [colour, size * wide, 1];
    for (let i = 0; i < bars + 2; i++) {
      const part = Math.min(1, share * (bars + 2) - i);
      if (part <= 0) break;
      const [left, top, foot] = [x - size * 0.4, y - size * 0.92, y + size * 0.16];
      pen.beginPath();
      if (i < bars) {
        const own = left + (size * 0.8 * i) / (bars - 1);
        pen.moveTo(own, top + size * 0.02 * Math.sin(i * 3)); pen.lineTo(own, top + (foot - top) * part);
      } else {
        const own = i === bars ? top + size * 0.1 : foot - size * 0.1;
        pen.moveTo(left - size * 0.05, own); pen.lineTo(left - size * 0.05 + size * 0.9 * part, own);
      }
      pen.stroke();
    }
  }
}
