// A runner up a spiral stair (#213, Ed: "They should also have carpets in the castle livery"): over each tread and down
// each riser, bending with the turn, held by a brass rod at the back of each step. Its picture is laid by its length at
// its middle, so that nothing in it is stretched, and every seventh tread or so has the house's beast on it.
import * as THREE from 'three';
import { spiralSteps } from '../architecture/stairs';
import type { Point } from '../grid/grid';
import type { HouseName } from '../houses';
import { surfaceMaterial, type MaterialLibrary } from '../materials/library';
import { stairRunnerSurface } from '../materials/stairRunner';
import { metres } from '../scale';
import { shared } from './shared';
import type { Yarn } from '../castle/means';
import { isLoose } from '../materials/yarn';

/** Where it lies across each step, as shares of the way from the newel to the wall; how far over the stone; how thick its rods are; and which treads have the beast. */
export const STAIR_RUNNER = { from: 0.2, to: 0.8, over: metres(0.012), rod: metres(0.016), beastEvery: 7, firstBeast: 3 } as const;

export interface StairRunnerOptions {
  /** The stair's octagon round its middle, and the side its landing is on (`spiralSteps`). */
  octagon: readonly Point[];
  landing: number;
  livery?: HouseName;
  /** What its wool is like. Undyed, it is in stripes, with no beast and rods of wood. */
  yarn?: Yarn;
}

/** One turn's runner, round the stair's middle, in the plan's own directions: x is the plan's y, z the plan's x, and y up. */
export function stairRunner(library: MaterialLibrary, { octagon, landing, livery: house, yarn }: StairRunnerOptions): THREE.Group {
  const loose = isLoose(yarn);
  const livery = loose || yarn === 'close' ? undefined : house;
  const { steps } = spiralSteps(octagon, [0, 0], landing);
  const riser = steps[0].top;
  const lerp = (p: Point, q: Point, k: number): Point => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  const at = ([x, y]: Point, z: number) => [y, z, x];
  const [plain, beast, brass] = [{ at: [] as number[], uv: [] as number[] }, { at: [] as number[], uv: [] as number[] }, { at: [] as number[] }];
  const quad = (out: { at: number[]; uv?: number[] }, corners: number[][], uv?: number[][]) => {
    for (const k of [0, 1, 2, 0, 2, 3]) {
      out.at.push(...corners[k]);
      if (uv) out.uv!.push(...uv[k]);
    }
  };
  // How wide it is, at the first step: all the steps are alike.
  const [n, , , , w] = steps[0].outline;
  const width = Math.hypot(w[0] - n[0], w[1] - n[1]) * (STAIR_RUNNER.to - STAIR_RUNNER.from);
  /** How far along it has come, at its middle, in widths of it: where its picture is. */
  let along = 0;
  for (const [i, { top, outline }] of steps.entries()) {
    // The wedge: the newel at its first edge, its middle and its last, then the wall at its last edge and its first.
    const [n0, , n1, w1, w0] = outline;
    const z = top + STAIR_RUNNER.over;
    const low = i === 0 ? STAIR_RUNNER.over : top - riser + STAIR_RUNNER.over;
    const [a0, b0, a1, b1] = [lerp(n0, w0, STAIR_RUNNER.from), lerp(n0, w0, STAIR_RUNNER.to), lerp(n1, w1, STAIR_RUNNER.from), lerp(n1, w1, STAIR_RUNNER.to)];
    // Down the riser at its first edge, which faces the steps below, a hair before the stone.
    const back: Point = [n1[0] - n0[0], n1[1] - n0[1]];
    const size = Math.hypot(...back) || 1;
    const [bx, by] = [(back[0] / size) * STAIR_RUNNER.over, (back[1] / size) * STAIR_RUNNER.over];
    const up = (z - low) / width;
    quad(plain, [at([a0[0] - bx, a0[1] - by], low), at([b0[0] - bx, b0[1] - by], low), at([b0[0] - bx, b0[1] - by], z), at([a0[0] - bx, a0[1] - by], z)],
      [[0, along], [1, along], [1, along + up], [0, along + up]]);
    along += up;
    // Over the tread, as long as it is at its middle.
    const middle = Math.hypot(lerp(a1, b1, 0.5)[0] - lerp(a0, b0, 0.5)[0], lerp(a1, b1, 0.5)[1] - lerp(a0, b0, 0.5)[1]) / width;
    const isBeast = livery !== undefined && i % STAIR_RUNNER.beastEvery === STAIR_RUNNER.firstBeast;
    // The beast's own square has it in its middle; the tread takes as much of that as it is long.
    const [v0, v1] = isBeast ? [0.5 - middle / 2, 0.5 + middle / 2] : [along, along + middle];
    quad(isBeast ? beast : plain, [at(a0, z), at(b0, z), at(b1, z), at(a1, z)], [[0, v0], [1, v0], [1, v1], [0, v1]]);
    along += middle;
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
    if (positions.length === 0) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    if (uv) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.computeVertexNormals();
    const own = new THREE.Mesh(geometry, material);
    own.receiveShadow = true;
    group.add(own);
  };
  const wool = (hasBeast: boolean) => shared(library, `stair runner ${house ?? library.seed}${yarn ? ` ${yarn}` : ''}${hasBeast ? ' with its beast' : ''}`, () => {
    const material = surfaceMaterial(stairRunnerSurface(library.seed, house, hasBeast, yarn));
    material.name = 'Stair runner';
    // Seen from above and from the steps below alike; its picture repeats along it, and not across.
    material.side = THREE.DoubleSide;
    for (const map of [material.map, material.normalMap]) if (map) [map.wrapS, map.wrapT] = [THREE.ClampToEdgeWrapping, hasBeast ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping];
    return material;
  });
  mesh(plain.at, wool(false), plain.uv);
  mesh(beast.at, wool(true), beast.uv);
  mesh(brass.at, shared(library, loose ? 'stair rod of wood' : 'stair rod', () => {
    const metal = loose ? new THREE.MeshStandardMaterial({ color: 0x8a6a46, roughness: 0.9 }) : new THREE.MeshStandardMaterial({ color: 0xb08a3c, metalness: 0.8, roughness: 0.35 });
    metal.name = 'Stair rod';
    return metal;
  }));
  return group;
}
