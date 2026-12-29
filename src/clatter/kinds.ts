// The kinds of thing that can fall: how big each stands, and its pieces, where they are while it stands and how each goes.
// Plain numbers; `src/props/clatter.ts` has their shapes by the same names.
import { metres } from '../scale';

export type FallKind = 'vase' | 'armour' | 'candlestick' | 'pans' | 'flowers' | 'statue' | 'beast' | 'churn' | 'pails';
export type PieceShape = 'pedestal' | 'vase' | 'shard' | 'vase lid' | 'armour base' | 'greave' | 'breastplate' | 'arm' | 'helmet' | 'shield' | 'tall candlestick' | 'candle' | 'flame' | 'stool' | 'pan' | 'pot' | 'lid' | 'flower pot' | 'pot shard' | 'plant' | 'earth' | 'petal' | 'plinth' | 'statue' | 'statue head' | 'beast' | 'beast head' | 'churn' | 'churn lid' | 'dasher' | 'pail' | 'broom';

export interface Piece {
  readonly shape: PieceShape;
  /** Where its own middle is while it stands: to the right, up and ahead of the thing's foot. */
  readonly at: readonly [number, number, number];
  readonly turn?: number;
  /** Up on its edge while it stands, facing the thing's left. */
  readonly isOnEdge?: boolean;
  /** When it comes away once the thing goes over, in seconds; until then it goes with the rest. */
  readonly leaves: number;
  /** How it goes: as heavy as it falls, or `rolls` on along the floor, or `rings` down flat like a dropped coin. `breaks` is into shards. */
  readonly goes?: 'rolls' | 'rings' | 'breaks';
  /** What it breaks into, if not a vase's shards. */
  readonly into?: PieceShape;
  /** Half its thickness as it lies: its middle is so far over the floor then. */
  readonly lies: number;
  /** Which way up it lies: on its side, or as it stood. */
  readonly rests: 'side' | 'flat';
}

export interface FallShape {
  /** As the player meets it: a post so thick, and so high. */
  readonly radius: number;
  readonly height: number;
  readonly pieces: readonly Piece[];
  /** How far its crash is heard, in grid units. */
  readonly carries: number;
  readonly called: string;
}

const m = metres;
const piece = (shape: PieceShape, x: number, y: number, z: number, leaves: number, lies: number, rests: Piece['rests'] = 'side', more: Partial<Piece> = {}): Piece => ({ shape, at: [m(x), m(y), m(z)], leaves, lies: m(lies), rests, ...more });

