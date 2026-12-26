import * as THREE from 'three';
import { deriveSeed, hash01 } from '../materials/noise';
import { createRng } from '../rng';
import { metres } from '../scale';
import { at, Parts } from './parts';
import { flameLight } from './candles';

/** Every tongue of flame turns about its own upright line to face the camera, and leans a little less towards its top. */
const VERTEX = `
  attribute vec3 centre;
  attribute vec2 corner;
  attribute float phase;
  varying vec2 place;
  varying float own;
  void main() {
    place = corner;
    own = phase;
    vec4 foot = modelMatrix * vec4(centre, 1.0);
    vec2 toEye = cameraPosition.xz - foot.xz;
    vec2 right = normalize(vec2(toEye.y, -toEye.x) + vec2(1e-5, 0.0));
    float wide = length(position - centre - vec3(0.0, position.y - centre.y, 0.0));
    foot.xz += right * wide * sign(corner.x);
    foot.y += position.y - centre.y;
    gl_Position = projectionMatrix * viewMatrix * foot;
  }`;

/** A flame is where rising noise, thinning upwards, stands above nothing. Its colours go in soft steps, like dabs of paint. */
const FRAGMENT = `
  uniform float seconds;
  varying vec2 place;
  varying float own;
  float dot2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 cell = floor(p), t = fract(p);
    t = t * t * (3.0 - 2.0 * t);
    return mix(mix(dot2(cell), dot2(cell + vec2(1.0, 0.0)), t.x), mix(dot2(cell + vec2(0.0, 1.0)), dot2(cell + 1.0), t.x), t.y);
  }
  void main() {
    float up = place.y;
    vec2 rising = vec2(place.x * 1.5 + own * 17.0, up * 2.4 - seconds * (1.5 + 0.5 * own) + own * 31.0);
    float rough = 0.65 * noise(rising) + 0.35 * noise(rising * 2.3);
    // It sways more the higher it gets.
    float x = place.x + (rough - 0.5) * 1.1 * up;
    float wide = 0.72 * smoothstep(-0.12, 0.2, up) * pow(max(1.0 - up, 0.0), 0.75);
    float heat = 1.0 - abs(x) / max(wide, 0.001) + (rough - 0.55) * 1.3 * up;
    heat *= smoothstep(0.0, 0.08, up + 0.02) * smoothstep(1.0, 0.8, up);
    if (heat <= 0.0) discard;
    heat = mix(heat, floor(heat * 5.0 + 0.5) / 5.0, 0.35);
    vec3 colour = mix(vec3(0.75, 0.09, 0.01), vec3(1.0, 0.36, 0.04), smoothstep(0.05, 0.4, heat));
    colour = mix(colour, vec3(1.0, 0.78, 0.3), smoothstep(0.35, 0.85, heat));
    gl_FragColor = vec4(colour * smoothstep(0.0, 0.22, heat) * 0.55, 1.0);
    #include <colorspace_fragment>
  }`;

const EMBER = new THREE.MeshStandardMaterial({ name: 'Embers', color: 0x2a1610, emissive: 0xff4a10, emissiveIntensity: 1.1, roughness: 1 });
const ASH = new THREE.MeshStandardMaterial({ name: 'Ash', color: 0x4c4642, roughness: 1 });

export interface FireSize {
  /** Across, and from front to back. */
  width: number;
  depth: number;
  /** From the logs' foot to the highest tongue. */
  height: number;
}

