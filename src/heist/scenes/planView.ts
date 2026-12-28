// The plan on the tavern's table between two scenes, by candlelight: two pictures of the table made beforehand, one aslant
// and one from straight above (art/tavern/room.py), laid under one camera (table.ts); the castle and the ways in pencil, drawn
// afresh each picture so that they are sharp however near one comes; and the pawns and the paws, cut out of a picture of
// their own (art/tavern/pieces.py). It is no second drawing in the graphics: it costs a phone three pictures and one canvas.
import type { Blueprint } from '../../castle/blueprint';
import type { View } from '../../player/walk';
import places from '../../tavern/places.json';
import { onPicture } from '../../tavern/flight';
import { sheetScale } from '../../tavern/planSheet';
import type { CrewName } from '../ask';
import cells from './pieces.json';
import type { Answer } from '../offering';
import { createOfferButtons, type Asks } from './offerButtons';
import { drawBars, drawDark, drawDoor, drawRing, drawRope, isHidden, ropeFrom, ropeTight } from './links';
import { placeLabels, type Box, type Placed, type ToPlace } from './offerLabels';
import { marksShown, partOf, type OnSheet, type Progress } from './progress';
import { goneOver, PRESSED, sketched, thickAt, wandering, type Piece } from './sketch';
import { laid, PICTURES, PITCH, project, type OnPicture, type TableCamera } from './table';
import { INKS } from './words';
import above from './pictures/above.webp';
import pieces from './pictures/pieces.webp';
import slant from './pictures/slant.webp';
import './scenes.css';

/** What is drawn on the sheet: how much of the last way is drawn, whether its thing is ticked, how far what is told besides has got (what was made so for another), how far it has gone on to the next, and how much of the table is left before the castle. */
export interface Inked { readonly way: number; readonly tick: number; readonly gives: number; readonly on: number; readonly table: number; /** How much of what did not go by the plan is rubbed out, and in the middle of a scene how much of the other line is drawn. */ readonly rubs?: number; readonly draws?: number; /** The way that was pressed, and how far it is inked and the other rubbed out. */ readonly chosen?: { readonly way: Answer; readonly share: number } }

