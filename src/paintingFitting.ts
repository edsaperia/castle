// Paintings as plain data: their subjects, frames and sizes, and the set each castle owns. It draws nothing, so a floor
// plan can use it ([docs/PAINTINGS.md](../docs/PAINTINGS.md)).
import { deriveSeed } from './materials/noise';
import { createRng } from './rng';

export const PAINTING_SUBJECTS = ['Portrait', 'Landscape', 'Seascape', 'Still life', 'Hunt', 'Battle', 'Devotional', 'Castle view'] as const;
export type PaintingSubject = (typeof PAINTING_SUBJECTS)[number];

export const PAINTING_FRAMES = ['Gilt', 'Dark wood', 'Carved'] as const;
export type PaintingFrame = (typeof PAINTING_FRAMES)[number];

export const CANVAS_SIZES = ['Small panel', 'Canvas', 'Great canvas'] as const;
export type CanvasSize = (typeof CANVAS_SIZES)[number];

/** Taller than wide, or wider than tall. */
export const UPRIGHT: ReadonlySet<PaintingSubject> = new Set(['Portrait', 'Still life', 'Devotional']);

/**
 * Overall sizes with the frame, in grid units (2 m), upright and wide. They suit the castle's walls, which are nearly all
 * about 0.5 (an octagon's side) or 1.2 (a tilted square's) once the piers at their ends are left clear: a canvas of either
 * shape fits the narrower, and a great canvas the wider with room to spare.
 */
export const SIZES: Record<CanvasSize, { upright: { width: number; height: number }; wide: { width: number; height: number } }> = {
  'Small panel': { upright: { width: 0.22, height: 0.28 }, wide: { width: 0.3, height: 0.22 } },
  Canvas: { upright: { width: 0.36, height: 0.46 }, wide: { width: 0.48, height: 0.37 } },
  'Great canvas': { upright: { width: 0.6, height: 0.8 }, wide: { width: 1, height: 0.7 } },
};

/** One painting a castle owns. The same choice always gives the same picture. */
export interface PaintingChoice {
  subject: PaintingSubject;
  seed: number;
  frame: PaintingFrame;
  /** A painting has one size wherever it hangs, so that it is painted once. */
  size: CanvasSize;
  /** For a portrait of one of the castle's houses, or a picture with their banners: the castle's seed and the house. */
  house?: { seed: number; house: number };
}

export const sizeOf = ({ subject, size }: Pick<PaintingChoice, 'subject' | 'size'>) => SIZES[size][UPRIGHT.has(subject) ? 'upright' : 'wide'];

/**
 * The pixels for the longer side of a painting `long` grid units long: enough for it seen from a step or two away, and
 * no more: 480 to a grid unit of picture, so a canvas is about 180 pixels, a small panel 128 and a great canvas 300 to 384.
 */
export const paintingPixels = (long: number): number => Math.min(384, Math.max(128, Math.round(long * 480)));

/** How many paintings a castle owns: few enough to paint quickly on a phone, and each hung in several places. */
export const COLLECTION = { portraits: 3, others: 9 } as const;

/** A picture's frame goes with it from castle to castle. */
const frameOf = (seed: number): PaintingFrame => PAINTING_FRAMES[Math.floor(createRng(deriveSeed(seed, 'frame'))() * PAINTING_FRAMES.length)];

/** How many pictures of each subject and size castles share. */
const SHARED_POOL = 6;
/** Among the others, these sizes; the rest are canvases. */
const SHARE_OF_SIZES: readonly CanvasSize[] = ['Great canvas', 'Great canvas', 'Small panel', 'Small panel'];

/** How likely each subject is among the others in a collection. */
const WEIGHTS: Record<Exclude<PaintingSubject, 'Portrait'>, number> = {
  Landscape: 3, Seascape: 1.5, 'Still life': 2, Hunt: 1.5, Battle: 1, Devotional: 1.2, 'Castle view': 1,
};

/**
 * The paintings a castle owns, from its seed: first the portraits of its house, for the great hall, then the rest, no
 * subject more than twice and portraits of strangers among them.
 */
