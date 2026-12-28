// A runner up a spiral stair (#213, Ed: "They should also have carpets in the castle livery"): over each tread and down
// each riser, bending with the turn, bound at its edges and held by a brass rod at the back of each step.
import * as THREE from 'three';
import { spiralSteps } from '../architecture/stairs';
import { CARPET_BORDER, CARPET_FIELD } from '../fitting';
import type { Point } from '../grid/grid';
import type { HouseName } from '../houses';
import type { CarpetDesign } from '../materials/carpets';
import type { MaterialLibrary } from '../materials/library';
import { versionBox } from '../materials/sheet';
import { metres } from '../scale';
import { carpetEdgeWool, carpetWool } from './carpets';
import { shared } from './shared';

/** Where it lies across each step, as shares of the way from the newel to the wall; how far over the stone, and how thick its rods are. */
export const STAIR_RUNNER = { from: 0.2, to: 0.8, over: metres(0.012), rod: metres(0.016) } as const;

export interface StairRunnerOptions {
  /** The stair's octagon round its middle, and the side its landing is on (`spiralSteps`). */
  octagon: readonly Point[];
  landing: number;
  design: CarpetDesign;
  livery?: HouseName;
}

/** One turn's runner, round the stair's middle, in the plan's own directions: x is the plan's y, z the plan's x, and y up. */
export function stairRunner(library: MaterialLibrary, { octagon, landing, design, livery }: StairRunnerOptions): THREE.Group {
  const { steps } = spiralSteps(octagon, [0, 0], landing);
  const riser = steps[0].top;
  const wool = carpetWool(library, design, livery);
  const [u0, v0, du, dv] = versionBox(wool.sheet, 0);
  const border = carpetEdgeWool(library, design, 'Runner', livery);
  const [b0, c0, db, dc] = versionBox(border.sheet, 0);
  const field: number[] = [];
  const fieldUv: number[] = [];
  const edge: number[] = [];
  const edgeUv: number[] = [];
  const brass: number[] = [];
  /** The plan's [x, y] at a height, in the model's own directions. */
  const at = ([x, y]: Point, z: number) => [y, z, x];
  const lerp = (p: Point, q: Point, k: number): Point => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  const quad = (out: number[], corners: number[][], uvs?: number[], uv?: number[][]) => {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      out.push(...corners[k]);
      if (uvs && uv) uvs.push(...uv[k]);
    }
  };
  /**
   * A strip across a step from the newel side to the wall side, from one of its edges to the other: a tread, or a riser.
   * Its field is in the middle, with a border along each side that the strip's pattern runs along.
   */
  const across = (inner: Point, outer: Point, innerNext: Point, outerNext: Point, low: number, high: number) => {
    const width = Math.hypot(outer[0] - inner[0], outer[1] - inner[1]) * (STAIR_RUNNER.to - STAIR_RUNNER.from);
    const bord = Math.min(0.3, CARPET_BORDER.Runner / Math.max(width, 1e-6));
    const share = (k: number) => STAIR_RUNNER.from + (STAIR_RUNNER.to - STAIR_RUNNER.from) * k;
    const point = (k: number, isNext: boolean) => at(lerp(isNext ? innerNext : inner, isNext ? outerNext : outer, share(k)), isNext ? high : low);
    const middleOf = (p: Point, q: Point) => lerp(p, q, 0.5);
    const long = Math.hypot(middleOf(innerNext, outerNext)[0] - middleOf(inner, outer)[0], middleOf(innerNext, outerNext)[1] - middleOf(inner, outer)[1]) + Math.abs(high - low);
    const v = Math.min(1, long / CARPET_FIELD);
    quad(field, [point(bord, false), point(1 - bord, false), point(1 - bord, true), point(bord, true)], fieldUv,
      [[u0 + du * bord, v0], [u0 + du * (1 - bord), v0], [u0 + du * (1 - bord), v0 + dv * v], [u0 + du * bord, v0 + dv * v]]);
    // The strip's pattern runs along it, from the carpet's edge (0) inwards (1).
    const along = Math.min(1, long / (CARPET_FIELD / 2));
    quad(edge, [point(0, false), point(bord, false), point(bord, true), point(0, true)], edgeUv, [[b0, c0], [b0, c0 + dc], [b0 + db * along, c0 + dc], [b0 + db * along, c0]]);
    quad(edge, [point(1, false), point(1 - bord, false), point(1 - bord, true), point(1, true)], edgeUv, [[b0, c0], [b0, c0 + dc], [b0 + db * along, c0 + dc], [b0 + db * along, c0]]);
  };
  for (const [i, { top, outline }] of steps.entries()) {
    // The wedge: the newel at its first edge, its middle and its last, then the wall at its last edge and its first.
    const [n0, , n1, w1, w0] = outline;
    const z = top + STAIR_RUNNER.over;
    // Over the tread.
    across(n0, w0, n1, w1, z, z);
    // Down the riser at its first edge, which faces the steps below, a hair before the stone.
    const back: Point = [n1[0] - n0[0], n1[1] - n0[1]];
    const size = Math.hypot(...back) || 1;
    const [bx, by] = [(back[0] / size) * STAIR_RUNNER.over, (back[1] / size) * STAIR_RUNNER.over];
    const [m0, mw]: Point[] = [[n0[0] - bx, n0[1] - by], [w0[0] - bx, w0[1] - by]];
    const low = i === 0 ? 0 : top - riser;
    across(m0, mw, m0, mw, low + STAIR_RUNNER.over, z);
    // A rod at the back of the tread, where the next riser rises from it.
    const [r0, r1] = [lerp(n1, w1, STAIR_RUNNER.from - 0.03), lerp(n1, w1, STAIR_RUNNER.to + 0.03)];
    const lift = z + STAIR_RUNNER.rod / 2;
    const half = STAIR_RUNNER.rod / 2;
    const [ox, oy] = [(back[0] / size) * half, (back[1] / size) * half];
    quad(brass, [at([r0[0] - ox, r0[1] - oy], lift + half), at([r1[0] - ox, r1[1] - oy], lift + half), at([r1[0] + ox, r1[1] + oy], lift - half), at([r0[0] + ox, r0[1] + oy], lift - half)]);
    quad(brass, [at([r0[0] + ox, r0[1] + oy], lift + half), at([r1[0] + ox, r1[1] + oy], lift + half), at([r1[0] - ox, r1[1] - oy], lift - half), at([r0[0] - ox, r0[1] - oy], lift - half)]);
  }
  const group = new THREE.Group();
  group.name = 'Stair runner';
  const mesh = (positions: number[], material: THREE.Material, uv?: number[]) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    if (uv) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    // Seen from above and from the steps below alike.
    geometry.computeVertexNormals();
    const own = new THREE.Mesh(geometry, material);
    own.receiveShadow = true;
    group.add(own);
  };
  const doubled = (material: THREE.MeshStandardMaterial, name: string) => shared(library, `${name} both sides`, () => {
    const one = material.clone();
    one.side = THREE.DoubleSide;
    one.vertexColors = false;
    return one;
  });
  mesh(field, doubled(wool.material, `stair runner ${design} ${livery ?? ''}`), fieldUv);
  mesh(edge, doubled(border.strip, `stair runner border ${design} ${livery ?? ''}`), edgeUv);
  mesh(brass, shared(library, 'stair rod', () => {
    const metal = new THREE.MeshStandardMaterial({ color: 0xb08a3c, metalness: 0.8, roughness: 0.35 });
    metal.name = 'Stair rod';
    return metal;
  }));
  return group;
}
