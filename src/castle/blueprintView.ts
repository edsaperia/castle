// Draws a blueprint line by line while its castle is made. It only ever fills the wait: it is cut short when the castle
// is ready.
import type { Point } from '../grid/grid';
import { timetable, type Blueprint, type Stage } from './blueprint';
import { byHand, drawPencil, drawWay } from './drawnByHand';

/** Seconds to draw it all, when nothing cuts it short. */
const DRAWN_IN = 2.4;
/** It moves on this many times in all, about 17 a second: the castle's makers need the time more. */
const STEPS = 40;
export const LINE = '#dbe9f5';
/** A way in gold pencil, as every one is at the tavern. */
export const WAY = '#ffd98a';
const PATHS = [WAY, '#ffb3a1', '#b8f0c8', '#d9c2ff'];

export interface BlueprintView {
  /** Clears the sheet for another castle, and covers the page with it. */
  begin(): void;
  draw(blueprint: Blueprint): void;
  /** Shows all of it at once: the castle's parts are ready. */
  finish(): void;
  /** Takes the sheet away. */
  end(): void;
}

const words = (stage: Stage): string => {
  switch (stage.kind) {
    case 'outline': return 'Curtain wall';
    case 'floor': return `Floor ${stage.number} of ${stage.of}`;
    case 'stairs': return 'Stairs';
    case 'path': return `Path ${stage.number} of ${stage.of} to the top room`;
  }
};

/** Draws the part of a blueprint that a `share` of its time has drawn, on a sheet of this size, with these margins left and right, and above and below, in all, and its ways in these colours by turns. */
export function drawBlueprint(pen: CanvasRenderingContext2D, blueprint: Blueprint, share: number, wide: number, high: number, [aside, above]: readonly [number, number], ways: readonly string[] = PATHS): string {
  const { extent, floors, crown } = blueprint;
  const { left, right, low, top } = extent;
  const scale = Math.min((wide - aside) / (right - left), (high - above) / (top - low));
  const at = ([x, y]: Point): Point => [wide / 2 + (x - (left + right) / 2) * scale, high / 2 - (y - (low + top) / 2) * scale];
  pen.lineCap = pen.lineJoin = 'round';
  pen.strokeStyle = LINE;
  const own = byHand(blueprint);
  const stages = timetable(blueprint);
  const now = stages.find(({ to }) => share < to) ?? stages.at(-1)!;
  const isOver = share >= 1;
  for (const { stage, from, to } of stages) {
    const done = Math.min(1, (share - from) / (to - from));
    if (done <= 0) break;
    if (stage.kind === 'outline') drawPencil(pen, at, own.outline, done, 2.7, 1);
    else if (stage.kind === 'floor') {
      // The floor being drawn is the brightest, and each one under it fainter.
      const newest = now.stage.kind === 'floor' ? now.stage.number : floors.length;
      drawPencil(pen, at, own.floor(stage.number - 1), done, 1.15, Math.max(0.18, 1 - (newest - stage.number) * 0.33));
    } else if (stage.kind === 'stairs') {
      drawPencil(pen, at, own.stairs, done, 0.9, 0.8);
    } else {
      drawWay(pen, at, own.paths[stage.number - 1], done, ways[(stage.number - 1) % ways.length], 2.4, 1);
      pen.strokeStyle = LINE;
    }
  }
  if (now.stage.kind === 'path' || isOver) {
    // The top room, where every path ends.
    const [x, y] = at(crown);
    pen.globalAlpha = 1;
    pen.fillStyle = PATHS[0];
    pen.beginPath();
    pen.arc(x, y, Math.max(4, scale * 0.45), 0, 2 * Math.PI);
    pen.fill();
  }
  pen.globalAlpha = 1;
  return isOver ? 'Building the castle…' : words(now.stage);
}

/** `say` is told what is being drawn. */
export function createBlueprintView(sheet: HTMLElement, canvas: HTMLCanvasElement, say: (words: string) => void): BlueprintView {
  const pen = canvas.getContext('2d')!;
  let blueprint: Blueprint | undefined;
  let [began, isFinished, isShown] = [0, false, false];
  let [said, last] = ['', ''];

  function render(share: number) {
    const [wide, high, dense] = [canvas.clientWidth, canvas.clientHeight, Math.min(2, window.devicePixelRatio)];
    if (canvas.width !== Math.round(wide * dense)) canvas.width = Math.round(wide * dense);
    if (canvas.height !== Math.round(high * dense)) canvas.height = Math.round(high * dense);
    pen.setTransform(dense, 0, 0, dense, 0, 0);
    pen.clearRect(0, 0, wide, high);
    if (!blueprint) return;
    // Margins wide enough for the cog and the note.
    const saying = drawBlueprint(pen, blueprint, share, wide, high, [140, 40]);
    if (saying !== said) say(said = saying);
  }

  let asked = 0;
  function frame() {
    if (!isShown) return;
    const isStill = isFinished || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const share = blueprint ? (isStill ? 1 : Math.min(1, Math.ceil(((performance.now() - began) / 1000 / DRAWN_IN) * STEPS) / STEPS)) : 0;
    // Once it is drawn it stands, and all the time goes to the making.
    const size = `${share} ${canvas.clientWidth} ${canvas.clientHeight}`;
    if (size !== last) render(share);
    last = size;
    asked = requestAnimationFrame(frame);
  }

  return {
    begin() {
      [blueprint, isFinished, last] = [undefined, false, ''];
      say(said = 'Building the castle…');
      sheet.classList.add('shown');
      if (!isShown) {
        isShown = true;
        frame();
      }
    },
    draw(next) { [blueprint, began] = [next, performance.now()]; },
    finish() {
      isFinished = true;
      // At once: the page may have no time for another picture before the castle is there.
      render(blueprint ? 1 : 0);
    },
    end() {
      isShown = false;
      cancelAnimationFrame(asked);
      sheet.classList.remove('shown');
    },
  };
}
