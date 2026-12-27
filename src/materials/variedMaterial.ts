// Draws a repeating material so that it does not look repeated. The picture still repeats; what the eye picks out in it
// does not. Two ways, both worked out for each pixel as it is drawn:
//
// - Surfaces made of stones, tiles or boards, and smooth stone, keep every joint in its place, but their tones are mixed
//   afresh from place to place (`tones.ts`), for one more look-up in a small picture. The mix turns so slowly that no
//   edge shows, and it depends only on the place, so a wall in two pieces still meets.
// - Timber, whose grain has no edges to keep, is laid on from another part of its picture every so often, one part
//   fading into the next.
import * as THREE from 'three';
import type { Surface } from './surface';
import { MOST_TONE, type Tones } from './tones';

/**
 * Four waves that cross the surface in different ways, on a place that is itself pushed about by two more, all of
 * different lengths. The numbers were searched for: up to 3 whole repeats apart the mixes the waves give are no more
 * alike than 0.08, and up to 10 no more than 0.36, where 1 is the same and 0 is nothing in common. Waves cost less than
 * looking up a picture of noise.
 */
const WAVES = `
  vec4 waves(vec2 place) {
    vec2 pushed = place + 0.39 * sin(vec2(2.86, 2.51) * place.yx);
    return sin(6.2832 * (vec4(0.71, 0.22, -0.46, -0.55) * pushed.x + vec4(0.36, 0.6, 0.61, 0.33) * pushed.y) + vec4(0.0, 1.7, 3.4, 5.1));
  }`;

const TONES_PARS = `${WAVES}
  uniform sampler2D toneMap;
  uniform vec3 toneLightness, toneHue;`;

/**
 * The colours of a surface with tones, in the shader's words. A caller that shows it only on some pixels can look it up
 * itself, in a branch, as long as what is found at the branch's edge does not show: a chip may misjudge its size there.
 */
export const LOOK_UP_TONES = `
  vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  vec4 tones = (texture2D(toneMap, vMapUv) * 2.0 - 1.0) * ${MOST_TONE.toFixed(1)};
  vec4 toneMix = normalize(waves(vMapUv));
  float lighter = dot(toneMix, tones) - tones.x;
  float hueShift = dot(vec4(-toneMix.y, toneMix.x, -toneMix.w, toneMix.z), tones) - tones.y;
  sampledDiffuseColor.rgb *= exp(toneLightness * lighter + toneHue * hueShift);`;
const TONES_FRAGMENT = `${LOOK_UP_TONES}
  diffuseColor *= sampledDiffuseColor;`;

const PATCHES_PARS = `${WAVES}
  // Set by the colours, and used again for the normals.
  vec2 patchA, patchB;
  float patchShare;`;

const PATCHES_FRAGMENT = `
  vec4 patchWaves = waves(vMapUv);
  float patchAt = 4.0 + 2.0 * (patchWaves.x + patchWaves.y);
  float patchNumber = floor(patchAt);
  patchA = sin(vec2(3.0, 7.0) * patchNumber);
  patchB = sin(vec2(3.0, 7.0) * (patchNumber + 1.0));
  patchShare = smoothstep(0.3, 0.7, patchAt - patchNumber);
  vec2 acrossMap = dFdx(vMapUv);
  vec2 upMap = dFdy(vMapUv);
  vec4 sampledDiffuseColor = mix(textureGrad(map, vMapUv + patchA, acrossMap, upMap), textureGrad(map, vMapUv + patchB, acrossMap, upMap), patchShare);
  diffuseColor *= sampledDiffuseColor;`;

const PATCHES_NORMAL = 'mix(textureGrad(normalMap, vNormalMapUv + patchA, acrossMap, upMap), textureGrad(normalMap, vNormalMapUv + patchB, acrossMap, upMap), patchShare)';

interface ToneUniforms { texture: THREE.DataTexture; lightness: THREE.Vector3; hue: THREE.Vector3 }
const toneUniforms = new WeakMap<Tones, ToneUniforms>();

/** One picture for each surface's tones, and how strong they are, shared by every material that shows it. */
function uniformsOf(tones: Tones): ToneUniforms {
  let own = toneUniforms.get(tones);
  if (!own) {
    const texture = new THREE.DataTexture(new Uint8Array(tones.patterns.buffer as ArrayBuffer), tones.size, tones.size);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    own = { texture, lightness: new THREE.Vector3(...tones.lightness), hue: new THREE.Vector3(...tones.hue) };
    toneUniforms.set(tones, own);
  }
  return own;
}

/** Gives a surface's tones the values of another's, of the same size, wherever they are shown. */
export function repaintTones(shown: Tones, { patterns, lightness, hue }: Tones): void {
  const own = uniformsOf(shown);
  (own.texture.image.data as Uint8Array).set(patterns);
  own.texture.needsUpdate = true;
  own.lightness.set(...lightness);
  own.hue.set(...hue);
}

/** How a surface's material keeps from looking repeated: what `lessRepeated` needs of it. */
export type Variety = Pick<Surface, 'tones' | 'isInPatches'>;

// Not in `userData`, which Three.js writes out as text whenever a material is cloned.
const varieties = new WeakMap<THREE.Material, Variety>();

/** Which variety a material was given, for the same to be done to another that shows its pictures. */
export const varietyOf = (material: THREE.Material): Variety => varieties.get(material) ?? {};

/**
 * Keeps a material from looking repeated, on top of whatever else has been done to its shader. With `isLookedUp` false, its
 * colours are left for the caller to look up, with `LOOK_UP_TONES`.
 */
export function lessRepeated<T extends THREE.Material>(material: T, { tones, isInPatches }: Variety, isLookedUp = true): T {
  if (!tones && !isInPatches) return material;
  const [before, key] = [material.onBeforeCompile, material.customProgramCacheKey()];
  const uniforms: Record<string, { value: unknown }> = {};
  if (tones) {
    Object.assign(uniforms, {
      toneMap: { value: uniformsOf(tones).texture }, toneLightness: { value: uniformsOf(tones).lightness }, toneHue: { value: uniformsOf(tones).hue },
    });
  }
  varieties.set(material, { tones, isInPatches });
  // Freeing a picture that another material still shows does no harm: it is loaded again.
  if (tones) material.addEventListener('dispose', () => uniformsOf(tones).texture.dispose());
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>\n${tones ? TONES_PARS : PATCHES_PARS}`)
      .replace('#include <map_fragment>', !isLookedUp ? '' : tones ? TONES_FRAGMENT : PATCHES_FRAGMENT);
    if (!tones) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>',
        THREE.ShaderChunk.normal_fragment_maps.replaceAll('texture2D( normalMap, vNormalMapUv )', PATCHES_NORMAL));
    }
  };
  material.customProgramCacheKey = () => `${key} ${tones ? 'varied tones' : 'in patches'}`;
  return material;
}
