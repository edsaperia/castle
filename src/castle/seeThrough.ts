// The door leaves that stand open are not drawn where they come between the camera and the player: the camera goes through
// them (`Level.pastLeaves`), and what is behind one is only the view. A leaf goes as a whole, for one with a hole in it, or
// all of dots, was taken for a fault (#327's and #333's players). Which, as plain numbers, and the same in the shader.
import * as THREE from 'three';
import type { Level, OpenLeaf } from '../player/level';
import { metres } from '../scale';

/** One is in the way that comes this near to the line from the camera to the player's shoulders; it is so high at the most, goes in so many seconds, and this many can at once. */
const LEAF = { near: metres(0.22), high: metres(3.2), goes: 0.14, most: 3 } as const;

/** How near two stretches come to each other, seen from above. */
function apart(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number): number {
  const side = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  if (side(ax, az, bx, bz, cx, cz) * side(ax, az, bx, bz, dx, dz) < 0 && side(cx, cz, dx, dz, ax, az) * side(cx, cz, dx, dz, bx, bz) < 0) return 0;
  const from = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number) => {
    const size = (qx - px) ** 2 + (qz - pz) ** 2;
    const k = size < 1e-12 ? 0 : Math.min(1, Math.max(0, ((rx - px) * (qx - px) + (rz - pz) * (qz - pz)) / size));
    return Math.hypot(px + (qx - px) * k - rx, pz + (qz - pz) * k - rz);
  };
  return Math.min(from(ax, az, bx, bz, cx, cz), from(ax, az, bx, bz, dx, dz), from(cx, cz, dx, dz, ax, az), from(cx, cz, dx, dz, bx, bz));
}

interface At { readonly x: number; readonly y: number; readonly z: number }

/** The open leaves between the camera and the player. */
export function leavesBetween({ pieces }: Pick<Level, 'pieces'>, camera: At, player: At): OpenLeaf[] {
  if (!pieces) return [];
  const near = new Set([...pieces.leavesNear(camera.x, camera.z), ...pieces.leavesNear(player.x, player.z)]);
  return [...near].filter(({ hinge: [x, z], run, length, base }) => {
    const [low, high] = [Math.min(camera.y, player.y), Math.max(camera.y, player.y)];
    return high > base && low < base + LEAF.high && apart(camera.x, camera.z, player.x, player.z, x, z, x + run[0] * length, z + run[1] * length) < LEAF.near;
  });
}

/** Shared by all the leaves' materials: the middle of the foot of each that is going or gone, and how far, 0 to 1. */
const uniforms = { goneLeaves: { value: Array.from({ length: LEAF.most }, () => new THREE.Vector4(0, -1e6, 0, 0)) } };
const middleOf = ({ hinge, run, length }: OpenLeaf) => [hinge[0] + (run[0] * length) / 2, hinge[1] + (run[1] * length) / 2] as const;

/** The line of sight from the camera to the player in the picture being drawn, for others who draw doors; none with the camera at their eye. */
export const lineOfSight: { ends?: { readonly camera: At; readonly player: At } } = {};

/** Says once in each picture which leaves are to go, or that none is. Those that are to go do so in a moment, and come back so. */
export function clearLeaves(level: Pick<Level, 'pieces'> | undefined, camera: At, player: At | undefined, seconds: number): void {
  lineOfSight.ends = player && { camera, player };
  const between = level && player ? leavesBetween(level, camera, player).slice(0, LEAF.most) : [];
  const slots = uniforms.goneLeaves.value;
  const isOf = (slot: THREE.Vector4, leaf: OpenLeaf) => { const [x, z] = middleOf(leaf); return slot.w > 0 && Math.hypot(slot.x - x, slot.z - z) < 1e-3 && Math.abs(slot.y - leaf.base) < 1e-3; };
  const by = seconds / LEAF.goes;
  for (const slot of slots) if (!between.some((leaf) => isOf(slot, leaf))) slot.w = Math.max(0, slot.w - by);
  for (const leaf of between) {
    let slot = slots.find((one) => isOf(one, leaf));
    if (!slot) {
      slot = slots.find(({ w }) => w === 0);
      if (!slot) continue;
      const [x, z] = middleOf(leaf);
      slot.set(x, leaf.base, z, 0);
    }
    slot.w = Math.min(1, slot.w + Math.max(by, 1e-3));
  }
}

/** Has a material of door leaves, each a copy of one shape, leave out those that are gone. */
export function goingLeaf<T extends THREE.Material>(material: T): T {
  const [before, key] = [material.onBeforeCompile, material.customProgramCacheKey()];
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform vec4 goneLeaves[${LEAF.most}];\nvarying float vGone;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGone = 0.0;
        #ifdef USE_INSTANCING
          vec3 leafAt = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
          for (int i = 0; i < ${LEAF.most}; i++) if (distance(leafAt.xz, goneLeaves[i].xz) < ${metres(0.3).toFixed(3)} && abs(leafAt.y - goneLeaves[i].y) < 0.2) vGone = max(vGone, goneLeaves[i].w);
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGone;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vGone > 0.0) {
          // Sixteen steps, spread so that no two that follow are side by side.
          ivec2 goneAt = ivec2(gl_FragCoord.xy) & 3;
          int goneBit = ((goneAt.x ^ goneAt.y) & 1) * 8 + (goneAt.y & 1) * 4 + (((goneAt.x ^ goneAt.y) >> 1) & 1) * 2 + (goneAt.y >> 1);
          if ((float(goneBit) + 0.5) / 16.0 < vGone) discard;
        }`);
  };
  material.customProgramCacheKey = () => `${key}, leaves that go`;
  return material;
}
