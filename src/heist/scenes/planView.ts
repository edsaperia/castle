// The plan on the tavern's table between two scenes, by candlelight, as Fox tells it (docs/heist/telling.md): a side view of the
// castle for up and down, and one page beside it for the floor where it happens. Two pictures of the table made beforehand,
// one aslant and one from straight above (art/tavern/room.py), lie under one camera (table.ts); the castle in pencil and the
// strokes, the tokens and the page are drawn afresh each picture, so that they are sharp however near one comes; and the pawns
// and the paw are cut out of a picture of their own (art/tavern/pieces.py). It is no second drawing in the graphics: it costs
// a phone three pictures and one canvas.
import type { Pages } from '../../castle/pages';
import type { View } from '../../player/walk';
import { onPicture } from '../../tavern/flight';
import type { CrewName } from '../ask';
import { labelOf } from '../crewNames';
import type { Answer } from '../offering';
import { floorName } from '../places';
import { SIGN_PAINTS } from '../signColours';
import { heightOfFloor, offLine, partOf, type OnSheet, type SideStroke } from '../telling/strokes';
import type { Board, Lying, OnBoard, Step } from '../telling/board';
import { drawBars, drawRing } from './links';
import { createOfferButtons, type Asks } from './offerButtons';
import { placeLabels, type Box, type Placed } from './offerLabels';
import { besideThePage, framed, layOut, onPage, onSide, sideLines, PAGE, type PageSeen, type SideScale, type TablePlace } from './paper';
import cells from './pieces.json';
import type { Progress } from './progress';
import { goneOver, PRESSED, sketched, thickAt, wandering, type Piece } from './sketch';
import { laid, PICTURES, PITCH, project, type OnPicture, type TableCamera } from './table';
import { drawTick, drawToken } from './tokens';
import { INKS } from './words';
import above from './pictures/above.webp';
import pieces from './pictures/pieces.webp';
import slant from './pictures/slant.webp';
import './scenes.css';

/** How far each thing on the plan has got, each from 0 to 1. */
export interface Inked {
  /** How much of the table is left before the castle. */
  readonly table: number;
  /** The last scene is ticked; what it has made so for another, or who has been led off, is told. */
  readonly tick: number;
  readonly gives: number;
  /** What did not go by the plan is rubbed out, and the other line drawn. */
  readonly rubs: number;
  readonly draws: number;
  /** Which phrase of the next scene is told, from 0, and how much of it; -1 before the first. */
  readonly step: number;
  readonly share: number;
  /** The offer's two ways are drawn, or at the end the pawns go. */
  readonly on: number;
  /** The way that was pressed, and how far it is inked and the other rubbed out. */
  readonly chosen?: { readonly way: Answer; readonly share: number };
}

export interface PlanView {
  /** `asks`: the offer is answered here, by a press on one of two buttons. */
  show(progress: Progress, board: Board, asks?: Asks): void;
  /** Draws it. The whole of the sheet is at a share of 0 of the way down, and `over` at 1. */
  draw(down: number, inked: Inked, time: number): void;
  /** Which of the offer's two ways a place on the picture is on, by its words or its line, in the page's pixels. */
  wayAt(x: number, y: number): Answer | undefined;
  /** Whether its buttons can be pressed. */
  readyFor(isReady: boolean): void;
  /** Both of an offer's buttons are drawn as they stay. */
  readonly areBothShown: boolean;
  /** The lines alone, over the real castle as a view has it, so strong. */
  drawOver(view: View, strength: number): void;
  hide(): void;
  readonly isShown: boolean;
  /** How much of the castle is in sight from the picture's foot to its top at the end of the way down, in grid units. */
  readonly tall: number;
}

/** Of the castle, from the picture's foot to its top, at the end of the way down: 44 m. */
const NEAR = 22;
/** Of the table, from the picture's foot to its top, in metres: the sheet and little more; and never narrower than the sheet is. */
const FRAMED = { tall: 0.49, wide: 0.93 } as const;
/** How far below the sheet's middle the picture looks: the words are over its foot. */
const LOW = 0.035;
/** How wide the pictures of the table are laid out before they are turned, in the page's pixels. */
const LAID = 1000;
/** Pencil on blue: white for the castle, by how hard it is pressed. */
const LINE = '#dbe9f5';
const [GOLD, UNDER] = ['#ffd98a', '#10233f'] as const;
/** A press so near to a way or its words is on it, unless it is as near to the other by no more than this, in pixels. */
const [THUMB, PLAIN] = [24, 14];
/** How large the pawns are beside the pictures of them, on the side view and on a page, and how far apart they stand, in metres of the table. */
const [ON_SIDE, ON_PAGE, APART] = [0.4, 0.42, 0.027] as const;
/** And a token to each side, on the side view and on a page. */
const [SMALL, LARGE] = [0.0135, 0.018] as const;
/** From where down the picture the narrator's words are, and the offer's buttons. */
const [SAID, ASKED] = [0.8, 0.735];
/** Shares of a phrase: by when the strokes on the side view are drawn, and by when those on the page are; what it tells of besides is put down, and ringed. */
const DRAWS = { side: [0.02, 0.44], page: [0.46, 0.86], puts: [0.04, 0.2], rings: [0.22, 0.6], turns: [0, 0.16] } as const;
/** So much of a page's top is its title's, in metres of the table. */
const TITLE = 0.05;
const FLOOR_FONT = "Georgia, 'Times New Roman', serif";

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const share = (from: number, to: number, x: number) => Math.min(1, Math.max(0, (x - from) / (to - from)));
const within = ([from, to]: readonly [number, number], x: number) => share(from, to, x);
/** It comes down on the table with a little spring. */
const pops = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 0.35 * Math.sin(k * Math.PI) - (1 - k) ** 2);

