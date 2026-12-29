// The campaign's map as a picture in SVG, from the list of castles and what is kept of them: plain text, with no page. It is
// drawn as the maps in the front of old books are, in brown ink with a little wash (Ed, #161): "The map should be like a classic
// fantasy map, not a blueprint." The sheet itself is a picture, behind it (map.css). Each castle's sketch follows its recipe, so that a change
// of the list changes the map with it.
import { NEXT_STAR } from './verdict';
import type { CrewName } from '../heist/ask';
import { ANIMALS, CASTLES, crewOf, type CampaignCastle } from './castles';
import { ourFirst } from '../heist/crewNames';
import { shield, unknownShield } from './arms';
import { CREW_HEADS } from './heads';
import { CASTLE_PICTURES } from './castlePictures';
import { inked, land, ON_THE_RIVER, type Lie } from './land';
import { curve, filled, pen, type Place } from './pen';
import type { CampaignRecord } from './record';
import { at, line, path, shape } from './shapes';
import { TAVERN_PICTURES } from './tavernPictures';

export const SHEET = { wide: 1600, high: 740 } as const;
/** Where the castles stand along the road, first to last: the middle of each one's foot. */
const SPOTS: readonly Place[] = [[150, 500], [330, 318], [524, 512], [724, 318], [944, 512], [1180, 318], [1424, 520]];
/** The crew's pencils and pawns, as on the plan. */
export const CREW_COLOURS: Readonly<Record<CrewName, string>> = { fox: '#ff9d52', mouse: '#ffd75e', bat: '#c9a2ff', dachshund: '#ff8272' };

/** A thin wash of each house's colour, for its roofs. */
const ROOFS: Readonly<Record<string, string>> = { crumb: '#7fa9bd', dangle: '#cf8136', drool: '#6f88b8', honk: '#b8574a', scratch: '#cf9a35', hoot: '#c9c2ae', swank: '#b5862c' };

/** And of its stone: all of them pale, and none quite as another (#213). */
const STONES: Readonly<Record<string, string>> = { crumb: '#f3e2ba', dangle: '#d5d6d9', drool: '#ecd6a6', honk: '#f0eee4', scratch: '#f0d79c', hoot: '#e0e6ea', swank: '#b9b8bb' };

export const spotOf = (castle: CampaignCastle): Place => SPOTS[CASTLES.indexOf(castle)];
/** How wide it is drawn: more than its size alone would have it, so that each is seen to be larger than the last. */
export const wideOf = ({ recipe: { size = 24 } }: CampaignCastle) => 80 + (size - 14) * 11;

const star = (x: number, y: number, r: number): Place[] => Array.from({ length: 11 }, (_, i): Place => {
  const [a, own] = [(i * Math.PI) / 5 - Math.PI / 2, i % 2 ? r * 0.44 : r];
  return [x + own * Math.cos(a), y + own * Math.sin(a)];
});


/** A castle, and the small thing by it that says whose land it is. */
function sketch(castle: CampaignCastle, isKnown: boolean): string {
  const { castle: drawn, find, findAt } = CASTLE_PICTURES[castle.id];
  const [x, y] = spotOf(castle);
  return at(x, y, `<g class="walls">${drawn()}</g>` + (isKnown ? `<g class="tell">${at(findAt[0], findAt[1], find())}</g>` : ''));
}

/** How far under its walls the land that a castle stands on reaches. */
const under = ({ recipe }: CampaignCastle) => (recipe.siteKind === 'crag' ? 44 : recipe.siteKind === 'gorge' ? 40 : recipe.siteKind === 'river' ? 34 : recipe.entrance === 'moat' ? 26 : 4);
/** How high it is, to the points of its towers. */
export const tall = ({ recipe: { size = 24, floors = 4 } }: CampaignCastle) => 21 + floors * 24 + (size - 14) * 3;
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

/** Where the heist is planned, with its windows lit, and at the next one light all round it. */
function tavern(castle: CampaignCastle, isNext: boolean): string {
  const [x, y] = tavernSpot(castle);
  return `<g class="tavern">${isNext ? `<radialGradient id="lamplight"><stop stop-color="#ffc64a" stop-opacity="0.75"/><stop offset="1" stop-color="#ffc64a" stop-opacity="0"/></radialGradient><ellipse class="lamplight" cx="${x}" cy="${y - 20}" rx="66" ry="48" fill="url(#lamplight)"/>` : ''}${at(x, y, TAVERN_PICTURES[castle.id]())}</g>`;
}

/** Where the road goes over the river. */
const plank = () => shape(-16, -6, 0, -11, 16, -6, 16, 3, 0, -2, -16, 3) + line(-8, -9, -8, 0) + line(8, -9, 8, 0);

