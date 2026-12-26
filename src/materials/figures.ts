import type { Colour } from './surface';

/** A tapering limb: from a point to a point, with a radius at each. */
export type Limb = readonly [x1: number, y1: number, x2: number, y2: number, r1: number, r2: number];
/** Limbs of one colour. A figure is several, the nearest first. */
export interface Part { colour: Colour; limbs: readonly Limb[] }

/** How far a point is outside a limb, negative inside it. */
function outside([x1, y1, x2, y2, r1, r2]: Limb, x: number, y: number): number {
  const [dx, dy] = [x2 - x1, y2 - y1];
  const along = Math.min(1, Math.max(0, ((x - x1) * dx + (y - y1) * dy) / Math.max(1e-9, dx * dx + dy * dy)));
  return Math.hypot(x - x1 - along * dx, y - y1 - along * dy) - r1 - (r2 - r1) * along;
}

/** The colour of a figure at a point, `line` round its edges in `dark`, or nothing beside it. */
export function figureAt(parts: readonly Part[], x: number, y: number, line: number, dark: Colour): Colour | undefined {
  let isEdge = false;
  for (const { colour, limbs } of parts) {
    let far = Infinity;
    for (const limb of limbs) far = Math.min(far, outside(limb, x, y));
    if (far < 0) return colour;
    if (far < line) isEdge = true;
  }
  return isEdge ? dark : undefined;
}

// Animals face right. Their middle is at 0, 0, and from nose to tail they are about 1 long.
const horse = (coat: Colour, mane: Colour): Part[] => [
  { colour: mane, limbs: [[0.2, 0.2, 0.36, 0.42, 0.03, 0.035], [-0.4, 0.06, -0.52, -0.28, 0.045, 0.025]] },
  { colour: coat, limbs: [
    [-0.27, 0.01, 0.2, 0.02, 0.155, 0.14], [0.24, 0.06, 0.42, 0.36, 0.1, 0.065], [0.42, 0.37, 0.58, 0.25, 0.065, 0.04],
    [0.22, -0.05, 0.38, -0.25, 0.055, 0.035], [0.38, -0.25, 0.3, -0.42, 0.032, 0.03], [0.14, -0.05, 0.12, -0.46, 0.055, 0.03],
    [-0.26, -0.05, -0.16, -0.27, 0.08, 0.035], [-0.16, -0.27, -0.24, -0.46, 0.033, 0.03], [-0.34, -0.04, -0.42, -0.25, 0.08, 0.035], [-0.42, -0.25, -0.38, -0.46, 0.033, 0.03],
  ] },
];

/** Someone on horseback, holding a spear, a banner on a pole, or a bird of prey. */
export function rider(coat: Colour, tunic: Colour, hose: Colour, flesh: Colour, holds: 'spear' | 'banner' | 'bird', metal: Colour): Part[] {
  const held: Part[] = holds === 'bird'
    ? [{ colour: metal, limbs: [[0.3, 0.5, 0.33, 0.6, 0.04, 0.03], [0.33, 0.62, 0.36, 0.61, 0.03, 0.01]] }]
    : holds === 'spear' ? [{ colour: metal, limbs: [[-0.2, 0.2, 0.72, 0.6, 0.013, 0.013], [0.7, 0.59, 0.78, 0.625, 0.03, 0.004]] }]
      : [{ colour: tunic, limbs: [[0.22, 0.88, 0.0, 0.84, 0.06, 0.02], [0.22, 0.78, 0.0, 0.78, 0.05, 0.02]] }, { colour: metal, limbs: [[0.23, 0.2, 0.23, 0.95, 0.013, 0.013]] }];
  return [
    { colour: flesh, limbs: [[0.23, 0.38, 0.25, 0.39, 0.035, 0.035], [0, 0.6, 0.01, 0.62, 0.065, 0.065]] },
    { colour: hose, limbs: [[-0.09, 0.69, 0.06, 0.7, 0.045, 0.03], [0, 0.14, 0.1, -0.05, 0.065, 0.05], [0.1, -0.05, 0.08, -0.2, 0.045, 0.035], [0.08, -0.21, 0.15, -0.22, 0.03, 0.02]] },
    { colour: tunic, limbs: [[0, 0.18, 0, 0.44, 0.11, 0.08], [0.01, 0.44, 0.13, 0.32, 0.05, 0.045], [0.13, 0.32, 0.23, 0.38, 0.04, 0.035]] },
    ...held,
    { colour: tunic, limbs: [[-0.17, 0.13, 0.13, 0.13, 0.045, 0.045]] },
    ...horse(coat, hose),
  ];
}