/** The first part of some strokes, `part` of all their length, and where that ends. */
function partOfSide(all: readonly SideStroke[], part: number): SideStroke[] {
  const lengths = all.map(({ from, to }) => Math.hypot(to[0] - from[0], to[1] - from[1]));
  let left = lengths.reduce((sum, one) => sum + one, 0) * part;
  const some: SideStroke[] = [];
  for (const [i, stroke] of all.entries()) {
    if (left <= 0) break;
    const k = lengths[i] ? Math.min(1, left / lengths[i]) : 1;
    some.push(k < 1 ? { ...stroke, to: [mix(stroke.from[0], stroke.to[0], k), mix(stroke.from[1], stroke.to[1], k)] } : stroke);
    left -= lengths[i];
  }
  return some;
}

/** `own` is the table of the tavern they set out from; without it, or if it cannot be had, it is the smoky corner's, which the site always keeps. */
export function createPlanView(canvas: HTMLCanvasElement, own?: { readonly slant: string; readonly above: string }, answer: (way: Answer) => void = () => {}): PlanView {
  const box = document.createElement('div');
  box.id = 'heist-plan';
  box.hidden = true;
  const corner = { slant, above };
  const picture = (name: 'slant' | 'above') => {
    const { aspect } = PICTURES[name];
    const one = document.createElement('img');
    // Both from one table, or neither: the way down goes from the one to the other.
    if (own) one.addEventListener('error', () => { tables[0].src = corner.slant; tables[1].src = corner.above; }, { once: true });
    [one.alt, one.decoding, one.src] = ['', 'async', (own ?? corner)[name]];
    Object.assign(one.style, { width: `${LAID}px`, height: `${LAID / aspect}px` });
    return one;
  };
  const tables: readonly [HTMLImageElement, HTMLImageElement] = [picture('slant'), picture('above')];
  const cut = new Image();
  cut.src = pieces;
  const glow = document.createElement('div');
  glow.className = 'glow';
  const canvasOf = document.createElement('canvas');
  box.append(...tables, canvasOf, glow);
  canvas.after(box);
  const pen = canvasOf.getContext('2d')!;
  const buttons = createOfferButtons(box, answer);

  let progress: Progress | undefined;
  let board: Board | undefined;
  let pages: Pages | undefined;
  /** The castle's lines in pencil: from the side, its edge from above, and each floor's as it is turned to. */
  let front: { readonly lines: readonly Piece[]; readonly floors: readonly Piece[]; readonly ground: readonly Piece[]; readonly scale: SideScale } | undefined;
  let outline: Piece[] = [];
  const floors = new Map<number | 'roofs', Piece[]>();
  let asks: Asks | undefined;
  let [wide, high, dense] = [1, 1, 1];
  let areBothShown = false;
  let labels: { readonly of: string; readonly all: readonly Placed[] } | undefined;
  /** The offer's two ways as last drawn, on the picture. */
  let drawn: (readonly OnPicture[])[] = [];
  /** The page that lies there, as last drawn, for the way down into it. */
  let lies: { readonly step: Step; readonly seen: PageSeen } | undefined;
  let camera: TableCamera = { at: [0, 0], pitch: PITCH.slant, tall: 1 };

  function fit() {
    Object.assign(box.style, { left: `${canvas.offsetLeft}px`, top: `${canvas.offsetTop}px`, width: `${canvas.offsetWidth}px`, height: `${canvas.offsetHeight}px` });
    [wide, high, dense] = [canvas.offsetWidth, canvas.offsetHeight, Math.min(2, devicePixelRatio)];
    const [w, h] = [Math.round(wide * dense), Math.round(high * dense)];
    if (canvasOf.width !== w || canvasOf.height !== h) [canvasOf.width, canvasOf.height] = [w, h];
    pen.setTransform(dense, 0, 0, dense, 0, 0);
    pen.clearRect(0, 0, wide, high);
    pen.globalAlpha = 1;
    pen.lineCap = pen.lineJoin = 'round';
  }

  /** Where a place of the table is on the picture, in metres from the sheet's middle, and how many pixels a metre is there. */
  let on: ReturnType<typeof project> = project(camera, 1, 1);
  type Put = (place: OnSheet) => OnPicture;
  const at = ([x, y]: TablePlace, lift = 0) => on(x, y, lift);

  function trace(put: Put, line: readonly OnSheet[], isOn = false) {
    if (!isOn) pen.beginPath();
    line.forEach((place, i) => pen[i ? 'lineTo' : 'moveTo'](...put(place)));
  }
  function stroke(put: Put, line: readonly OnSheet[], colour: string, thick: number, alpha: number) {
    if (line.length < 2) return;
    trace(put, line);
    [pen.strokeStyle, pen.lineWidth, pen.globalAlpha] = [colour, thick, alpha];
    pen.stroke();
  }
  /** Walls, by how hard the pencil is pressed. */
  function pencil(put: Put, all: readonly Piece[], thick: number, strength = 1) {
    PRESSED.forEach((alpha, press) => {
      pen.beginPath();
      for (const one of all) if (one.press === press) trace(put, one.points, true);
      [pen.strokeStyle, pen.lineWidth, pen.globalAlpha] = [LINE, thick * thickAt(press), alpha * strength];
      pen.stroke();
    });
  }
  /** Coloured pencil: dark under it, so that it is told from the walls, and gone over twice. */
  function inked(put: Put, line: readonly OnSheet[], ink: string, thick: number, alpha = 1, dots?: readonly [number, number]) {
    if (line.length < 2) return;
    pen.setLineDash(dots ? [...dots] : []);
    stroke(put, line, UNDER, thick * 1.9, 0.55 * alpha);
    stroke(put, line, ink, thick, alpha);
    if (!dots) stroke(put, goneOver(line), ink, thick * 0.5, 0.6 * alpha);
    pen.setLineDash([]);
  }
  const sideInk = (all: readonly SideStroke[], put: Put, ink: string, thick: number, alpha = 1) => {
    for (const { from, to, isDotted } of all) inked(put, isDotted ? [from, to] : wandering([from, to]), ink, thick, alpha, isDotted ? [0.1, thick * 2.1] : undefined);
  };

  /** A pawn, a paw or a thing out of the picture of them, its foot or its pencil's point at a place, a metre of the table being so many pixels. */
  function lay({ at: [left, top], size: [w, h], across, foot }: (typeof cells)['thing']['key'], [x, y]: OnPicture, metre: number, alpha = 1, isTurned = false, tilt = 0) {
    if (!cut.complete || !cut.naturalWidth || alpha <= 0) return;
    const size = (across * metre) / w;
    pen.save();
    pen.globalAlpha = alpha;
    pen.translate(x, y);
    if (tilt) pen.rotate(tilt);
    pen.scale(isTurned ? -size : size, size);
    pen.drawImage(cut, left, top, w, h, -foot[0], -foot[1], w, h);
    pen.restore();
  }
  /** Something put down at a place: a coin or a slate with strokes on it, or a guard, who is a pawn himself. */
  function putDown({ token, isPrize = false, kind, state }: Pick<Lying, 'token' | 'isPrize' | 'kind' | 'state'>, [x, y]: OnPicture, metre: number, size: number, { alpha = 1, lit = state === 'used' ? 1 : 0, k = 1 } = {}) {
    const grown = pops(k);
    if (grown <= 0 || alpha <= 0) return;
    const drop = (1 - Math.min(1, k)) * size * metre * 2;
    if (token === 'friend') return;
    drawToken(pen, token, [x, y - drop], size * metre * grown * (isPrize ? 1.35 : 1), { alpha, isPrize, lit, ...(kind && { kind }) });
  }

  /** The castle from the front, on the sheet's left, or over all of it where there is no page. */
  function drawFront(put: Put, thick: number, strength: number) {
    const { lines, floors: between, ground, scale } = front!;
    // What is stone, a little lighter than the paper.
    pen.beginPath();
    for (const { floor, left, right } of pages!.side.blocks) {
      const [low, top] = [heightOfFloor(floor), heightOfFloor(floor + 1)].map((one) => one * scale.steep);
      trace(put, [[left, low], [right, low], [right, top], [left, top]], true);
      pen.closePath();
    }
    [pen.fillStyle, pen.globalAlpha] = ['#cfe4f5', 0.07 * strength];
    pen.fill();
    pencil(put, between, thick * 0.7, 0.42 * strength);
    pencil(put, lines, thick, strength);
    pencil(put, ground, thick * 1.25, strength);
  }

  /** The page: a sheet of its own, with the floor on it, the room that they are on their way to, and the shield by its door. */
  function drawPage(step: Step, seen: PageSeen, comes: number, opened: number, thick: number, strength: number): Put {
    const page = step.page!;
    const slide = (1 - ease(comes)) * 0.7;
    const put: Put = (place) => { const [x, y] = onPage(seen, place, 1 - opened); return at([x + slide, y]).at; };
    // On its way down into it, it is all the table there is.
    const grown = 1 + 9 * opened ** 3;
    const corners = PAGE.corners.map(([x, y]): OnPicture => { const [u, v] = besideThePage([x * grown, y * grown], 1 - opened); return at([u + slide, v]).at; });
    const around = (by: number) => { pen.beginPath(); corners.forEach(([x, y], i) => pen[i ? 'lineTo' : 'moveTo'](x + by, y + by * 1.3)); pen.closePath(); };
    pen.save();
    pen.globalAlpha = 0.4 * strength;
    pen.fillStyle = '#040a14';
    around(7); pen.fill();
    pen.globalAlpha = strength;
    around(0);
    const shade = pen.createLinearGradient(...corners[3], ...corners[1]);
    shade.addColorStop(0, '#4d7893'); shade.addColorStop(1, '#2f526b');
    pen.fillStyle = shade;
    pen.fill();
    pen.save();
    // Its title has the top of it, clear of the walls.
    const [left, right] = [[-1, 1], [1, 1]].map(([side]): OnPicture => { const [u, v] = besideThePage([(side * PAGE.wide * grown) / 2, (PAGE.high / 2 - TITLE) * grown + PAGE.high * opened * 2], 1 - opened); return at([u + slide, v]).at; });
    pen.beginPath(); [corners[0], corners[1], right, left].forEach(([x, y], i) => pen[i ? 'lineTo' : 'moveTo'](x, y)); pen.closePath();
    pen.clip();

    const room = page.room !== undefined ? pages!.rooms.get(page.room) : undefined;
    if (room) {
      pen.beginPath();
      for (const cell of room.cells) { trace(put, cell, true); pen.closePath(); }
      [pen.fillStyle, pen.globalAlpha] = ['#f0c05a', 0.55 * strength];
      pen.fill();
      // What stands in it, by which it is known again.
      for (const thing of room.things) {
        trace(put, thing); pen.closePath();
        [pen.fillStyle, pen.globalAlpha] = ['#7a5a22', 0.55 * strength]; pen.fill();
        [pen.strokeStyle, pen.lineWidth, pen.globalAlpha] = ['#fff4d2', Math.max(0.8, thick * 0.6), 0.9 * strength]; pen.stroke();
      }
    }
    const { floor } = page;
    if (!floors.has(floor)) floors.set(floor, floor === 'roofs' ? pages!.side.blocks.flatMap(() => []) : sketched(pages!.floors.get(floor) ?? []));
    // From above, over the roofs: every floor's edge, the lower the fainter.
    if (floor === 'roofs') for (let k = 1; k <= pages!.side.highest; k++) {
      if (!floors.has(k)) floors.set(k, sketched(pages!.floors.get(k) ?? []));
      if (k === pages!.side.highest || k % 2 === 0) pencil(put, floors.get(k)!, thick * 0.55, 0.28 * strength);
    }
    pencil(put, floors.get(floor)!, thick * 0.8, 0.72 * strength);
    pencil(put, outline, thick * (floor === 'roofs' ? 1.5 : 0.7), (floor === 'roofs' ? 1 : 0.4) * strength);
    if (page.shield) {
      const [x, y] = put(page.shield.at);
      const size = Math.max(5.5, thick * 3.4);
      pen.beginPath();
      pen.moveTo(x - size, y - size); pen.lineTo(x + size, y - size); pen.quadraticCurveTo(x + size, y + size * 0.6, x, y + size * 1.25); pen.quadraticCurveTo(x - size, y + size * 0.6, x - size, y - size);
      pen.closePath();
      [pen.fillStyle, pen.strokeStyle, pen.lineWidth, pen.globalAlpha] = [`#${SIGN_PAINTS[page.shield.colour].toString(16).padStart(6, '0')}`, '#f4efe0', 1.4, strength];
      pen.fill(); pen.stroke();
    }
    pen.restore();
    if (opened < 0.2) drawTitle(step, slide, strength * (1 - opened * 5));
    return put;
  }
  function drawTitle({ page }: Step, slide: number, strength: number) {
    const [x, y] = besideThePage([-PAGE.wide / 2 + 0.016, PAGE.high / 2 - 0.028], 1);
    const { at: [left, top], metre } = at([x + slide, y]);
    const size = Math.max(14, metre * 0.0245);
    pen.save();
    [pen.textAlign, pen.textBaseline, pen.globalAlpha] = ['left', 'middle', strength];
    pen.font = `italic ${size}px ${FLOOR_FONT}`;
    const floor = page!.floor === 'roofs' ? 'Over the roofs' : `The ${floorName(page!.floor)}`;
    pen.fillStyle = '#eaf2f8';
    pen.fillText(floor, left, top);
    if (page!.name) {
      const after = pen.measureText(`${floor}  `).width;
      pen.fillStyle = GOLD;
      pen.fillText(page!.name, left + after, top);
    }
    pen.restore();
  }

  /** Where a phrase is told on the page: only what is on its floor, and in sight there. */
  const isOnPage = (step: Step | undefined, seen: PageSeen | undefined, { at: place, floor }: OnBoard) => {
    if (!step || !seen || (step.page!.floor !== floor && step.page!.floor !== 'roofs')) return false;
    const [x, y] = onPage(seen, place, 0);
    return Math.abs(x - PAGE.at[0]) < PAGE.wide / 2 - 0.02 && y - PAGE.at[1] < PAGE.high / 2 - TITLE && PAGE.at[1] - y < PAGE.high / 2 - 0.02;
  };

  /** The offer: the way out from where they are, and the way further in, both from the side. */
  function drawOffer(put: Put, thick: number, inkOn: number, chosen: Inked['chosen'], pawns: readonly Box[]) {
    const { offer } = progress!;
    if (!offer) return;
    const ink = INKS[offer.who];
    const isLeft = (way: Answer) => (chosen && chosen.way !== way ? 1 - ease(chosen.share * 1.6) : 1);
    const both = [['out', offer.out, ease(inkOn * 2), 'Leave'], ['deeper', offer.deeper, ease(inkOn * 2 - 1), offer.title]] as const;
    drawn = both.map(([, all]) => all.flatMap(({ from, to }) => [put(from), put(to)]));
    for (const [way, all, far] of both) sideInk(partOfSide(all, far), put, asks && chosen?.way !== way ? LINE : ink, thick * 1.2, (asks && !chosen ? 0.85 : 1) * isLeft(way));
    const size = Math.max(17, thick * 8);
    pen.font = `italic 600 ${size}px ${FLOOR_FONT}`;
    const of = `${wide} ${high} ${size}`;
    if (labels?.of !== of) {
      const [left, right, top, foot] = [wide * 0.05, wide * 0.95, high * 0.06, high * (asks ? ASKED : SAID)];
      const xs = pages!.side.blocks.flatMap((one) => [put([one.left, 0])[0], put([one.right, 0])[0]]);
      const [lowest, highest] = [put([0, heightOfFloor(pages!.side.lowest) * front!.scale.steep])[1], put([0, heightOfFloor(pages!.side.highest + 1) * front!.scale.steep])[1]];
      labels = { of, all: placeLabels(both.map(([, all, , words]) => ({ wide: pen.measureText(words).width, high: size, end: put(all.at(-1)?.to ?? [0, 0]) })), { left, right, top, foot }, { left: Math.min(...xs), right: Math.max(...xs), top: highest, foot: lowest }, pawns) };
    }
    both.forEach(([way, , far, words], i) => {
      const alpha = Math.min(1, far * 2) * isLeft(way);
      if (alpha <= 0) return;
      const { box: { left, top, foot }, line } = labels!.all[i];
      stroke((place) => place, line, UNDER, 4, alpha);
      stroke((place) => place, line, ink, 1.6, alpha);
      [pen.textAlign, pen.textBaseline, pen.lineWidth, pen.strokeStyle, pen.fillStyle, pen.globalAlpha] = ['left', 'middle', 6, UNDER, ink, alpha];
      pen.strokeText(words, left, (top + foot) / 2);
      pen.fillText(words, left, (top + foot) / 2);
    });
    if (asks && !chosen) {
      const strengths = both.map(([, , far]) => Math.min(1, far * 2));
      areBothShown = strengths.every((one) => one === 1);
      buttons.show(asks, strengths, ink);
    }
  }

  /** Fox's paw, with its pencil at a place: from his own side of the table, or from the other for what is too far off for his arm. */
  function paw([x, y]: OnPicture, metre: number, isIn: number, hop = 0) {
    if (isIn <= 0) return;
    const isAcross = x > wide * 0.52;
    const { size: [w], foot, across } = cells.paw.fox;
    // Long enough to come in from the picture's own edge.
    const arm = ((across * metre) / w) * foot[0];
    const long = Math.max(1, Math.min(1.35, ((isAcross ? wide - x : x) + 12) / arm));
    const off = (1 - ease(isIn)) * wide * 0.6;
    lay(cells.paw.fox, [x + off * (isAcross ? 1 : -1), y - off * 0.45 - hop * metre], metre * long, Math.min(1, isIn * 3), isAcross);
  }

  function drawAll(ink: Inked, down: number, time: number) {
    const { steps, past, lies: before, friend } = board!;
    const { pawns, caught, sprung, bend, offer, isSeen } = progress!;
    const nth = Math.min(ink.step, steps.length - 1);
    /** The last page that was turned to, up to now, and the one that it lies over. */
    const turned = steps.slice(0, nth + 1).flatMap((step, i) => (step.page ? [{ step, i }] : []));
    const [now, under] = [turned.at(-1), turned.at(-2)];
    const comes = now ? (now.i === nth ? within(DRAWS.turns, ink.share) : 1) : 0;
    // The side view makes room for the first of them.
    const isBeside = bend ? 1 : now ? (under ? 1 : ease(comes)) : 0;
    const stands = 1 - share(0.3, 0.7, down);
    const strength = 1 - share(0.05, 0.45, down);
    const { scale } = front!;
    const side = layOut(scale, isBeside, asks !== undefined);
    const metre = at([0, 0]).metre;
    const thick = Math.max(1.2, Math.min(2.6, metre * 0.0026));
    const put: Put = ([u, h]) => at(onSide(side, [u, h])).at;
    // The strokes are told in floors' heights: steep, as the view is drawn.
    const steep: Put = ([u, h]) => put([u, h * scale.steep]);
    const sideOf = ({ at: [u], floor }: OnBoard): OnPicture => steep([u, heightOfFloor(floor)]);

    if (strength > 0) {
      drawFront(put, thick, strength);
      // The scenes of this round that are done, faintly, each with its tick; the last of them is ticked now.
      // At the end of it all, they are the picture.
      const faint = steps.length || offer ? 0.3 : 0.7;
      past.forEach((one, i) => {
        const isLast = i === past.length - 1 && !isSeen;
        sideInk(one.side, steep, INKS[one.who], thick * 0.9, (isLast ? 0.75 - 0.4 * share(0, 0.3, ink.step + ink.share) : faint) * strength);
        const [x, y] = sideOf(one.end);
        pen.globalAlpha = strength;
        drawTick(pen, [x, y - SMALL * metre], SMALL * metre * 0.95, (isLast ? ink.tick : 1) * strength);
      });
    }

    const told = steps.slice(0, nth + 1);
    const done = (i: number) => (i < nth ? 1 : ink.share);
    const usedNow = new Set(told.flatMap(({ tokens }) => tokens.map(({ id }) => id)));
    /* Where the pawns stand on the side view, beside each other where they are in one place. */
    // Whoever begins elsewhere than they stood goes over to there first.
    const gone = nth < 0 ? 0 : nth === 0 ? ease(share(0, 0.25, ink.share)) : 1;
    const placed = [...pawns.map(({ who, goes, from, ...own }) => ({ who, goes, own: from && gone < 1 ? { floor: gone < 0.5 ? from.floor : own.floor, at: [mix(from.at[0], own.at[0], gone), mix(from.at[1], own.at[1], gone)] as OnSheet } : own })), ...(friend && !pawns.some(({ who }) => who === friend.who) ? [{ who: friend.who, goes: undefined, own: friend as OnBoard }] : [])];
    const xs = placed.map(({ own }) => onSide(side, [own.at[0], heightOfFloor(own.floor) * scale.steep]));
    for (let turn = 0; turn < 10; turn++) xs.forEach((a, i) => xs.slice(i + 1).forEach((b, j) => {
      const by = APART - Math.abs(b[0] - a[0]);
      if (by <= 0 || Math.abs(a[1] - b[1]) > 0.02) return;
      const to = b[0] >= a[0] ? 1 : -1;
      [xs[i], xs[i + 1 + j]] = [[a[0] - (by / 2) * to, a[1]], [b[0] + (by / 2) * to, b[1]]];
    }));
    /** Where a token lies there: beside whoever stands in its place, and beside those that lie there already. */
    let taken: { readonly x: number; readonly y: number; readonly by: number }[] = [];
    const beside = (one: OnBoard, size: number): OnPicture => {
      const [x, y] = onSide(side, [one.at[0], heightOfFloor(one.floor) * scale.steep]);
      const own = size * 1.05;
      const hits = (to: number) => taken.some((other) => Math.abs(other.y - y) < 0.012 && Math.abs(other.x - to) < other.by + own);
      let to = x;
      for (let k = 1; k < 24 && hits(to); k++) to = x + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * own * 0.5;
      taken.push({ x: to, y, by: own });
      return at([to, y + own]).at;
    };
    const drawTokens = () => {
      taken = xs.map(([x, y]) => ({ x, y, by: 0.0135 }));
      // What lay there before, but for what is told of now; new since the last scene, it is put down and ringed.
      for (const one of before) {
        if (usedNow.has(one.id)) continue;
        const isNew = one.state === 'set up' && progress!.isGiving && ink.gives < 1;
        putDown(one, beside(one, SMALL), metre, SMALL, { alpha: strength * (one.state === 'set up' ? 1 : 0.92), k: isNew ? share(0, 0.35, ink.gives) : 1, lit: isNew ? Math.sin(Math.PI * ink.gives) : 0 });
      }
      told.forEach((step, i) => step.tokens.forEach((one, n) => {
        // As it was told of last: a lock that is picked, and then the door hauled open.
        if (told.slice(i + 1).some(({ tokens }, j) => done(i + 1 + j) > DRAWS.puts[1] && tokens.some(({ id }) => id === one.id))) return;
        const k = within([DRAWS.puts[0] + n * 0.05, DRAWS.puts[1] + n * 0.05], step.side.length ? share(0.3, 1, done(i)) : done(i));
        const lit = one.state === 'used' ? (i === nth ? 0.6 + 0.4 * Math.sin(time * 5) : 0.6) : 0;
        putDown(one, beside(one, SMALL * 1.12), metre, SMALL * 1.12, { alpha: strength, k, lit });
      }));
    };

    /** The phrases that are told while a page lies there. */
    const onIt = (from: number) => { const next = steps.findIndex((step, i) => i > from && step.page); return steps.slice(from, next < 0 ? undefined : next); };
    let page: Put | undefined;
    if (now) {
      const seen = framed(pages!, now.step, onIt(now.i));
      if (under && comes < 1) drawPage(under.step, framed(pages!, under.step, onIt(under.i)), 1, 0, thick, 1);
      lies = { step: now.step, seen };
      page = drawPage(now.step, seen, comes, ease(share(0.1, 0.9, down)), thick, ink.table < 1 ? Math.max(ink.table, 0) : 1);
    }
    drawTokens();

    /** Where the paw is, and whether it draws. */
    let tip: { readonly at: OnPicture; readonly isDrawing: boolean } | undefined;
    if (nth >= 0 && strength > 0) {
      told.forEach((step, i) => {
        const [far, near] = [ease(within(DRAWS.side, done(i))), ease(within(step.side.length ? DRAWS.page : DRAWS.side, done(i)))];
        const own = partOfSide(step.side, far);
        sideInk(own, steep, INKS[step.who], thick * 1.35, strength);
        if (i === nth && step.side.length && far < 1) tip = { at: steep(own.at(-1)?.to ?? step.side[0].from), isDrawing: true };
        // On the page that lies there now: its own strokes, and of any phrase since it was turned to.
        const isHere = now !== undefined && i >= now.i;
        if (page && isHere && step.line.length > 1) {
          pen.save();
          const line = step.isAir ? step.line : wandering(step.line);
          inked(page, partOf(line, near), INKS[step.who], thick * 1.7, 1, step.isAir ? [0.1, thick * 3.4] : undefined);
          pen.restore();
          if (i === nth && (far >= 1 || !step.side.length)) tip = { at: page(partOf(line, near).at(-1)!), isDrawing: near < 1 };
        }
      });
      // On the page: what is told of on its floor, larger, and the ring round what they are there for.
      if (page && now && comes >= 1) told.forEach((step, i) => {
        if (i < now.i) return;
        step.tokens.forEach((one, n) => {
          if (!isOnPage(now.step, lies!.seen, one)) return;
          const k = within([DRAWS.puts[0] + n * 0.05, DRAWS.puts[1] + n * 0.05], step.side.length ? share(0.5, 1, done(i)) : done(i));
          const [x, y] = page!(one.at);
          putDown(one, [x, y], metre, LARGE, { k, lit: one.state === 'used' ? 0.7 : 0, alpha: strength });
          if (i === nth && k > 0 && !step.line.length) tip ??= { at: [x, y], isDrawing: false };
        });
        if (step.ring && isOnPage(now.step, lies!.seen, step.ring)) {
          const round = within(DRAWS.rings, done(i));
          const [x, y] = page!(step.ring.at);
          drawRing(pen, [x, y], LARGE * metre * 1.75, '#fff3c4', thick * 1.25 * strength, round);
          if (i === nth && round > 0 && round < 1) { const a = -1.2 + round * 1.13 * 2 * Math.PI; tip = { at: [x + LARGE * metre * 1.75 * Math.cos(a), y + LARGE * metre * 1.4 * Math.sin(a)], isDrawing: true }; }
        }
      });
      // What has no place on the page is told on the side view.
      const step = steps[nth];
      if (!tip && step.tokens.length) { const [x, y] = sideOf(step.tokens[0]); tip = { at: [x, y - SMALL * metre], isDrawing: false }; }
      if (!tip && step.ring) tip = { at: sideOf(step.ring), isDrawing: false };
    }

    if (bend) {
      // The line that was is rubbed out on the page of its floor, and the other drawn, by Fox, whose plan it is.
      const step: Step = { words: '', who: bend.now.who, side: [], line: bend.now.line, isWhole: true, tokens: [], page: { floor: bend.floor } };
      const seen = framed(pages!, { ...step, line: [...bend.was.line, ...bend.now.line] }, []);
      if (!now) {
        const own = drawPage(step, seen, 1, 0, thick, 1);
        lies = { step, seen };
        const [was, instead] = [bend.was.line, bend.now.line].map((line) => wandering(line));
        stroke(own, was, INKS[bend.was.who], thick * 3, 0.12 * ink.rubs);
        inked(own, partOf(was, 1 - ink.rubs), INKS[bend.was.who], thick * 1.6);
        inked(own, partOf(instead, ink.draws), INKS[bend.now.who], thick * 1.7);
        const [left, drew] = [partOf(was, 1 - ink.rubs).at(-1), partOf(instead, ink.draws).at(-1)];
        const place = ink.rubs < 1 ? left : drew;
        if (place && ink.draws < 1) tip = { at: own(place), isDrawing: true };
      }
    }

    // The pawns, beside each other where they are in one place, and whoever is locked up behind their bars.
    const boxes: Box[] = [];
    if (stands > 0) {
      placed.forEach(({ who, goes }, i) => {
        let [x, y] = xs[i];
        let lift = 0;
        if (goes) x += (goes === 'left' ? -1 : 1) * 1.1 * ease(share(0.08 + i * 0.1, 0.6 + i * 0.1, ink.on));
        if (caught?.isNew && caught.who === who) {
          // Led off by a guard, from where he had them.
          const [fx, fy] = onSide(side, [caught.at.at[0], heightOfFloor(caught.at.floor) * scale.steep]);
          const k = ease(share(0.3, 0.74, ink.gives));
          [x, y] = [mix(fx, x, k), mix(fy, y, k)];
          const guard = at([x + 0.034, y]);
          lay(cells.thing.guard, guard.at, guard.metre * ON_SIDE, stands * Math.min(share(0.02, 0.14, ink.gives), 1 - share(0, 0.3, ink.step + ink.share)));
        }
        if (sprung === who) lift = 0.12 * (1 - ease(share(0.1, 0.4, ink.gives)));
        // Whoever is next gives a hop as they are spoken of.
        if (nth === 0 && steps[0].who === who) lift = Math.max(lift, 0.016 * Math.max(0, Math.sin(Math.PI * share(0, 0.18, ink.share))));
        const to = at([x, y], lift);
        const isBehindBars = friend?.who === who && !pawns.some((one) => one.who === who);
        const isTold = steps[nth]?.who === who || nth < 0 || offer?.who === who;
        // Whoever it is told of stands on a ring of their own colour.
        if (nth >= 0 && steps[nth].who === who) { pen.beginPath(); pen.ellipse(to.at[0], at([x, y]).at[1], to.metre * 0.019, to.metre * 0.0085, 0, 0, 7); [pen.strokeStyle, pen.lineWidth, pen.globalAlpha] = [INKS[who], thick * 1.2, strength]; pen.stroke(); }
        lay(cells.pawn[who], to.at, to.metre * ON_SIDE, stands * strength * (sprung === who ? share(0.05, 0.2, ink.gives) : 1) * (isTold || isBehindBars ? 1 : 0.8));
        boxes.push({ left: to.at[0] - 0.024 * metre, right: to.at[0] + 0.024 * metre, top: to.at[1] - 0.055 * metre, foot: to.at[1] + 0.012 * metre });
        if (isBehindBars || caught?.who === who) { pen.save(); pen.globalAlpha = strength; drawBars(pen, to.at, 0.062 * metre, caught?.isNew ? share(0.76, 1, ink.gives) : strength); pen.restore(); }
      });
      // And on the page, whoever it is told of, where they come on to its floor.
      if (page && now && comes >= 1) {
        const step = onIt(now.i).find(({ line }) => line.length);
        const [first] = step?.line ?? [];
        if (step && first && !step.isAir) {
          const k = share(step.side.length ? DRAWS.page[0] - 0.06 : 0, step.side.length ? DRAWS.page[0] + 0.04 : 0.1, now.i === nth ? ink.share : 1);
          const foot = page(first);
          if (!step.isWhole) drawStair(foot, thick, k * strength);
          lay(cells.pawn[step.who], [foot[0], foot[1] - (1 - ease(k)) * 24], metre * ON_PAGE, k * stands * strength);
          // Who it is, as they are first spoken of: "I" is nobody yet to whoever has not seen him before.
          if (now.i === nth && !(asks && ink.chosen)) written(labelOf(step.who), [foot[0], foot[1] + 13], k * stands * strength);
        }
      }
    }
    if (strength > 0) {
      // The rooms on the way, each as it is named: on the page, or from the side where they are on another floor.
      const lines = new Map<number, number>();
      told.forEach((step, i) => step.rooms?.forEach((room, n) => {
        const k = share((n / step.rooms!.length) * 0.8, (n / step.rooms!.length) * 0.8 + 0.15, done(i));
        if (k <= 0) return;
        const isHere = page && now && comes >= 1 && i >= now.i && isOnPage(now.step, lies!.seen, room);
        if (isHere) return written(room.name, page!(room.at), k * strength);
        // From the side only as they are named, two on a floor one over the other.
        if (i !== nth) return;
        const over = lines.get(room.floor) ?? 0;
        lines.set(room.floor, over + 1);
        const [x, y] = sideOf(room);
        written(room.name, [x, y - 9 - over * 15], k * strength);
      }));
    }
    if (offer) drawOffer(steep, thick, ink.on, ink.chosen, boxes);
    if (down > 0 || ink.chosen) buttons.hide();
    if (tip && strength > 0) paw(tip.at, metre, Math.min(share(0, 0.1, nth === 0 ? ink.share : 1), 1 - down * 6, nth === steps.length - 1 && !bend ? 1 - share(0.93, 1, ink.share) : 1), tip.isDrawing ? 0.003 * Math.abs(Math.sin(time * 17)) : 0.007 * Math.abs(Math.sin(time * 6)));
    return page;
  }

  /** What a room is called, by hand, over what is drawn there. */
  function written(words: string, [x, y]: OnPicture, alpha: number) {
    pen.save();
    [pen.font, pen.textAlign, pen.textBaseline, pen.globalAlpha, pen.lineWidth, pen.strokeStyle, pen.fillStyle] = [`italic 13px ${FLOOR_FONT}`, 'center', 'middle', alpha, 4, UNDER, '#fff0c9'];
    pen.strokeText(words, x, y);
    pen.fillText(words, x, y);
    pen.restore();
  }

  /** The steps of a stair that they come off, on a page: a small wheel. */
  function drawStair([x, y]: OnPicture, thick: number, alpha: number) {
    pen.save();
    [pen.strokeStyle, pen.lineWidth, pen.globalAlpha] = [LINE, thick * 0.7, alpha * 0.9];
    pen.beginPath(); pen.ellipse(x, y, thick * 5, thick * 4, 0, 0, 7);
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; pen.moveTo(x, y); pen.lineTo(x + Math.cos(a) * thick * 5, y + Math.sin(a) * thick * 4); }
    pen.stroke();
    pen.restore();
  }

  /** One of the crew over the roofs of the real castle, by a ring in their colour, where the picture comes down. */
  function spotted([x, y]: OnPicture, who: CrewName, alpha: number) {
    pen.save();
    for (const [colour, thick] of [[UNDER, 6], [INKS[who], 3]] as const) {
      pen.beginPath(); pen.arc(x, y, 16, 0, 7);
      [pen.strokeStyle, pen.lineWidth, pen.globalAlpha] = [colour, thick, alpha];
      pen.stroke();
    }
    pen.restore();
  }

  const middle = (): OnSheet => { const { left, right, low, top } = pages!.extent; return [(left + right) / 2, (low + top) / 2]; };

  return {
    get isShown() { return !box.hidden; },
    tall: NEAR,
    show(how, next, asked) {
      areBothShown = false;
      buttons.hide();
      if (pages !== next.pages) {
        pages = next.pages;
        const { lines, floors: between, ground, scale } = sideLines(pages);
        front = { lines: sketched(lines), floors: sketched(between), ground: sketched(ground), scale };
        outline = sketched(pages.outline);
        floors.clear();
      }
      [progress, board, asks, labels, lies] = [how, next, asked, undefined, undefined];
      box.hidden = false;
      fit();
    },
    draw(down, ink, time) {
      if (!progress || !board || !pages) return;
      fit();
      const to = progress.next?.at ?? middle();
      // Up over it first, then to the place, and then down, or the place would fly off the side.
      const [tips, goes, k] = [ease(share(0, 0.5, down)), ease(share(0.08, 0.85, down)), ease(share(0.12, 1, down))];
      const opened = ease(share(0.1, 0.9, down));
      // Into the page that lies there; or with none, straight down over the castle on the sheet.
      const seen = lies?.seen ?? framed(pages, { words: '', who: 'fox', side: [], line: [], isWhole: true, tokens: [], page: { floor: 'roofs' } }, []);
      const [x, y] = onPage(seen, to, 1 - opened);
      const sheet = Math.max(FRAMED.tall, (FRAMED.wide * high) / wide);
      camera = {
        at: [mix(Math.sin(time * 0.5) * 0.002, x, goes), mix(Math.sin(time * 0.37) * 0.0015 - LOW, y, goes)],
        pitch: mix(PITCH.slant, PITCH.above, tips), tall: Math.exp(mix(Math.log(sheet), Math.log(NEAR * seen.scale), k)),
      };
      on = project(camera, wide, high);
      const over = ease(share(0.25, 0.85, tips));
      ([[tables[0], PICTURES.slant, over < 1 ? 1 : 0], [tables[1], PICTURES.above, over]] as const).forEach(([one, table, alpha]) => {
        one.style.opacity = String(alpha * ink.table);
        if (alpha > 0) one.style.transform = laid(table, camera, wide, high, LAID);
      });
      // The candle is over the sheet's top: a flicker over all of it.
      glow.style.opacity = String((0.16 + 0.05 * Math.sin(time * 7.3) * Math.sin(time * 3.1) + 0.03 * Math.sin(time * 19)) * ink.table);
      const page = drawAll(ink, down, time);
      const { next } = progress;
      if (next && page && down > 0.4) spotted(page(next.at), next.who, share(0.4, 0.8, down));
    },
    drawOver(view, strength) {
      if (!progress || !pages) return;
      fit();
      for (const one of tables) one.style.opacity = '0';
      glow.style.opacity = '0';
      box.style.opacity = String(strength);
      if (strength <= 0) return;
      const over = onPicture(view, wide, high);
      const put: Put = ([a, b]) => over({ x: (a + b) * Math.SQRT1_2, y: 0, z: -(b - a) * Math.SQRT1_2 }) ?? [-1e4, -1e4];
      const floor = lies?.step.page!.floor;
      const thick = Math.max(1.3, Math.min(3.2, (high / NEAR) * 0.19));
      if (floor !== undefined && floors.has(floor)) pencil(put, floors.get(floor)!, thick * 0.75);
      pencil(put, outline, thick * 1.35);
      const { next } = progress;
      if (next) spotted(put(next.at), next.who, 1);
    },
    readyFor: (isReady) => buttons.readyFor(isReady),
    get areBothShown() { return areBothShown; },
    wayAt(x, y) {
      if (!asks || !labels || drawn.length < 2) return undefined;
      const far = drawn.map((line, i) => {
        const { left, right, top, foot } = labels!.all[i].box;
        const toWords = Math.hypot(Math.max(0, left - x, x - right), Math.max(0, top - y, y - foot));
        // The two begin together: only what is a way's own tells which.
        return Math.min(toWords, ...line.slice(1).map((to, k) => offLine([x, y], line[k], to)));
      });
      const nearest = far[0] < far[1] ? 0 : 1;
      return far[nearest] <= THUMB && Math.abs(far[0] - far[1]) > PLAIN ? (['out', 'deeper'] as const)[nearest] : undefined;
    },
    hide() {
      buttons.hide();
      box.hidden = true;
      box.style.opacity = '';
    },
  };
}
