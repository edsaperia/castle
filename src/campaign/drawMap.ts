// The campaign's map as a picture in SVG, from the list of castles and what is kept of them: plain text, with no page. It is
// drawn as the plan on the tavern's table is, in pencil on blue. Each castle's sketch follows its recipe, so that a change
// of the list changes the map with it.
import type { CrewName } from '../heist/ask';
import { CASTLES, crewOf, type CampaignCastle } from './castles';
import { CREW_HEADS, HOUSE_HEADS } from './heads';
import { chance, curve, pencil, type Place } from './pencil';
import type { CampaignRecord } from './record';

export const SHEET = { wide: 1600, high: 740 } as const;
/** Where the castles stand along the road, first to last: the middle of each one's foot. */
const SPOTS: readonly Place[] = [[140, 545], [316, 372], [506, 560], [710, 352], [934, 545], [1172, 325], [1424, 480]];
/** How wide a sketch is for each unit of a castle's size. */
const WIDE = 6.6;
/** The crew's pencils and pawns, as on the plan. */
export const CREW_COLOURS: Readonly<Record<CrewName, string>> = { fox: '#ff9d52', mouse: '#ffd75e', bat: '#c9a2ff', dachshund: '#ff8272' };

export const spotOf = (castle: CampaignCastle): Place => SPOTS[CASTLES.indexOf(castle)];
const wideOf = ({ recipe }: CampaignCastle) => (recipe.size ?? 24) * WIDE;

const path = (d: string, kind: string, more = '') => `<path class="${kind}" d="${d}"${more}/>`;
const star = (x: number, y: number, r: number): Place[] => Array.from({ length: 11 }, (_, i): Place => {
  const [a, own] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? r * 0.44 : r];
  return [x + own * Math.cos(a), y + own * Math.sin(a)];
});
const closed = (line: readonly Place[]) => `${line.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')}Z`;

function tree([x, y]: Place, high: number): string {
  const half = high * 0.3;
  return pencil([[x - half, y - high * 0.18], [x, y - high], [x + half, y - high * 0.18], [x - half, y - high * 0.18]]) + pencil([[x, y - high * 0.18], [x, y]]);
}

/** A part that hides what is behind it, as paper does: its outline filled, and its lines over that. */
const solid = (outline: readonly Place[], lines: string) => path(closed(outline), 'solid') + path(lines, 'castle-lines');

/** A round tower with a pointed roof, standing on `y`. */
function tower(x: number, y: number, wide: number, high: number): string {
  const [l, r, top, point] = [x - wide / 2, x + wide / 2, y - high, y - high - wide * 1.25];
  return solid([[l, y], [l, top], [l - 3, top], [x, point], [r + 3, top], [r, top], [r, y]],
    pencil([[l, y], [l, top], [r, top], [r, y]], wide > 13) + pencil([[l - 3, top], [x, point], [r + 3, top]]) + (high > 46 ? pencil([[x, top + 12], [x, top + 20]]) : ''));
}
/** A wall with battlements between two places at one height. */
function wall(from: number, to: number, y: number, high: number, hasSides = false): string {
  const count = Math.max(3, Math.round((to - from) / 8) | 1);
  const top = Array.from({ length: count }, (_, i): Place[] => {
    const own = y - high - (i % 2 ? 0 : 5);
    return [[from + ((to - from) * i) / count, own], [from + ((to - from) * (i + 1)) / count, own]];
  }).flat();
  return solid([[from, y], ...top, [to, y]], pencil([[from, y], [to, y]]) + pencil(top) + (hasSides ? pencil([[from, y], top[0]], true) + pencil([[to, y], top[top.length - 1]], true) : ''));
}

