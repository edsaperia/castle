// A blueprint in pencil (Ed, 2026-12-28, of the plan at the tavern: "Aren't these lines meant to look hand-drawn?"): the same
// strokes on the table, as the view goes down into it, and between two scenes (src/heist/scenes/sketch.ts).
import { goneOver, PRESSED, sketched, thickAt, wandering, wheel, type Piece } from '../heist/scenes/sketch';
import type { Point } from '../grid/grid';
import type { Blueprint } from './blueprint';

export interface ByHand { readonly outline: readonly Piece[]; /** Each floor's walls, made as they are asked for. */ floor(i: number): readonly Piece[]; readonly stairs: readonly Piece[]; readonly paths: readonly (readonly Point[])[] }

const known = new WeakMap<object, ByHand>();

/** Its strokes, made once for each castle, however often it is drawn. */
export function byHand(blueprint: Blueprint): ByHand {
  // The walls are the same though the sheet shows more round them, or fewer floors.
  const before = known.get(blueprint.outline);
  if (before) return before;
  const floors = new Map<number, readonly Piece[]>();
  const own: ByHand = {
    outline: sketched(blueprint.outline),
    floor(i) {
      if (!floors.has(i)) floors.set(i, sketched(blueprint.floors[i]));
      return floors.get(i)!;
    },
    stairs: blueprint.stairs.flatMap(({ at, radius }) => wheel(at, radius)),
    paths: blueprint.paths.map((path) => wandering(path)),
  };
  known.set(blueprint.outline, own);
  return own;
}

/** A place on the picture, or none, where it is behind whoever looks. */
export type On = (place: Point) => readonly [number, number] | undefined;

function trace(pen: CanvasRenderingContext2D, on: On, lines: readonly (readonly Point[])[]) {
  pen.beginPath();
  for (const line of lines) {
    let isDown = false;
    for (const place of line) {
      const to = on(place);
      if (to) pen[isDown ? 'lineTo' : 'moveTo'](to[0], to[1]);
      isDown = to !== undefined;
    }
  }
}

/** So much of some strokes, in the order they are made, in white pencil; `strong` is how strong the firmest are. */
export function drawPencil(pen: CanvasRenderingContext2D, on: On, pieces: readonly Piece[], share: number, width: number, strong: number) {
  const drawn = share < 1 ? pieces.slice(0, Math.ceil(pieces.length * share)) : pieces;
  PRESSED.forEach((alpha, press) => {
    trace(pen, on, drawn.filter((piece) => piece.press === press).map(({ points }) => points));
    [pen.globalAlpha, pen.lineWidth] = [strong * alpha, width * thickAt(press)];
    pen.stroke();
  });
}

/** So much of a way in coloured pencil: dark under it, so that it is told from the walls, and gone over twice. */
export function drawWay(pen: CanvasRenderingContext2D, on: On, way: readonly Point[], share: number, colour: string, width: number, strong: number) {
  const part = share < 1 ? way.slice(0, Math.max(2, Math.ceil(way.length * share))) : way;
  const over = (line: readonly Point[], style: string, thick: number, alpha: number) => {
    trace(pen, on, [line]);
    [pen.strokeStyle, pen.lineWidth, pen.globalAlpha] = [style, width * thick, strong * alpha];
    pen.stroke();
  };
  over(part, '#142a4a', 1.7, 0.4);
  over(part, colour, 1, 0.92);
  over(goneOver(part), colour, 0.45, 0.6);
}
