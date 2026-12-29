// The door leaves that stand open are not drawn where they come between the camera and the player, or hide their own doorway from it: the camera goes through
// them (`Level.pastLeaves`), and what is behind one is only the view. A leaf goes as a whole, for one with a hole in it, or
// all of dots, was taken for a fault (#327's and #333's players). Which, as plain numbers, and the same in the shader.
import * as THREE from 'three';
import type { Level, OpenLeaf } from '../player/level';
import { metres } from '../scale';

/** One is in the way that comes this near to the line from the camera to the player's shoulders; it is so high at the most, goes in so many seconds, and this many can at once. */
const LEAF = { near: metres(0.22), high: metres(3.2), goes: 0.14, most: 5 } as const;

/** Of a doorway that the player is so near to, a leaf may hide fewer than so many of these places, as shares of its part of it; and is gone where the doorway is seen less than `slit` as wide as the leaf. Both with some slack for one that is gone. */
const DOORWAY = { near: metres(4), at: [0.2, 0.4, 0.6, 0.8, 1], hides: 3, high: metres(1.3), slit: 0.5, slack: 1.3 } as const;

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

/**
 * The open leaves that are taken for the way in, or hide it, where the player is near: one that stands before its own doorway;
 * and, at the doorway that the heist's way goes through next (`ours`), one that is seen much wider than that, broadside beside a slit of it, which looks like a door that is shut (a stranger
 * in Bearbridge: "the real doorway was hidden beside it"). `isGone` says which are gone already, for they come back later than they go.
 */
export function leavesBefore(level: Pick<Level, 'pieces' | 'cast' | 'pastLeaves'>, camera: At, player: At, ours?: At, isGone: (leaf: OpenLeaf) => boolean = () => false): OpenLeaf[] {
  const { pieces } = level;
  if (!pieces) return [];
  const stone = level.pastLeaves ?? level;
  /** Whether a place in a doorway is in plain sight past the leaves. Where none is, the leaf is all there is to say that a door is there. */
  const isSeen = (x: number, y: number, z: number) => {
    const [dx, dy, dz] = [x - camera.x, y - camera.y, z - camera.z];
    const far = Math.hypot(dx, dy, dz);
    return far < 1e-6 || !stone.cast || stone.cast(camera.x, camera.y, camera.z, dx / far, dy / far, dz / far, far - 0.02) === undefined;
  };
  return pieces.leavesNear(player.x, player.z).filter((leaf) => {
    const { hinge: [x, z], run, length, shuts, base } = leaf;
    if (player.y < base || player.y > base + LEAF.high || camera.y > base + LEAF.high) return false;
    const slack = isGone(leaf) ? DOORWAY.slack : 1;
    if (Math.hypot(x + (shuts[0] * length) / 2 - player.x, z + (shuts[1] * length) / 2 - player.z) > DOORWAY.near * slack) return false;
    const [ex, ez] = [x + run[0] * length, z + run[1] * length];
    const hidden = DOORWAY.at.filter((share) => apart(camera.x, camera.z, x + shuts[0] * length * share, z + shuts[1] * length * share, x + run[0] * 0.02, z + run[1] * 0.02, ex, ez) === 0);
    if (!DOORWAY.at.some((share) => isSeen(x + shuts[0] * length * share, base + DOORWAY.high, z + shuts[1] * length * share))) return false;
    if (hidden.length >= DOORWAY.hides) return true;
    // Of that one only: at every door, one or another would come or go every few seconds.
    if (!ours || Math.abs(ours.y - base) > 1 || Math.hypot(x + (shuts[0] * length) / 2 - ours.x, z + (shuts[1] * length) / 2 - ours.z) > length) return false;
    const wide = ([dx, dz]: readonly [number, number]) => { const [a, b] = [Math.atan2(z - camera.z, x - camera.x), Math.atan2(z + dz * length - camera.z, x + dx * length - camera.x)]; return Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))); };
    return wide(shuts) < wide(run) * DOORWAY.slit * slack;
  });
}

