// The golden glow round what there is to take in a heist (Ed, #408): light, and not a marker. A halo that breathes, with a
// slow glint, and its light on the table beneath; a thing far off keeps a least size on the screen, so that it is never lost.
// It is one draw for them all and no lamp, and nothing of it is known to the guards. It goes with a thing into the paws that take it, and swells and goes as they put it away.
import * as THREE from 'three';
import type { ThingKind } from '../play/carry';
import { isGreatPrize, THING_SIZES } from '../play/carry';

export interface Glowing { readonly kind: ThingKind; readonly at: { x: number; y: number; z: number }; readonly isTaken: boolean; /** Where it is in the paws that take it. */ readonly held?: { x: number; y: number; z: number } }

/** The things themselves are drawn at this order, over their glow. */
export const AFTER_GLOW = 8;
/** So many at once, with room for a set of a kind over several rooms. */
const MOST = 16;
/** Seconds for it to go once a thing is taken. */
const GOES = 0.7;
/** How far the halo reaches from a thing's middle, in grid units: so much for any, and so many times its own size besides. A great prize's goes as far as this at least, further than any other thing's. */
const REACH = { any: 0.1, own: 1.1, great: 0.376 } as const;

/** A great prize's light on its stand goes no further than that does (`STAND` in crown.ts). */
const ON_STAND = 0.2;

/** How far the glow of a kind of thing reaches. */
export function reachOf(kind: ThingKind): number {
  const { height, radius } = THING_SIZES[kind];
  return Math.max(REACH.any + REACH.own * Math.max(height / 2, radius), isGreatPrize(kind) ? REACH.great : 0);
}

export interface LootGlow {
  readonly object: THREE.Object3D;
  /** Those that may be seen, whether they are there still or not; `isSeen` says so of a place. */
  show(things: readonly Glowing[], isSeen: (at: Glowing['at']) => boolean, seconds: number): void;
  dispose(): void;
}

export function createLootGlow(): LootGlow {
  const square = new THREE.InstancedBufferGeometry();
  // The halo, and the pool of its light that lies flat.
  square.setAttribute('position', new THREE.Float32BufferAttribute([0, 1].flatMap((flat) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([x, y]) => [x, y, flat])), 3)).setIndex([4, 5, 6, 4, 6, 7, 0, 1, 2, 0, 2, 3]);
  const place = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  /** How high its middle is over its foot, how far it has gone, which breath is its own, and how far its light on what it stands on goes. */
  const own = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  square.setAttribute('place', place).setAttribute('own', own);
  square.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    uniforms: { seconds: { value: 0 } },
    vertexShader: `
      attribute vec4 place;
      attribute vec4 own;
      uniform float seconds;
      varying vec2 spot;
      varying float isFlat;
      varying float bright;
      varying float glints;
      varying float over;
      void main() {
        spot = position.xy;
        isFlat = position.z;
        float phase = own.z * 6.2832;
        float breath = 0.5 + 0.5 * sin(seconds * 1.9 + phase);
        bright = (0.8 + 0.2 * breath) * (1.0 - own.y) * (1.0 - own.y);
        float wide = place.w * (0.94 + 0.06 * breath) * (1.0 + 1.6 * own.y);
        // A glint now and then, and always where it is far off.
        vec4 middle = viewMatrix * vec4(place.xyz + vec3(0.0, own.x, 0.0), 1.0);
        float far = -middle.z;
        // Close to, the thing itself is what one is to see.
        bright *= mix(0.42, 1.0, smoothstep(1.0, 5.0, far));
        glints = max(pow(0.5 + 0.5 * sin(seconds * 0.9 + phase), 18.0), smoothstep(7.0, 16.0, far) * 0.8);
        vec4 seen;
        if (isFlat > 0.5) {
          seen = viewMatrix * vec4(place.xyz + vec3(position.x * own.w, 0.012, -position.y * own.w), 1.0);
        } else {
          seen = middle;
          seen.xy += position.xy * max(wide, 0.022 * far);
          // A little nearer than the thing, so that neither the table nor the wall behind it cuts the halo.
          seen.xyz *= 1.0 - min(0.12, 0.3 * wide) / max(length(seen.xyz), 0.3);
        }
        // How high over its foot, for the halo to go out softly where the table would cut it. In the paws there is none.
        over = own.w > 0.0 && isFlat < 0.5 ? cameraPosition.y + dot(viewMatrix[1].xyz, seen.xyz) - place.y : 1.0;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      varying vec2 spot;
      varying float isFlat;
      varying float bright;
      varying float glints;
      varying float over;
      void main() {
        float round = length(spot);
        if (round >= 1.0) discard;
        float edge = 1.0 - round;
        // Round the thing, and thin before it.
        float halo = isFlat > 0.5 ? 0.7 * edge * edge : 0.95 * edge * edge * (0.45 + 0.55 * smoothstep(0.08, 0.42, round));
        // Four fine rays.
        vec2 ray = abs(spot);
        float star = isFlat > 0.5 ? 0.0 : (0.02 / (ray.x + 0.02) * max(0.0, 1.0 - ray.y * 1.15) + 0.02 / (ray.y + 0.02) * max(0.0, 1.0 - ray.x * 1.15)) * edge;
        float much = bright * (halo + 0.65 * glints * star) * smoothstep(0.0, 0.07, over);
        vec3 gold = mix(vec3(1.0, 0.5, 0.06), vec3(1.0, 0.74, 0.26), clamp(much * 1.1, 0.0, 1.0));
        // It adds its light, and on pale stone, which has no room for more light, it tints it.
        gl_FragColor = vec4(gold * much * 1.25, much * 0.62);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const object = new THREE.Mesh(square, material);
  object.name = 'Glow of what there is to take';
  object.frustumCulled = false;
  object.visible = false;
  object.renderOrder = AFTER_GLOW - 1;
  /** Since when each has been taken: `-Infinity` for what was gone when it was first seen. */
  const takenAt = new WeakMap<object, number>();
  const known = new WeakSet<object>();
  return {
    object,
    show(things, isSeen, seconds) {
      material.uniforms.seconds.value = seconds % 1000;
      let count = 0;
      things.forEach((thing, i) => {
        // By where it lies, which is the same all through a heist.
        const { kind, at, isTaken, held } = thing;
        const { x, y, z } = held ?? at;
        if (!isTaken) takenAt.delete(at);
        else if (!takenAt.has(at)) takenAt.set(at, known.has(at) ? seconds : -Infinity);
        known.add(at);
        const gone = isTaken ? (seconds - takenAt.get(at)!) / GOES : 0;
        if (gone >= 1 || count >= MOST || !isSeen(at)) return;
        place.setXYZW(count, x, y, z, reachOf(kind));
        own.setXYZW(count++, THING_SIZES[kind].height / 2, gone, (i * 0.618034) % 1, held ? 0 : isGreatPrize(kind) ? ON_STAND : reachOf(kind) * 1.4);
      });
      square.instanceCount = count;
      object.visible = count > 0;
      place.needsUpdate = own.needsUpdate = count > 0;
    },
    dispose() {
      square.dispose();
      material.dispose();
    },
  };
}
