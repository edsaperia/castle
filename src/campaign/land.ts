// The land that the campaign's castles stand in, as the maps in the front of old books have it: mountains in rows, woods of
// small trees, a coast, a river, and names along all of it. All of it is drawn from the first (#161). Each thing belongs to the
// castle nearest to it: till the road has reached that castle it is in plain ink, and what has a name does not say it.
import { chance, curve, filled, pen, smooth, sweep, type Place } from './pen';
import { at, bend, blob, faint, faintBend, line, path, places, ring, shape, wash } from './shapes';

/** How the land is told of the castles: the last that is known, whose land a place is in, and where nothing may stand. */
export interface Lie {
  readonly known: number;
  whose(place: Place): number;
  isClear(place: Place, room: number): boolean;
  /** While the crew are on their way to the last one: how much of the road, from 0 to 1, is behind them as the colour reaches a place of its land. */
  reachedAt?(place: Place): number;
}

/** Something of a castle's land: in its colours once that is known, before that in plain ink, and changing as the crew walk there. */
export function inked(lie: Lie, whose: number, place: Place, drawn: string): string {
  if (whose > lie.known) return `<g class="is-plain">${drawn}</g>`;
  return whose === lie.known && lie.reachedAt ? `<g class="is-plain" data-at="${lie.reachedAt(place).toFixed(3)}">${drawn}</g>` : drawn;
}

/** Seen from the front, its shadow on the right; `snow` on some. */
function mountain([x, y]: Place, high: number, snow: boolean): string {
  const half = high * (0.72 + 0.2 * chance([x, y], 1));
  const lean = (chance([x, y], 2) - 0.5) * high * 0.3;
  const [top, l, r]: Place[] = [[x + lean, y - high], [x - half, y], [x + half, y]];
  const left = smooth([l, [x - half * 0.55, y - high * 0.42], [x + lean - half * 0.22, y - high * 0.74], top]);
  const right = smooth([top, [x + lean + half * 0.26, y - high * 0.66], [x + half * 0.6, y - high * 0.34], r]);
  const ridge = smooth([top, [x + lean + high * 0.05, y - high * 0.7], [x + lean - high * 0.06, y - high * 0.42], [x + lean + high * 0.04, y - high * 0.14]]);
  const strokes = [0.2, 0.36, 0.52, 0.68].map((k) => { const [ax, ay] = right[Math.floor(right.length * k)]; const long = high * (0.2 + 0.22 * k); return pen([[ax - 2, ay + 3], [ax - long * 0.62, ay + long]], 1.3); }).join('');
  const cap = snow ? path(sweep([[x + lean - half * 0.3, y - high * 0.66], [x + lean - half * 0.1, y - high * 0.56], [x + lean + 1, y - high * 0.68], [x + lean + half * 0.16, y - high * 0.54], [x + lean + half * 0.36, y - high * 0.6]], 1.4, 4), 'ink is-fine') : '';
  return path(filled([...left, ...right]), 'paper') + path(filled([...left, ...right]), snow ? 'snow' : 'rock') + path(filled([...ridge, r, ...[...right].reverse()]), 'shade')
    + path(sweep([...left], 2.2) + sweep([...right], 2.8), 'ink') + path(sweep(ridge, 1.3) + strokes, 'ink is-fine') + cap;
}
const hill = ([x, y]: Place, high: number) => {
  const top = smooth([[x - high * 1.5, y], [x - high * 0.7, y - high * 0.86], [x, y - high], [x + high * 0.8, y - high * 0.76], [x + high * 1.5, y]]);
  return path(filled(top), 'paper') + path(filled(top), 'grass') + path(sweep(top, 2.2), 'ink') + path([0.35, 0.6, 0.85, 1.1].map((k) => pen([[x + high * k, y - high * (0.86 - k * 0.42)], [x + high * (k - 0.16), y - high * (0.5 - k * 0.3)]], 1.1)).join(''), 'ink is-fine');
};
function tree([x, y]: Place, high: number, isPointed: boolean): string {
  if (isPointed) {
    const half = high * 0.27;
    const all: Place[] = [[x - half, y - high * 0.16], [x, y - high], [x + half, y - high * 0.16]];
    return path(filled(all), 'paper') + path(filled(all), 'wood') + path(filled([[x + half * 0.1, y - high * 0.16], [x, y - high], [x + half, y - high * 0.16]]), 'shade')
      + path(pen([...all, all[0]], 1.7) + pen([[x, y - high * 0.16], [x, y]], 2), 'ink');
  }
  const r = high * 0.34;
  const crown = smooth(Array.from({ length: 9 }, (_, i): Place => { const a = (i * Math.PI) / 4 + 0.4; const own = r * (0.9 + 0.24 * chance([x, y], i % 8)); return [x + own * Math.cos(a), y - high * 0.64 + own * 0.92 * Math.sin(a)]; }), 5);
  return path(pen([[x - 1.2, y], [x - 1.2, y - high * 0.36]], 1.5) + pen([[x + 1.6, y], [x + 1.4, y - high * 0.36]], 1.5), 'ink') + path(filled(crown), 'paper') + path(filled(crown), 'wood')
    + path(sweep(crown, 1.8, 5), 'ink') + path(sweep([[x + r * 0.2, y - high * 0.42], [x + r * 0.62, y - high * 0.55], [x + r * 0.5, y - high * 0.8]], 1.4, 4) + sweep([[x - r * 0.1, y - high * 0.52], [x + r * 0.22, y - high * 0.62]], 1.2, 4), 'ink is-fine');
}