export function collectionOf(castleSeed: number): PaintingChoice[] {
  const rng = createRng(deriveSeed(castleSeed, 'paintings'));
  const house = { seed: castleSeed, house: 0 };
  // A family hangs its portraits in matching frames.
  const familyFrame = rng() < 0.6 ? 'Gilt' : 'Carved';
  // The head of the house on a great canvas.
  const works: PaintingChoice[] = Array.from({ length: COLLECTION.portraits }, (_, k) => ({ subject: 'Portrait', seed: deriveSeed(castleSeed, `portrait ${k}`), frame: familyFrame, size: k === 0 ? 'Great canvas' : 'Canvas', house }));
  // Of the rest, two great canvases and two small panels.
  const sizes = [...SHARE_OF_SIZES, ...Array.from({ length: COLLECTION.others - SHARE_OF_SIZES.length }, (): CanvasSize => 'Canvas')]
    .map((size) => ({ size, order: rng() })).sort((a, b) => a.order - b.order).map(({ size }) => size);
  const counts = new Map<PaintingSubject, number>();
  const subjects = Object.keys(WEIGHTS) as Exclude<PaintingSubject, 'Portrait'>[];
  for (let k = 0; k < COLLECTION.others; k++) {
    // Now and then the portrait of someone else.
    let subject: PaintingSubject;
    if (k % 4 === 3) subject = 'Portrait';
    else {
      const open = subjects.filter((one) => (counts.get(one) ?? 0) < 2);
      const total = open.reduce((sum, one) => sum + WEIGHTS[one], 0);
      let roll = rng() * total;
      subject = open.find((one) => (roll -= WEIGHTS[one]) < 0) ?? open[0];
    }
    counts.set(subject, (counts.get(subject) ?? 0) + 1);
    // A picture with the house's banners is the castle's own; any other is one of a few of its subject and size, so that
    // the next castle may own it too and it need not be painted again.
    const withHouse = subject === 'Battle' || subject === 'Castle view';
    const start = Math.floor(rng() * SHARED_POOL);
    const pooled = (n: number) => deriveSeed((start + n) % SHARED_POOL, `${subject} ${sizes[k]}`);
    let n = 0;
    while (works.some((work) => work.seed === pooled(n))) n++;
    const seed = withHouse ? deriveSeed(castleSeed, `painting ${k}`) : pooled(n);
    works.push({ subject, seed, frame: frameOf(seed), size: sizes[k], ...(withHouse && { house }) });
  }
  return works;
}

/** More portraits of a castle's house, in the frames of the rest: for one with a portrait gallery that a heist's plan asked for. */
export function ancestorsOf(castleSeed: number): PaintingChoice[] {
  const [{ frame, house }] = collectionOf(castleSeed);
  return (['Canvas', 'Small panel', 'Canvas', 'Small panel'] as const).map((size, k) => ({ subject: 'Portrait', seed: deriveSeed(castleSeed, `ancestor ${k}`), frame, size, house }));
}

/** The pictures of a house that has only a few, all of the same subjects in plain frames (src/castle/means.ts): of those that castles share, two of either size. */
export const fewOf = (subjects: readonly PaintingSubject[]): PaintingChoice[] =>
  subjects.flatMap((subject) => (['Canvas', 'Small panel', 'Canvas', 'Small panel'] as const).map((size, k) => ({ subject, seed: deriveSeed(k, `${subject} ${size}`), frame: 'Dark wood', size })));

/** A key for a choice, for telling two apart. */
export const choiceKey = ({ subject, seed, frame, size, house }: PaintingChoice): string => `${subject} ${seed} ${frame} ${size}${house ? ` ${house.seed}/${house.house}` : ''}`;

/**
 * An altarpiece of three upright panels, the middle twice as wide as each wing, on a low gilt base (the chapel builder's
 * ask, #78). Each panel is this many times as tall as a wing is wide; the base and the frames' share are below.
 */
export const ALTARPIECE = { tall: 2.4, base: 0.08, frame: 0.1, most: 0.36, least: 0.12 } as const;
export interface AltarpieceFit { width: number; height: number; wing: number }

/** The largest altarpiece that fits a wall `width` wide with `height` above the altar, in grid units; nothing if none does. */
export function fitAltarpiece({ width, height }: { width: number; height: number }): AltarpieceFit | undefined {
  // Four wing-widths and a frame on each side of each panel across; the panel and the base up.
  const wing = Math.min(ALTARPIECE.most, width / (4 + 6 * ALTARPIECE.frame), (height - ALTARPIECE.base) / (ALTARPIECE.tall + 2 * ALTARPIECE.frame));
  if (wing < ALTARPIECE.least) return undefined;
  return { wing, width: wing * (4 + 6 * ALTARPIECE.frame), height: wing * (ALTARPIECE.tall + 2 * ALTARPIECE.frame) + ALTARPIECE.base };
}