export interface PlanView {
  /** `asks`: the offer is answered here, by a press on one of two buttons. */
  show(blueprint: Blueprint, progress: Progress, asks?: Asks): void;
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
/** Of the table, to begin with, in metres: the sheet, which is 0.66 m high and aslant looks lower, and a little round it. */
const FRAMED = 0.74;
/** How wide the pictures of the table are laid out before they are turned, in the page's pixels. */
const LAID = 1000;
/** How much of the way further in the offer shows: they find the rest for themselves. */
const DEEPER = 0.4;
/** Pencil on blue: white for the castle, by how hard it is pressed. */
const LINE = '#dbe9f5';
const GOLD = '#ffd98a';
/** A press so near to a way or its words is on it, unless it is as near to the other by no more than this, in pixels. */
const [THUMB, PLAIN] = [24, 14];
/** Two pawns stand no nearer than this, in metres of the table. */
const APART = 0.082;
/** How far they stand back from where an offer's ways begin, in metres of the table: a pawn is 0.1 m high, and is seen aslant. */
const MAKES_WAY = 0.06;
/** With the two answers under it the sheet lies so much higher in the picture, or *Go deeper* is over a pawn that stands at the castle's foot. */
const RAISED = 0.03;
/** Where a key lies by a pawn, in metres of the table: before its foot, a little to the side. */
const LIES: OnSheet = [0.012, -0.05];
/** How far in from the sheet's left side the column of scenes is, in metres of the table. */
const COLUMN = 0.075;
/** The sheet where a line has been rubbed out. */
const RUBBED = '#374c50';
/** What its ticks take up beside it, how far words keep from the sheet's edge, and from where down the picture the narrator's words are. */
const [TICKS, EDGE, SAID] = [0.045, 0.02, 0.78];
/** How far apart its scenes are at the most. */
const FURTHEST = 0.085;
/** In the middle of a scene the sheet is seen so much nearer, over the two lines, but no nearer than this share of it. */
const NEARER = 0.5;
/** How faint a pawn goes that stands before what is told. */
const FAINT = 0.28;
/** An arm is long enough from its own side of the table for so much of the picture's width. */
const [REACHED, SPARE] = [0.58, 0.05];
/** Which way each paw goes back, on the picture: to its own side of the table. */
const BACK: Readonly<Record<CrewName, OnPicture>> = { fox: [-1, -0.45], mouse: [-0.55, -1], bat: [0.4, -1], dachshund: [1, -0.45] };
const { plan: sheet } = places;

/** The way to stand back from where some lines begin, of length 1: from where they go first, and rather towards who looks on, for what stands beyond them hides nothing nearer. */
function awayFrom(lines: readonly (readonly OnSheet[])[]): OnSheet {
  let [u, v] = [0, 0];
  for (const line of lines) {
    const near = partOf(line, 0.25).at(-1)!;
    const far = Math.hypot(near[0] - line[0][0], near[1] - line[0][1]) || 1;
    [u, v] = [u - (near[0] - line[0][0]) / far, v - (near[1] - line[0][1]) / far];
  }
  // With nothing to tell by, to the side.
  const size = Math.hypot(u, v);
  return size > 0.2 ? [u / size, v / size] : [-1, 0];
}
/** How far a place is from a straight line between two others. */
function toLine([x, y]: readonly [number, number], [ax, ay]: readonly [number, number], [bx, by]: readonly [number, number]): number {
  const [dx, dy] = [bx - ax, by - ay];
  const k = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - ax - dx * k, y - ay - dy * k);
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const share = (from: number, to: number, x: number) => Math.min(1, Math.max(0, (x - from) / (to - from)));

/** The head of one of the crew, a few strokes, its ears telling which: about 0,0 and 1 high. */
function head(pen: CanvasRenderingContext2D, who: CrewName) {
  pen.beginPath();
  switch (who) {
    case 'fox':
      pen.moveTo(-0.46, -0.52); pen.lineTo(-0.16, -0.28); pen.lineTo(0.16, -0.28); pen.lineTo(0.46, -0.52); pen.lineTo(0.4, 0.02); pen.lineTo(0, 0.48); pen.lineTo(-0.4, 0.02);
      break;
    case 'mouse':
      pen.arc(-0.34, -0.26, 0.24, 0, 7); pen.moveTo(0.58, -0.26); pen.arc(0.34, -0.26, 0.24, 0, 7); pen.moveTo(0.34, 0.1); pen.ellipse(0, 0.1, 0.34, 0.36, 0, 0, 7);
      break;
    case 'bat':
      pen.moveTo(-0.36, -0.62); pen.lineTo(-0.08, -0.2); pen.lineTo(0.08, -0.2); pen.lineTo(0.36, -0.62); pen.quadraticCurveTo(0.46, 0, 0.3, 0.22); pen.quadraticCurveTo(0, 0.52, -0.3, 0.22); pen.quadraticCurveTo(-0.46, 0, -0.36, -0.62);
      break;
    case 'dachshund':
      pen.ellipse(0, 0.06, 0.25, 0.44, 0, 0, 7); pen.moveTo(-0.14, -0.3); pen.quadraticCurveTo(-0.62, -0.2, -0.42, 0.34); pen.quadraticCurveTo(-0.2, 0.3, -0.2, -0.1); pen.moveTo(0.14, -0.3); pen.quadraticCurveTo(0.62, -0.2, 0.42, 0.34); pen.quadraticCurveTo(0.2, 0.3, 0.2, -0.1);
  }
  pen.closePath();
}

/** What it is all for: a crown where that is what it is, and else a great cut stone. */
function prize(pen: CanvasRenderingContext2D, isCrown: boolean) {
  pen.beginPath();
  if (!isCrown) {
    pen.moveTo(-0.26, -0.36); pen.lineTo(0.26, -0.36); pen.lineTo(0.5, -0.06); pen.lineTo(0, 0.46); pen.lineTo(-0.5, -0.06);
    pen.closePath();
    return;
  }
  pen.moveTo(-0.45, 0.32); pen.lineTo(-0.5, -0.3); pen.lineTo(-0.22, 0); pen.lineTo(0, -0.42); pen.lineTo(0.22, 0); pen.lineTo(0.5, -0.3); pen.lineTo(0.45, 0.32);
  pen.closePath();
}

/** A place on the sheet, on the picture, with how many pixels a grid unit is there. */
type At = (place: OnSheet, high?: number) => { readonly at: OnPicture; readonly unit: number } | undefined;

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
  const lines = document.createElement('canvas');
  box.append(...tables, lines, glow);
  canvas.after(box);
  const pen = lines.getContext('2d')!;
  let blueprint: Blueprint | undefined;
  let progress: Progress | undefined;
  /** The castle's lines in pencil, a floor at a time as they are wanted, and the ways. */
  let outer: Piece[] = [];
  let floors = new Map<number, Piece[]>();
  let ways: OnSheet[][] = [];
  /** Metres of the table to a grid unit of the castle. */
  let scale = 1;
  let middle: OnSheet = [0, 0];
  /** Where it did not go by the plan: the line that was, and the other. */
  let [was, instead]: OnSheet[][] = [[], []];
  /** Where an offer's words are, once for each showing: they stay while the paw draws. */
  let labels: { readonly wide: number; readonly high: number; readonly all: readonly Placed[] } | undefined;
  let [wide, high, dense] = [1, 1, 1];
  let areBothShown = false;
  const buttons = createOfferButtons(box, answer);
  let asks: Asks | undefined;
  /** The offer's two ways as last drawn, on the picture. */
  let drawn: (readonly (readonly [number, number])[])[] = [];
  /** What was pressed, as last drawn, for the lines over the real castle. */
  let inkedLast: Inked['chosen'];
  /** How much of a way is still there to be seen: the one that was not pressed is rubbed out. */
  const leftOf = (way: Answer, chosen: Inked['chosen']) => (chosen && chosen.way !== way ? 1 - ease(chosen.share * 1.6) : 1);

  /** What there is to see of the two lines in the middle of a scene: its middle, in metres of the table from the sheet's, and what share of the picture's usual size holds it. */
  function seenNear(): { readonly at: OnSheet; readonly share: number } {
    if (!progress?.bend?.now) return { at: [0, 0], share: 1 };
    const [us, vs] = [0, 1].map((k) => [...was, ...instead].map((place) => (place[k] - middle[k]) * scale));
    const [left, right, low, top] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
    // With room for a pawn on the uppermost, and for the narrator's words under the lowest.
    const share = Math.min(1, Math.max(NEARER, (right - left + 0.2) / (FRAMED * 1.6), (top - low + 0.3) / FRAMED));
    const goes = (1 - share) / (1 - NEARER);
    return { at: [((left + right) / 2) * goes, ((low + top) / 2) * goes], share };
  }

  function fit() {
    Object.assign(box.style, { left: `${canvas.offsetLeft}px`, top: `${canvas.offsetTop}px`, width: `${canvas.offsetWidth}px`, height: `${canvas.offsetHeight}px` });
    [wide, high, dense] = [canvas.offsetWidth, canvas.offsetHeight, Math.min(2, devicePixelRatio)];
    const [w, h] = [Math.round(wide * dense), Math.round(high * dense)];
    if (lines.width !== w || lines.height !== h) [lines.width, lines.height] = [w, h];
    pen.setTransform(dense, 0, 0, dense, 0, 0);
    pen.clearRect(0, 0, wide, high);
    pen.lineCap = pen.lineJoin = 'round';
  }

