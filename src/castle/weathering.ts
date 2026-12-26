// What the weather has done to the castle's stone outside (docs/WEATHERING.md): worked out for each pixel from where it is,
// which way it faces and how much sky it sees, in place of any picture of its own. It only shifts the stone's tone.
import * as THREE from 'three';
import type { Point } from '../grid/grid';
import { chanceOf } from './chance';

export interface Weather {
  readonly uniforms: { northWay: { value: THREE.Vector3 }; weatherAt: { value: THREE.Vector3 } };
  /** For a castle that stands with north that way in its own plan. */
  set(north: Point, seed: number): void;
}

export function createWeather(): Weather {
  const uniforms = { northWay: { value: new THREE.Vector3(0, 0, -1) }, weatherAt: { value: new THREE.Vector3() } };
  return {
    uniforms,
    set([x, y], seed) {
      const chance = chanceOf(seed);
      uniforms.northWay.value.set(x, 0, -y);
      uniforms.weatherAt.value.set(chance('weather x') * 90, chance('weather y') * 90, chance('weather z') * 90);
    },
  };
}

/** How dark the dampest stone gets, how far moss covers it, and how warm the sunniest is. The castle stays white. */
export const DAMP = [0.76, 0.8, 0.74] as const;
export const MOSS = [0.2, 0.235, 0.115] as const;
export const SUNNY = [1.05, 1, 0.915] as const;
const vec = (three: readonly number[]) => `vec3(${three.map((value) => value.toFixed(3)).join(', ')})`;

const PARS = `
  uniform vec3 northWay, weatherAt;
  varying vec3 vFacing;
  // Slow patches from 0 to 1 that never repeat within a castle.
  float patches(vec3 q) {
    float one = sin(dot(q, vec3(0.93, 0.41, 0.71)) + 1.3 * sin(dot(q, vec3(-0.52, 0.83, 0.64))));
    float two = sin(dot(q, vec3(-0.61, 0.57, 1.13)) + 1.7 * sin(dot(q, vec3(0.74, 0.37, -0.45))));
    return 0.5 + 0.25 * (one + two);
  }`;

/** After the stone's own colour. Rooms have no weather. */
const WEATHERED = `
  if (0.001 > vCornerLight.r + vCornerLight.g) {
    vec3 at = vPlace + weatherAt;
    float upright = 1.0 - abs(vFacing.y);
    float north = dot(vFacing, northWay);
    float shade = 1.0 - smoothstep(0.35, 0.85, vCornerLight.a);
    float slow = patches(at * vec3(0.8, 0.55, 0.8));
    float quick = patches(at * vec3(3.7, 2.9, 3.7));
    // Damp rises from the ground, and stays where the sun does not come.
    float ground = exp(-max(vPlace.y, 0.0) * (1.7 - 0.7 * slow));
    float damp = upright * (0.16 + 0.26 * max(north, 0.0) + 0.3 * shade) * (0.35 + 1.1 * slow) + 0.55 * ground * (0.4 + 0.6 * quick);
    diffuseColor.rgb *= mix(vec3(1.0), ${vec(DAMP)}, min(damp, 1.0));
    float sunny = max(-north, 0.0) * (1.0 - shade) * (0.55 + 0.45 * slow);
    diffuseColor.rgb *= mix(vec3(1.0), ${vec(SUNNY)}, sunny);
    // Moss takes hold low down and on ledges, in the shade first, and more in the stone's darker parts.
    float ledge = max(vFacing.y, 0.0) * 0.35;
    float dark = 1.0 - smoothstep(0.35, 0.75, sampledDiffuseColor.g);
    float hold = 0.62 * ground + ledge + 0.2 * north + 0.22 * shade + 0.5 * (quick - 0.5) + 0.5 * (slow - 0.5) + 0.15 * dark;
    diffuseColor.rgb = mix(diffuseColor.rgb, ${vec(MOSS)}, 0.5 * smoothstep(0.55, 1.0, hold));
  }`;

/** Weathers a stone that is already lit by its corners (`lightByCorner`) and looked up in its picture. */
export function weathered<T extends THREE.Material>(material: T, { uniforms }: Weather): T {
  const [before, key] = [material.onBeforeCompile, material.customProgramCacheKey()];
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFacing;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vFacing = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        #else
          vFacing = normalize(mat3(modelMatrix) * normal);
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>\n${PARS}`)
      .replace('#include <color_fragment>', `${WEATHERED}\n#include <color_fragment>`);
  };
  material.customProgramCacheKey = () => `${key} weathered`;
  return material;
}

/** Streaks of rain, which darken what is behind them: `uv` as `rainStreaks.ts` gives it. */
export function streakMaterial({ uniforms }: Weather): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms }, fog: true, transparent: true, depthWrite: false,
    // What is behind, times this.
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    vertexShader: `
      uniform vec3 northWay;
      varying vec2 vStreak;
      varying float vStrong;
      #include <fog_pars_vertex>
      void main() {
        vStreak = uv;
        vStrong = 0.75 + 0.3 * dot(normal, northWay);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying vec2 vStreak;
      varying float vStrong;
      #include <fog_pars_fragment>
      void main() {
        float number = floor(vStreak.x);
        float down = 1.0 - vStreak.y;
        // It wavers a little on its way, and narrows.
        float across = (fract(vStreak.x) - 0.5) * 2.0 + 0.16 * sin(down * 7.0 + number * 2.4);
        float half_ = 0.82 - 0.45 * down;
        float body = 1.0 - smoothstep(0.1, half_, abs(across));
        float threads = 0.75 + 0.25 * sin(across * 9.0 + number * 1.7) ;
        float dark = body * threads * (1.0 - down) * smoothstep(0.0, 0.04, down) * vStrong * (0.6 + 0.4 * fract(number * 0.618));
        vec3 left = mix(vec3(1.0), vec3(0.6, 0.62, 0.58), clamp(dark, 0.0, 1.0));
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          #else
            float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
          #endif
          left = mix(left, vec3(1.0), fogFactor);
        #endif
        gl_FragColor = vec4(left, 1.0);
      }`,
  });
  material.name = 'Rain streaks';
  return material;
}
