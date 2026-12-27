// The plan on the tavern's table between two scenes, seen from straight above by candlelight: a picture of the table made
// beforehand (art/tavern/room.py --above), and over it the lines, drawn afresh each picture so that they are sharp however
// near one comes. It is no second drawing in the graphics: it costs a phone one picture and one canvas.
import type { Blueprint } from '../../castle/blueprint';
import type { View } from '../../player/walk';
import places from '../../tavern/places.json';
import { onPicture } from '../../tavern/flight';
import { sheetScale } from '../../tavern/planSheet';
import type { CrewName } from '../ask';
import { partOf, type OnSheet, type Progress } from './progress';
import { INKS } from './words';
import address from '../../tavern/pictures/above.webp';
import './scenes.css';

/** The part of the table in sight: its middle on the sheet, in grid units of the castle, and how tall it is, in the same. */
export interface Frame { readonly at: OnSheet; readonly tall: number }
/** What is drawn on the sheet: how much of the last way is inked in, whether its thing is ticked, how far the pen has gone on to the next, and how much of the table is left before the castle. */
export interface Inked { readonly way: number; readonly tick: number; readonly on: number; readonly table: number }

export interface PlanView {
  show(blueprint: Blueprint, progress: Progress): void;
  /** Draws it. The whole of the sheet is at a share of 0 of the way down, and `over` at 1. */
  draw(down: number, inked: Inked, time: number): void;
  /** The lines alone, over the real castle as a view has it, so strong. */
  drawOver(view: View, strength: number): void;
  hide(): void;
  readonly isShown: boolean;
  /** How much of the castle is in sight from the picture's foot to its top at the end of the way down, in grid units. */
  readonly tall: number;
}

/** Of the castle, from the picture's foot to its top, at the end of the way down: 44 m. */
const NEAR = 22;
/** Of the table, to begin with, in metres: the sheet, which is 0.66 m high, and a little round it. */
const FRAMED = 0.8;
/** How much of the way further in the offer shows: they find the rest for themselves. */
const DEEPER = 0.4;
const LINE = '#dbe9f5';
const GOLD = '#ffd98a';
const { above, plan: sheet } = places;

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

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

function crown(pen: CanvasRenderingContext2D) {
  pen.beginPath();
  pen.moveTo(-0.45, 0.32); pen.lineTo(-0.5, -0.3); pen.lineTo(-0.22, 0); pen.lineTo(0, -0.42); pen.lineTo(0.22, 0); pen.lineTo(0.5, -0.3); pen.lineTo(0.45, 0.32);
  pen.closePath();
}