export const FALLS: Readonly<Record<FallKind, FallShape>> = {
  vase: {
    radius: m(0.19), height: m(1.45), called: 'a vase', carries: m(12),
    pieces: [piece('pedestal', 0, 0.46, 0, 0.28, 0.14), piece('vase', 0, 1.17, 0, 0.12, 0.16, 'side', { goes: 'breaks' }), piece('vase lid', 0, 1.455, 0, 0.05, 0.075, 'side', { goes: 'rolls' })],
  },
  // It comes apart from the hands down, and the helmet is last.
  armour: {
    radius: m(0.3), height: m(1.88), called: 'a suit of armour', carries: m(16),
    pieces: [
      piece('armour base', 0, 0.045, 0, 9, 0.045, 'flat'),
      piece('shield', -0.36, 1.02, -0.02, 0.05, 0.03, 'flat', { goes: 'rings', isOnEdge: true }),
      piece('arm', 0.27, 1.2, 0.02, 0.3, 0.06), piece('arm', -0.27, 1.2, 0.02, 0.5, 0.06),
      piece('breastplate', 0, 1.2, 0, 0.72, 0.16),
      piece('greave', 0.11, 0.5, 0, 1.0, 0.07), piece('greave', -0.11, 0.5, 0, 1.15, 0.07),
      piece('helmet', 0, 1.69, 0, 0.8, 0.13, 'side', { goes: 'rolls' }),
    ],
  },
  candlestick: {
    radius: m(0.2), height: m(1.62), called: 'a tall candlestick', carries: m(10),
    pieces: [
      piece('tall candlestick', 0, 0.72, 0, 0.2, 0.05),
      piece('candle', 0, 1.55, 0, 0.16, 0.025, 'side', { goes: 'rolls' }), piece('candle', 0.16, 1.47, 0, 0.12, 0.025, 'side', { goes: 'rolls' }), piece('candle', -0.16, 1.47, 0, 0.2, 0.025, 'side', { goes: 'rolls' }),
    ],
  },
  // One after another off the top, and the lid rings on when all the rest is still.
  pans: {
    radius: m(0.24), height: m(1.32), called: 'a stack of pans', carries: m(16),
    pieces: [
      piece('stool', 0, 0.24, 0, 1.3, 0.2),
      piece('pot', 0, 0.62, 0, 0.75, 0.15), piece('pan', 0, 0.82, 0, 0.55, 0.05, 'flat'), piece('pan', 0.01, 0.92, 0, 0.36, 0.05, 'flat', { turn: 2.1 }), piece('pot', 0, 1.05, 0, 0.2, 0.13),
      piece('pan', 0, 1.2, 0, 0.12, 0.05, 'flat', { turn: 4 }), piece('lid', 0, 1.29, 0, 0.05, 0.02, 'flat', { goes: 'rings' }),
    ],
  },
  // Under the sky, with what the castle grows on its walls (src/props/clatter.ts). The pot breaks, its earth is left in a heap, and petals are strewn.
  flowers: {
    radius: m(0.23), height: m(0.95), called: 'a pot of flowers', carries: m(12),
    pieces: [
      piece('flower pot', 0, 0.21, 0, 0.3, 0.2, 'side', { goes: 'breaks', into: 'pot shard' }), piece('earth', 0, 0.33, 0, 0.34, 0.05, 'flat'), piece('plant', 0, 0.42, 0, 0.32, 0.17),
      ...[0, 1, 2, 3, 4].map((k) => piece('petal', 0.13 * Math.cos(k * 2.4), 0.7 + 0.02 * k, 0.13 * Math.sin(k * 2.4), 0.06 + 0.05 * k, 0.012, 'flat', { turn: k })),
    ],
  },
  // A small one of the garden's own. Its head goes on by itself.
  statue: {
    radius: m(0.29), height: m(1.4), called: 'a statue', carries: m(16),
    pieces: [piece('plinth', 0, 0.26, 0, 0.75, 0.17), piece('statue', 0, 0.96, 0, 0.55, 0.12), piece('statue head', 0, 1.33, 0, 0.32, 0.07, 'side', { goes: 'rolls' })],
  },
  // Where there are no vases (#213). A milk churn goes over like a skittle and rolls, its lid rings, and the staff out of it follows.
  churn: {
    radius: m(0.22), height: m(1.12), called: 'a milk churn', carries: m(14),
    pieces: [piece('churn', 0, 0.36, 0, 0.3, 0.19, 'side', { goes: 'rolls' }), piece('churn lid', 0, 0.745, 0, 0.1, 0.02, 'flat', { goes: 'rings' }), piece('dasher', 0, 0.9, 0, 0.06, 0.015)],
  },
  // Nor armour: three pails one in another on a stool, and a broom leant in them.
  pails: {
    radius: m(0.24), height: m(1.42), called: 'a stack of pails', carries: m(16),
    pieces: [
      piece('stool', 0, 0.24, 0, 1.2, 0.2), piece('pail', 0, 0.62, 0, 0.62, 0.15, 'side', { goes: 'rolls' }), piece('pail', 0.01, 0.74, 0, 0.4, 0.15, 'side', { turn: 1.4 }), piece('pail', -0.01, 0.86, 0, 0.18, 0.15, 'side', { turn: 2.9, goes: 'rolls' }),
      piece('broom', 0.05, 1.02, 0, 0.05, 0.04),
    ],
  },
  // The house's own animal, whose head is most of him.
  beast: {
    radius: m(0.29), height: m(1.42), called: 'a statue', carries: m(16),
    pieces: [piece('plinth', 0, 0.26, 0, 0.75, 0.17), piece('beast', 0, 0.79, 0, 0.55, 0.15), piece('beast head', 0, 1.21, -0.08, 0.32, 0.13, 'side', { goes: 'rolls' })],
  },
};
