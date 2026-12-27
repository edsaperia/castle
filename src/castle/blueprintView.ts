// Draws a blueprint line by line while its castle is made. It only ever fills the wait: it is cut short when the castle
// is ready.
import type { Point } from '../grid/grid';
import { timetable, type Blueprint, type Line, type Stage } from './blueprint';

/** Seconds to draw it all, when nothing cuts it short. */
const DRAWN_IN = 2.4;
/** It moves on this many times in all, about 17 a second: the castle's makers need the time more. */
const STEPS = 40;
const LINE = '#dbe9f5';
const PATHS = ['#ffd98a', '#ffb3a1', '#b8f0c8', '#d9c2ff'];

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

function trace(pen: CanvasRenderingContext2D, line: Line, share: number, at: (p: Point) => Point) {
  const lengths = line.slice(1).map(([x, y], i) => Math.hypot(x - line[i][0], y - line[i][1]));
  let left = lengths.reduce((sum, length) => sum + length, 0) * share;
  pen.moveTo(...at(line[0]));
  for (let i = 0; i < lengths.length && left > 0; i++) {
    const part = lengths[i] ? Math.min(1, left / lengths[i]) : 1;
    const [[ax, ay], [bx, by]] = [line[i], line[i + 1]];
    pen.lineTo(...at([ax + (bx - ax) * part, ay + (by - ay) * part]));
    left -= lengths[i];
  }
}

/** Draws the part of a blueprint that a `share` of its time has drawn, on a sheet of this size, with these margins left and right, and above and below, in all. */
export function drawBlueprint(pen: CanvasRenderingContext2D, blueprint: Blueprint, share: number, wide: number, high: number, [aside, above]: readonly [number, number]): string {
  const { extent, outline, floors, stairs, paths, crown } = blueprint;
  const { left, right, low, top } = extent;
  const scale = Math.min((wide - aside) / (right - left), (high - above) / (top - low));
  const at = ([x, y]: Point): Point => [wide / 2 + (x - (left + right) / 2) * scale, high / 2 - (y - (low + top) / 2) * scale];
  pen.lineCap = 'round';
  pen.strokeStyle = LINE;
  const stroke = (lines: readonly Line[], done: number, width: number, alpha: number) => {
    pen.beginPath();
    const count = lines.length * done;
    for (let i = 0; i < count; i++) trace(pen, lines[i], Math.min(1, count - i), at);
    pen.globalAlpha = alpha;
    pen.lineWidth = width;
    pen.stroke();
  };
  const stages = timetable(blueprint);
  const now = stages.find(({ to }) => share < to) ?? stages.at(-1)!;
  const isOver = share >= 1;
  for (const { stage, from, to } of stages) {
    const done = Math.min(1, (share - from) / (to - from));
    if (done <= 0) break;
    if (stage.kind === 'outline') stroke(outline, done, 2.4, 0.95);
    else if (stage.kind === 'floor') {
      // The floor being drawn is the brightest, and each one under it fainter.
      const newest = now.stage.kind === 'floor' ? now.stage.number : floors.length;
      stroke(floors[stage.number - 1], done, 1, Math.max(0.16, 0.9 - (newest - stage.number) * 0.3));
    } else if (stage.kind === 'stairs') {
      pen.beginPath();
      for (const { at: place, radius: size } of stairs.slice(0, Math.ceil(stairs.length * done))) {
        const [x, y] = at(place);
        pen.moveTo(x + size * scale, y);
        pen.arc(x, y, size * scale, 0, 2 * Math.PI);
        for (let k = 0; k < 8; k++) {
          pen.moveTo(x, y);
          pen.lineTo(x + Math.cos((k * Math.PI) / 4) * size * scale, y + Math.sin((k * Math.PI) / 4) * size * scale);
        }
      }
      pen.globalAlpha = 0.55;
      pen.lineWidth = 0.8;
      pen.stroke();
    } else {
      pen.strokeStyle = PATHS[(stage.number - 1) % PATHS.length];
      stroke([paths[stage.number - 1]], done, 2.4, 0.95);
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
