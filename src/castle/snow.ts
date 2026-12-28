// Snow that lies in winter, on all that faces up under the open sky: the land, the trees, the roofs, the battlements, the
// ledges and the garden. It is put on as a thing is drawn, over whatever it is made of, so nothing is painted or built anew
// for it, and in every other season it costs a comparison (docs/CASTLE.md, *Snow*).
import * as THREE from 'three';
import type { Sky } from '../sky/sky';

/** How it looks where it lies: a little blue, as the sky over it. */
const WHITE = new THREE.Color(0xeef3fb);
export interface SnowUniforms { snowLies: { value: number }; /** On the land's own rock it lies from this height on, in the map's coordinates: above every lake and river near. */ snowRock: { value: number } }
/** So far over the castle's own ground. */
export const ROCK_FROM = 3;

/** How much of it lies under a sky: all of it in winter, but none in the rain. */
export const snowUnder = ({ hasSnow }: Pick<Sky, 'hasSnow'>): number => (hasSnow ? 1 : 0);

export interface Snowed {
  /** It lies on what faces up by as much as this, the cosine: some of it from the first on, and whole from the second. */
  readonly from: number;
  readonly whole: number;
  /** The share of it that a place can have, as GLSL: none under a roof. */
  readonly open?: string;
  /** Where a place is, as GLSL, for its edge not to be a line; without it there is none. */
  readonly place?: string;
}

const vec = ({ r, g, b }: THREE.Color) => `vec3(${[r, g, b].map((one) => one.toFixed(4)).join(', ')})`;

export const SNOW_PARS = `
  uniform float snowLies, snowRock;
  float snowDot(vec2 p) { p = fract(p * vec2(0.1031, 0.1127)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.y); }
  float snowDrift(vec2 p) {
    vec2 c = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(snowDot(c), snowDot(c + vec2(1, 0)), f.x), mix(snowDot(c + vec2(0, 1)), snowDot(c + vec2(1, 1)), f.x), f.y);
  }`;

/** What is under it takes its colour, just before the light falls on it. */
export const snowOn = ({ from, whole, open = '1.0', place }: Snowed): string => `
  if (snowLies > 0.0) {
    float snowOpen = ${open};
    if (snowOpen > 0.0) {
      float snowUp = inverseTransformDirection(normal, viewMatrix).y${place ? ` + 0.22 * (snowDrift((${place}).xz * 2.6 + (${place}).y) - 0.5)` : ''};
      diffuseColor.rgb = mix(diffuseColor.rgb, ${vec(WHITE)}, snowLies * snowOpen * smoothstep(${from.toFixed(3)}, ${whole.toFixed(3)}, snowUp));
    }
  }`;

/** Lets it lie on a material that has nothing of the kind, on top of whatever else has been done to its shader. */
export function liesOn<T extends THREE.Material>(material: T, uniforms: SnowUniforms, how: Snowed): T {
  const [before, key] = [material.onBeforeCompile, material.customProgramCacheKey()];
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <lights_pars_begin>', `#include <lights_pars_begin>\n${SNOW_PARS}`)
      .replace('#include <lights_lambert_fragment>', `${snowOn(how)}\n#include <lights_lambert_fragment>`);
  };
  material.customProgramCacheKey = () => `${key} snowed on ${JSON.stringify(how)}`;
  return material;
}

/** On stone, roofs, statues and hedges: what stands out, and not the face of a wall. Under an arch or a deep eave there is none. */
export const ON_STONE: Snowed = { from: 0.24, whole: 0.62, open: '(vCornerLight.r + vCornerLight.g > 0.0 ? 0.0 : smoothstep(0.2, 0.42, vCornerLight.a))', place: 'vPlace' };
/** On the meadow and the lawns, and thinner on what is walked. By the water, and on bare earth, it does not stay; and on the mountains it is on the ledges. */
export const ON_GROUND: Snowed = { from: 0.5, whole: 0.85, open: 'max(smoothstep(0.15, 0.7, vGrasses.x + vGrasses.y + vGrasses.z), 0.9 * smoothstep(0.0, 5.0, vPlace.y - snowRock))', place: 'vPlace' };
/** On a tree, all of whose boughs hang. */
export const ON_TREES: Snowed = { from: 0.12, whole: 0.8 };