/** Shared by all the leaves' materials: the middle of the foot of each that is going or gone, and how far, 0 to 1. */
const uniforms = { goneLeaves: { value: Array.from({ length: LEAF.most }, () => new THREE.Vector4(0, -1e6, 0, 0)) } };
const middleOf = ({ hinge, run, length }: OpenLeaf) => [hinge[0] + (run[0] * length) / 2, hinge[1] + (run[1] * length) / 2] as const;

/** The line of sight from the camera to the player in the picture being drawn, for others who draw doors; none with the camera at their eye. */
export const lineOfSight: { ends?: { readonly camera: At; readonly player: At } } = {};

/** Says once in each picture which leaves are to go, or that none is; `ours` is the doorway that the heist's way goes through next. Those that are to go do so in a moment, and come back so. */
export function clearLeaves(level: Pick<Level, 'pieces' | 'cast' | 'pastLeaves'> | undefined, camera: At, player: At | undefined, seconds: number, ours?: At): void {
  lineOfSight.ends = player && { camera, player };
  const slots = uniforms.goneLeaves.value;
  const isOf = (slot: THREE.Vector4, leaf: OpenLeaf) => { const [x, z] = middleOf(leaf); return slot.w > 0 && Math.hypot(slot.x - x, slot.z - z) < 1e-3 && Math.abs(slot.y - leaf.base) < 1e-3; };
  const isGone = (leaf: OpenLeaf) => slots.some((slot) => isOf(slot, leaf));
  const between = level && player ? [...new Set([...leavesBetween(level, camera, player), ...leavesBefore(level, camera, player, ours, isGone)])].slice(0, LEAF.most) : [];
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

/** Leaves out of a picture as much of a thing as it is gone, by dots. */
const DISSOLVES = `if (vGone > 0.0) {
          // Sixteen steps, spread so that no two that follow are side by side.
          ivec2 goneAt = ivec2(gl_FragCoord.xy) & 3;
          int goneBit = ((goneAt.x ^ goneAt.y) & 1) * 8 + (goneAt.y & 1) * 4 + (((goneAt.x ^ goneAt.y) >> 1) & 1) * 2 + (goneAt.y >> 1);
          if ((float(goneBit) + 0.5) / 16.0 < vGone) discard;
        }`;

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
${DISSOLVES}`);
  };
  material.customProgramCacheKey = () => `${key}, leaves that go`;
  return material;
}

/** A thing that stands in a room, not in the `Level`, such as a vase that can be knocked over: its foot, how thick, and how high it stands now. */
export interface Standing extends At { readonly radius: number; readonly top: number }

/** One is in the way that comes so near, past its own side, to the line from the camera to the player's chest, which is so far under their eye: a vase is no higher than that, and hid all of Mouse. */
const THING = { near: metres(0.12), chest: metres(0.55) };

/** Whether it stands between the camera and the player, or so close before the camera that it fills the picture. */
export function isBetween({ x, y, z, radius, top }: Standing, camera: At, player: At): boolean {
  const [dx, dz] = [player.x - camera.x, player.z - camera.z];
  const size = dx * dx + dz * dz;
  const along = size < 1e-9 ? 0 : Math.min(1, Math.max(0, ((x - camera.x) * dx + (z - camera.z) * dz) / size));
  const over = camera.y + (player.y - THING.chest - camera.y) * along;
  return over > y && over < top + THING.near && Math.hypot(camera.x + dx * along - x, camera.z + dz * along - z) < radius + THING.near;
}

/** How far gone one is after so long, 0 to 1, from how far it was: as the door leaves, in a moment and as a whole. */
export const goneNext = (before: number, isInTheWay: boolean, seconds: number): number =>
  Math.min(1, Math.max(0, before + ((isInTheWay ? 1 : -1) * seconds) / LEAF.goes));

/** Has a material of things drawn many at once leave out each by how far gone it is, its own `gone` from 0 to 1. */
export function goingThings<T extends THREE.Material>(material: T): T {
  const [before, key] = [material.onBeforeCompile, material.customProgramCacheKey()];
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float gone;\nvarying float vGone;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGone = gone;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGone;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${DISSOLVES}`);
  };
  material.customProgramCacheKey = () => `${key}, things that go`;
  return material;
}
