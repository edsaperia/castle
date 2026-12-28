// The door leaves that stand open are drawn thin where they come between the camera and the player: the camera goes through
// them (`Level.pastLeaves`), and what is behind one is only the view. Where, as plain numbers, and the same in the shader.
import * as THREE from 'three';
import { metres } from '../scale';

/** A leaf is cut away within the first of the line from the camera to the player's shoulders, and whole from the second on: only its edge is a pattern, for players took a leaf all of dots for a fault. */
export const THIN = { within: metres(1.15), whole: metres(1.3), most: 1 } as const;

/** How thin a leaf is at a place, 0 for whole to 1. */
export function thinOf(at: readonly number[], camera: readonly number[], player: readonly number[]): number {
  const way = player.map((one, k) => one - camera[k]);
  const size = way.reduce((sum, one) => sum + one * one, 0);
  const along = Math.min(1, Math.max(0, size > 0 ? way.reduce((sum, one, k) => sum + one * (at[k] - camera[k]), 0) / size : 0));
  const far = Math.hypot(...at.map((one, k) => one - camera[k] - way[k] * along));
  const k = Math.min(1, Math.max(0, (THIN.whole - far) / (THIN.whole - THIN.within)));
  return k * k * (3 - 2 * k);
}

/** Where the player's shoulders are, and whether they are drawn at all: 1, or 0 with the camera at their eye. Shared by all the leaves. */
export const thinFor = { value: new THREE.Vector4(0, 0, 0, 0) };

/** Has a material of a door's leaf drawn thin there, by leaving out pixels in a fine pattern. It has to have `vPlace`, as `lightByCorner` gives it. */
export function thinBetween<T extends THREE.Material>(material: T): T {
  const [before, key] = [material.onBeforeCompile, material.customProgramCacheKey()];
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.thinFor = thinFor;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 thinFor;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (thinFor.w > 0.0) {
          vec3 thinWay = thinFor.xyz - cameraPosition;
          float thinAlong = clamp(dot(vPlace - cameraPosition, thinWay) / max(dot(thinWay, thinWay), 1e-6), 0.0, 1.0);
          float thinness = ${THIN.most.toFixed(3)} * (1.0 - smoothstep(${THIN.within.toFixed(3)}, ${THIN.whole.toFixed(3)}, distance(vPlace, cameraPosition + thinWay * thinAlong)));
          // Sixteen steps, spread so that no two that follow are side by side.
          ivec2 thinAt = ivec2(gl_FragCoord.xy) & 3;
          int thinBit = ((thinAt.x ^ thinAt.y) & 1) * 8 + (thinAt.y & 1) * 4 + (((thinAt.x ^ thinAt.y) >> 1) & 1) * 2 + (thinAt.y >> 1);
          if ((float(thinBit) + 0.5) / 16.0 < thinness) discard;
        }`);
  };
  material.customProgramCacheKey = () => `${key}, thin between`;
  return material;
}
