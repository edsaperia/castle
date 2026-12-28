// The shapes of Dog's push (docs/PUSH.md): a crate of planks, a plate of stone in an iron ring, the chalk lines of the
// squares, and the paw prints that show the next move once help comes. Each is one shape with its colours in its corners.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { metres } from '../scale';

const PLANK = 0x8a6440;
const DARK_PLANK = 0x5e4228;
const IRON = 0x3d3b39;
const PLATE = 0x9c968a;
const PLATE_LIT = 0xd9b45a;
const PAW = 0xf3d27a;

export function tinted(geometry: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  for (const name of Object.keys(loose.attributes)) if (name !== 'position' && name !== 'normal') loose.deleteAttribute(name);
  const { r, g, b } = new THREE.Color(colour);
  const count = loose.getAttribute('position').count;
  loose.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: count * 3 }, (_, i) => [r, g, b][i % 3]), 3));
  return loose;
}

export const joined = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => {
  const geometry = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return geometry;
};

/**
 * A crate standing on the origin, `size` across and `tall` high: planks, darker battens round its edges, and iron corners.
 * Lower than it is wide, so that from above it is plain which square it stands on.
 */
export function crateShape(size: number, tall = size * 0.62): THREE.BufferGeometry {
  const s = size;
  const h = tall;
  const batten = s * 0.09;
  const parts = [tinted(new THREE.BoxGeometry(s * 0.96, h * 0.96, s * 0.96).translate(0, h * 0.48, 0), PLANK)];
  // Battens along the twelve edges.
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    parts.push(tinted(new THREE.BoxGeometry(batten, h, batten).translate((x * (s - batten)) / 2, h / 2, (z * (s - batten)) / 2), DARK_PLANK));
  }
  for (const y of [batten / 2, h - batten / 2]) {
    for (const z of [-1, 1]) parts.push(tinted(new THREE.BoxGeometry(s, batten, batten).translate(0, y, (z * (s - batten)) / 2), DARK_PLANK));
    for (const x of [-1, 1]) parts.push(tinted(new THREE.BoxGeometry(batten, batten, s).translate((x * (s - batten)) / 2, y, 0), DARK_PLANK));
  }
  // A cross brace on each side, so it reads as a crate from every way.
  for (const turn of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    parts.push(tinted(new THREE.BoxGeometry(Math.hypot(s, h) * 0.85, batten * 0.8, batten * 0.5).rotateZ(Math.atan2(h, s)).translate(0, h / 2, s * 0.49).rotateY(turn), DARK_PLANK));
  }
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    for (const y of [0, h]) parts.push(tinted(new THREE.BoxGeometry(batten * 1.3, batten * 1.3, batten * 1.3).translate((x * (s - batten)) / 2, y + (y ? -batten / 2 : batten / 2), (z * (s - batten)) / 2), IRON));
  }
  return joined(parts);
}

/** A plate set in the floor, `size` across: a slab in an iron ring, which glows gold when it is held down. */
export function plateShape(size: number, isHeld: boolean): THREE.BufferGeometry {
  // Held, its rim glows beyond the crate that stands on it.
  const ring = tinted(new THREE.CylinderGeometry(size * 0.46, size * 0.48, metres(0.03), 24, 1).translate(0, metres(0.015), 0), isHeld ? PLATE_LIT : IRON);
  const slab = tinted(new THREE.CylinderGeometry(size * 0.38, size * 0.38, metres(0.04), 24, 1).translate(0, metres(0.02), 0), isHeld ? PLATE_LIT : PLATE);
  // A paw cut in it, so it says what it is for.
  const pad = tinted(new THREE.CylinderGeometry(size * 0.12, size * 0.12, metres(0.045), 12).scale(1, 1, 0.85).translate(0, metres(0.0225), size * 0.04), isHeld ? PLATE : IRON);
  const toes = [-1.5, -0.5, 0.5, 1.5].map((k) => tinted(new THREE.CylinderGeometry(size * 0.045, size * 0.045, metres(0.045), 8).translate(k * size * 0.08, metres(0.0225), -size * 0.13 + Math.abs(k) * size * 0.03), isHeld ? PLATE : IRON));
  return joined([ring, slab, pad, ...toes]);
}