/** So many places, spread about a middle, each a little out of its row. */
const spread = (cx: number, cy: number, rx: number, ry: number, dx: number, dy: number): Place[] => {
  const found: Place[] = [];
  for (let j = -Math.floor(ry / dy); j <= ry / dy; j++) for (let i = -Math.ceil(rx / dx); i <= rx / dx; i++) {
    const own: Place = [cx + (i + (j % 2 ? 0.5 : 0)) * dx, cy + j * dy];
    const [px, py] = [own[0] + (chance(own, 6) - 0.5) * dx * 0.5, own[1] + (chance(own, 7) - 0.5) * dy * 0.5];
    if (((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1) found.push([px, py]);
  }
  return found;
};
const [ROUND, POINTED] = [false, true];
const WOODS = [[312, 612, 74, 74, ROUND], [384, 668, 66, 40, ROUND], [78, 350, 44, 66, ROUND], [204, 236, 46, 42, POINTED], [560, 252, 60, 40, POINTED], [930, 262, 78, 32, POINTED], [1500, 640, 62, 44, POINTED], [1010, 352, 26, 22, POINTED], [500, 668, 50, 26, ROUND]] as const;
const RANGES = [[520, 112, 118, 46, false], [896, 122, 112, 56, false], [1046, 190, 54, 88, true], [1316, 160, 52, 84, true], [1462, 152, 92, 42, false]] as const;
const HILLS = [[718, 500, 66, 34], [1176, 500, 50, 30], [430, 560, 10, 30], [1250, 420, 20, 20]] as const;

/** The coast, from the foot of the sheet to the foot of the sheet, with two bays. */
const COAST = places(424, 723, 452, 712, 500, 706, 560, 712, 612, 692, 646, 646, 660, 596, 694, 562, 742, 550, 788, 570, 804, 616, 816, 664, 860, 692, 930, 686, 1000, 694, 1062, 688, 1094, 650, 1086, 606, 1112, 560, 1166, 540, 1218, 558, 1240, 608, 1232, 656, 1246, 694, 1300, 704, 1360, 712, 1392, 723);
/** The river, from the snow to the sea, under the bridge that a castle is on: which that is, and so whose the river is. */
export const ON_THE_RIVER = 4;
const RIVER = places(1062, 214, 1052, 262, 1068, 310, 1046, 366, 1052, 416, 1010, 462, 981, 512, 984, 546, 1016, 566, 1066, 586, 1095, 606);

/** All that has room to stand, the furthest off first: a drawing for each, and its place. */
const seen = (lie: Lie, all: readonly Place[], draw: (place: Place, i: number) => string, room: number) => all
  .filter((place) => lie.isClear(place, room)).sort((a, b) => a[1] - b[1]).map((place, i) => inked(lie, lie.whose(place), place, draw(place, i))).join('').replaceAll('</g><g class="is-plain">', '');

/** How far along the coast the sea has its colour, with so many castles known. */
const seaTo = (lie: Lie, known: number) => { const far = Math.max(0, ...COAST.filter((place) => lie.whose(place) <= known).map(([x]) => x)); return far === COAST[COAST.length - 1][0] ? far + FADES : far; };
/** Over how much of the way the colour fades out. */
const FADES = 130;
/** The sea's colour as far as a place: from where it begins to fade to where it is gone. */
export const seaEdge = (x: number): readonly [from: number, to: number] => [x - FADES, x];

function water(lie: Lie): string {
  // Bitten at, as coasts are, more in some places than in others.
  const even = smooth(COAST, 7);
  const coast = even.map(([x, y], i): Place => { const deep = 3 + 7 * chance(even[Math.floor(i / 9) * 9], 2); return [x + (chance([x, y], 11) - 0.5) * deep, Math.min(723, y + (chance([x, y], 12) - 0.5) * deep)]; });
  const [a, b] = [coast[0], coast[coast.length - 1]];
  const below = (deep: number) => coast.map(([x, y]): Place => [x, Math.min(724, y + deep)]);
  const sea = path(filled([...coast, [b[0], 724], [a[0], 724]]), 'sea') + path(sweep(coast, 3, 9), 'ink')
    + [6, 13, 22].map((deep, n) => path(below(deep).flatMap((_, i, all) => (i % 7 === 0 && i + 5 < all.length && all[i][1] < 722 ? [sweep(all.slice(i, i + 5 - n), 1.2, 9)] : [])).join(''), 'ink is-water')).join('');
  // Its colour goes as far as the road has, and fades out there, over the plain ink of all of it.
  const [now, was] = [seaTo(lie, lie.known), lie.reachedAt ? seaTo(lie, lie.known - 1) : undefined];
  const isWhole = lie.known >= lie.whose(b) && was === undefined;
  const [from, to] = seaEdge(was ?? now);
  const drawn = isWhole ? sea : `<g class="is-plain">${sea}</g>` + (now ? `<linearGradient id="sea-edge" data-to="${now}" data-from="${was ?? now}" gradientUnits="userSpaceOnUse" x1="${from}" x2="${to}" y1="0" y2="0"><stop stop-color="#fff"/><stop offset="1"/></linearGradient><mask id="sailed" maskUnits="userSpaceOnUse" x="0" y="0" width="1600" height="740"><rect width="1600" height="740" fill="url(#sea-edge)"/></mask><g mask="url(#sailed)">${sea}</g>` : '');
  const river = smooth(RIVER, 9).map((place, i, all) => ({ place, wide: 2.4 + (9 * i) / all.length }));
  const bank = (side: number) => river.map(({ place: [x, y], wide }, i): Place => { const [a, b] = [river[Math.max(0, i - 1)].place, river[Math.min(river.length - 1, i + 1)].place]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - ((b[1] - a[1]) / long) * wide * side, y + ((b[0] - a[0]) / long) * wide * side]; });
  // Over the coast's line, so that its mouth is open; its banks stop where that line begins.
  const [bed, dry] = [filled([...bank(1), ...bank(-1).reverse()]), (side: number) => bank(side).filter(([x]) => x < 1088)];
  return drawn + inked(lie, ON_THE_RIVER, [1010, 462], path(bed, 'paper') + path(bed, 'sea is-river') + path(sweep(dry(1), 2, 9) + sweep(dry(-1), 2.4, 9), 'ink'));
}

/** A serpent, taking the air. */
const serpent = () => blob(-46, 0, -44, -16, -34, -27, -20, -22, -14, -6, -15, 0, -24, 0, -27, -12, -33, -14, -36, 0) + blob(-6, 0, 0, -16, 12, -20, 23, -12, 27, 0, 18, 0, 13, -8, 6, -6, 3, 0)
  + blob(-46, 0, -52, -18, -50, -38, -40, -52, -26, -54, -14, -47, -15, -42, -28, -42, -36, -38, -38, -24, -36, 0) + ring(-34, -48, 1.8, 'dark') + bend(-15, -45, -6, -48, -9, -43) + bend(-43, -52, -46, -60, -39, -56) + bend(-36, -54, -36, -62, -31, -56)
  + blob(36, 0, 39, -11, 49, -15, 45, -9, 55, -8, 46, -4, 44, 0) + faintBend(-62, 3, -50, 0, -38, 4, -22, 1, -10, 4) + faintBend(-10, 3, 4, 1, 18, 4, 32, 1, 44, 4, 58, 1);
/** Which way is up. Its fourth wind is wherever dinner is. */
function compass(): string {
  const star = [0, 1, 2, 3].map((i) => { const a = (i * Math.PI) / 2 - Math.PI / 2; const to = (angle: number, r: number): Place => [r * Math.cos(angle), r * Math.sin(angle)]; const long = i === 0 ? 40 : 33;
    return path(filled([[0, 0], to(a, long), to(a + 0.72, 9)]), 'dark') + path(filled([[0, 0], to(a, long), to(a - 0.72, 9)]), 'paper') + path(pen([to(a - 0.72, 9), to(a, long), to(a + 0.72, 9)], 1.4) + pen([[0, 0], to(a, long)], 1), 'ink'); }).join('');
  const small = [0, 1, 2, 3].map((i) => { const a = (i * Math.PI) / 2 - Math.PI / 4; return path(pen([[7 * Math.cos(a - 0.5), 7 * Math.sin(a - 0.5)], [21 * Math.cos(a), 21 * Math.sin(a)], [7 * Math.cos(a + 0.5), 7 * Math.sin(a + 0.5)]], 1.3), 'ink'); }).join('');
  return ring(0, 0, 25) + ring(0, 0, 22, 'ink') + small + star + '<text class="wind" x="0" y="-45">N</text><text class="wind" x="42" y="7">E</text><text class="wind" x="0" y="55">S</text><text class="wind" x="-42" y="7">W</text>';
}
/** A ship that has heard about the serpent. */
const ship = () => shape(-17, -4, 17, -6, 11, 4, -11, 4) + line(-5, -4, -5, -32) + line(7, -5, 7, -26) + blob(-5, -30, 6, -26, 5, -14, -5, -11) + blob(7, -24, 16, -20, 15, -12, 7, -9) + faintBend(-24, 6, -12, 4, 0, 7, 12, 4, 25, 7);

/** The stones by the road, and whose stretch of it each is on. */
const MILESTONES: readonly (readonly [whose: number, x: number, y: number, says: string])[] = [[0, 74, 646, 'I'], [1, 236, 484, 'II'], [2, 396, 524, 'III'], [3, 654, 522, 'IV'], [4, 792, 516, 'V'], [5, 1068, 508, 'VI'], [6, 1272, 492, 'VII']];
const milestone = (says: string) => shape(-9, 8, -9, -7, -5, -13, 4, -13, 9, -7, 9, 8) + faint(-14, 9, 14, 9) + `<text class="stone" y="3">${says}</text>`;
/** The title, on a ribbon, and how far things are. */
const title = () => {
  const [ribbon, foldL, foldR] = [[-98, -30, -50, -38, 0, -40, 50, -38, 98, -30, 98, 14, 50, 6, 0, 4, -50, 6, -98, 14], [-98, -14, -122, -8, -112, 10, -122, 30, -84, 22, -84, 10, -98, 14], [98, -14, 122, -8, 112, 10, 122, 30, 84, 22, 84, 10, 98, 14]];
  return shape(...foldL) + shape(...foldR) + shape(...ribbon) + wash('shade', -98, 14, -84, 10, -84, 22, -98, 24) + wash('shade', 98, 14, 84, 10, 84, 22, 98, 24)
    + '<path id="title-1" class="guide" d="M-120-7Q0-27 120-7"/><path id="title-2" class="guide" d="M-120 11Q0-6 120 11"/>'
    + '<text class="title"><textPath href="#title-1" startOffset="50%">The Seven Houses</textPath></text><text class="subtitle"><textPath href="#title-2" startOffset="50%">and the way in</textPath></text>';
};
const scale = () => line(0, 0, 108, 0) + line(0, -5, 0, 5) + line(36, -4, 36, 4) + line(72, -4, 72, 4) + line(108, -5, 108, 5) + wash('dark', 0, -3, 36, -3, 36, 0, 0, 0) + wash('dark', 72, -3, 108, -3, 108, 0, 72, 0) + '<text class="small" x="54" y="18">Nine hundred tiptoes</text>';

/** Names of the land: whose they are, what they say, and the line that they are written along. */
const NAMES: readonly (readonly [whose: number, words: string, kind: string, along: readonly number[]])[] = [
  [0, 'The Nibbled Wood', 'land-name', [228, 716, 326, 722, 426, 714]],
  [1, 'The Flapping Heights', 'land-name', [404, 196, 520, 190, 640, 198]],
  [3, 'Bay of Biscuits', 'sea-name', [644, 684, 730, 670, 820, 690]],
  [4, 'River Itch', 'sea-name is-small', [1090, 330, 1092, 390, 1066, 462]],
  [4, 'The Unsalted Sea', 'sea-name', [830, 718, 950, 712, 1080, 718]],
  [5, 'The Cold Shoulders', 'land-name', [790, 208, 896, 204, 1010, 212]],
  [6, 'Somebody Else’s Mountains', 'land-name is-small', [1336, 203, 1460, 210, 1588, 200]],
];

export function land(lie: Lie): string {
  const mountains = RANGES.flatMap(([cx, cy, rx, ry, snow]) => spread(cx, cy, rx, ry, 44, 25).map((place) => ({ place, snow })));
  const snowy = new Set(mountains.filter(({ snow }) => snow).map(({ place }) => place));
  const pointed = new Set(WOODS.flatMap(([cx, cy, rx, ry, kind]) => (kind ? spread(cx, cy, rx, ry, 19, 14) : [])));
  const trees = WOODS.flatMap(([cx, cy, rx, ry]) => spread(cx, cy, rx, ry, 19, 14));
  const isPointed = (place: Place) => [...pointed].some(([x, y]) => x === place[0] && y === place[1]);
  return water(lie)
    + seen(lie, mountains.map(({ place }) => place), (place, i) => mountain(place, 34 + chance(place, i) * 18, snowy.has(place)), 30)
    + seen(lie, HILLS.flatMap(([cx, cy, rx, ry]) => spread(cx, cy, rx, ry, 40, 17)), (place) => hill(place, 13 + chance(place, 3) * 6), 24)
    + seen(lie, trees, (place) => tree(place, 21 + chance(place, 4) * 8, isPointed(place)), 17)
    + inked(lie, 3, [728, 646], at(728, 646, serpent(), 0.86)) + MILESTONES.map(([whose, x, y, says]) => inked(lie, whose, [x, y], at(x, y, milestone(says)))).join('') + at(1168, 634, compass()) + at(148, 92, title()) + at(84, 698, scale())
    + NAMES.filter(([whose]) => whose <= lie.known).map(([whose, words, kind, along], i) => inked(lie, whose, [along[2], along[3]], `<path id="along-${i}" class="guide" d="${curve(places(...along))}"/><text class="${kind}"><textPath href="#along-${i}" startOffset="50%">${words}</textPath></text>`)).join('')
    + inked(lie, lie.whose([590, 712]), [590, 712], at(590, 718, ship(), 0.7));
}