  function trace(at: At, all: readonly (readonly OnSheet[])[]) {
    pen.beginPath();
    for (const line of all) {
      let isDown = false;
      for (const place of line) {
        const to = at(place)?.at;
        if (to) pen[isDown ? 'lineTo' : 'moveTo'](to[0], to[1]);
        isDown = to !== undefined;
      }
    }
  }
  function stroke(at: At, all: readonly (readonly OnSheet[])[], colour: string, width: number, alpha: number) {
    trace(at, all);
    [pen.strokeStyle, pen.lineWidth, pen.globalAlpha] = [colour, width, alpha];
    pen.stroke();
  }
  /** Walls, by how hard the pencil is pressed. */
  function pencil(at: At, all: readonly Piece[], width: number) {
    PRESSED.forEach((alpha, press) => stroke(at, all.filter((one) => one.press === press).map(({ points }) => points), LINE, width * thickAt(press), alpha));
  }

  /** Everything on the sheet, but for what stands on it. */
  function drawSheet(at: At, unit: number, { way, tick, gives, on, rubs = 1, draws = 1 }: Inked, time: number, hasMarks: boolean) {
    const { marks, next, links } = progress!;
    const thick = Math.max(1.3, Math.min(3.2, unit * 0.19));
    const floor = Math.min(blueprint!.floors.length, Math.max(1, next?.floor ?? 1));
    if (!floors.has(floor)) floors.set(floor, sketched(blueprint!.floors[floor - 1]));
    for (const { kind, at: place, isNew } of links) if (kind === 'dark') drawDark(pen, at, place, isNew ? ease(gives * 1.15) : 1);
    pencil(at, floors.get(floor)!, thick * 0.75);
    pencil(at, outer, thick * 1.35);
    drawBend(at, thick, rubs, draws);
    progress!.ways.forEach(({ who, thing, isPrize }, i) => {
      const isLast = i === ways.length - 1;
      const part = [partOf(ways[i], isLast ? way : 1)];
      // Coloured pencil: dark under it, so that ways that cross are told apart, and gone over twice.
      stroke(at, part, '#142a4a', thick * 2.8, isLast ? 0.5 : 0.3);
      stroke(at, part, INKS[who], thick * (isLast ? 1.7 : 1.2), isLast ? 0.95 : 0.6);
      stroke(at, [goneOver(part[0])], INKS[who], thick * 0.7, isLast ? 0.6 : 0.35);
      const end = at(ways[i].at(-1)!);
      const done = isLast ? tick : 1;
      if (!end || done <= 0) return;
      const size = Math.max(7, end.unit * 0.8) * (isLast ? 1 : 0.8);
      pen.save();
      pen.translate(...end.at);
      pen.scale(size, size);
      pen.globalAlpha = 1;
      if (isPrize) {
        prize(pen, thing === 'Crown');
        pen.fillStyle = GOLD;
        pen.globalAlpha = done;
        pen.fill();
      } else {
        // What was taken, ringed by hand, and ticked; a place got to, only ticked.
        if (thing) {
          pen.beginPath();
          for (let k = 0; k <= 22 * Math.min(1, done * 2); k++) {
            const round = (k / 20) * 2 * Math.PI;
            pen[k ? 'lineTo' : 'moveTo'](Math.cos(round) * (0.72 + k * 0.006), Math.sin(round) * (0.62 + k * 0.004));
          }
          [pen.strokeStyle, pen.lineWidth] = [GOLD, 0.15];
          pen.stroke();
        }
        pen.beginPath();
        partOf([[-0.3, 0.02], [-0.06, 0.32], [0.52, -0.6]], (done - 0.4) / 0.6).forEach(([x, y], k) => pen[k ? 'lineTo' : 'moveTo'](x, y));
        [pen.strokeStyle, pen.lineWidth] = [thing ? GOLD : INKS[who], 0.17];
        pen.stroke();
      }
      pen.restore();
    });
    for (const { kind, at: place, till, from, floor: own, isNew } of links) {
      const far = isNew ? ease(share(0.15, 0.85, gives)) : 1;
      if (kind === 'door') drawDoor(pen, at, place, blueprint!.floors[Math.max(0, Math.min(blueprint!.floors.length, own) - 1)], INKS[from], thick, far);
      if (kind === 'rope') drawRope(pen, at, till ? ropeTight(place, till) : ropeFrom(place, middle, besideColumn()), far, till !== undefined);
    }
    if (hasMarks) column(at, marks, tick, on, time);
  }

  /** A line that is not to be after all: rubbed out from its end, with a smear left of it; and the other, which was pencilled faintly under it all the time, gone over in colour. */
  function drawBend(at: At, thick: number, rubs: number, draws: number) {
    const { bend } = progress!;
    if (!bend) return;
    stroke(at, [was], INKS[bend.was.who], thick * 3.4, 0.1 * rubs);
    stroke(at, [partOf(was, 1 - rubs)], '#142a4a', thick * 2.8, 0.4);
    stroke(at, [partOf(was, 1 - rubs)], INKS[bend.was.who], thick * 1.5, 0.9);
    // After a scene it is the way that was walked, and is inked as any other.
    const under = bend.now ? instead : ways.at(-1)!;
    pen.setLineDash([thick * 2.4, thick * 2.2]);
    stroke(at, [under], LINE, thick * 0.9, 0.5 * ease(rubs * 1.5) * (1 - draws * 0.5));
    pen.setLineDash([]);
    if (!bend.now) return;
    stroke(at, [partOf(instead, draws)], '#142a4a', thick * 2.8, 0.5);
    stroke(at, [partOf(instead, draws)], INKS[bend.now.who], thick * 1.8, 0.95);
  }

