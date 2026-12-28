// The golden glow round what there is to take in a heist (Ed, #408): light, and not a marker. A halo that begins at the
// thing's own outline and goes outwards, brightest there, with nothing of it over the thing (Ed, 2026-12-28: "have it be
// outwards from the object so it's not obscured"). It breathes, with a slow glint, and has its light on the table beneath; a thing far off keeps a least size on the screen, so that it is never lost.
// It is one draw for them all and no lamp, and nothing of it is known to the guards. It goes with a thing into the paws that take it, and swells and goes as they put it away.
import * as THREE from 'three';
import type { ThingKind } from '../play/carry';
import { isGreatPrize, THING_SIZES } from '../play/carry';

export interface Glowing { readonly kind: ThingKind; readonly at: { x: number; y: number; z: number }; readonly isTaken: boolean; /** It hangs before somebody. */ readonly isHung?: boolean; /** Where it is in the paws that take it. */ readonly held?: { x: number; y: number; z: number; /** As a share of its own size: a crown is smaller on a head than on its stand. */ size?: number } }

/** The things themselves are drawn at this order, over their glow, and are solid: whatever glows has to be. */
export const AFTER_GLOW = 8;
/** How much of its own colour each gives, where no light falls on it: without, it would be a black shape before its own glow in a dark room. The crown has the room's light instead. */
const SHINES = 0.45;
/** And so much more of it on the sides that look up and to the left, as from a candle held by whoever looks, so that a thing has a shape and gold has a shine. */
const [LIT, GLEAM] = [0.8, 0.7] as const;
/** What the things to take are painted with, but for the crown. */
export function lootMaterial(): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float litShare = max(0.0, dot(normal, vec3(-0.37, 0.74, 0.56)));
  totalEmissiveRadiance += diffuseColor.rgb * (${SHINES.toFixed(2)} + ${LIT.toFixed(2)} * litShare) + (diffuseColor.rgb + vec3(0.03, 0.02, 0.0)) * ${GLEAM.toFixed(2)} * pow(litShare, 20.0);`);
  };
  return material;
}
/** So many at once, with room for a set of a kind over several rooms. */
const MOST = 16;
/** Seconds for it to go once a thing is taken. */
const GOES = 0.7;
/** The share of its halo, close to, that a thing goes without which hangs before somebody. */
const HUNG = 0.8;
/** How far the halo reaches from a thing's middle, in grid units: so much for any, and so many times its own size besides. A great prize's goes as far as this at least, further than any other thing's. */
const REACH = { any: 0.1, own: 1.1, great: 0.376 } as const;

/** A great prize's light on its stand goes no further than that does (`STAND` in crown.ts). */
const ON_STAND = 0.2;
/** The outline it begins at is a little within the thing's own widest, for few are as wide all the way up. */
const WITHIN = 0.85;
/** For each unit off, it goes so far from the thing's middle at least, and so far from its outline at most. */
const [LEAST, MOST_OF_VIEW] = [0.022, 0.13] as const;

/** How far the glow of a kind of thing reaches from its middle. */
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
  const radius = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
  square.setAttribute('place', place).setAttribute('own', own).setAttribute('radius', radius);
  square.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    uniforms: { seconds: { value: 0 } },
    vertexShader: `
      attribute vec4 place;
      attribute vec4 own;
      attribute vec2 radius;
      uniform float seconds;
      varying vec2 spot;
      varying vec2 at;
      varying vec2 half_;
      varying float wide;
      varying float isFlat;
      varying float bright;
      varying float glints;
      varying float foot;
      varying float fades;
      void main() {
        spot = position.xy;
        isFlat = position.z;
        float phase = own.z * 6.2832;
        float breath = 0.5 + 0.5 * sin(seconds * 1.9 + phase);
        bright = (0.8 + 0.2 * breath) * (1.0 - own.y) * (1.0 - own.y);
        vec4 middle = viewMatrix * vec4(place.xyz + vec3(0.0, own.x, 0.0), 1.0);
        float far = -middle.z;
        // Stronger across a room, where it is small and has to tell.
        bright *= mix(1.0, 1.6, smoothstep(1.5, 4.0, far));
        // And faint close to, where there is somebody behind it: on his pale brush it would be brighter than the thing.
        bright *= mix(1.0 - radius.y, 1.0, smoothstep(1.5, 4.0, far));
        // A glint now and then, and always where it is far off.
        glints = max(pow(0.5 + 0.5 * sin(seconds * 0.9 + phase), 18.0), smoothstep(7.0, 16.0, far) * 0.8);
        // As wide and as high as the thing is, seen from here: from above, what is round shows its depth as height.
        float down = abs(dot((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, normalize(middle.xyz)));
        foot = 1.0;
        // Up in the paws there is only the dark behind it, against which a light that falls off evenly to its end shows a rim there.
        fades = own.w > 0.0 ? 2.2 : 4.4;
        half_ = vec2(radius.x, own.x * sqrt(max(0.0, 1.0 - down * down)) + radius.x * down) * ${WITHIN.toFixed(2)};
        // How far it goes from there: never lost far off, nor all of the picture close to.
        wide = clamp(place.w * (0.94 + 0.06 * breath), ${LEAST.toFixed(3)} * far - min(half_.x, half_.y), ${MOST_OF_VIEW.toFixed(2)} * far) * (1.0 + 1.6 * own.y);
        at = position.xy * (half_ + wide);
        vec4 seen;
        if (isFlat > 0.5) {
          seen = viewMatrix * vec4(place.xyz + vec3(position.x * own.w, 0.012, -position.y * own.w), 1.0);
        } else {
          seen = middle;
          seen.xy += at;
          // A little nearer than the thing, so that neither the table nor the wall behind it cuts the halo.
          float nearer = min(0.12, 0.3 * wide);
          seen.xyz *= 1.0 - nearer / max(length(seen.xyz), 0.3);
          // The table before the thing would cut it straight across, so far under its foot: it thins out down to there, where its
          // light on the table is. In the paws there is no table.
          float level = sqrt(max(0.05, 1.0 - down * down));
          float cut = nearer * down / level;
          foot = own.w > 0.0 ? (at.y + own.x * level + cut) / (cut + 1.5 * half_.y) : 1.0;
        }
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      varying vec2 spot;
      varying vec2 at;
      varying vec2 half_;
      varying float wide;
      varying float isFlat;
      varying float bright;
      varying float glints;
      varying float foot;
      varying float fades;
      void main() {
        float halo;
        float star = 0.0;
        if (isFlat > 0.5) {
          float edge = max(0.0, 1.0 - length(spot));
          halo = 0.4 * edge * edge;
        } else {
          // How far from the thing's outline, as round as it can be: brightest there, and out from it less and less.
          float corner = min(half_.x, half_.y);
          vec2 beyond = abs(at) - half_ + corner;
          float off = length(max(beyond, 0.0)) + min(max(beyond.x, beyond.y), 0.0) - corner;
          float edge = clamp(1.0 - off / wide, 0.0, 1.0);
          halo = 0.6 * pow(edge, fades) * smoothstep(0.0, 1.0, foot);
          // Four fine rays.
          vec2 ray = abs(at) / (half_ + wide);
          star = (0.02 / (ray.x + 0.02) * max(0.0, 1.0 - ray.y * 1.15) + 0.02 / (ray.y + 0.02) * max(0.0, 1.0 - ray.x * 1.15)) * edge * smoothstep(0.0, 1.0, foot);
        }
        float much = bright * (halo + 0.65 * glints * star);
        if (much < 0.002) discard;
        vec3 gold = mix(vec3(1.0, 0.5, 0.06), vec3(1.0, 0.7, 0.2), clamp(much * 1.1, 0.0, 1.0));
        // It adds its light, and on pale stone, which has no room for more light, it tints it.
        gl_FragColor = vec4(gold * much * 1.2, much * 0.8);
        #include <colorspace_fragment>
      }`,
    // Drawn among what is solid, after the room and before the things, which so cover it: nothing of it is ever over one.
    transparent: false, depthWrite: false, side: THREE.DoubleSide,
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
        const { kind, at, isTaken, held, isHung = false } = thing;
        const { x, y, z } = held ?? at;
        if (!isTaken) takenAt.delete(at);
        else if (!takenAt.has(at)) takenAt.set(at, known.has(at) ? seconds : -Infinity);
        known.add(at);
        const gone = isTaken ? (seconds - takenAt.get(at)!) / GOES : 0;
        if (gone >= 1 || count >= MOST || !isSeen(at)) return;
        // It begins at the outline of the thing as it is drawn: from a larger one's, there is a bright plate round it.
        const [size, share] = [THING_SIZES[kind], held?.size ?? 1];
        // How far it goes past that.
        place.setXYZW(count, x, y, z, (reachOf(kind) - Math.max(size.height / 2, size.radius)) * share);
        radius.setXY(count, size.radius * share, isHung && !held ? HUNG : 0);
        own.setXYZW(count++, (size.height / 2) * share, gone, (i * 0.618034) % 1, held ? 0 : isGreatPrize(kind) ? ON_STAND : reachOf(kind) * 1.4);
      });
      square.instanceCount = count;
      object.visible = count > 0;
      place.needsUpdate = own.needsUpdate = radius.needsUpdate = count > 0;
    },
    dispose() {
      square.dispose();
      material.dispose();
    },
  };
}
