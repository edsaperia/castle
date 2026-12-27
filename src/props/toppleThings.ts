// The shapes of Dog's topple (docs/TOPPLE.md): a suit of armour, a bookcase and a column, each a little less tall than it
// reaches when it comes down, standing on the origin and facing -z, the way it falls. Each is one shape with its colours in its corners.
import * as THREE from 'three';
import { joined, tinted } from './pushThings';

type PieceKind = 'armour' | 'bookcase' | 'column';

const STEEL = 0xaeb6bd;
const DARK_STEEL = 0x5d666e;
const RED = 0xa8322a;
const GILT = 0xd2a544;
const WOOD = 0x70482a;
const DARK_WOOD = 0x4a2e1a;
const STONE = 0xe4ddcf;
const DARK_STONE = 0xb8ae9b;
const BOOKS = [0x9c3a2e, 0x2f5d7c, 0x3f6b45, 0xc29a3f, 0x6b4a7d, 0xd9cdb4] as const;

/** How tall each stands, and how far its foot reaches before its middle, in squares: it tips over that edge. */
export const STANDS: Readonly<Record<PieceKind, { readonly tall: number; readonly foot: number }>> = {
  armour: { tall: 1.2, foot: 0.22 }, bookcase: { tall: 1.62, foot: 0.2 }, column: { tall: 2.25, foot: 0.3 },
};
/** As drawn below, before each is brought to the height it stands: no taller than it must be, for it hides what is behind it. */
const DRAWN: Readonly<Record<PieceKind, number>> = { armour: 1.45, bookcase: 2.1, column: 2.9 };

/** `s` is how wide a square is. */
export const pieceShape = (kind: PieceKind, s: number): THREE.BufferGeometry => SHAPES[kind](s).scale(1, STANDS[kind].tall / DRAWN[kind], 1);

const SHAPES: Readonly<Record<PieceKind, (s: number) => THREE.BufferGeometry>> = {
  armour(s) {
    const box = (x: number, y: number, z: number, w: number, h: number, d: number, colour: number) => tinted(new THREE.BoxGeometry(w * s, h * s, d * s).translate(x * s, y * s, z * s), colour);
    const tube = (x: number, low: number, high: number, foot: number, top: number, colour: number, z = 0) => tinted(new THREE.CylinderGeometry(top * s, foot * s, (high - low) * s, 10).translate(x * s, (low + high) / 2 * s, z * s), colour);
    return joined([
      box(0, 0.04, 0, 0.5, 0.08, 0.44, DARK_WOOD),
      ...[-0.1, 0.1].flatMap((x) => [box(x, 0.11, -0.06, 0.12, 0.07, 0.24, DARK_STEEL), tube(x, 0.12, 0.62, 0.065, 0.085, STEEL)]),
      tube(0, 0.56, 0.72, 0.2, 0.15, DARK_STEEL), tube(0, 0.7, 1.06, 0.14, 0.21, STEEL), box(0, 0.78, -0.17, 0.16, 0.42, 0.03, RED),
      ...[-0.27, 0.27].flatMap((x) => [tinted(new THREE.SphereGeometry(0.1 * s, 10, 7).translate(x * s, 1 * s, 0), STEEL), tube(x, 0.6, 0.98, 0.05, 0.065, STEEL)]),
      tube(0, 1.06, 1.3, 0.11, 0.1, STEEL), tinted(new THREE.ConeGeometry(0.1 * s, 0.14 * s, 8).rotateX(-Math.PI / 2).translate(0, 1.16 * s, -0.12 * s), DARK_STEEL),
      tinted(new THREE.SphereGeometry(0.1 * s, 10, 6).translate(0, 1.3 * s, 0), STEEL), box(0, 1.4, 0.05, 0.04, 0.14, 0.22, RED),
    ]);
  },
  bookcase(s) {
    const box = (x: number, y: number, z: number, w: number, h: number, d: number, colour: number) => tinted(new THREE.BoxGeometry(w * s, h * s, d * s).translate(x * s, y * s, z * s), colour);
    const parts = [box(0, 1.05, 0.17, 0.86, 2.1, 0.05, DARK_WOOD), box(0, 2.07, 0, 0.94, 0.08, 0.44, WOOD), box(0, 0.05, 0, 0.94, 0.1, 0.42, WOOD), ...[-0.42, 0.42].map((x) => box(x, 1.05, 0, 0.05, 2.1, 0.4, WOOD))];
    for (let shelf = 0; shelf < 4; shelf++) {
      const foot = 0.12 + shelf * 0.49;
      if (shelf > 0) parts.push(box(0, foot - 0.025, 0, 0.82, 0.04, 0.36, WOOD));
      let x = -0.38;
      for (let i = 0; x < 0.34; i++) {
        const wide = 0.055 + 0.03 * Math.abs(Math.sin(i * 2.3 + shelf));
        parts.push(box(x + wide / 2, foot + 0.17 + 0.03 * Math.sin(i + shelf * 2), -0.03, wide * 0.92, 0.34 + 0.06 * Math.sin(i + shelf * 2), 0.26, BOOKS[(i * 5 + shelf * 3) % BOOKS.length]));
        x += wide;
      }
    }
    return joined(parts);
  },
  column(s) {
    const lathe = (points: readonly (readonly [number, number])[], colour: number) => tinted(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x * s, y * s)), 14), colour);
    return joined([
      tinted(new THREE.BoxGeometry(0.62 * s, 0.14 * s, 0.62 * s).translate(0, 0.07 * s, 0), DARK_STONE),
      lathe([[0.29, 0.14], [0.31, 0.2], [0.24, 0.28], [0.215, 0.34]], DARK_STONE), lathe([[0.215, 0.34], [0.225, 1.1], [0.185, 2.2]], STONE), lathe([[0.185, 2.2], [0.24, 2.24], [0.2, 2.3], [0.32, 2.5]], GILT),
      tinted(new THREE.BoxGeometry(0.6 * s, 0.1 * s, 0.6 * s).translate(0, 2.53 * s, 0), DARK_STONE),
      tinted(new THREE.SphereGeometry(0.19 * s, 12, 8).translate(0, 2.73 * s, 0), STONE),
    ]);
  },
};

/** A book, or a bit of any of them, about its own middle: white, to be coloured. */
export const bookShape = (s: number): THREE.BufferGeometry => tinted(new THREE.BoxGeometry(0.17 * s, 0.05 * s, 0.13 * s), 0xffffff);
export const BIT_COLOURS: Readonly<Record<PieceKind, readonly number[]>> = { armour: [STEEL, DARK_STEEL, RED], bookcase: BOOKS, column: [STONE, DARK_STONE, STONE, GILT] };

/** A dark disc, level, for an arrow to stand out on. */
export const discShape = (s: number): THREE.BufferGeometry => new THREE.CircleGeometry(0.31 * s, 20).rotateX(-Math.PI / 2);