/** The friend who is locked up in a castle, behind bars in its wall; or, in a room of their own, at its window, between its two shutters. */
function jail(castle: CampaignCastle, who: CrewName): string {
  const [x, y] = [spotOf(castle)[0] + wideOf(castle) * 0.27, spotOf(castle)[1] - 3];
  const bars = castle.recipe.keptIn === 'own room'
    ? [[[x - 12, y - 16], [x + 12, y - 16]], ...[-1, 1].flatMap((side) => [[[x + side * 12, y], [x + side * 20, y + 2], [x + side * 20, y - 20], [x + side * 12, y - 17]], [[x + side * 12, y - 9], [x + side * 20, y - 9]]])].map((line) => pen(line as [number, number][], 2)).join('')
    : [-6, 0, 6].map((dx) => pen([[x + dx, y], [x + dx, y - 24]], 2.4)).join('');
  return `<g class="jail" data-locked="${who}"><path class="cell" d="M${x - 12} ${y}V${y - 17}Q${x - 12} ${y - 28} ${x} ${y - 28}Q${x + 12} ${y - 28} ${x + 12} ${y - 17}V${y}Z"/>`
    + `<path class="pawn-head" style="--own:${CREW_COLOURS[who]}" transform="translate(${x} ${y - 11}) scale(17)" d="${CREW_HEADS[who]}"/>${path(bars, 'ink')}</g>`;
}

/** How much of the road to a castle is behind the crew, from 0 to 1, as they pass a place: later for one further from it. */
function alongRoad(i: number): (place: Place) => number {
  const points = roadPoints(i);
  const steps = points.slice(1).map(([x, y], k) => Math.hypot(x - points[k][0], y - points[k][1]));
  const long = steps.reduce((sum, step) => sum + step, 0);
  let gone = 0;
  const passed = points.map((point, k) => ({ point, share: (gone += steps[k - 1] ?? 0) / long }));
  return ([x, y]) => {
    const { off, share } = passed.map(({ point, share }) => ({ off: Math.hypot(x - point[0], y - point[1]), share })).reduce((best, one) => (one.off < best.off ? one : best));
    return Math.min(1, share + off / 1200);
  };
}

/** What the land has to know of the castles: which are known, whose land a place is, and where nothing can stand. */
function lieOf(known: number, isArriving: boolean): Lie {
  const roads = CASTLES.flatMap((castle, i) => [roadPoints(i), lane(castle)]).flatMap((points) => points.slice(1).flatMap(([bx, by], k) => [0, 0.25, 0.5, 0.75, 1].map((t): Place => [points[k][0] + (bx - points[k][0]) * t, points[k][1] + (by - points[k][1]) * t])));
  const near = (castle: CampaignCastle, [x, y]: Place) => { const [cx, cy] = spotOf(castle); return Math.hypot(x - cx, (y - cy - 20) * 0.9); };
  return {
    known,
    ...(isArriving && { reachedAt: alongRoad(known) }),
    whose: (place) => CASTLES.reduce((best, castle, i) => (near(castle, place) < near(CASTLES[best], place) ? i : best), 0),
    isClear: ([x, y], room) => x > 30 && x < SHEET.wide - 30 && y > 56 && y < 724 && roads.every(([rx, ry]) => Math.hypot(x - rx, y - room * 0.4 - ry) > room)
      && !(x < 300 && y < 160)
      && CASTLES.every((castle) => {
        const [[cx, cy], [tx, ty], { findAt }] = [spotOf(castle), tavernSpot(castle), CASTLE_PICTURES[castle.id]];
        return (Math.abs(x - cx) > wideOf(castle) / 2 + 24 + room / 2 || y < cy - tall(castle) - 60 || y > cy + under(castle) + room) && (Math.abs(x - tx) > 54 + room / 2 || y < ty - 66 || y > ty + 14 + room) && Math.hypot(x - cx - findAt[0], y - cy - findAt[1] + 8) > 26 + room / 2;
      }),
  };
}

