// The smoke of the castle's chimneys, one draw for them all: puffs that rise out of the pots, spread and go with the wind.
// All that moves is worked out on the graphics chip from the time, so a still picture costs no work and a moving one hardly any.
import * as THREE from 'three';
import type { Sky } from '../sky/sky';
import type { Chimney } from './chimneys';

const PUFFS = 18;
/** Seconds that a puff lasts, how far up it goes, and how far the hardest wind takes it, in grid units. */
const [LASTS, RISES, BLOWN] = [13, 7.5, 13];
/** Seconds for it to thicken or thin. */
const TURNS = 5;

export interface ChimneySmoke {
  readonly object: THREE.Object3D;
  /** How thick the smoke of a chimney is to be, from 0 to 1. */
  draws(chimney: number, much: number): void;
  move(seconds: number): void;
  dispose(): void;
}

/** Against a bright sky smoke is darker than it, and in the night it is a little paler. */
function colourUnder({ gradient, ambient }: Sky): THREE.Color {
  const behind = new THREE.Color(gradient.horizon).lerp(new THREE.Color(gradient.middle), 0.5);
  const bright = 0.2126 * behind.r + 0.7152 * behind.g + 0.0722 * behind.b;
  const own = new THREE.Color(ambient.sky).lerp(new THREE.Color(1, 1, 1), 0.4);
  const grey = 0.2126 * own.r + 0.7152 * own.g + 0.0722 * own.b;
  return own.multiplyScalar((bright > 0.12 ? bright * 0.55 : bright * 2 + 0.075) / grey);
}

export function createChimneySmoke(chimneys: readonly Chimney[], sky: Sky, windWay: number): ChimneySmoke {
  const count = chimneys.length * PUFFS;
  const from = new Float32Array(count * 3);
  const puff = new Float32Array(count * 2);
  const thick = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  chimneys.forEach(({ mouths }, c) => {
    for (let k = 0; k < PUFFS; k++) {
      const [x, y, z] = mouths[k % mouths.length];
      from.set([x, z, -y], (c * PUFFS + k) * 3);
      puff.set([k / PUFFS, (k * 0.618034) % 1], (c * PUFFS + k) * 2);
    }
  });
  const square = new THREE.InstancedBufferGeometry();
  square.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)).setIndex([0, 1, 2, 0, 2, 3]);
  square.setAttribute('from', new THREE.InstancedBufferAttribute(from, 3)).setAttribute('puff', new THREE.InstancedBufferAttribute(puff, 2)).setAttribute('thick', thick);
  square.instanceCount = count;
  const material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      seconds: { value: 0 }, colour: { value: colourUnder(sky) },
      // As the cloths have it: the way the wind goes, in plan.
      blown: { value: new THREE.Vector2(Math.cos(windWay), -Math.sin(windWay)).multiplyScalar(BLOWN * (0.08 + 0.92 * sky.wind)) },
    }]),
    vertexShader: `
      attribute vec3 from;
      attribute vec2 puff;
      attribute float thick;
      uniform float seconds;
      uniform vec2 blown;
      varying vec2 spot;
      varying float much;
      varying float turn;
      #include <fog_pars_vertex>
      void main() {
        float share = fract(seconds / ${LASTS.toFixed(1)} + puff.x);
        turn = puff.y * 6.2832 + share * 1.5;
        spot = position.xy;
        // It leaves the pot straight up, and the wind has more of it the further up it is.
        vec3 at = from + vec3(0.0, ${RISES.toFixed(1)} * (1.0 - pow(1.0 - share, 1.6)) * (1.0 - 0.35 * min(1.0, length(blown) / ${BLOWN.toFixed(1)})), 0.0);
        at.xz += blown * share * share + vec2(sin(turn * 2.0), cos(turn * 3.0)) * 0.3 * share;
        much = thick * smoothstep(0.0, 0.05, share) * pow(1.0 - share, 1.3);
        vec4 mvPosition = viewMatrix * modelMatrix * vec4(at, 1.0);
        mvPosition.xy += position.xy * (0.15 + 1.5 * pow(share, 0.75)) * (0.55 + 0.45 * thick);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 colour;
      varying vec2 spot;
      varying float much;
      varying float turn;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        float round = atan(spot.y, spot.x) + turn;
        float edge = 0.82 + 0.1 * sin(round * 3.0) + 0.07 * sin(round * 5.0 + 1.7);
        float body = smoothstep(edge, edge * 0.15, length(spot));
        // Paler above, where the sky is.
        gl_FragColor = vec4(colour * (0.92 + 0.16 * spot.y), 0.8 * body * much);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, depthWrite: false, fog: true,
  });
  const object = new THREE.Mesh(square, material);
  object.name = 'Chimney smoke';
  object.frustumCulled = false;
  object.renderOrder = 4;
  const now = chimneys.map(() => ({ is: 1, goal: 1 }));
  thick.array.fill(1);
  let last: number | undefined;
  return {
    object,
    draws(chimney, much) { now[chimney].goal = much; },
    move(seconds) {
      const step = Math.min(0.25, Math.max(0, seconds - (last ?? seconds))) / TURNS;
      material.uniforms.seconds.value = seconds % (LASTS * 100);
      const isFirst = last === undefined;
      last = seconds;
      now.forEach((one, c) => {
        if (one.is === one.goal) return;
        // As one first sees it, it has been so all along.
        one.is = isFirst ? one.goal : one.goal > one.is ? Math.min(one.goal, one.is + step) : Math.max(one.goal, one.is - step);
        thick.array.fill(one.is, c * PUFFS, (c + 1) * PUFFS);
        thick.needsUpdate = true;
      });
    },
    dispose() {
      square.dispose();
      material.dispose();
    },
  };
}
