// Water that moves for almost nothing: pools whose rings run outwards, and thin falls that streak downwards, all worked out
// in the shader. A shape's texture coordinates say which: a pool has (distance from where the water falls in, -1), and a
// fall (the number of the fall plus how far across it, how far down it from 0 to 1).
import * as THREE from 'three';

export const POOL = -1;

/** Makes a material flow, on top of whatever else has been done to it. */
export function flowing<T extends THREE.Material>(material: T): { material: T; flow(seconds: number): void } {
  const seconds = { value: 0 };
  const [before, key] = [material.onBeforeCompile, material.customProgramCacheKey()];
  Object.assign(material, { name: 'Water', transparent: true, depthWrite: false, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.flowSeconds = seconds;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFlow;\nvarying vec2 vWet;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = uv;\nvWet = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float flowSeconds;\nvarying vec2 vFlow;\nvarying vec2 vWet;')
      .replace('#include <color_fragment>', `
        float t = flowSeconds;
        if (vFlow.y < 0.0) {
          // Rings from where it falls in, crossed by slow ripples so that they never look drawn with compasses.
          float wander = sin(vWet.x * 9.0 + t * 0.9) + sin(vWet.y * 11.0 - t * 0.7);
          float ring = sin(vFlow.x * 58.0 - t * 5.0 + wander) * exp(-vFlow.x * 2.2);
          float glint = smoothstep(0.45, 1.0, ring + 0.18 * wander);
          diffuseColor = vec4(mix(vec3(0.05, 0.1, 0.095), vec3(0.55, 0.68, 0.72), 0.16 + 0.1 * ring + 0.55 * glint), 0.84);
        } else {
          float fall = floor(vFlow.x), across = fract(vFlow.x) * 2.0 - 1.0;
          float streak = 0.5 + 0.5 * sin(across * 7.0 + fall * 2.4 + sin(vFlow.y * 9.0 - t * 11.0 + fall));
          float broken = 0.5 + 0.5 * sin(vFlow.y * 21.0 - t * 17.0 + across * 3.0 + fall * 1.7);
          diffuseColor = vec4(mix(vec3(0.5, 0.63, 0.67), vec3(0.95), streak * broken), (0.25 + 0.5 * streak * mix(1.0, broken, vFlow.y)) * (1.0 - across * across));
        }`);
  };
  material.customProgramCacheKey = () => `${key} flowing`;
  // The time wraps where all its waves are far from in step, once in 17 minutes.
  return { material, flow: (now) => { seconds.value = now % 1000; } };
}

/** A round pool, level at `y`, with the water falling in at `into` from its middle. */
export function pool(radius: number, y: number, into = 0, sides = 24): THREE.BufferGeometry {
  const rings = [0, 0.3, 0.65, 1];
  const [positions, uvs, index]: [number[], number[], number[]] = [[], [], []];
  rings.forEach((share, j) => {
    for (let k = 0; k <= sides; k++) {
      const angle = (k / sides) * 2 * Math.PI;
      positions.push(Math.cos(angle) * radius * share, y, -Math.sin(angle) * radius * share);
      uvs.push(Math.abs(radius * share - into), POOL);
      if (j === 0 || k === sides) continue;
      const [a, b] = [(j - 1) * (sides + 1) + k, j * (sides + 1) + k];
      index.push(a, b, b + 1, a, b + 1, a + 1);
    }
  });
  return shapeOf(positions, positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), uvs, index);
}

/** Thin falls spaced evenly all round, from one distance and height out and down to another, as thrown water goes. */
export function falls(count: number, [from, high]: readonly [number, number], [to, low]: readonly [number, number], width: number, rise = 0, turn = 0): THREE.BufferGeometry {
  const steps = 7;
  const [positions, normals, uvs, index]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (let k = 0; k < count; k++) {
    const angle = ((k + turn) / count) * 2 * Math.PI;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    for (let j = 0; j <= steps; j++) {
      const share = j / steps;
      const [out, up] = [from + (to - from) * share, high + 4 * rise * share * (1 - share) + (low - high) * share * share];
      for (const side of [-1, 1]) {
        const wide = side * width * (0.5 + 0.2 * share);
        positions.push(cos * out - sin * wide, up, -(sin * out + cos * wide));
        normals.push(cos * 0.6, 0.8, -sin * 0.6);
        uvs.push(k + (side < 0 ? 0.002 : 0.998), share);
      }
      if (j > 0) { const a = positions.length / 3 - 4; index.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    }
  }
  return shapeOf(positions, normals, uvs, index);
}

const shapeOf = (positions: number[], normals: number[], uvs: number[], index: number[]) => new THREE.BufferGeometry()
  .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  .setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)).setIndex(index);

/** How far it is from one ripple of still water to its own again, in grid units, and how fast they drift. */
const STILL = { span: 1.1, drifts: 0.018, size: 64 } as const;
/**
 * Dark water that stands in a room below the ground, lit as the room is and by whoever carries a light: `drift` moves its
 * ripples to where they are after so many seconds. Lay it with `uv` in grid units.
 */
export function stillWater(): { material: THREE.MeshStandardMaterial; drift(seconds: number): void } {
  const { span, size } = STILL;
  const data = new Uint8Array(size * size * 4);
  // Waves that each come out even at the edge, so that it repeats without a seam.
  const waves = [[1, 2, 0.3], [2, -1, 1.7], [3, 2, 4.1], [-2, 4, 2.6], [5, 1, 0.9]] as const;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    let [dx, dy] = [0, 0];
    for (const [a, b, at] of waves) { const slope = Math.cos(2 * Math.PI * ((a * i + b * j) / size) + at) / Math.hypot(a, b); dx += slope * a; dy += slope * b; }
    const [nx, ny] = [dx * 0.16, dy * 0.16];
    const long = Math.hypot(nx, ny, 1);
    data.set([127.5 + (127.5 * nx) / long, 127.5 + (127.5 * ny) / long, 127.5 + 127.5 / long, 255], (j * size + i) * 4);
  }
  const ripples = new THREE.DataTexture(data, size, size);
  [ripples.wrapS, ripples.wrapT, ripples.magFilter, ripples.minFilter] = [THREE.RepeatWrapping, THREE.RepeatWrapping, THREE.LinearFilter, THREE.LinearMipmapLinearFilter];
  ripples.generateMipmaps = ripples.needsUpdate = true;
  ripples.repeat.setScalar(1 / span);
  const material = new THREE.MeshStandardMaterial({ color: 0x122522, roughness: 0.12, metalness: 0.15, normalMap: ripples, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
  return { material, drift(seconds) { ripples.offset.set((seconds * STILL.drifts) % 1, (seconds * STILL.drifts * 0.6) % 1); } };
}