/** Three paw prints leading along -z from the origin, for the next move once help comes. */
export function pawsShape(size: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const [k, side] of [[0, -1], [1, 1], [2, -1]]) {
    const z = -k * size * 0.32;
    const x = side * size * 0.08;
    parts.push(tinted(new THREE.CircleGeometry(size * 0.07, 10).scale(1, 0.85, 1).rotateX(-Math.PI / 2).translate(x, 0, z), PAW));
    for (const toe of [-1.5, -0.5, 0.5, 1.5]) parts.push(tinted(new THREE.CircleGeometry(size * 0.025, 6).rotateX(-Math.PI / 2).translate(x + toe * size * 0.035, 0, z - size * 0.085 + Math.abs(toe) * size * 0.012), PAW));
  }
  return joined(parts);
}

/** A square of soft light on the floor, `size` across, for the square the dog is on. */
export const squareShape = (size: number): THREE.BufferGeometry => tinted(new THREE.PlaneGeometry(size * 0.92, size * 0.92).rotateX(-Math.PI / 2), PAW);

/** A frame on the floor round a square, `size` across, for the crate the dog holds. */
export function frameShape(size: number): THREE.BufferGeometry {
  const [half, line] = [size * 0.5, size * 0.07];
  return joined([
    tinted(new THREE.PlaneGeometry(size, line).rotateX(-Math.PI / 2).translate(0, 0, half - line / 2), PAW),
    tinted(new THREE.PlaneGeometry(size, line).rotateX(-Math.PI / 2).translate(0, 0, -half + line / 2), PAW),
    tinted(new THREE.PlaneGeometry(line, size - 2 * line).rotateX(-Math.PI / 2).translate(half - line / 2, 0, 0), PAW),
    tinted(new THREE.PlaneGeometry(line, size - 2 * line).rotateX(-Math.PI / 2).translate(-half + line / 2, 0, 0), PAW),
  ]);
}

/**
 * Flagstones for the squares that are played on, one to a square, each a little lower than the square with a joint round
 * it, and each its own tone of the stone: `open` says which, in rows of `width`, each `size` across. The squares go along
 * x and back along -z, as the floor's lattice does. It has texture coordinates for a material laid on it at `span` a repeat.
 */
export function flagstonesShape(open: Uint8Array, width: number, size: number, span: number, tone: (square: number) => number): THREE.BufferGeometry {
  const slab = size * 0.95;
  const thick = metres(0.03);
  const parts: THREE.BufferGeometry[] = [];
  for (let square = 0; square < open.length; square++) {
    if (!open[square]) continue;
    const [column, row] = [square % width, Math.floor(square / width)];
    const box = new THREE.BoxGeometry(slab, thick, slab).translate(column * size, thick / 2, -row * size).toNonIndexed();
    // The stone's picture laid flat, at its own scale, and a little turned from one slab to the next.
    const position = box.getAttribute('position');
    const uvs = new Float32Array(position.count * 2);
    const turn = (square * 1.7) % (Math.PI * 2);
    for (let i = 0; i < position.count; i++) {
      const [x, z] = [position.getX(i), position.getZ(i)];
      uvs[i * 2] = (x * Math.cos(turn) - z * Math.sin(turn)) / span + square * 0.37;
      uvs[i * 2 + 1] = (x * Math.sin(turn) + z * Math.cos(turn)) / span + square * 0.61;
    }
    box.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    const k = tone(square);
    box.setAttribute('color', new THREE.BufferAttribute(new Float32Array(position.count * 3).fill(k), 3));
    parts.push(box);
  }
  return joined(parts);
}

/**
 * Only the joints between the squares that are played on, dark lines to lie on the castle's own floor: each square's edge
 * that is not shared with a square already drawn. As `flagstonesShape`, in rows of `width`, each `size` across.
 */