/** Logs heaped on ash, with embers among them if they burn, their middle at `x`, `y`, `z`. A long fire has more of them, not longer ones. */
export function addLogs(parts: Parts, { width, depth, height }: FireSize, seed: number, isLit: boolean, x = 0, y = 0, z = 0): void {
  const rng = createRng(deriveSeed(seed, 'logs'));
  const thick = Math.min(depth * 0.13, height * 0.12, metres(0.11));
  parts.addWith(ASH, new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(width * 0.5, thick * 0.7, depth * 0.48).translate(x, y, z));
  const heaps = Math.max(1, Math.round(width / (depth * 1.3)));
  const each = width / heaps;
  for (let heap = 0; heap < heaps; heap++) {
    const middle = x + (heap + 0.5 - heaps / 2) * each;
    const long = Math.min(each * 0.86, depth * 1.6);
    for (let k = 0; k < 5; k++) {
      const [row, side] = [k < 3 ? 0 : 1, k < 3 ? k - 1 : k - 3.5];
      const log = new THREE.CylinderGeometry(thick * (0.8 + rng() * 0.3), thick * (0.85 + rng() * 0.3), long * (0.8 + rng() * 0.2), 8);
      parts.add('Rough timber', log, new THREE.Matrix4().makeRotationZ(Math.PI / 2 + (rng() - 0.5) * 0.16)
        .premultiply(new THREE.Matrix4().makeRotationY((rng() - 0.5) * 0.5))
        .setPosition(middle + (rng() - 0.5) * each * 0.08, y + thick * (1.25 + row * 1.6), z + side * depth * 0.27));
    }
    for (let k = 0; k < (isLit ? 26 : 0); k++) {
      const size = thick * (0.3 + rng() * 0.35);
      parts.addWith(EMBER, new THREE.IcosahedronGeometry(size, 0).translate(middle + (rng() - 0.5) * each * 0.8, y + thick * (0.5 + rng() * 0.9), z + (rng() - 0.5) * depth * 0.8));
    }
  }
}

/** The flames of a fire, all drawn at once. They stand in a box of the size given, its foot at height 0. */
export function flames({ width, depth, height }: FireSize, seed: number): THREE.Mesh {
  const each = Math.min(depth, height) * 0.62;
  const count = Math.min(24, Math.max(4, Math.round((width / each) * 3)));
  const attributes: Record<'position' | 'centre' | 'corner' | 'phase', number[]> = { position: [], centre: [], corner: [], phase: [] };
  const index: number[] = [];
  for (let k = 0; k < count; k++) {
    const share = count > 1 ? (k + 0.5) / count : 0.5;
    // Half as wide as the box allows here, so that a flame turned any way stays within it.
    const half = Math.min(each * (0.42 + 0.2 * hash01(k, seed)), depth / 2, width / 2);
    const x = (share - 0.5) * (width - half * 2);
    const z = (hash01(k, seed + 1) - 0.5) * (depth - half * 2);
    // Tallest in the middle, and each its own height.
    const tall = k === Math.floor(count / 2) ? height : height * (0.5 + 0.32 * hash01(k, seed + 2) + 0.16 * (1 - Math.abs(share - 0.5) * 2));
    for (const [sx, up] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      attributes.position.push(x + sx * half, up * tall, z);
      attributes.centre.push(x, 0, z);
      attributes.corner.push(sx, up);
      attributes.phase.push(hash01(k, seed + 3));
    }
    index.push(...[0, 1, 2, 0, 2, 3].map((i) => k * 4 + i));
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, numbers] of Object.entries(attributes)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(numbers, numbers.length / (count * 4)));
  geometry.setIndex(index);
  const seconds = { value: 0 };
  const material = new THREE.ShaderMaterial({
    name: 'Fire', uniforms: { seconds }, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Fire';
  mesh.renderOrder = 4;
  // `createFlicker` calls this before each picture. The time starts again after a while, or a phone would run out of digits.
  mesh.userData.burn = (now: number) => { seconds.value = now % 1000; };
  return mesh;
}

/** One lamp for a fire, however large, standing just clear of it. Warm, and it flickers with `createFlicker`. */
export function fireLight({ width, height }: FireSize, x: number, y: number, z: number): THREE.PointLight {
  const size = Math.sqrt(width * height);
  return flameLight(0.7 + size * 3, metres(7) + size * metres(9), at(x, y, z));
}