  /** The offer: the whole way out, which they know, and of the way further in only how it begins; both by the one pencil, over the pawns. */
  function drawOffer(at: At, unit: number, on: number, chosen?: Inked['chosen']) {
    const { offer } = progress!;
    if (!offer) return;
    const thick = Math.max(1.5, Math.min(3.4, unit * 0.2));
    const ink = INKS[offer.who];
    const [out, deeper] = [ease(on * 2), ease(on * 2 - 1)];
    const both = [['out', offer.out, out], ['deeper', offer.deeper, deeper * DEEPER]] as const;
    drawn = both.map(([, line, far]) => partOf(line, far).map((place) => at(place)!.at));
    if (asks) {
      // Pencilled faintly until one is pressed: then the other is rubbed out, and that one is inked over its pencil.
      for (const [way, line, far] of both) {
        pen.setLineDash([thick * 3, thick * 2.4]);
        stroke(at, [partOf(line, far)], '#142a4a', thick * 2.4, 0.4 * leftOf(way, chosen));
        stroke(at, [partOf(line, far)], LINE, thick * 1.2, 0.75 * leftOf(way, chosen));
      }
      pen.setLineDash([]);
      const own = chosen && both.find(([way]) => way === chosen.way)!;
      if (own) {
        const inked = [partOf(partOf(own[1], own[2]), chosen.share)];
        stroke(at, inked, '#142a4a', thick * 3.4, 0.6);
        stroke(at, inked, ink, thick * 1.9, 1);
      }
      return;
    }
    for (const [, line, far] of both) {
      pen.setLineDash([]);
      stroke(at, [partOf(line, far)], '#142a4a', thick * 3.4, 0.6);
      pen.setLineDash([thick * 3.4, thick * 2.6]);
      stroke(at, [partOf(line, far)], ink, thick * 1.8, 1);
    }
    pen.setLineDash([]);
  }