function sketch(castle: CampaignCastle): string {
  const [x, y] = spotOf(castle);
  const { floors = 4, pathsToTopRoom: paths = 3, siteKind, entrance, curtainWall } = castle.recipe;
  const wide = wideOf(castle);
  const high = 20 + floors * 3;
  const half = wide / 2;
  let d = '';
  let land = '';
  // The ground it stands on, by its site.
  if (siteKind === 'crag') {
    const drop = 46;
    land += pencil([[x - half - 34, y + drop], [x - half - 16, y + 18], [x - half - 6, y], [x + half + 6, y], [x + half + 14, y + 22], [x + half + 36, y + drop]], true);
    for (let i = 0; i < 7; i++) { const at = x - half + (wide * (i + 0.5)) / 7; land += pencil([[at, y + 6 + chance([at, y], 1) * 8], [at - 5, y + 20 + chance([at, y], 2) * 16]]); }
  } else if (siteKind === 'river') {
    for (const side of [-13, 13]) land += curve([[x + side - 118, y - 190], [x + side - 92, y - 120], [x + side - 40, y - 60], [x + side, y]]) + curve([[x + side, y], [x + side + 12, y + 14 - side * 0.5], [x + 78, y + 22 - side * 0.7], [x + 156, y + 34 - side]]);
    for (const [dx, dy] of [[28, 15], [66, 21], [112, 27]] as const) land += curve([[x + dx - 9, y + dy], [x + dx - 3, y + dy - 3], [x + dx + 3, y + dy], [x + dx + 9, y + dy - 3]]);
  } else if (siteKind === 'gorge') {
    land += pencil([[x - half - 24, y], [x - 24, y], [x - 14, y + 34], [x - 18, y + 66]], true) + pencil([[x + half + 24, y], [x + 24, y], [x + 13, y + 30], [x + 16, y + 66]], true);
    for (const side of [-1, 1]) for (let i = 1; i < 4; i++) land += pencil([[x + side * (20 + i * 13), y + 5], [x + side * (17 + i * 11), y + 18 + i * 3]]);
  }
  if (entrance === 'moat') for (const [far, k] of [[26, 0], [36, 1]] as const) land += curve([[x - half - far, y - 6], [x - half * 0.6, y + 12 + k * 8], [x, y + 16 + k * 9], [x + half * 0.6, y + 12 + k * 8], [x + half + far, y - 6]]);
  if (castle.sky.weather === 'snow') for (let i = 0; i < 16; i++) { const at: Place = [x - half - 50 + ((wide + 100) * (i + 0.5)) / 16, y - 150 + chance([i * 31, y], 5) * 130]; land += pencil([[at[0] - 2.5, at[1]], [at[0] + 2.5, at[1]]]) + pencil([[at[0], at[1] - 2.5], [at[0], at[1] + 2.5]]); }

  // The keep and its towers behind, one for each way up; then the wall, its corners, and the gate.
  const keep = wide * 0.44;
  const keepHigh = high + 8 + floors * 9;
  for (let i = 0; i < paths; i++) {
    const at = x + keep * ((i + 0.5) / paths - 0.5);
    d += tower(at, y - keepHigh, 11 + floors, 16 + floors * 4 + (i % 2 ? 0 : 14));
  }
  d += wall(x - keep / 2, x + keep / 2, y, keepHigh, true) + path([-0.25, 0.25].map((k) => pencil([[x + keep * k, y - keepHigh + 14], [x + keep * k, y - keepHigh + 23]])).join(''), 'castle-lines');
  if (curtainWall === 'concentric') {
    d += wall(x - half * 0.78, x + half * 0.78, y, high * 1.35);
    for (const k of [-0.78, 0.78]) d += tower(x + half * k, y, 16, high * 1.8);
    d += wall(x - half, x + half, y, high * 0.6);
  } else d += wall(x - half, x + half, y, high);
  // Eight sides show three of them, and an irregular wall turns where it likes.
  const turns = curtainWall === 'octagonal' ? [-0.45, 0.45] : curtainWall === 'irregular' ? [-0.62, 0.3] : curtainWall === 'concentric' ? [-0.5, 0.5] : [];
  for (const k of [-1, ...turns, 1]) d += tower(x + half * k, y, 17, curtainWall === 'concentric' ? high * 0.9 : high + 12);
  d += path(pencil([[x - 7, y], [x - 7, y - 12]]) + curve([[x - 7, y - 12], [x, y - 20], [x + 7, y - 12]]) + pencil([[x + 7, y - 12], [x + 7, y]]), 'castle-lines');
  return path(land, 'land') + d;
}

/** Under a castle, on whatever it stands on: where its name goes. */
const footOf = (castle: CampaignCastle): Place => { const [x, y] = spotOf(castle); return [x, y + (castle.recipe.siteKind === 'crag' ? 48 : castle.recipe.entrance === 'moat' ? 32 : castle.recipe.siteKind === 'gorge' ? 40 : castle.recipe.siteKind === 'river' ? 28 : 10)]; };
/** Where the road comes up to a castle, on its left, or leaves it, on its right. */
const roadside = (castle: CampaignCastle, side: -1 | 1): Place => {
  const [x, y] = spotOf(castle);
  const [far, deep] = castle.recipe.siteKind === 'crag' ? [46, 48] : castle.recipe.entrance === 'moat' ? [42, 4] : castle.recipe.siteKind === 'gorge' ? [30, 4] : [18, 6];
  return [x + side * (wideOf(castle) / 2 + far), y + deep];
};
/** The road to a castle from the one before it, or for the first from the sheet's edge. */
export function roadTo(i: number): string {
  const to = roadside(CASTLES[i], -1);
  if (i === 0) return curve([[34, 690], [46, 640], [54, 590], to]);
  const from = roadside(CASTLES[i - 1], 1);
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  return curve([from, [from[0] + dx * 0.4, from[1] + dy * 0.2], [from[0] + dx * 0.6, from[1] + dy * 0.78], to]);
}

