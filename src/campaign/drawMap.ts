// The campaign's map as a picture in SVG, from the list of castles and what is kept of them: plain text, with no page. It is
// drawn as the plan on the tavern's table is, in pencil on blue. Each castle's sketch follows its recipe, so that a change
// of the list changes the map with it.
import type { CrewName } from '../heist/ask';
import { ANIMALS, CASTLES, crewOf, type CampaignCastle } from './castles';
import { NAMES } from '../heist/crewNames';
import { shield } from './arms';
import { CREW_HEADS } from './heads';
import { CASTLE_PICTURES } from './castlePictures';
import { chance, curve, pencil, type Place } from './pencil';
import type { CampaignRecord } from './record';
import { at, closed, path } from './shapes';
import { TAVERN_PICTURES } from './tavernPictures';

export const SHEET = { wide: 1600, high: 740 } as const;
/** Where the castles stand along the road, first to last: the middle of each one's foot. */
const SPOTS: readonly Place[] = [[150, 500], [330, 318], [524, 512], [724, 318], [944, 512], [1180, 318], [1430, 486]];
/** How wide a sketch is for each unit of a castle's size. */
const WIDE = 6.6;
/** The crew's pencils and pawns, as on the plan. */
export const CREW_COLOURS: Readonly<Record<CrewName, string>> = { fox: '#ff9d52', mouse: '#ffd75e', bat: '#c9a2ff', dachshund: '#ff8272' };

export const spotOf = (castle: CampaignCastle): Place => SPOTS[CASTLES.indexOf(castle)];
export const wideOf = ({ recipe }: CampaignCastle) => (recipe.size ?? 24) * WIDE;

const star = (x: number, y: number, r: number): Place[] => Array.from({ length: 11 }, (_, i): Place => {
  const [a, own] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? r * 0.44 : r];
  return [x + own * Math.cos(a), y + own * Math.sin(a)];
});

function tree([x, y]: Place, high: number): string {
  const half = high * 0.3;
  return pencil([[x - half, y - high * 0.18], [x, y - high], [x + half, y - high * 0.18], [x - half, y - high * 0.18]]) + pencil([[x, y - high * 0.18], [x, y]]);
}

/** A castle, and the small thing by it that says whose land it is. */
function sketch(castle: CampaignCastle): string {
  const { castle: drawn, find, findAt } = CASTLE_PICTURES[castle.id];
  return at(...spotOf(castle), drawn() + at(...findAt, find()));
}

/** How far under its walls the land that a castle stands on reaches. */
const under = ({ recipe }: CampaignCastle) => (recipe.siteKind === 'crag' ? 44 : recipe.siteKind === 'gorge' ? 40 : recipe.siteKind === 'river' ? 34 : recipe.entrance === 'moat' ? 26 : 4);
/** How high it is, to the points of its towers. */
export const tall = ({ recipe: { floors = 4 } }: CampaignCastle) => 76 + floors * 17;
/** Where its tavern stands, below it and a little to the left: the middle of its foot. */
export const tavernSpot = (castle: CampaignCastle): Place => { const [x, y] = spotOf(castle); return [x - wideOf(castle) * 0.2, y + under(castle) + 72]; };
/** Where the way up to the gate leaves the road. */
const fork = (castle: CampaignCastle): Place => { const [x] = spotOf(castle); return [x + 40, tavernSpot(castle)[1] + 6]; };

/** The road to a castle's tavern: from the fork of the one before it, or for the first from the sheet's edge. It wanders. */
export function roadPoints(i: number): Place[] {
  const [x, y] = tavernSpot(CASTLES[i]);
  const door: Place = [x, y + 13];
  if (i === 0) return [[34, 694], [70, 672], [58, 630], [90, y + 20], door];
  const from = fork(CASTLES[i - 1]);
  const [ax, ay] = [from[0] + 44, from[1] + 10];
  const [bx, by] = [x - 62, y + 10];
  const along = (k: number, sway: number): Place => [ax + (bx - ax) * k + sway, ay + (by - ay) * k + sway * 0.35];
  const way = by < ay ? 1 : -1;
  return [from, [ax, ay], along(0.3, 24 * way), along(0.56, -20 * way), along(0.8, 16 * way), [bx, by], door];
}
export const roadTo = (i: number): string => curve(roadPoints(i));
/** From the tavern's door up to the gate, in a bend or two. */
function lane(castle: CampaignCastle): Place[] {
  const [[x, y], [tx, ty], [fx, fy]] = [spotOf(castle), tavernSpot(castle), fork(castle)];
  const deep = fy - y;
  return [[tx, ty + 13], [(tx + fx) / 2, fy + 10], [fx, fy], [x + 32, y + deep * 0.66], [x - 8, y + deep * 0.46], [x + 9, y + deep * 0.2], [x, y + 3]];
}

