// The plan on the table: a real castle's blueprint, drawn on it line by line as it is worked out.
import * as THREE from 'three';
import type { Blueprint } from '../castle/blueprint';
import { drawBlueprint } from '../castle/blueprintView';
import { PLAN } from './places';

const WIDE = 1024;
const HIGH = Math.round((WIDE * PLAN.high) / PLAN.wide);
/** Seconds to draw it all: slower than over the castle's page, for here there is somebody to watch it. */
const DRAWN_IN = 14;
/** It moves on this many times a second, for each time the whole sheet goes to the graphics again. */
const PACE = 15;
const BLUE = '#34659f';

export interface PlanSheet {
  readonly texture: THREE.Texture;
  /** Starts another castle's; with none, the sheet is blank. */
  draw(blueprint: Blueprint | undefined, isAtOnce?: boolean): void;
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

  function render(share: number) {
    pen.setTransform(1, 0, 0, 1, 0, 0);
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
    pen.strokeRect(22, 22, WIDE - 44, HIGH - 44);
    if (blueprint) {
      // Drawn small and enlarged, so that its lines are thick enough to be seen across a table.
      const larger = 2.3;
      pen.setTransform(larger, 0, 0, larger, 0, 0);
      // Only the ground floor's walls, for all the floors together are a tangle from across a table.
      drawBlueprint(pen, { ...blueprint, floors: blueprint.floors.slice(0, 1) }, share, WIDE / larger, HIGH / larger, [40, 30]);
    }
    texture.needsUpdate = true;
  }
  render(0);

  return {
    texture,
    draw(next, isAtOnce = false) {
      [blueprint, time, shown] = [next, isAtOnce ? DRAWN_IN : 0, -1];
      if (!next) render(0);
    },
    advance(seconds) {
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
