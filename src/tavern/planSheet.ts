// The plan on the table: a real castle's blueprint, drawn on it line by line as it is worked out.
import * as THREE from 'three';
import type { Blueprint } from '../castle/blueprint';
import { drawBlueprint, WAY } from '../castle/blueprintView';
import { drawPencil } from '../castle/drawnByHand';
import { pencilled } from '../heist/scenes/sketch';
import { PLAN } from './places';

const WIDE = 1024;
const HIGH = Math.round((WIDE * PLAN.high) / PLAN.wide);
/** Seconds to draw it all: slower than over the castle's page, for here there is somebody to watch it. */
const DRAWN_IN = 14;
/** It moves on this many times a second, for each time the whole sheet goes to the graphics again. */
const PACE = 15;
const BLUE = '#34659f';
/** Seconds that a new sheet takes over the old one. */
const LAID_IN = 0.7;
/** Drawn small and enlarged so many times, for its lines to be thick enough to be seen across a table; and the margins of the small one. */
const LARGER = 2.3;
const MARGINS = [40, 30] as const;
/** The sheet's frame, once round it, a little in from its edge; and how many of its pixels a unit of the pencil's is. */
const UNIT = 34;
const [NEAR, FAR, DOWN] = [22, WIDE - 22, HIGH - 22].map((at) => at / UNIT);
const FRAME = ([[[NEAR, NEAR], [FAR, NEAR]], [[FAR, NEAR], [FAR, DOWN]], [[FAR, DOWN], [NEAR, DOWN]], [[NEAR, DOWN], [NEAR, NEAR]]] as const).flatMap((side) => pencilled(side));

/**
 * The sheet has room for a castle this many grid units across, 52 m, at least: a smaller one is drawn smaller on it. The
 * flight to the castle begins as high over it as the sheet is large, and over a small one that fills its sheet that was in
 * among the tops of its towers.
 */
const LEAST = 26;

/** What a sheet shows: the castle, and more round a small one. */
export function onSheet({ left, right, low, top }: Blueprint['extent']): Blueprint['extent'] {
  const [aside, above] = [right - left, top - low].map((across) => Math.max(0, LEAST - across) / 2);
  return { left: left - aside, right: right + aside, low: low - above, top: top + above };
}

/** How many metres of the table one grid unit of the castle is, on its sheet. */
export function sheetScale({ extent }: Pick<Blueprint, 'extent'>): number {
  const { left, right, low, top } = onSheet(extent);
  const pixels = LARGER * Math.min((WIDE / LARGER - MARGINS[0]) / (right - left), (HIGH / LARGER - MARGINS[1]) / (top - low));
  return (pixels * PLAN.wide) / WIDE;
}

export interface PlanSheet {
  readonly texture: THREE.Texture;
  /** Starts another castle's; with none, the sheet is blank. */
  draw(blueprint: Blueprint | undefined, isAtOnce?: boolean): void;
  /** Another sheet, a blank one, is slid over it from the left. */
  layAnother(): void;
  advance(seconds: number): void;
  dispose(): void;
}

export function createPlanSheet(): PlanSheet {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDE, HIGH];
  const pen = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  // Seen from low, so it is looked up finely along the sheet.
  texture.anisotropy = 8;
  texture.colorSpace = THREE.NoColorSpace;
  let blueprint: Blueprint | undefined;
  let [time, shown] = [0, -1];
  /** How far the new sheet is over the old one, from 0 to 1. */
  let over: number | undefined;
  /** The sheet as it was, under the new one. */
  let under: HTMLCanvasElement | undefined;

  function render(share: number, aside = 0) {
    pen.setTransform(1, 0, 0, 1, aside, 0);
    pen.globalAlpha = 1;
    pen.fillStyle = BLUE;
    pen.fillRect(0, 0, WIDE, HIGH);
    pen.strokeStyle = 'rgb(219 233 245 / 22%)';
    pen.lineWidth = 1.5;
    pen.beginPath();
    for (let x = 32; x < WIDE; x += 32) { pen.moveTo(x, 0); pen.lineTo(x, HIGH); }
    for (let y = 32; y < HIGH; y += 32) { pen.moveTo(0, y); pen.lineTo(WIDE, y); }
    pen.stroke();
    pen.strokeStyle = 'rgb(219 233 245 / 90%)';
    pen.lineWidth = 4;
    // Its frame by hand too, in units of the pencil's own.
    pen.lineCap = 'round';
    drawPencil(pen, ([u, v]) => [u * UNIT, v * UNIT], FRAME, 1, 4, 1);
    if (blueprint) {
      pen.setTransform(LARGER, 0, 0, LARGER, 0, 0);
      // Only the ground floor's walls, for all the floors together are a tangle from across a table.
      drawBlueprint(pen, { ...blueprint, extent: onSheet(blueprint.extent), floors: blueprint.floors.slice(0, 1) }, share, WIDE / LARGER, HIGH / LARGER, MARGINS, [WAY]);
    }
    texture.needsUpdate = true;
  }
  render(0);

  return {
    texture,
    draw(next, isAtOnce = false) {
      [blueprint, time, shown, over, under] = [next, isAtOnce ? DRAWN_IN : 0, -1, undefined, undefined];
      if (!next) render(0);
    },
    layAnother() {
      under = document.createElement('canvas');
      [under.width, under.height] = [WIDE, HIGH];
      under.getContext('2d')!.drawImage(canvas, 0, 0);
      [blueprint, over] = [undefined, 0];
    },
    advance(seconds) {
      if (over !== undefined && under) {
        over = Math.min(1, over + seconds / LAID_IN);
        const aside = -WIDE * (1 - over) ** 2;
        pen.setTransform(1, 0, 0, 1, 0, 0);
        pen.globalAlpha = 1;
        pen.drawImage(under, 0, 0);
        // Its edge is in the candle's light, and throws a shadow.
        const edge = pen.createLinearGradient(aside + WIDE, 0, aside + WIDE + 46, 0);
        edge.addColorStop(0, 'rgb(6 14 30 / 65%)');
        edge.addColorStop(1, 'transparent');
        pen.fillStyle = edge;
        pen.fillRect(aside + WIDE, 0, 46, HIGH);
        render(0, aside);
        if (over === 1) [over, under] = [undefined, undefined];
        return;
      }
      if (!blueprint) return;
      time += seconds;
      const share = Math.min(1, Math.floor(time * PACE) / PACE / DRAWN_IN);
      if (share === shown) return;
      shown = share;
      render(share);
    },
    dispose() { texture.dispose(); },
  };
}