export function createPlanView(canvas: HTMLCanvasElement): PlanView {
  const box = document.createElement('div');
  box.id = 'heist-plan';
  box.hidden = true;
  const picture = document.createElement('img');
  picture.alt = '';
  picture.decoding = 'async';
  picture.src = address;
  const glow = document.createElement('div');
  glow.className = 'glow';
  const lines = document.createElement('canvas');
  box.append(picture, lines, glow);
  canvas.after(box);
  const pen = lines.getContext('2d')!;
  let blueprint: Blueprint | undefined;
  let progress: Progress | undefined;
  /** Metres of the table to a grid unit of the castle. */
  let scale = 1;
  let middle: OnSheet = [0, 0];
  let [wide, high, dense] = [1, 1, 1];

  function fit() {
    Object.assign(box.style, { left: `${canvas.offsetLeft}px`, top: `${canvas.offsetTop}px`, width: `${canvas.offsetWidth}px`, height: `${canvas.offsetHeight}px` });
    [wide, high, dense] = [canvas.offsetWidth, canvas.offsetHeight, Math.min(2, devicePixelRatio)];
    const [w, h] = [Math.round(wide * dense), Math.round(high * dense)];
    if (lines.width !== w || lines.height !== h) [lines.width, lines.height] = [w, h];
    pen.setTransform(dense, 0, 0, dense, 0, 0);
    pen.clearRect(0, 0, wide, high);
  }

  /** Everything on the sheet, with where a place is on the picture and how many of its pixels a grid unit is. */
  function drawSheet(at: (place: OnSheet) => readonly [number, number] | undefined, unit: number, { way, tick, on }: Inked, time: number, hasMarks: boolean) {
    const { outline, floors } = blueprint!;
    const { ways, marks, next, offer } = progress!;
    const thick = Math.max(1.4, Math.min(3.4, unit * 0.2));
    const stroke = (all: readonly (readonly OnSheet[])[], colour: string, width: number, alpha: number) => {
      pen.beginPath();
      for (const line of all) {
        let isDown = false;
        for (const place of line) {
          const to = at(place);
          if (to) pen[isDown ? 'lineTo' : 'moveTo'](to[0], to[1]);
          isDown = to !== undefined;
        }
      }
      [pen.strokeStyle, pen.lineWidth, pen.globalAlpha] = [colour, width, alpha];
      pen.stroke();
    };
    pen.lineCap = pen.lineJoin = 'round';
    stroke(floors[Math.min(floors.length, Math.max(1, next?.floor ?? 1)) - 1], LINE, thick * 0.7, 0.7);
    stroke(outline, LINE, thick * 1.2, 0.9);
    ways.forEach(({ who, line, thing, isCrown }, i) => {
      const isLast = i === ways.length - 1;
      const share = isLast ? way : 1;
      const part = [partOf(line, share)];
      // Ink over chalk: dark under it, so that ways that cross are told apart.
      stroke(part, '#142a4a', thick * 3, isLast ? 0.55 : 0.35);
      stroke(part, INKS[who], thick * (isLast ? 1.9 : 1.3), isLast ? 1 : 0.62);
      const end = at(line.at(-1)!);
      const done = isLast ? tick : 1;
      if (!end || done <= 0) return;
      const size = Math.max(7, unit * 0.75) * (isLast ? 1 + 0.5 * Math.sin(Math.PI * Math.min(1, done)) : 0.8);
      pen.save();
      pen.translate(...end);
      pen.scale(size, size);
      pen.globalAlpha = 1;
      if (isCrown) {
        crown(pen);
        pen.fillStyle = GOLD;
        pen.fill();
      } else if (thing) {
        // A coin of gold where it was, ticked.
        pen.beginPath();
        pen.arc(0, 0, 0.62, 0, 7);
        [pen.fillStyle, pen.strokeStyle, pen.lineWidth] = [GOLD, '#5b3a10', 0.12];
        pen.fill();
        pen.stroke();
      }
      if (!isCrown) {
        pen.beginPath();
        const mark: OnSheet[] = [[-0.3, 0.02], [-0.06, 0.28], [0.42, -0.42]];
        partOf(mark, isLast ? (done - 0.3) / 0.7 : 1).forEach(([x, y], k) => pen[k ? 'lineTo' : 'moveTo'](x, y));
        [pen.strokeStyle, pen.lineWidth] = [thing ? '#5b3a10' : INKS[who], 0.17];
        pen.stroke();
      }
      pen.restore();
    });
    // The offer: the whole way out, which they know, and of the way further in only how it begins.
    if (offer) {
      const [out, deeper] = [ease(on * 2), ease(on * 2 - 1)];
      pen.setLineDash([thick * 3.2, thick * 3]);
      stroke([partOf(offer.out, out)], LINE, thick * 1.7, 0.95);
      stroke([partOf(offer.deeper, deeper * DEEPER)], GOLD, thick * 1.7, 0.95);
      pen.setLineDash([]);
      for (const [words, line, share, colour] of [['Leave', offer.out, out, LINE], ['Go deeper', offer.deeper, deeper * DEEPER, GOLD]] as const) {
        const end = share > 0 ? at(partOf(line, share).at(-1)!) : undefined;
        if (!end || !hasMarks) continue;
        pen.font = `${Math.max(14, unit * 1.3)}px Georgia, serif`;
        [pen.textAlign, pen.textBaseline, pen.lineWidth, pen.globalAlpha] = ['center', words === 'Leave' ? 'top' : 'bottom', 4, share];
        [pen.strokeStyle, pen.fillStyle] = ['#142a4a', colour];
        const y = end[1] + (words === 'Leave' ? 6 : -6);
        pen.strokeText(words, end[0], y);
        pen.fillText(words, end[0], y);
      }
      const place = at(offer.out[0]);
      if (place) token(place, offer.who, Math.max(13, unit * 1.3), 1, time);
      const tip = way >= 1 && on < 1 ? at(on < 0.5 ? partOf(offer.out, out).at(-1)! : partOf(offer.deeper, deeper * DEEPER).at(-1)!) : undefined;
      if (tip && hasMarks) quill(tip, Math.min(high * 0.34, 190), Math.sin(time * 17) * 0.05, 0);
    }
    // The pen: along the way as it is inked, then across to who is next.
    if (next) {
      const from = ways.at(-1)?.line.at(-1) ?? next.at;
      const tip = way < 1 ? partOf(ways.at(-1)!.line, way).at(-1)! : [mix(from[0], next.at[0], ease(on)), mix(from[1], next.at[1], ease(on))] as OnSheet;
      const place = at(next.at);
      const there = Math.max(0, (on - 0.75) / 0.25);
      if (place && there > 0) token(place, next.who, Math.max(15, unit * 1.5) * (0.6 + 0.4 * ease(there)), 1, time);
      const point = at(tip);
      if (point && hasMarks && on < 1) quill(point, Math.min(high * 0.34, 190), way < 1 ? Math.sin(time * 17) * 0.05 : -0.12 * Math.sin(Math.PI * ease(on)), on > 0.02 && on < 0.95 ? Math.sin(Math.PI * on) * 14 : 0);
    }
    if (hasMarks) column(at, unit, marks, tick, on, time);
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

  /** A quill, its nib at a place, so long, leaning by `lean` and lifted by so many pixels. */
  function quill([x, y]: readonly [number, number], long: number, lean: number, lift: number) {
    pen.save();
    const feather = () => {
      pen.beginPath();
      pen.moveTo(0, 0); pen.lineTo(0.16, -0.02);
      pen.quadraticCurveTo(0.34, -0.17, 0.72, -0.13); pen.quadraticCurveTo(0.95, -0.09, 1.04, 0.03); pen.quadraticCurveTo(0.8, 0.09, 0.62, 0.07); pen.lineTo(0.55, 0.11); pen.quadraticCurveTo(0.34, 0.1, 0.16, 0.02);
      pen.closePath();
    };
    // Its shadow on the paper, further off the higher it is.
    pen.translate(x + 5 + lift * 0.5, y + 7 + lift * 0.9);
    pen.rotate(-0.95 + lean);
    pen.scale(long, long);
    feather();
    [pen.globalAlpha, pen.fillStyle] = [0.32, '#04101f'];
    pen.fill();
    pen.setTransform(dense, 0, 0, dense, 0, 0);
    pen.translate(x, y - lift);
    pen.rotate(-1.05 + lean);
    pen.scale(long, long);
    feather();
    const lit = pen.createLinearGradient(0.1, -0.15, 0.7, 0.1);
    lit.addColorStop(0, '#fff3d6');
    lit.addColorStop(0.55, '#e9cfa0');
    lit.addColorStop(1, '#a9814f');
    [pen.globalAlpha, pen.fillStyle] = [1, lit];
    pen.fill();
    pen.beginPath();
    pen.moveTo(0, 0); pen.quadraticCurveTo(0.5, -0.05, 1.0, 0.02);
    [pen.strokeStyle, pen.lineWidth] = ['#7a5a33', 0.012];
    pen.stroke();
    for (let k = 0; k < 9; k++) {
      const u = 0.3 + k * 0.075;
      pen.beginPath();
      pen.moveTo(u, -0.03); pen.lineTo(u + 0.09, -0.115 + k * 0.004);
      pen.moveTo(u, -0.02); pen.lineTo(u + 0.08, 0.055);
      [pen.globalAlpha, pen.lineWidth] = [0.28, 0.006];
      pen.stroke();
    }
    pen.restore();
  }

  /** Every scene there is, up the sheet's left side to the crown: done, or to come, with a line between the rounds. */
  function column(at: (place: OnSheet) => readonly [number, number] | undefined, unit: number, marks: Progress['marks'], tick: number, on: number, time: number) {
    const metre = unit / scale;
    const [x0, y0] = at(middle)!;
    const x = x0 - (sheet.wide / 2 - 0.075) * metre;
    const [foot, top] = [y0 + (sheet.high / 2 - 0.075) * metre, y0 - (sheet.high / 2 - 0.085) * metre];
    const step = (top - foot) / Math.max(1, marks.length - 1);
    const size = Math.min(-step * 0.4, 0.03 * metre);
    marks.forEach(({ who, round, state, isCrown }, i) => {
      const y = foot + step * i;
      if (i > 0) {
        const isWalked = state === 'done' || state === 'now' || (state === 'next' && on > 0.9);
        pen.beginPath();
        pen.moveTo(x, y - step * 0.68); pen.lineTo(x, y - step * 0.32);
        [pen.strokeStyle, pen.globalAlpha, pen.lineWidth] = [isWalked ? GOLD : LINE, isWalked ? 0.95 : 0.4, Math.max(1, size * 0.14)];
        pen.stroke();
        if (marks[i - 1].round !== round) {
          pen.beginPath();
          pen.moveTo(x - size * 1.7, y - step * 0.5); pen.lineTo(x + size * 1.7, y - step * 0.5);
          [pen.strokeStyle, pen.globalAlpha, pen.lineWidth] = [LINE, 0.75, Math.max(1, size * 0.1)];
          pen.stroke();
        }
      }
      const fresh = state === 'now' ? tick : 1;
      const isDone = state === 'done' || (state === 'now' && tick > 0);
      const isNext = state === 'next' && on > 0.75;
      pen.save();
      pen.translate(x, y);
      const grown = size * (isNext ? 1.35 + 0.1 * Math.sin(time * 4) : state === 'now' ? 1 + 0.5 * Math.sin(Math.PI * Math.min(1, fresh)) : 1);
      pen.scale(grown, grown);
      pen.globalAlpha = isDone || isNext ? 1 : 0.5;
      if (isCrown) crown(pen);
      else head(pen, who);
      [pen.fillStyle, pen.strokeStyle, pen.lineWidth] = [isCrown ? GOLD : INKS[who], isCrown ? GOLD : LINE, 0.1];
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
    show(next, how) {
      [blueprint, progress, scale] = [next, how, sheetScale(next)];
      const { left, right, low, top } = next.extent;
      middle = [(left + right) / 2, (low + top) / 2];
      box.hidden = false;
      fit();
    },
    draw(down, inked, time) {
      if (!blueprint || !progress) return;
      fit();
      // In metres of the table. It begins a little nearer than the whole picture, and creeps in.
      const whole = Math.min(above.tall, (above.tall * above.aspect * high) / wide, FRAMED);
      const k = ease(down);
      const to = progress.next?.at ?? progress.offer?.out[0] ?? middle;
      const tall = Math.exp(mix(Math.log(whole * (1 - 0.05 * Math.min(1, inked.on + inked.way) * 0.5)), Math.log(NEAR * scale), k));
      // It goes to the place first, and then down, or the place would fly off the side.
      const [u, v] = [mix(middle[0], to[0], ease(down * 1.15)), mix(middle[1], to[1], ease(down * 1.15))];
      const pixels = high / tall;
      const sway = [Math.sin(time * 0.5) * 2 * (1 - k), Math.sin(time * 0.37) * 1.5 * (1 - k)];
      const place = ([a, b]: OnSheet) => [wide / 2 + (a - u) * scale * pixels + sway[0], high / 2 - (b - v) * scale * pixels + sway[1]] as const;
      const [x, y] = place(middle);
      const [w, h] = [above.tall * above.aspect * pixels, above.tall * pixels];
      Object.assign(picture.style, { width: `${w}px`, height: `${h}px`, transform: `translate(${x - w / 2}px, ${y - h / 2}px)`, opacity: String(inked.table) });
      // The candle is over the sheet's top: a flicker over all of it.
      glow.style.opacity = String((0.16 + 0.05 * Math.sin(time * 7.3) * Math.sin(time * 3.1) + 0.03 * Math.sin(time * 19)) * inked.table);
      drawSheet(place, scale * pixels, inked, time, k < 0.35);
    },
    drawOver(view, strength) {
      if (!blueprint || !progress) return;
      fit();
      picture.style.opacity = glow.style.opacity = '0';
      box.style.opacity = String(strength);
      if (strength <= 0) return;
      const on = onPicture(view, wide, high);
      drawSheet(([a, b]) => on({ x: (a + b) * Math.SQRT1_2, y: 0, z: -(b - a) * Math.SQRT1_2 }), high / NEAR, { way: 1, tick: 1, on: 1, table: 0 }, 0, false);
      box.style.opacity = String(strength);
    },
    hide() {
      box.hidden = true;
      box.style.opacity = '';
    },
  };
}
