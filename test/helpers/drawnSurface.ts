import * as THREE from 'three';
import { runGlsl, type Picture, type Value } from './glsl';

const linear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);

interface Pixels { data: Float32Array; width: number; height: number }
const sizes = new WeakMap<THREE.Texture, Pixels[]>();

/** A picture's light at full size, or at half of it, and so on. Each size is worked out once. */
function halved(texture: THREE.Texture, halvings: number): Pixels {
  const made = sizes.get(texture) ?? [];
  sizes.set(texture, made);
  if (made[halvings]) return made[halvings];
  if (halvings === 0) {
    const { data, width, height } = texture.image as { data: ArrayLike<number>; width: number; height: number };
    const isColour = texture.colorSpace === THREE.SRGBColorSpace;
    const light = Float32Array.from({ length: 256 }, (_, value) => (isColour ? linear(value / 255) : value / 255));
    const own = new Float32Array(data.length);
    for (let i = 0; i < own.length; i++) own[i] = i % 4 === 3 ? data[i] / 255 : light[data[i]];
    return (made[0] = { data: own, width, height });
  }
  const from = halved(texture, halvings - 1);
  const [width, height] = [from.width / 2, from.height / 2];
  const own = new Float32Array(width * height * 4);
  for (let i = 0; i < own.length; i++) {
    const at = (Math.floor(i / 4 / width) * 2 * from.width + (Math.floor(i / 4) % width) * 2) * 4 + (i % 4);
    own[i] = (from.data[at] + from.data[at + 4] + from.data[at + from.width * 4] + from.data[at + from.width * 4 + 4]) / 4;
  }
  return (made[halvings] = { data: own, width, height });
}

/** A picture as a chip reads it: decoded, halved `halvings` times as things further off are, smoothed between pixels, and repeating. */
function pictureOf(texture: THREE.Texture, halvings: number): Picture {
  const { data, width, height } = halved(texture, texture.generateMipmaps ? halvings : 0);
  const wrap = (x: number, size: number) => ((x % size) + size) % size;
  return ([u, v]) => {
    const [x, y] = [u * width - 0.5, v * height - 0.5];
    const [x0, y0] = [Math.floor(x), Math.floor(y)];
    const [tx, ty] = [x - x0, y - y0];
    const [left, right, below, above] = [wrap(x0, width), wrap(x0 + 1, width), wrap(y0, height) * width, wrap(y0 + 1, height) * width];
    return [0, 1, 2, 3].map((c) => (data[(below + left) * 4 + c] * (1 - tx) + data[(below + right) * 4 + c] * tx) * (1 - ty)
      + (data[(above + left) * 4 + c] * (1 - tx) + data[(above + right) * 4 + c] * tx) * ty);
  };
}

/**
 * The colour a material's own shader gives a surface, before any light falls on it, at a place in the shape's texture
 * coordinates. `pixel` is how much of one repeat a pixel covers. `more` are other values the shader has there.
 */
export function drawnColour(material: THREE.MeshLambertMaterial | THREE.MeshStandardMaterial, pixel: number, more: Record<string, Value> = {}): (u: number, v: number) => number[] {
  const library = material instanceof THREE.MeshLambertMaterial ? THREE.ShaderLib.lambert : THREE.ShaderLib.standard;
  const shader = { uniforms: { ...library.uniforms }, vertexShader: library.vertexShader, fragmentShader: library.fragmentShader };
  material.onBeforeCompile(shader as THREE.WebGLProgramParametersWithUniforms, undefined as unknown as THREE.WebGLRenderer);
  const between = (from: string, to: string) => {
    const [start, end] = [from, to].map((name) => shader.fragmentShader.indexOf(`#include <${name}>`));
    if (start < 0 || end < start) throw new Error(`No ${from} before ${to} in the shader`);
    return shader.fragmentShader.slice(start + `#include <${from}>`.length, end);
  };
  const added = between('map_pars_fragment', 'alphamap_pars_fragment').replace(/(uniform|varying) [^;]*;/g, '');
  // Names the shader keeps for itself, outside any function.
  const names = /^\s*(float|vec2) ([\w, ]+);/gm;
  const kept = [...added.matchAll(names)].flatMap(([, type, list]) => list.split(',').map((name) => [name.trim(), type === 'float' ? 0 : [0, 0]] as const));
  const functions = added.replace(names, '');
  const plain = THREE.ShaderChunk.map_fragment.replace(/#ifdef DECODE_VIDEO_TEXTURE[\s\S]*?#endif/, '').replace(/#.*$/gm, '');
  const statements = between('logdepthbuf_fragment', 'color_fragment').replace('#include <map_fragment>', plain);

  const map = material.map!;
  const halvings = Math.max(0, Math.round(Math.log2(pixel * (map.image as { width: number }).width)));
  const values = new Map<string, Value | Picture>(kept);
  for (const [name, { value }] of Object.entries(shader.uniforms)) {
    if (value instanceof THREE.Texture) {
      const { width } = value.image as { width: number };
      values.set(name, pictureOf(value, Math.max(0, Math.round(Math.log2(pixel * width)))));
    } else if (value instanceof THREE.Vector3 || value instanceof THREE.Color) values.set(name, value.toArray());
    else if (typeof value === 'number') values.set(name, value);
  }
  // Three.js fills this in only when it draws.
  values.set('map', pictureOf(map, halvings));
  const run = runGlsl(functions, statements, 'diffuseColor', pixel);
  return (u, v) => run([...values, ...Object.entries(more), ['diffuseColor', [1, 1, 1, 1]], ['vMapUv', [u * map.repeat.x, v * map.repeat.y]]]) as number[];
}