const escaped = (words: string) => words.replace(/[&<>"]/g, (one) => `&#${one.charCodeAt(0)};`);

/** One of the crew as a carved pawn, its foot at 0,0. */
export const pawn = (who: CrewName): string => `<g class="pawn" data-who="${who}"><ellipse class="pawn-shade" cx="4" cy="1" rx="15" ry="5"/>`
  + '<path class="pawn-body" d="M-13 0Q-12-7-6-9Q-3-16-5-22L5-22Q3-16 6-9Q12-7 13 0Q0 5-13 0Z"/>'
  + `<path class="pawn-head" style="--own:${CREW_COLOURS[who]}" transform="translate(0 -32) scale(23)" d="${CREW_HEADS[who]}"/></g>`;

/** Where each of the crew stands by a castle: on the road before its tavern, the fox nearest. */
export function pawnSpots(castle: CampaignCastle): Place[] {
  const [x, y] = tavernSpot(castle);
  return crewOf(castle).map((_, i): Place => [x - 44 - i * 24, y + 10 + (i % 2 ? 10 : 0)]);
}

export interface MapState {
  readonly record: Pick<CampaignRecord, 'starsOf' | 'isOpen' | 'furthest'>;
  /** The address of a castle's tavern. */
  link(castle: CampaignCastle): string;
  /** Whether the crew are about to walk to the furthest castle open: it and its land are in plain ink still, each thing with when its colour comes (`data-at`). */
  readonly isArriving?: boolean;
}

/** What is said of a castle that is not open yet, when it is pressed: who of ours is in there, as its barred window shows, and which comes first. Never whose it is. */
export const farWords = (castle: CampaignCastle, furthest: CampaignCastle): string => `${castle.frees ? `${ourFirst(castle.frees)} is in there somewhere.` : 'Not yet.'} ${furthest.name} first.`;

/** The whole sheet. A castle that is open is a link, in its house's colours; one that is not is in plain ink, with a "?" for its arms. */
export function drawMap({ record, link, isArriving = false }: MapState): string {
  const furthest = CASTLES.indexOf(record.furthest);
  const lie = lieOf(furthest, isArriving);
  const roads = CASTLES.map((castle, i) => {
    const isWalked = isArriving && i === furthest;
    // The one they are walking has its colour as far as they have come: all of it is under a mask that grows.
    const road = (i > furthest || isWalked ? path(roadTo(i), 'road is-far') : '')
      + (isWalked ? `<mask id="walked" maskUnits="userSpaceOnUse" x="0" y="0" width="${SHEET.wide}" height="${SHEET.high}"><path id="walked-road" d="${roadTo(i)}"/></mask>` : '')
      + (i <= furthest ? path(roadTo(i), 'road', ` id="road-${i}"${isWalked ? ' mask="url(#walked)"' : ''}`) : '');
    return road + inked(lie, i, tavernSpot(castle), path(curve(lane(castle)), 'road is-lane'));
  }).join('');
  const castles = CASTLES.map((castle, i) => {
    const stars = record.starsOf(castle.id);
    const isOpen = record.isOpen(castle);
    const isComing = isArriving && i === furthest;
    const [x, y] = spotOf(castle);
    const row = y - tall(castle) - 10;
    const [top, half, foot] = [row - 62, Math.max(84, wideOf(castle) / 2 + 24), tavernSpot(castle)[1] + 20];
    const unknown = unknownShield(x - 44, row - 5);
    const drawn = `<rect class="press" x="${x - half}" y="${top}" width="${half * 2}" height="${foot - top}" rx="14"/>${sketch(castle, isOpen)}${castle.frees && !stars ? jail(castle, castle.frees) : ''}${tavern(castle, i === furthest)}`;
    // Nothing of whose it is, not even to be read out.
    if (!isOpen) return `<g class="castle is-plain" data-far="${castle.id}" role="img" aria-label="A castle further along the road, not open yet.${castle.frees ? ` ${ourFirst(castle.frees)} is locked up in it.` : ''}">${drawn}${unknown}</g>`;
    const said = `${castle.name}, ${castle.setting}. The house of the ${ANIMALS[castle.recipe.house]}. ${stars ? `Won, with ${stars} of 3 stars. ${NEXT_STAR[stars]}` : `Not won yet.${castle.frees ? ` ${ourFirst(castle.frees)} is locked up here.` : ''}`}`;
    return `<a class="castle${castle === record.furthest ? ' is-next' : ''}${isComing ? ' is-plain' : ''}"${isComing ? ' data-at="0.98"' : ''} data-castle="${castle.id}" style="--roof:${ROOFS[castle.recipe.house]};--stone:${STONES[castle.recipe.house]}" href="${escaped(link(castle))}" aria-label="${escaped(said)}">`
      + drawn + (isComing ? unknown : '')
      + `<text class="name" x="${x}" y="${row - 32}">${escaped(castle.name)}</text>`
      + shield(castle.recipe.house, x - 44, row - 5)
      + [0, 1, 2].map((i) => `<path class="star${i < stars ? ' is-won' : ''}" d="${filled(star(x - 9 + i * 27, row - 4, 11))}"/>`).join('')
      + '</a>';
  }).join('');
  const spots = pawnSpots(record.furthest);
  const pawns = crewOf(record.furthest).map((who, i) => `<g class="stand" data-stand="${who}" transform="translate(${spots[i][0]} ${spots[i][1]})">${pawn(who)}</g>`).join('');
  const { wide, high } = SHEET;
  return `<svg viewBox="0 0 ${wide} ${high}" role="group" aria-label="A map of the road and its castles">`
    + `<g class="land-all" aria-hidden="true">${land(lie)}</g><g aria-hidden="true">${roads}${inked(lie, ON_THE_RIVER, [1064, 584], at(1064, 584, plank()))}</g>${castles}<g class="pawns" aria-hidden="true">${pawns}</g></svg>`;
}