/** Woods, hills and the far mountains, which are nobody's castle's. */
function country(): string {
  // Trees by threes, wherever they would not stand in a castle or on its name.
  const isClear = ([x, y]: Place) => CASTLES.every((castle) => { const [cx, cy] = spotOf(castle); return Math.abs(x - cx) > wideOf(castle) / 2 + 66 || y < cy - 170 || y > cy + 132; });
  const groves: Place[] = [[84, 330], [84, 420], [300, 640], [420, 640], [640, 250], [660, 660], [800, 640], [1050, 220], [1080, 660], [1300, 620], [1240, 520], [230, 240]];
  const woods = groves.flatMap(([x, y]): Place[] => [[x, y], [x + 27, y + 20], [x - 22, y + 24]]).filter(isClear);
  const trees = woods.map((at, i) => tree(at, 30 + chance(at, i) * 14)).join('');
  const hills = [[[110, 230], [170, 190], [240, 226]], [[210, 214], [280, 160], [350, 210]], [[560, 170], [620, 128], [690, 166]], [[1270, 150], [1330, 96], [1370, 130], [1420, 74], [1500, 160]], [[1000, 120], [1050, 84], [1110, 124]], [[380, 130], [430, 86], [470, 118], [505, 100], [560, 140]], [[800, 110], [850, 72], [905, 112]]] as const satisfies readonly (readonly Place[])[];
  const far = hills.map((line) => pencil(line, true) + line.slice(1, -1).map(([x, y]) => pencil([[x + 4, y + 8], [x + 14, y + 26]]) + pencil([[x + 12, y + 12], [x + 24, y + 34]])).join('')).join('');
  return path(trees + far, 'country');
}

const escaped = (words: string) => words.replace(/[&<>"]/g, (one) => `&#${one.charCodeAt(0)};`);

/** One of the crew as a carved pawn, its foot at 0,0. */
export const pawn = (who: CrewName): string => `<g class="pawn" data-who="${who}"><ellipse class="pawn-shade" cx="4" cy="1" rx="15" ry="5"/>`
  + '<path class="pawn-body" d="M-13 0Q-12-7-6-9Q-3-16-5-22L5-22Q3-16 6-9Q12-7 13 0Q0 5-13 0Z"/>'
  + `<path class="pawn-head" style="fill:${CREW_COLOURS[who]}" transform="translate(0 -32) scale(23)" d="${CREW_HEADS[who]}"/></g>`;

/** Where each of the crew stands by a castle: where the road comes up to it, the fox nearest. */
export function pawnSpots(castle: CampaignCastle): Place[] {
  const [x, y] = roadside(castle, -1);
  return crewOf(castle).map((_, i): Place => [x - 4 - i * 25, y + 6 + (i % 2 ? 11 : 0)]);
}

export interface MapState {
  readonly record: Pick<CampaignRecord, 'starsOf' | 'isOpen' | 'furthest'>;
  /** The address of a castle's tavern. */
  link(castle: CampaignCastle): string;
}

/** The whole sheet. A castle that is open is a link; one that is not has no name, and is hardly there. */
export function drawMap({ record, link }: MapState): string {
  const furthest = CASTLES.indexOf(record.furthest);
  const roads = CASTLES.map((_, i) => path(roadTo(i), i <= furthest ? 'road' : 'road is-far', ` id="road-${i}"`)).join('');
  const castles = CASTLES.map((castle) => {
    const drawn = sketch(castle);
    if (!record.isOpen(castle)) return `<g class="castle is-far" aria-hidden="true">${drawn}</g>`;
    const [x, y] = footOf(castle);
    const stars = record.starsOf(castle.id);
    const [name, row] = [y + 34, y + 58];
    const said = `${castle.name}, ${castle.setting}. The house of the ${castle.house}. ${stars ? `Won, with ${stars} of 3 stars.` : 'Not won yet.'}`;
    const [top, half] = [y - 190, Math.max(80, wideOf(castle) / 2 + 24)];
    return `<a class="castle${castle === record.furthest ? ' is-next' : ''}" data-castle="${castle.id}" href="${escaped(link(castle))}" aria-label="${escaped(said)}">`
      + `<rect class="press" x="${x - half}" y="${top}" width="${half * 2}" height="${row + 16 - top}" rx="14"/>${drawn}`
      + `<text class="name" x="${x}" y="${name}">${escaped(castle.name)}</text>`
      + `<path class="crest" transform="translate(${x - 52} ${row - 6}) scale(24)" d="${HOUSE_HEADS[castle.house]}"/>`
      + [0, 1, 2].map((i) => `<path class="star${i < stars ? ' is-won' : ''}" d="${closed(star(x - 14 + i * 27, row - 6, 11))}"/>`).join('')
      + '</a>';
  }).join('');
  const spots = pawnSpots(record.furthest);
  const pawns = crewOf(record.furthest).map((who, i) => `<g class="stand" data-stand="${who}" transform="translate(${spots[i][0]} ${spots[i][1]})">${pawn(who)}</g>`).join('');
  const { wide, high } = SHEET;
  return `<svg viewBox="0 0 ${wide} ${high}" role="group" aria-label="A map of the road and its castles">`
    + `<rect class="sheet" x="12" y="10" width="${wide - 24}" height="${high - 20}" rx="5"/><path class="margin" d="${pencil([[34, 30], [wide - 34, 30], [wide - 34, high - 30], [34, high - 30], [34, 30]], true)}"/>`
    + `${country()}${roads}${castles}<g class="pawns" aria-hidden="true">${pawns}</g></svg>`;
}