/** Where the heist is planned, with its windows lit. */
const tavern = (castle: CampaignCastle) => `<g class="tavern">${at(...tavernSpot(castle), TAVERN_PICTURES[castle.id]())}</g>`;

/** The friend who is locked up in a castle, behind bars in its wall. */
function jail(castle: CampaignCastle, who: CrewName): string {
  const [x, y] = [spotOf(castle)[0] + wideOf(castle) * 0.27, spotOf(castle)[1] - 3];
  const bars = [-6, 0, 6].map((dx) => pencil([[x + dx, y], [x + dx, y - 24]])).join('');
  return `<g class="jail" data-locked="${who}"><path class="cell" d="M${x - 12} ${y}V${y - 17}Q${x - 12} ${y - 28} ${x} ${y - 28}Q${x + 12} ${y - 28} ${x + 12} ${y - 17}V${y}Z"/>`
    + `<path class="pawn-head" style="fill:${CREW_COLOURS[who]}" transform="translate(${x} ${y - 11}) scale(17)" d="${CREW_HEADS[who]}"/>${path(bars, 'castle-lines')}</g>`;
}

/** Woods, hills and the far mountains, which are nobody's castle's. */
function country(): string {
  // Wherever they would not stand in a castle, on its name or tavern, or on the road.
  const road = CASTLES.flatMap((_, i) => { const points = roadPoints(i); return points.slice(1).flatMap(([bx, by], k) => [0, 0.25, 0.5, 0.75, 1].map((t): Place => [points[k][0] + (bx - points[k][0]) * t, points[k][1] + (by - points[k][1]) * t])); });
  const isClear = ([x, y]: Place) => road.every(([rx, ry]) => Math.hypot(x - rx, y - 14 - ry) > 34)
    && CASTLES.every((castle) => { const [cx, cy] = spotOf(castle); return Math.abs(x - cx) > wideOf(castle) / 2 + 46 || y < cy - tall(castle) - 60 || y > tavernSpot(castle)[1] + 60; });
  const groves: Place[] = [[70, 300], [84, 390], [180, 250], [250, 660], [340, 600], [390, 670], [530, 270], [560, 200], [660, 660], [740, 560], [790, 640], [940, 250], [1050, 190], [1080, 680], [1180, 580], [1160, 640], [1320, 640], [1420, 200], [1500, 220]];
  const woods = groves.flatMap(([x, y]): Place[] => [[x, y], [x + 27, y + 20], [x - 22, y + 24]]).filter(isClear);
  const trees = woods.map((at, i) => tree(at, 30 + chance(at, i) * 14)).join('');
  const hills = [[[110, 230], [170, 190], [240, 226]], [[210, 214], [280, 160], [350, 210]], [[560, 170], [620, 128], [690, 166]], [[1270, 150], [1330, 96], [1370, 130], [1420, 74], [1500, 160]], [[1000, 120], [1050, 84], [1110, 124]], [[380, 130], [430, 86], [470, 118], [505, 100], [560, 140]], [[800, 110], [850, 72], [905, 112]]] as const satisfies readonly (readonly Place[])[];
  const far = hills.filter((line) => line.every(isClear)).map((line) => pencil(line, true) + line.slice(1, -1).map(([x, y]) => pencil([[x + 4, y + 8], [x + 14, y + 26]]) + pencil([[x + 12, y + 12], [x + 24, y + 34]])).join('')).join('');
  return path(trees + far, 'country');
}

