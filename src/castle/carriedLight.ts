// The little light that the player carries, as if from a candle held low and ahead. It is worked out for each pixel of
// whatever is lit, in the camera's own coordinates, so that everything Three.js lights can take it in the same way.
//
// It is for the dark. Each spot gets less of it the more light there is there already, so that daylight, lit halls and
// the colours under stained glass stay as they are. It throws no shadows.
import * as THREE from 'three';
import type { View } from '../player/walk';

/** Its light is gone at this distance: 6 m. */
export const CARRIED_REACH = 3;
/** How strong it is, on the scale of `Lamp.strength`, and how it falls off: as 1 / (distance² + `near`), so that the more `near` is, the less it glares on what is close by. */
export interface HeldLight { readonly strength: number; readonly near: number }
/** Rather less than a wall torch. */
export const USUAL_LIGHT: HeldLight = { strength: 0.5, near: 0.3 };
/**
 * In a heist, where the player has to find the way in the dark: four times the usual at 4 m, and hardly more than it at
 * arm's length. Four times as strong all over lit a doorway as well, but turned the stone near by to a glare (#262).
 */
export const HEIST_LIGHT: HeldLight = (() => {
  const [times, square, near] = [4, 2 ** 2, 1.5];
  return { strength: (times * USUAL_LIGHT.strength * (square + near)) / (square + USUAL_LIGHT.near), near };
})();
/** Where the hand is from the eye. It is nearer than the body's side, so that it is never beyond a wall. */
const HAND = { ahead: 0.1, right: 0.06, down: 0.3 };
/** Between these, as light on a face, what is lit already takes from none of the carried light to all of it. */
const DIM = 0.15;
const BRIGHT = 0.7;

/** Where the light is, and the way it is held, in the drawing's coordinates. */
export function carriedBy({ x, y, z, yaw, pitch }: View): { at: THREE.Vector3; ahead: THREE.Vector3 } {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  return {
    at: new THREE.Vector3(x - sin * HAND.ahead + cos * HAND.right, y - HAND.down, z - cos * HAND.ahead - sin * HAND.right),
    ahead: new THREE.Vector3(-sin * Math.cos(pitch), Math.sin(pitch), -cos * Math.cos(pitch)),
  };
}

/** The flame's own unsteadiness, round 1, like the castle's other lamps'. */
export const carriedFlicker = (seconds: number): number =>
  0.96 + 0.035 * Math.sin(seconds * 7.3) + 0.025 * Math.sin(seconds * 12.7) + 0.02 * Math.sin(seconds * 23.9);

export const CARRIED_UNIFORMS = 'uniform vec3 carriedAt, carriedAhead, carriedColour;\nuniform float carriedNear;';
/** The carried light on a face, before its own colour. `already` is the light it has. All in the camera's coordinates. */
export const CARRIED_LIGHT = `
  vec3 carriedOn(vec3 place, vec3 facing, vec3 already) {
    vec3 way = carriedAt - place;
    float far = dot(way, way) / ${(CARRIED_REACH ** 2).toFixed(1)};
    float share = 0.0;
    if (1.0 > far) {
      way = way / max(length(way), 0.001);
      share = (1.0 - far * far) * (1.0 - far * far) / (far * ${(CARRIED_REACH ** 2).toFixed(1)} + carriedNear);
      share *= max(dot(facing, way), 0.0) * (0.25 + 0.75 * smoothstep(-0.2, 0.8, 0.0 - dot(way, carriedAhead)));
      share *= 1.0 - smoothstep(${DIM}, ${BRIGHT}, dot(already, vec3(0.2126, 0.7152, 0.0722)));
    }
    return carriedColour * share;
  }`;
/** For a fragment shader once all other light is added up, where Three.js has the place and the way it faces. */
export const ADD_CARRIED_LIGHT = `
  reflectedLight.indirectDiffuse += BRDF_Lambert(diffuseColor.rgb) * carriedOn(0.0 - vViewPosition, normal,
    (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / max(BRDF_Lambert(diffuseColor.rgb), vec3(0.002)));`;

export type CarriedUniforms = { carriedAt: { value: THREE.Vector3 }; carriedAhead: { value: THREE.Vector3 }; carriedColour: { value: THREE.Color }; carriedNear: { value: number } };

/** Lights a material that the castle's own light does not, such as the land's, and leaves the rest of it as it is. */
export function lightByCarried<T extends THREE.Material>(material: T, uniforms: CarriedUniforms): T {
  const [before, key] = [material.onBeforeCompile, material.customProgramCacheKey()];
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_pars_begin>', `#include <lights_pars_begin>\n${CARRIED_UNIFORMS}\n${CARRIED_LIGHT}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${ADD_CARRIED_LIGHT}`);
  };
  material.customProgramCacheKey = () => `${key} carried`;
  return material;
}