export const stag = (coat: Colour, horn: Colour): Part[] => [
  { colour: coat, limbs: [
    [-0.24, 0, 0.18, 0.03, 0.12, 0.115], [0.22, 0.08, 0.36, 0.34, 0.075, 0.045], [0.36, 0.36, 0.5, 0.29, 0.05, 0.025], [0.33, 0.38, 0.25, 0.42, 0.025, 0.012],
    [0.2, -0.04, 0.36, -0.2, 0.045, 0.022], [0.36, -0.2, 0.48, -0.3, 0.022, 0.018], [0.13, -0.04, 0.26, -0.3, 0.045, 0.022], [0.26, -0.3, 0.22, -0.45, 0.022, 0.018],
    [-0.27, -0.04, -0.36, -0.24, 0.065, 0.025], [-0.36, -0.24, -0.3, -0.44, 0.023, 0.018], [-0.2, -0.04, -0.2, -0.25, 0.06, 0.025], [-0.2, -0.25, -0.12, -0.43, 0.023, 0.018], [-0.35, 0.05, -0.42, 0.08, 0.03, 0.015],
  ] },
  { colour: horn, limbs: [
    [0.36, 0.41, 0.28, 0.66, 0.016, 0.012], [0.33, 0.52, 0.22, 0.56, 0.012, 0.008], [0.3, 0.6, 0.2, 0.66, 0.012, 0.008], [0.38, 0.41, 0.48, 0.64, 0.016, 0.012], [0.42, 0.51, 0.54, 0.53, 0.012, 0.008], [0.46, 0.59, 0.57, 0.63, 0.012, 0.008],
  ] },
];

export const hound = (coat: Colour, collar: Colour): Part[] => [
  { colour: collar, limbs: [[0.25, 0.14, 0.31, 0.08, 0.025, 0.025]] },
  { colour: coat, limbs: [
    [-0.22, 0.03, 0.18, 0.02, 0.075, 0.1], [0.2, 0.06, 0.35, 0.17, 0.07, 0.055], [0.35, 0.18, 0.5, 0.14, 0.055, 0.025], [0.33, 0.2, 0.26, 0.13, 0.03, 0.02],
    [0.2, -0.03, 0.42, -0.16, 0.04, 0.02], [0.14, -0.04, 0.33, -0.23, 0.04, 0.02], [-0.25, 0, -0.42, -0.16, 0.055, 0.022], [-0.2, -0.02, -0.33, -0.24, 0.05, 0.022], [-0.28, 0.07, -0.5, 0.2, 0.022, 0.01],
  ] },
];

export const hare = (coat: Colour, tail: Colour): Part[] => [
  { colour: tail, limbs: [[-0.38, 0.06, -0.4, 0.07, 0.05, 0.05]] },
  { colour: coat, limbs: [
    [-0.2, 0.02, 0.1, 0.03, 0.15, 0.1], [0.24, 0.13, 0.3, 0.12, 0.08, 0.06], [0.2, 0.18, 0.05, 0.36, 0.03, 0.025], [0.25, 0.19, 0.16, 0.4, 0.03, 0.022],
    [0.12, -0.03, 0.34, -0.12, 0.04, 0.022], [-0.24, -0.04, -0.42, -0.14, 0.07, 0.028],
  ] },
];

/** Someone on foot in a long robe, 1 high from the ground, at 0. */
export const walker = (robe: Colour, hat: Colour, flesh: Colour, isRaising: boolean): Part[] => [
  { colour: flesh, limbs: [[0, 0.83, 0.005, 0.85, 0.062, 0.062], isRaising ? [0.25, 0.78, 0.25, 0.79, 0.03, 0.03] : [0.2, 0.5, 0.2, 0.51, 0.03, 0.03]] },
  { colour: hat, limbs: [[-0.06, 0.92, 0.05, 0.93, 0.05, 0.04]] },
  { colour: robe, limbs: [[0, 0.06, 0, 0.68, 0.17, 0.08], [0.02, 0.68, 0.13, 0.6, 0.05, 0.045], isRaising ? [0.13, 0.6, 0.24, 0.76, 0.042, 0.03] : [0.13, 0.6, 0.2, 0.51, 0.042, 0.03]] },
];

/** A tree 1 high, its foot at 0, with fruit among its leaves. */
export const tree = (leaves: Colour, light: Colour, trunk: Colour, fruit: Colour): Part[] => [
  { colour: fruit, limbs: [[-0.13, 0.62, -0.13, 0.62, 0.028, 0.028], [0.1, 0.72, 0.1, 0.72, 0.028, 0.028], [0.02, 0.52, 0.02, 0.52, 0.028, 0.028], [0.17, 0.55, 0.17, 0.55, 0.028, 0.028], [-0.05, 0.84, -0.05, 0.84, 0.028, 0.028]] },
  { colour: light, limbs: [[-0.12, 0.72, -0.06, 0.76, 0.05, 0.05], [0.07, 0.6, 0.12, 0.63, 0.045, 0.045], [0.03, 0.88, 0.06, 0.88, 0.04, 0.04]] },
  { colour: leaves, limbs: [[-0.12, 0.6, 0.13, 0.6, 0.15, 0.15], [-0.05, 0.78, 0.06, 0.78, 0.15, 0.15], [0, 0.9, 0, 0.92, 0.1, 0.08]] },
  { colour: trunk, limbs: [[0, 0, 0, 0.5, 0.045, 0.03]] },
];
