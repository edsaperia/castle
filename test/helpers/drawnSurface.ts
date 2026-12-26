import * as THREE from 'three';
import { runGlsl, type Picture, type Value } from './glsl';

const linear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);

/** A picture as a chip reads it: decoded, halved `halvings` times as things further off are, smoothed between pixels, and repeating. */
function pictureOf(texture: THREE.Texture, halvings: number): Picture {
  let { data, width, height } = texture.image as { data: ArrayLike<number>; width: number; height: number };
  const isColour = texture.colorSpace === THREE.SRGBColorSpace;
  data = Float32Array.from(data, (value, i) => (isColour && i % 4 < 3 ? linear(value / 255) : value / 255));
  for (let k = 0; k < (texture.generateMipmaps ? halvings : 0); k++) {
    const [from, across] = [data, width];
    [width, height] = [width / 2, height / 2];
    data = Float32Array.from({ length: width * height * 4 }, (_, i) => {
      const [x, y, c] = [Math.floor(i / 4) % width, Math.floor(i / 4 / width), i % 4];
      const at = (y * 2 * across + x * 2) * 4 + c;
      return (from[at] + from[at + 4] + from[at + across * 4] + from[at + across * 4 + 4]) / 4;
    });
  }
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
 * coordinates. `pixel` is how much of one repeat a pixel covers.
 */
export function drawnColour(material: THREE.MeshLambertMaterial | THREE.MeshStandardMaterial, pixel: number): (u: number, v: number) => number[] {
  const library = material instanceof THREE.MeshLambertMaterial ? THREE.ShaderLib.lambert : THREE.ShaderLib.standard;
  const shader = { uniforms: { ...library.uniforms }, vertexShader: library.vertexShader, fragmentShader: library.fragmentShader };
  material.onBeforeCompile(shader as THREE.WebGLProgramParametersWithUniforms, undefined as unknown as THREE.WebGLRenderer);
  const between = (from: string, to: string) => {
    const [start, end] = [from, to].map((name) => shader.fragmentShader.indexOf(`#include <${name}>`));
    if (start < 0 || end < start) throw new Error(`No ${from} before ${to} in the shader`);
    return shader.fragmentShader.slice(start + `#include <${from}>`.length, end);
  };
  const added = between('map_pars_fragment', 'alphamap_pars_fragment').replace(/uniform [^;]*;/g, '');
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
    } else if (value instanceof THREE.Vector3) values.set(name, value.toArray());
    else if (typeof value === 'number') values.set(name, value);
  }
  // Three.js fills this in only when it draws.
  values.set('map', pictureOf(map, halvings));
  const run = runGlsl(functions, statements, 'diffuseColor');
  return (u, v) => run([...values, ['diffuseColor', [1, 1, 1, 1]], ['vMapUv', [u * map.repeat.x, v * map.repeat.y]]]) as number[];
}
