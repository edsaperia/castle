// The light of the room beyond, round the edge of a small door in a big one and on the floor before it.
import * as THREE from 'three';
import { archedWay, DOOR, heightIn, type WicketFit } from '../doorFitting';
import { metres } from '../scale';

/** The light round the edge of such a door, and on the floor before it: `side` is 1 for its front, `wide` the line's width. In the hole's own coordinates, over the floor. */
export function glowRound({ width, height, step }: WicketFit, side: 1 | -1, wide = metres(0.022)): THREE.BufferGeometry {
  const head = archedWay({ width, height });
  const ring = wide;
  const edge = Array.from({ length: 13 }, (_, i) => (i / 12) * width).map((x) => [x, step + heightIn(head, x)] as const);
  const line = [[0, step], ...edge, [width, step]] as const;
  const at = side > 0 ? DOOR.thick + metres(0.03) : -metres(0.05);
  const places: number[] = [];
  const quad = (...corners: readonly (readonly [number, number, number])[]) => { for (const k of [0, 1, 2, 0, 2, 3]) places.push(...corners[k]); };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]];
    const inner = ([x, y]: readonly [number, number]) => [width / 2 + (x - width / 2) * (1 - ring / (width / 2)), step + (y - step) * (1 - ring / height), at] as const;
    quad([a[0], a[1], at], [b[0], b[1], at], inner(b), inner(a));
  }
  quad([0, step, at], [width, step, at], [width, step + ring, at], [0, step + ring, at]);
  // On the floor it falls wider the further it goes.
  quad([0, metres(0.012), at], [width, metres(0.012), at], [width * 1.5, metres(0.012), at + side * metres(0.55)], [-width * 0.5, metres(0.012), at + side * metres(0.55)]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
  return geometry;
}