export function jointsShape(open: Uint8Array, width: number, size: number): THREE.BufferGeometry {
  const line = size * 0.06;
  const isOpen = (column: number, row: number) => column >= 0 && column < width && row >= 0 && open[row * width + column] === 1;
  const parts: THREE.BufferGeometry[] = [];
  for (let square = 0; square < open.length; square++) {
    if (!open[square]) continue;
    const [column, row] = [square % width, Math.floor(square / width)];
    const [x, z] = [column * size, -row * size];
    // The near and left edges always; the far and right ones where no square beyond will draw them.
    parts.push(new THREE.PlaneGeometry(size + line, line).rotateX(-Math.PI / 2).translate(x, 0, z + size / 2));
    parts.push(new THREE.PlaneGeometry(line, size + line).rotateX(-Math.PI / 2).translate(x - size / 2, 0, z));
    if (!isOpen(column, row + 1)) parts.push(new THREE.PlaneGeometry(size + line, line).rotateX(-Math.PI / 2).translate(x, 0, z - size / 2));
    if (!isOpen(column + 1, row)) parts.push(new THREE.PlaneGeometry(line, size + line).rotateX(-Math.PI / 2).translate(x + size / 2, 0, z));
  }
  return joined(parts.map((part) => tinted(part, 0x2a2420)));
}

/**
 * Dark squares on the board where it is stone, under a pillar's stump or a piece of furniture, so that what is stone is
 * whole squares of it: every square of a board `width` wide and `height` deep that `open` does not have. As
 * `flagstonesShape`, the squares go along x and back along -z.
 */
export function stoneSquaresShape(open: Uint8Array, width: number, height: number, size: number): THREE.BufferGeometry | undefined {
  const parts: THREE.BufferGeometry[] = [];
  for (let square = 0; square < width * height; square++) {
    if (open[square]) continue;
    const [column, row] = [square % width, Math.floor(square / width)];
    parts.push(tinted(new THREE.PlaneGeometry(size * 0.96, size * 0.96).rotateX(-Math.PI / 2).translate(column * size, 0, -row * size), 0x15120f));
  }
  return parts.length > 0 ? joined(parts) : undefined;
}

/**
 * Three barrels standing together on a square `size` across, too heavy for Dog to shift: round and taller than a crate, so
 * that what can't be moved is never taken for what can. It stands on the origin.
 */
export function barrelsShape(size: number): THREE.BufferGeometry {
  const radius = size * 0.22;
  const tall = size * 0.78;
  // Wider at the middle than at the ends, as a barrel is.
  const profile = [0, 0.18, 0.5, 0.82, 1].map((k) => new THREE.Vector2(radius * (0.86 + 0.14 * Math.sin(Math.PI * k)), tall * k));
  const parts: THREE.BufferGeometry[] = [];
  for (const turn of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
    const [x, z] = [Math.cos(turn) * radius * 1.15, Math.sin(turn) * radius * 1.15];
    parts.push(tinted(new THREE.LatheGeometry(profile, 12).translate(x, 0, z), PLANK));
    parts.push(tinted(new THREE.CircleGeometry(radius * 0.86, 12).rotateX(-Math.PI / 2).translate(x, tall, z), DARK_PLANK));
    for (const k of [0.16, 0.84]) {
      const at = radius * (0.86 + 0.14 * Math.sin(Math.PI * k)) + 0.002;
      parts.push(tinted(new THREE.CylinderGeometry(at, at, tall * 0.05, 12, 1, true).translate(x, tall * k, z), IRON));
    }
  }
  return joined(parts);
}

const SACKCLOTH = 0xf2e2bc;
const SACK_SHADE = 0xe0c896;
const CORD = 0x6b4f2e;

/**
 * Two full sacks lying together on a square `size` across, which the dog drags by their necks: soft, round and pale, so that
 * what is pulled is never taken for a crate, which is pushed. It lies on the origin, the necks toward -z.
 */
export function sackShape(size: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, z, r, tone] of [[-0.16, 0.05, 0.27, SACKCLOTH], [0.17, -0.02, 0.25, SACK_SHADE]] as const) {
    const radius = size * r;
    // A plump body, flattened where it lies, and gathered to a neck tied with cord.
    const body = new THREE.SphereGeometry(radius, 14, 10).scale(1, 0.62, 1.25).translate(x * size, radius * 0.6, z * size);
    parts.push(tinted(body, tone));
    const neck = new THREE.CylinderGeometry(radius * 0.18, radius * 0.4, radius * 0.5, 8).rotateX(-Math.PI / 2.4).translate(x * size, radius * 0.75, z * size - radius * 1.35);
    parts.push(tinted(neck, tone));
    parts.push(tinted(new THREE.TorusGeometry(radius * 0.22, radius * 0.06, 6, 10).translate(x * size, radius * 0.78, z * size - radius * 1.2), CORD));
  }
  return joined(parts);
}
