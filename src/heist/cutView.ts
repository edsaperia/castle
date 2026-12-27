// The cuts between the crew, drawn over the castle's picture (cuts.ts says which): a copy of the last picture, taken in
// the very picture it is drawn in (a phone hands back an empty one later), shown over the next while the transition plays.
// The page and the drawing are left alone: this is an element beside the canvas, in plain DOM and CSS, and costs a phone
// one copy of the picture, not a second drawing.
import { CUT_SECONDS, type CutKind } from './cuts';
import './heist.css';

/** Where a cut has got to, for the sounds (#103): begun, the picture changed, over. */
export type CutPhase = 'start' | 'switch' | 'end';

export interface CutView {
  /** Copies the picture just drawn, which must be in this same task as the drawing. Whether it has anything in it. */
  capture(source: HTMLCanvasElement): boolean;
  /** Plays a transition over the next pictures: whom it cuts to, by name, and for a wipe the side it comes in from. */
  play(kind: CutKind, name: string, from: 'left' | 'right'): void;
  /** Lets time pass: the phase reached in this time, if any. */
  advance(seconds: number): CutPhase | undefined;
  readonly isPlaying: boolean;
  /** How far through the transition playing it is, from 0 to 1. */
  readonly progress: number;
  /** For the checks, which draw few pictures a second: puts the transition playing at a share of its way. */
  seek(t: number): void;
  /** For the checks: the copy, and whether its pixels are not all one colour. */
  readonly copy: HTMLCanvasElement;
}

/** The face the iris closes on and opens on: where the one played stands in the picture, a little below its middle. */
const FACE = { x: 50, y: 60 };
/** How far the iris is open at either end, as a share of the picture's longer side. */
const OPEN = 1.2;

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export function createCutView(canvas: HTMLCanvasElement): CutView {
  const box = document.createElement('div');
  box.id = 'heist-cut';
  box.hidden = true;
  const copy = document.createElement('canvas');
  const iris = document.createElement('div');
  iris.className = 'iris';
  const name = document.createElement('p');
  name.className = 'name';
  box.append(copy, iris, name);
  canvas.after(box);

  let playing: { kind: CutKind; from: 'left' | 'right'; time: number; isSwitched: boolean } | undefined;

  /** Over the canvas, wherever and however large the page has it. */
  function cover() {
    Object.assign(box.style, { left: `${canvas.offsetLeft}px`, top: `${canvas.offsetTop}px`, width: `${canvas.offsetWidth}px`, height: `${canvas.offsetHeight}px` });
  }

  function hasPicture(): boolean {
    const context = copy.getContext('2d', { willReadFrequently: true });
    if (!context || !copy.width || !copy.height) return false;
    // A few pixels across the middle: an empty copy is all one colour.
    const row = context.getImageData(0, Math.floor(copy.height / 2), copy.width, 1).data;
    for (let i = 4; i < row.length; i += 4 * Math.max(1, Math.floor(copy.width / 16))) {
      if (Math.abs(row[i] - row[0]) + Math.abs(row[i + 1] - row[1]) + Math.abs(row[i + 2] - row[2]) > 6) return true;
    }
    return false;
  }

  /** Draws the transition at a share `t` of its time. */
  function show(t: number) {
    const { kind, from } = playing!;
    const size = Math.max(box.offsetWidth, box.offsetHeight);
    if (kind === 'wipe') {
      // The next picture pushes the last one off, coming in from the side the next of the crew sets off to.
      copy.style.transform = `translateX(${(from === 'right' ? -1 : 1) * ease(t) * 100}%)`;
    } else if (kind === 'iris') {
      // Closing on the last face, black a moment with the next one's name, and opening on theirs.
      const closing = t < 0.45;
      copy.style.visibility = closing ? 'visible' : 'hidden';
      const open = closing ? 1 - ease(t / 0.45) : t < 0.55 ? 0 : ease((t - 0.55) / 0.45);
      const radius = open * OPEN * size;
      Object.assign(iris.style, { width: `${radius * 2}px`, height: `${radius * 2}px` });
      name.style.opacity = t > 0.35 && t < 0.9 ? '1' : '0';
    } else {
      // At once, with the last picture held for the beat of a drum.
      copy.style.visibility = t < 0.35 ? 'visible' : 'hidden';
    }
  }

  return {
    copy,
    get isPlaying() { return playing !== undefined; },
    get progress() { return playing ? Math.min(1, playing.time / CUT_SECONDS[playing.kind]) : 0; },
    seek(t) {
      if (!playing) return;
      playing.time = t * CUT_SECONDS[playing.kind];
      show(t);
    },
    capture(source) {
      if (copy.width !== source.width || copy.height !== source.height) [copy.width, copy.height] = [source.width, source.height];
      const context = copy.getContext('2d', { willReadFrequently: true });
      if (!context) return false;
      context.drawImage(source, 0, 0);
      return hasPicture();
    },
    play(kind, who, from) {
      cover();
      playing = { kind, from, time: 0, isSwitched: false };
      box.className = `is-${kind}`;
      name.textContent = who;
      Object.assign(copy.style, { transform: '', visibility: 'visible' });
      Object.assign(iris.style, { left: `${FACE.x}%`, top: `${FACE.y}%` });
      name.style.opacity = '0';
      box.hidden = false;
      show(0);
    },
    advance(seconds) {
      if (!playing) return undefined;
      playing.time += seconds;
      const t = Math.min(1, playing.time / CUT_SECONDS[playing.kind]);
      show(t);
      // The picture changes at once for a wipe; in the dark for an iris; after the held beat for a straight cut.
      const switchAt = { wipe: 0, iris: 0.5, straight: 0.35 }[playing.kind];
      if (t >= 1) {
        playing = undefined;
        box.hidden = true;
        return 'end';
      }
      if (!playing.isSwitched && t >= switchAt) {
        playing.isSwitched = true;
        return 'switch';
      }
      return undefined;
    },
  };
}
