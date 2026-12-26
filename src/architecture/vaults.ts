// Rib vaults over any cell: a diagonal rib from each corner to the middle, and a curved web over each edge.
import * as THREE from 'three';
import type { Point } from '../grid/grid';
import { archHeight, archStops } from './arches';
import { FLOOR_SLAB } from './measures';
import { prism, upright, type Part, type UprightPoint } from './parts';
import { along, direction, distance, edgesOf } from './plan';

const RIB_WIDTH = 0.07;
const RIB_DEPTH = 0.07;
const SHAFT = 0.09;
const STOPS = 10;

export interface VaultMeasures {
  /** Where the ribs start, on top of the shafts. */
  readonly springing: number;
  /** The height of the middle. */
  readonly crown: number;
  /** The top of the arch over each edge. */
  readonly edgeTop: number;
}

/**
 * Every rib of one vault rises by the same amount: the distance to the nearest corner, so that rib is a quarter circle
 * and any longer one is a slightly flattened quarter ellipse. The crown sits just under the floor (or roof) at `top`,
 * so a taller room gets taller shafts and the same vault.
 */
export function vaultMeasures(outline: readonly Point[], centre: Point, top: number): VaultMeasures {
  const rise = Math.min(...outline.map((corner) => distance(corner, centre)));
  const crown = top - FLOOR_SLAB;
  return { springing: crown - rise, crown, edgeTop: crown - 0.15 * rise };
}

/** Half a rib, from p up to q. `side` puts it astride the line p → q, or to its left or right. */
function halfRib(p: Point, q: Point, heightAt: (k: number) => number, side: 'astride' | 'left' | 'right'): Part {
  const length = distance(p, q);
  // Just under the web, so that the rib does not show through from above.
  const curve = archStops(STOPS).map((k): UprightPoint => [k * length, heightAt(k) - (k > 0 ? 0.02 : 0)]);
  const under = curve.map(([s, z], i): UprightPoint => {
    const before = curve[Math.max(0, i - 1)];
    const after = curve[Math.min(curve.length - 1, i + 1)];
    const d = direction(before, after);
    // Straight up at the foot and level at the crown, so that ribs meet squarely.
    const [ds, dz] = i === 0 ? [0, 1] : d;
    return [Math.min(length, s + dz * RIB_DEPTH), z - ds * RIB_DEPTH];
  });
  const [near, far] = { astride: [-RIB_WIDTH / 2, RIB_WIDTH / 2], left: [0, RIB_WIDTH], right: [-RIB_WIDTH, 0] }[side];
  return { tone: 'dressing', geometry: upright(p, q, [...under, ...[...curve].reverse()], { near, far }) };
}

/** Half the web over an edge: from corner a to the edge's middle m, and in to the vault's centre as far as `reach`. */
function halfWeb(a: Point, m: Point, centre: Point, edgeAt: (k: number) => number, ribAt: (k: number) => number, reach: number, flip: boolean) {
  const [across, inward] = [archStops(STOPS), 6];
  const positions: number[] = [];
  const index: number[] = [];
  across.forEach((k) => {
    // Along the edge from corner to middle; each course of stone then runs from the edge arch to the diagonal rib.
    const mu = 1 - k;
    for (let j = 0; j <= inward; j++) {
      const lambda = reach * (1 - j / inward);
      const course = lambda * mu;
      const t = course > 1 - 1e-9 ? 0 : (1 - lambda) / (1 - course);
      positions.push(
        centre[0] + lambda * (m[0] - centre[0] + mu * (a[0] - m[0])),
        centre[1] + lambda * (m[1] - centre[1] + mu * (a[1] - m[1])),
        edgeAt(1 - course) * (1 - t) + ribAt(1 - course) * t,
      );
    }
  });
  const row = inward + 1;
  for (let i = 0; i < STOPS; i++) {
    for (let j = 0; j < inward; j++) {
      const [p, q, r, s] = [i * row + j, (i + 1) * row + j, (i + 1) * row + j + 1, i * row + j + 1];
      index.push(...(flip ? [p, r, q, p, s, r] : [p, q, r, p, r, s]));
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A rib vault over an outline (the inner faces of its walls), under a floor or roof at `top`, with a shaft from `base`
 * at each corner. Every edge needs a wall or an open arch beneath it. `reach` cuts the web of an edge short of that
 * edge, as a fraction of the way out from the middle, where a neighbour bites into the cell.
 */
export function ribVault(
  outline: readonly Point[], centre: Point,
  { base, top, reach = () => 1 }: { base: number; top: number; reach?: (edge: number) => number },
): Part[] {
  const { springing, crown, edgeTop } = vaultMeasures(outline, centre, top);
  const ribAt = (k: number) => springing + archHeight(k, 1, 1) * (crown - springing);
  const parts: Part[] = [];
  edgesOf(outline).forEach(({ from, to, length }, i) => {
    const middle = along(from, to, 1 / 2);
    const edgeAt = (k: number) => springing + archHeight(k * (length / 2), length / 2, edgeTop - springing);
    parts.push(
      { tone: 'web', cover: true, geometry: halfWeb(from, middle, centre, edgeAt, ribAt, reach(i), false) },
      { tone: 'web', cover: true, geometry: halfWeb(to, middle, centre, edgeAt, ribAt, reach(i), true) },
    );
    if (reach(i) === 1) parts.push(halfRib(from, middle, edgeAt, 'left'), halfRib(to, middle, edgeAt, 'right'));
  });
  outline.forEach((corner, i) => {
    const [before, after] = [outline[(i + outline.length - 1) % outline.length], outline[(i + 1) % outline.length]];
    const kept = Math.min(reach(i), reach((i + outline.length - 1) % outline.length));
    if (kept < 1) {
      // The neighbour has taken this corner: its rib starts part of the way in, from the neighbour's wall.
      parts.push(halfRib(along(corner, centre, 1 - kept), centre, (k) => ribAt(1 - kept + k * kept), 'astride'));
      return;
    }
    const towards = (p: Point): Point => {
      const d = direction(corner, p);
      return [d[0] * SHAFT, d[1] * SHAFT];
    };
    const [p, q] = [towards(after), towards(before)];
    const shaft: Point[] = [corner, [corner[0] + p[0], corner[1] + p[1]], [corner[0] + p[0] + q[0], corner[1] + p[1] + q[1]], [corner[0] + q[0], corner[1] + q[1]]];
    parts.push({ tone: 'dressing', geometry: prism(shaft, base, springing) }, halfRib(corner, centre, ribAt, 'astride'));
  });
  const boss = Array.from({ length: 8 }, (_, i): Point => {
    const angle = (i + 0.5) * (Math.PI / 4);
    return [centre[0] + 0.09 * Math.cos(angle), centre[1] + 0.09 * Math.sin(angle)];
  });
  parts.push({ tone: 'dressing', geometry: prism(boss, crown - RIB_DEPTH - 0.03, crown - 0.005) });
  return parts;
}
