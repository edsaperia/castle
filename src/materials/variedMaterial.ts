// Draws a repeating material so that it does not look repeated. The picture still repeats; what the eye picks out in it
// does not. Two ways, each a few more look-ups in small pictures for each pixel and nothing else:
//
// - Surfaces made of stones, tiles or boards, and smooth stone, keep every joint in its place, but their tones are mixed
//   afresh from place to place (`tones.ts`). The mix turns so slowly that no edge shows, and it is the same all over the
//   castle for one spot of one wall, so neighbouring rooms meet.
// - Timber, whose grain has no edges to keep, is laid on from another part of its picture every so often, one part
//   fading into the next.
import * as THREE from 'three';
import type { Surface } from './surface';
import { MOST_TONE, wanderingNoise, type Tones } from './tones';

const NOISE_SIZE = 64;
/** How many times in one repeat the mix of tones turns to something new. No whole number, so that it never falls in step. */
const TURNS = 1.37;
/** The same for the patches of a surface without joints. */
const PATCHES = 0.83;

const noise = (() => {
  const texture = new THREE.DataTexture(new Uint8Array(wanderingNoise(NOISE_SIZE, 1).buffer as ArrayBuffer), NOISE_SIZE, NOISE_SIZE);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
})();

const WANDER = `
  uniform sampler2D wanderNoise;
  vec4 wander(vec2 place) {
    vec2 shifted = place - 0.5;
    vec2 between = fract(shifted);
    return texture2D(wanderNoise, (floor(shifted) + 0.5 + between * between * (3.0 - 2.0 * between)) / ${NOISE_SIZE}.0);
  }`;

const TONES_PARS = `${WANDER}
  uniform sampler2D toneMap;
  uniform vec3 toneLightness, toneHue;`;

const TONES_FRAGMENT = `
  vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  vec4 tones = (texture2D(toneMap, vMapUv) * 2.0 - 1.0) * ${MOST_TONE.toFixed(1)};
  vec4 toneMix = normalize(wander(vMapUv * ${TURNS}) - 0.5);
  float lighter = dot(toneMix, tones) - tones.x;
  float hueShift = dot(vec4(-toneMix.y, toneMix.x, -toneMix.w, toneMix.z), tones) - tones.y;
  sampledDiffuseColor.rgb *= exp(toneLightness * lighter + toneHue * hueShift);
  diffuseColor *= sampledDiffuseColor;`;

const PATCHES_PARS = `${WANDER}
  // Set by the colours, and used again for the normals.
  vec2 patchA, patchB;
  float patchShare;`;

const PATCHES_FRAGMENT = `
  float patchAt = wander(vMapUv * ${PATCHES}).x * 8.0;
  float patchNumber = floor(patchAt);
  patchA = sin(vec2(3.0, 7.0) * patchNumber);
  patchB = sin(vec2(3.0, 7.0) * (patchNumber + 1.0));
  patchShare = smoothstep(0.3, 0.7, patchAt - patchNumber);
  vec2 acrossMap = dFdx(vMapUv);
  vec2 upMap = dFdy(vMapUv);
  vec4 sampledDiffuseColor = mix(textureGrad(map, vMapUv + patchA, acrossMap, upMap), textureGrad(map, vMapUv + patchB, acrossMap, upMap), patchShare);
  diffuseColor *= sampledDiffuseColor;`;

const PATCHES_NORMAL = 'mix(textureGrad(normalMap, vNormalMapUv + patchA, acrossMap, upMap), textureGrad(normalMap, vNormalMapUv + patchB, acrossMap, upMap), patchShare)';

const toneTextures = new WeakMap<Tones, THREE.DataTexture>();

/** One picture for each surface's tones, shared by every material that shows it. */
function toneTexture(tones: Tones): THREE.DataTexture {
  let texture = toneTextures.get(tones);
  if (!texture) {
    texture = new THREE.DataTexture(new Uint8Array(tones.patterns.buffer as ArrayBuffer), tones.size, tones.size);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    toneTextures.set(tones, texture);
  }
  return texture;
}

/** How a surface's material keeps from looking repeated: what `lessRepeated` needs of it. */
export type Variety = Pick<Surface, 'tones' | 'isInPatches'>;

// Not in `userData`, which Three.js writes out as text whenever a material is cloned.
const varieties = new WeakMap<THREE.Material, Variety>();

/** Which variety a material was given, for the same to be done to another that shows its pictures. */
export const varietyOf = (material: THREE.Material): Variety => varieties.get(material) ?? {};

/** Keeps a material from looking repeated, on top of whatever else has been done to its shader. */
export function lessRepeated<T extends THREE.Material>(material: T, { tones, isInPatches }: Variety): T {
  if (!tones && !isInPatches) return material;
  const [before, key] = [material.onBeforeCompile, material.customProgramCacheKey()];
  const uniforms: Record<string, { value: unknown }> = { wanderNoise: { value: noise } };
  if (tones) {
    Object.assign(uniforms, {
      toneMap: { value: toneTexture(tones) }, toneLightness: { value: new THREE.Vector3(...tones.lightness) }, toneHue: { value: new THREE.Vector3(...tones.hue) },
    });
  }
  varieties.set(material, { tones, isInPatches });
  // Freeing a picture that another material still shows does no harm: it is loaded again.
  if (tones) material.addEventListener('dispose', () => toneTexture(tones).dispose());
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>\n${tones ? TONES_PARS : PATCHES_PARS}`)
      .replace('#include <map_fragment>', tones ? TONES_FRAGMENT : PATCHES_FRAGMENT);
    if (!tones) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>',
        THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', PATCHES_NORMAL));
    }
  };
  material.customProgramCacheKey = () => `${key} ${tones ? 'varied tones' : 'in patches'}`;
  return material;
}