  /** What each of the two ways is, over everything, for the paw is where they are drawn: beside the castle, with a line to the end of its way. */
  function drawOfferWords(at: At, on: number, pawns: readonly OnSheet[], chosen?: Inked['chosen']) {
    const { offer } = progress!;
    if (!offer) return;
    const ink = INKS[offer.who];
    const both = [['Leave', offer.out, ease(on * 2) * leftOf('out', chosen)], [offer.title, partOf(offer.deeper, DEEPER), ease(on * 2 - 1) * leftOf('deeper', chosen)]] as const;
    const size = Math.max(19, at(middle)!.unit * 2);
    pen.font = `italic 600 ${size}px Georgia, serif`;
    if (!labels || labels.wide !== wide || labels.high !== high) labels = { wide, high, all: whereLabels(at, both.map(([words, line]) => ({ wide: pen.measureText(words).width, high: size, end: at(line.at(-1)!)!.at })), pawns) };
    both.forEach(([words, , far], i) => {
      if (far <= 0) return;
      const { box: { left, top, foot }, line } = labels!.all[i];
      pen.globalAlpha = Math.min(1, far * 2);
      for (const [colour, thick] of [['#10233f', 4], [ink, 1.6]] as const) {
        pen.beginPath();
        pen.moveTo(...line[0]); pen.lineTo(...line[1]);
        [pen.strokeStyle, pen.lineWidth] = [colour, thick];
        pen.stroke();
      }
      [pen.textAlign, pen.textBaseline, pen.lineWidth, pen.strokeStyle, pen.fillStyle] = ['left', 'middle', 6, '#10233f', ink];
      pen.strokeText(words, left, (top + foot) / 2);
      pen.fillText(words, left, (top + foot) / 2);
    });
    if (asks && !chosen) {
      const strengths = both.map(([, , far]) => Math.min(1, far * 2));
      areBothShown = strengths.every((one) => one === 1);
      buttons.show(asks, strengths, ink);
    }
  }
  function whereLabels(at: At, all: readonly ToPlace[], pawns: readonly OnSheet[]): Placed[] {
    const { left, right, low, top } = blueprint!.extent;
    const boxOf = (places: readonly OnSheet[]): Box => { const on = places.map((place) => at(place)!.at); const [xs, ys] = [on.map(([x]) => x), on.map(([, y]) => y)]; return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), foot: Math.max(...ys) }; };
    const [du, dv] = [(sheet.wide / 2 - EDGE) / scale, (sheet.high / 2 - EDGE) / scale];
    const beside = middle[0] - (sheet.wide / 2 - COLUMN - TICKS) / scale;
    const [farLeft, farRight, nearLeft, nearRight] = [[beside, middle[1] + dv], [middle[0] + du, middle[1] + dv], [beside, middle[1] - dv], [middle[0] + du, middle[1] - dv]].map(([u, v]) => at([u, v])!.at);
    // The sheet is narrower at its far side, and the narrator's words are over its foot.
    return placeLabels(all, { left: Math.max(farLeft[0], nearLeft[0]), right: Math.min(farRight[0], nearRight[0]), top: farLeft[1], foot: Math.min(nearLeft[1], high * (asks ? SAID - 0.045 : SAID)) }, boxOf([[left, low], [left, top], [right, low], [right, top]]), pawns.map((place) => {
      const { at: [x, y], unit } = at(place)!;
      const metre = unit / scale;
      return { left: x - 0.045 * metre, right: x + 0.045 * metre, top: y - 0.1 * metre, foot: y + 0.025 * metre };
    }));
  }

  /** How far to the left a rope may lie: clear of the column of scenes, with its ticks and the coil's own half. */
  const besideColumn = () => middle[0] - (sheet.wide / 2 - COLUMN - 0.062) / scale;

  /** A pawn or a paw, or its mirror image, out of the picture of them, its foot or its pencil's point at a place, a metre of the table being so many pixels. */
  const put = (kind: 'pawn' | 'paw', who: CrewName, to: OnPicture, metre: number, alpha = 1, isTurned = false) => lay(cells[kind][who], to, metre, alpha, isTurned);
  function lay({ at: [left, top], size: [w, h], across, foot }: (typeof cells)['thing']['key'], [x, y]: OnPicture, metre: number, alpha = 1, isTurned = false) {
    if (!cut.complete || !cut.naturalWidth) return;
    const size = (across * metre) / w;
    pen.save();
    pen.globalAlpha = alpha;
    pen.translate(x, y);
    pen.scale(isTurned ? -size : size, size);
    pen.drawImage(cut, left, top, w, h, -foot[0], -foot[1], w, h);
    pen.restore();
  }

  /** The pawns where everybody is, and whichever paw has something to do. */
  function drawPieces(at: At, { way, tick, gives, on, chosen, rubs = 1, draws = 1 }: Inked, down: number, stands: number, time: number) {
    const { pawns, next, offer, ways: walked, links, sprung, caught, bend } = progress!;
    const last = walked.at(-1);
    const isEnd = !next && !offer;
    /** Where the pencil is, along the way being drawn; its pawn comes just behind it. */
    const tip = ways.length ? partOf(ways.at(-1)!, way).at(-1)! : undefined;
    const placed: { who: CrewName; place: OnSheet; lift: number }[] = pawns.map(({ who, at: own, goes }, i) => {
      let place = own;
      let lift = 0;
      if (last && who === last.who && tip && !isEnd && way < 1) place = partOf(ways.at(-1)!, Math.max(0, way - 0.05)).at(-1)!;
      // The one who comes instead goes along with the pencil.
      if (bend?.now && bend.now.who === who && draws > 0) place = partOf(instead, Math.max(0, draws - 0.05)).at(-1)!;
      if (goes) {
        const k = ease(share(0.1 + i * 0.12, 0.6 + i * 0.12, on));
        place = [mix(own[0], goes[0], k), mix(own[1], goes[1], k)];
      }
      // Led off by a guard, from where he had them.
      if (caught?.isNew && caught.who === who) { const k = ease(share(0.34, 0.74, gives)); place = [mix(caught.at[0], own[0], k), mix(caught.at[1], own[1], k)]; }
      // Two taps beside it, and it gives a hop at each.
      if (next?.who === who) lift = 0.022 * (Math.max(0, Math.sin(Math.PI * share(0.5, 0.66, on))) + 0.6 * Math.max(0, Math.sin(Math.PI * share(0.74, 0.86, on))));
      // Set down for the first time, with a hop.
      if (sprung === who) lift = 0.14 * (1 - ease(share(0.12, 0.42, gives))) + 0.014 * Math.max(0, Math.sin(Math.PI * share(0.42, 0.56, gives)));
      return { who, place, lift };
    });
    // At an offer they make way for where its two ways begin: back from both, and no longer in front of them.
    if (offer) {
      const away = awayFrom([offer.out, offer.deeper]);
      const back = ease(share(0, 0.25, on)) * (MAKES_WAY / scale);
      for (const one of placed) if (Math.hypot(one.place[0] - offer.out[0][0], one.place[1] - offer.out[0][1]) < (APART * 1.5) / scale) one.place = [one.place[0] + away[0] * back, one.place[1] + away[1] * back];
    }
    // Beside each other, where they are in one place.
    const spots = placed.map(({ place }) => [...place] as [number, number]);
    for (let turn = 0; turn < 12; turn++) {
      spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => {
        const [du, dv] = [b[0] - a[0] || 0.01, b[1] - a[1]];
        const [far, want] = [Math.hypot(du, dv), APART / scale];
        if (far >= want) return;
        const by = (want - far) / 2 / far;
        [a[0], a[1], b[0], b[1]] = [a[0] - du * by, a[1] - dv * by, b[0] + du * by, b[1] + dv * by];
      }));
    }
    const spot = (who: CrewName) => spots[placed.findIndex((one) => one.who === who)] as OnSheet | undefined;
    const beside = ([u, v]: OnSheet): OnSheet => [u + LIES[0] / scale, v + LIES[1] / scale];
    const thick = Math.max(1.5, at(middle)!.unit * 0.2);
    /** Where what is told now has got to on the sheet, for the paw that does it. */
    let told: { readonly now: OnSheet; readonly from: OnSheet; readonly to: OnSheet } | undefined;
    const isTelling = gives > 0;
    for (const { kind, from, to, at: works, till, isNew } of links) {
      if (kind === 'key') {
        // Pushed over from the one who has it to the one it is for; and to its door, where they are not on the plan.
        const [own, end] = [beside(spot(from) ?? works), spot(to) ? beside(spot(to)!) : works];
        const k = isNew ? ease(share(0.2, 0.85, gives)) : 1;
        const place: OnSheet = [mix(own[0], end[0], k), mix(own[1], end[1], k)];
        const on = at(place);
        const seen = isNew ? share(0, 0.12, gives) : 1;
        if (on && stands * seen > 0) lay(cells.thing.key, on.at, on.unit / scale, stands * seen);
        if (isNew) told ??= { now: place, from: own, to: end };
      } else if (kind === 'rope') {
        // What is left of its coil goes with its end, and lies at the foot of the wall.
        const line = till ? ropeTight(works, till) : ropeFrom(works, middle, besideColumn());
        const end = partOf(line, isNew ? ease(share(0.15, 0.85, gives)) : 1).at(-1)!;
        const coil = at(end);
        const seen = isNew ? share(0, 0.12, gives) : 1;
        // Of one that is pulled tight nothing is left over: its coil has gone as it gets there.
        const left = !till ? 1 : isNew ? 1 - share(0.7, 0.85, gives) : 0;
        if (coil && stands * seen * left > 0) lay(cells.thing.coil, coil.at, coil.unit / scale, stands * seen * left);
        if (isNew) told ??= { now: end, from: works, to: line.at(-1)! };
      } else if (isNew) told ??= { now: works, from: works, to: works };
    }
    if (sprung && spot(sprung)) {
      const [round, [u, v]] = [share(0.5, 0.92, gives), spot(sprung)!];
      const [radius, turn] = [0.043 / scale, -1.2 + round * 1.13 * 2 * Math.PI];
      if (stands > 0) { pen.save(); drawRing(pen, at, [u, v], radius, INKS[last?.who ?? sprung], thick * 1.3 * stands, round); pen.restore(); }
      told ??= { now: [u + radius * Math.cos(turn), v + radius * Math.sin(turn)], from: [u, v], to: [u, v] };
    }
    if (caught?.isNew && stands > 0) {
      // From the cell's side to them, beside them there and back, and then he is gone.
      const [come, back] = [ease(share(0, 0.3, gives)), ease(share(0.34, 0.74, gives))];
      const off = 0.075 / scale;
      const side: OnSheet = [caught.to[0] + off, caught.to[1] + off * 0.35];
      const [u, v] = [mix(side[0], caught.at[0] + off, come), mix(side[1], caught.at[1] + off * 0.35, come)];
      const to = at([mix(u, side[0], back), mix(v, side[1], back)]);
      if (to && isTelling) lay(cells.thing.guard, to.at, to.unit / scale, stands * Math.min(share(0, 0.1, gives), 1 - share(0.1, 0.4, on)));
    }
    /** What is told now, all along its way: a pawn that would hide it goes faint meanwhile. */
    const seenNow = told ? [told.now, told.from, told.to] : [];
    const telling = Math.min(share(0, 0.12, gives), 1 - share(0.05, 0.3, on));
    const fades = (place: OnSheet, who: CrewName) => (who !== sprung && who !== caught?.who && seenNow.some((one) => isHidden(one, place, scale)) ? mix(1, FAINT, telling) : 1);
    if (stands > 0) {
      placed.map((one, i) => ({ ...one, place: spots[i] })).sort((a, b) => b.place[1] - a.place[1]).forEach(({ who, place, lift }) => {
        const to = at(place, lift);
        // At an offer, only the one who draws it stands out.
        if (to) put('pawn', who, to.at, to.unit / scale, stands * (sprung === who ? share(0.1, 0.25, gives) : fades(place, who)) * (bend?.now && who !== bend.now.who ? (who === bend.was.who ? 0.75 : FAINT) : 1) * (offer && who !== offer.who && who !== sprung ? mix(1, 0.4, share(0, 0.2, on)) : 1));
        if (to && caught?.who === who) { pen.save(); drawBars(pen, to.at, (0.105 * to.unit) / scale, caught.isNew ? share(0.76, 1, gives) : 1); pen.restore(); }
      });
    }
    drawOffer(at, at(middle)!.unit, on, chosen);
    /** Whether an arm comes from the other side of the table than its owner's: only for what is too far off, for it is only so long. */
    const isAcross = (who: CrewName, x: number) => (who === 'fox' ? x > wide * REACHED : who === 'dachshund' && x < wide * (1 - REACHED));
    /** And whether it still gets there from one side or the other, once it is out, with a little to spare. */
    const isLongEnough = (who: CrewName, isOver: boolean, x: number) => { const fromLeft = who === 'fox' ? !isOver : who === 'dachshund' ? isOver : undefined; return fromLeft === undefined || (fromLeft ? x : wide - x) < wide * (REACHED + SPARE); };
    /** A paw with its pencil at a place, so far in from its side of the table. */
    const reach = (who: CrewName, place: OnSheet, isIn: number, lift = 0, isOver?: boolean) => {
      const to = isIn > 0 ? at(place, lift) : undefined;
      if (!to) return;
      const off = (1 - ease(isIn)) * Math.max(wide, high) * 0.75;
      const isTurned = isOver ?? isAcross(who, to.at[0]);
      put('paw', who, [to.at[0] + BACK[who][0] * off * (isTurned ? -1 : 1), to.at[1] + BACK[who][1] * off], to.unit / scale, Math.min(1, stands * 1.5), isTurned);
    };
    if (isEnd) return;
    // Rubbed out by whoever drew it, and the other drawn by Fox, whose plan it is.
    if (bend && rubs < 1) return reach(bend.was.who, partOf(was, 1 - rubs).at(-1)!, Math.min(share(-0.12, 0, rubs), bend.now ? 1 - share(0.9, 1, rubs) : 1), 0.005 * Math.abs(Math.sin(time * 14)));
    if (bend?.now) {
      // From one side for all of it: his own, unless some of it is too far off for his arm.
      const furthest = Math.max(...instead.map((place) => at(place)!.at[0]));
      return reach('fox', partOf(instead, draws).at(-1)!, Math.min(share(-0.12, 0.06, draws), 1 - share(0.93, 1, draws)), 0.004 * Math.max(0, Math.sin(time * 19)), isAcross('fox', furthest));
    }
    if (offer && tip) {
      const [out, deeper] = [partOf(offer.out, ease(on * 2)), partOf(offer.deeper, ease(on * 2 - 1) * DEEPER)];
      if (chosen) reach(offer.who, partOf(chosen.way === 'out' ? out : deeper, chosen.share).at(-1)!, Math.min(share(-0.1, 0.12, chosen.share), 1 - share(0.92, 1, chosen.share)));
      else       reach(offer.who, way < 1 || tick < 1 ? tip : on < 0.5 ? out.at(-1)! : deeper.at(-1)!, Math.min(share(-0.25, 0, way), 1 - Math.max(share(0.9, 1, on), down * 4)), way < 1 ? 0.004 * Math.max(0, Math.sin(time * 19)) : 0);
      // Answered, the buttons are gone at once, and the words of the way that was pressed go with the picture.
      if (asks && (down > 0 || chosen)) buttons.hide();
      if (down < (asks ? 0.01 : 0.3)) drawOfferWords(at, on, spots, chosen);
      return;
    }
    const isBack = share(0, 0.32, on);
    /** The pencil goes over from the end of its way to what it tells of. */
    const over = ease(share(0, 0.15, gives));
    const hand: OnSheet | undefined = tip && told && isTelling ? [mix(tip[0], told.now[0], over), mix(tip[1], told.now[1], over)] : tip;
    // From one side for all of it, if that arm is long enough; if not, back and in again from the other. And nobody draws what a guard does.
    let isIn = caught?.isNew ? 1 - share(0, 0.12, gives) : 1;
    let isOver: boolean | undefined;
    if (last && tip && isTelling && told) {
      isOver = isAcross(last.who, at(tip)!.at[0]);
      const isFar = [told.from, told.to].some((place) => !isLongEnough(last.who, isOver!, at(place)!.at[0]));
      if (isFar) {
        isIn = Math.min(isIn, Math.max(1 - gives / 0.09, (gives - 0.09) / 0.09));
        if (gives > 0.09) isOver = !isOver;
      }
    }
    if (last && hand && isBack < 1 && isIn > 0) reach(last.who, hand, Math.min(share(-0.25, 0, way), 1 - isBack, isIn), way < 1 ? 0.004 * Math.max(0, Math.sin(time * 19)) : tick < 1 ? 0.006 * Math.abs(Math.sin(tick * 9)) : 0, isOver);
    if (next) {
      const i = placed.findIndex(({ who }) => who === next.who);
      const [u, v] = spots[i] ?? next.at;
      // Just before its foot, on the side the paw comes from.
      const by: OnSheet = [u + (BACK[next.who][0] * 0.017) / scale, v - 0.022 / scale];
      const taps = 0.03 * (Math.max(0, Math.sin(Math.PI * share(0.42, 0.56, on))) + 0.7 * Math.max(0, Math.sin(Math.PI * share(0.66, 0.78, on))));
      reach(next.who, by, Math.min(share(0.16, 0.46, on), 1 - down * 4), taps);
    }
  }

  /** One of the crew on the plan: a head in its own colour, in a ring that beats. */
  function token([x, y]: readonly [number, number], who: CrewName, size: number, alpha: number, time: number) {
    pen.save();
    pen.translate(x, y);
    pen.globalAlpha = alpha * (0.55 + 0.25 * Math.sin(time * 4));
    pen.beginPath();
    pen.arc(0, 0, size * (0.92 + 0.05 * Math.sin(time * 4)), 0, 7);
    [pen.strokeStyle, pen.lineWidth] = [INKS[who], size * 0.08];
    pen.stroke();
    pen.globalAlpha = alpha;
    pen.beginPath();
    pen.arc(0, 0, size * 0.74, 0, 7);
    pen.fillStyle = '#142a4a';
    pen.fill();
    pen.scale(size, size);
    head(pen, who);
    pen.fillStyle = INKS[who];
    pen.fill('nonzero');
    pen.restore();
  }

  /** The scenes of the round that is played, up the sheet's left side, and over a line the great prize: done, or to come. */
  function column(at: At, all: Progress['marks'], tick: number, on: number, time: number) {
    const marks = marksShown(all);
    const [foot, top] = [-sheet.high / 2 + 0.075, sheet.high / 2 - 0.085];
    // A heist of two scenes is a short column, and not one that is stretched up the whole sheet.
    const step = Math.min(FURTHEST, (top - foot) / Math.max(1, marks.length - 1));
    /** A place in the column, `i` marks up it. */
    const place = (i: number) => {
      const { at: own, unit } = at([middle[0] - (sheet.wide / 2 - COLUMN) / scale, middle[1] + (foot + step * i) / scale])!;
      return { own, size: (Math.min(step * 0.44, 0.04) * unit) / scale };
    };
    // The castle's own lines are rubbed out behind it: a large castle fills the sheet.
    pen.beginPath();
    pen.moveTo(...place(0).own); pen.lineTo(...place(marks.length - 1).own);
    for (const wide of [3.2, 2.8, 2.4, 2]) {
      [pen.strokeStyle, pen.globalAlpha, pen.lineWidth, pen.lineCap] = [RUBBED, 0.36, place(0).size * wide, 'round'];
      pen.stroke();
    }
    marks.forEach(({ who, round, state, isPrize, isCrown }, i) => {
      const { own: [x, y], size } = place(i);
      if (i > 0) {
        const isWalked = state === 'done' || state === 'now' || (state === 'next' && on > 0.9);
        const [{ own: from }, { own: to }, { own: [u, v] }] = [place(i - 0.62), place(i - 0.38), place(i - 0.5)];
        pen.beginPath();
        pen.moveTo(...from); pen.lineTo(...to);
        [pen.strokeStyle, pen.globalAlpha, pen.lineWidth] = [isWalked ? GOLD : LINE, isWalked ? 0.95 : 0.4, Math.max(1, size * 0.14)];
        pen.stroke();
        if (marks[i - 1].round !== round) {
          pen.beginPath();
          pen.moveTo(u - size * 1.7, v); pen.lineTo(u + size * 1.7, v);
          [pen.strokeStyle, pen.globalAlpha, pen.lineWidth] = [LINE, 0.75, Math.max(1, size * 0.1)];
          pen.stroke();
        }
      }
      const isDone = state === 'done' || (state === 'now' && tick > 0);
      const isNext = state === 'next' && on > 0.45;
      const fresh = state === 'now' ? tick : 1;
      pen.save();
      pen.translate(x, y);
      const grown = size * (isNext ? 1.35 + 0.1 * Math.sin(time * 4) : state === 'now' ? 1 + 0.5 * Math.sin(Math.PI * Math.min(1, fresh)) : 1);
      pen.scale(grown, grown);
      pen.globalAlpha = isDone || isNext ? 1 : 0.5;
      if (isPrize) prize(pen, isCrown);
      else head(pen, who);
      [pen.fillStyle, pen.strokeStyle, pen.lineWidth] = [isPrize ? GOLD : INKS[who], isPrize ? GOLD : LINE, 0.1];
      if (isDone || isNext) pen.fill('nonzero');
      else pen.stroke();
      if (isDone) {
        pen.beginPath();
        partOf([[0.62, 0.12], [0.88, 0.42], [1.4, -0.42]], fresh).forEach(([u, v], k) => pen[k ? 'lineTo' : 'moveTo'](u, v));
        [pen.strokeStyle, pen.lineWidth] = ['#fdf3d8', 0.22];
        pen.stroke();
      }
      pen.restore();
    });
  }

  return {
    get isShown() { return !box.hidden; },
    tall: NEAR,
    show(next, how, asked) {
      areBothShown = false;
      buttons.hide();
      asks = asked;
      if (blueprint !== next) [outer, floors] = [sketched(next.outline), new Map()];
      [blueprint, progress, scale, labels] = [next, how, sheetScale(next), undefined];
      ways = how.ways.map(({ line }) => wandering(line));
      [was, instead] = [how.bend?.was.line ?? [], how.bend?.now?.line ?? []].map((line) => wandering(line));
      const { left, right, low, top } = next.extent;
      middle = [(left + right) / 2, (low + top) / 2];
      box.hidden = false;
      fit();
    },
    draw(down, inked, time) {
      if (!blueprint || !progress) return;
      inkedLast = inked.chosen;
      fit();
      const to = progress.next?.at ?? progress.offer?.out[0] ?? middle;
      // Up over it first, then to the place, and then down, or the place would fly off the side.
      const [tips, goes, k] = [ease(share(0, 0.5, down)), ease(share(0.08, 0.85, down)), ease(share(0.12, 1, down))];
      const drift = inked.on + inked.way;
      const whole = Math.min(FRAMED, (FRAMED * 2.1 * high) / wide) * (1 - 0.025 * Math.max(0, drift));
      /** In the middle of a scene: how near, and over what. */
      const near = seenNear();
      const camera: TableCamera = {
        at: [near.at[0] + (to[0] - middle[0]) * scale * goes + Math.sin(time * 0.5) * 0.003 * (1 - k), near.at[1] + (to[1] - middle[1]) * scale * goes + Math.sin(time * 0.37) * 0.002 * (1 - k) - (0.036 + (asks ? RAISED : 0)) * (1 - goes)],
        pitch: mix(PITCH.slant, PITCH.above, tips),
        tall: Math.exp(mix(Math.log(whole * near.share), Math.log(NEAR * scale), k)),
      };
      const own = project(camera, wide, high);
      const at: At = ([u, v], lift = 0) => { const { at: place, metre } = own((u - middle[0]) * scale, (v - middle[1]) * scale, lift); return { at: place, unit: metre * scale }; };
      const over = ease(share(0.25, 0.85, tips));
      ([[tables[0], PICTURES.slant, over < 1 ? 1 : 0], [tables[1], PICTURES.above, over]] as const).forEach(([one, table, alpha]) => {
        one.style.opacity = String(alpha * inked.table);
        if (alpha > 0) one.style.transform = laid(table, camera, wide, high, LAID);
      });
      // The candle is over the sheet's top: a flicker over all of it.
      glow.style.opacity = String((0.16 + 0.05 * Math.sin(time * 7.3) * Math.sin(time * 3.1) + 0.03 * Math.sin(time * 19)) * inked.table);
      drawSheet(at, at(to)!.unit, inked, time, k < 0.3);
      drawPieces(at, inked, down, 1 - share(0.35, 0.8, tips), time);
      const { next } = progress;
      const seen = next && share(0.4, 0.9, tips);
      if (next && seen) { const { at: place, unit } = at(next.at)!; token(place, next.who, Math.max(15, Math.min(34, unit * 1.5)), seen, time); }
    },
    drawOver(view, strength) {
      if (!blueprint || !progress) return;
      fit();
      for (const one of tables) one.style.opacity = '0';
      glow.style.opacity = '0';
      box.style.opacity = String(strength);
      if (strength <= 0) return;
      const on = onPicture(view, wide, high);
      const unit = high / NEAR;
      const at: At = ([a, b]) => { const place = on({ x: (a + b) * Math.SQRT1_2, y: 0, z: -(b - a) * Math.SQRT1_2 }); return place && { at: place, unit }; };
      drawSheet(at, unit, { way: 1, tick: 1, gives: 1, on: 1, table: 0 }, 0, false);
      drawOffer(at, unit, 1, inkedLast);
      const { next } = progress;
      const place = next && at(next.at)?.at;
      if (next && place) token(place, next.who, Math.max(15, Math.min(34, unit * 1.5)), 1, 0);
    },
    readyFor: (isReady) => buttons.readyFor(isReady),
    get areBothShown() { return areBothShown; },
    wayAt(x, y) {
      if (!asks || !labels || drawn.length < 2) return undefined;
      const far = drawn.map((line, i) => {
        const { left, right, top, foot } = labels!.all[i].box;
        const toWords = Math.hypot(Math.max(0, left - x, x - right), Math.max(0, top - y, y - foot));
        // The two begin together: only what is a way's own tells which.
        const ends = line.slice(1).map((to, k) => toLine([x, y], line[k], to));
        return Math.min(toWords, ...ends);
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