const escaped = (words: string) => words.replace(/[&<>"]/g, (one) => `&#${one.charCodeAt(0)};`);

/** One of the crew as a carved pawn, its foot at 0,0. */
export const pawn = (who: CrewName): string => `<g class="pawn" data-who="${who}"><ellipse class="pawn-shade" cx="4" cy="1" rx="15" ry="5"/>`
  + '<path class="pawn-body" d="M-13 0Q-12-7-6-9Q-3-16-5-22L5-22Q3-16 6-9Q12-7 13 0Q0 5-13 0Z"/>'
  + `<path class="pawn-head" style="fill:${CREW_COLOURS[who]}" transform="translate(0 -32) scale(23)" d="${CREW_HEADS[who]}"/></g>`;

/** Where each of the crew stands by a castle: on the road before its tavern, the fox nearest. */
export function pawnSpots(castle: CampaignCastle): Place[] {
  const [x, y] = tavernSpot(castle);
  return crewOf(castle).map((_, i): Place => [x - 44 - i * 24, y + 10 + (i % 2 ? 10 : 0)]);
}

export interface MapState {
  readonly record: Pick<CampaignRecord, 'starsOf' | 'isOpen' | 'furthest'>;
  /** The address of a castle's tavern. */
  link(castle: CampaignCastle): string;
}

/** The whole sheet. A castle that is open is a link; one that is not has no name, and is hardly there. */
export function drawMap({ record, link }: MapState): string {
  const furthest = CASTLES.indexOf(record.furthest);
  const roads = CASTLES.map((castle, i) => path(roadTo(i), i <= furthest ? 'road' : 'road is-far', ` id="road-${i}"`) + path(curve(lane(castle)), i <= furthest ? 'road is-lane' : 'road is-far')).join('');
  const castles = CASTLES.map((castle) => {
    const drawn = sketch(castle);
    const stars = record.starsOf(castle.id);
    const locked = castle.frees && !stars ? jail(castle, castle.frees) : '';
    if (!record.isOpen(castle)) return `<g class="castle is-far" aria-hidden="true">${drawn}</g>${locked}`;
    const [x, y] = spotOf(castle);
    const row = y - tall(castle) - 10;
    const said = `${castle.name}, ${castle.setting}. The house of the ${ANIMALS[castle.recipe.house]}. ${stars ? `Won, with ${stars} of 3 stars.` : `Not won yet.${castle.frees ? ` ${NAMES[castle.frees]} is locked up here.` : ''}`}`;
    const [top, half, foot] = [row - 62, Math.max(84, wideOf(castle) / 2 + 24), tavernSpot(castle)[1] + 20];
    return `<a class="castle${castle === record.furthest ? ' is-next' : ''}" data-castle="${castle.id}" href="${escaped(link(castle))}" aria-label="${escaped(said)}">`
      + `<rect class="press" x="${x - half}" y="${top}" width="${half * 2}" height="${foot - top}" rx="14"/>${drawn}${locked}${tavern(castle)}`
      + `<text class="name" x="${x}" y="${row - 32}">${escaped(castle.name)}</text>`
      + shield(castle.recipe.house, x - 44, row - 5)
      + [0, 1, 2].map((i) => `<path class="star${i < stars ? ' is-won' : ''}" d="${closed(star(x - 9 + i * 27, row - 4, 11))}"/>`).join('')
      + '</a>';
  }).join('');
  const spots = pawnSpots(record.furthest);
  const pawns = crewOf(record.furthest).map((who, i) => `<g class="stand" data-stand="${who}" transform="translate(${spots[i][0]} ${spots[i][1]})">${pawn(who)}</g>`).join('');
  const { wide, high } = SHEET;
  return `<svg viewBox="0 0 ${wide} ${high}" role="group" aria-label="A map of the road and its castles">`
    + `<rect class="sheet" x="12" y="10" width="${wide - 24}" height="${high - 20}" rx="5"/><path class="margin" d="${pencil([[34, 30], [wide - 34, 30], [wide - 34, high - 30], [34, high - 30], [34, 30]], true)}"/>`
    + `${country()}${castles}${roads}<g class="pawns" aria-hidden="true">${pawns}</g></svg>`;
}
