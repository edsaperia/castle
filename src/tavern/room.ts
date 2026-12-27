// The tavern's room as it is drawn: plain shapes, with pictures of the light laid on them from where they were rendered
// (art/tavern/). A picture for each light, so that each can flicker or go out by itself. The crew's shadows by the candle are
// not in the pictures: they move, so they are looked up here.
import * as THREE from 'three';
import { LIGHTS, type Strengths } from './lights';
import { CANDLE } from './places';
import type { TavernName } from './taverns';

/** What `paint.py` writes beside each tavern's pictures. */
interface Info {
  readonly camera: readonly number[]; readonly lookAt: readonly number[]; readonly field: number; readonly aspect: number; readonly step: number;
  readonly parts: Readonly<Record<PartName, PartInfo>>;
  readonly pictures: Readonly<Record<'room' | 'front', { readonly at: readonly number[]; readonly most: Strengths }>>;
}
const INFOS = import.meta.glob<Info>('./pictures/*/shapes.json', { eager: true, import: 'default' });
const FILES = import.meta.glob<string>('./pictures/*/*.{webp,bin}', { eager: true, import: 'default', query: '?url' });

export type PartName = 'room' | 'front' | 'plan';
export interface PartInfo { readonly corners: number; readonly size: number; readonly triangles: number }

/** The shapes of `shapes.bin`, in metres: for each part its corners, as whole numbers of steps, and then its triangles. */
export function readShapes(file: ArrayBuffer, parts: Readonly<Record<PartName, PartInfo>>, step: number): Record<PartName, THREE.BufferGeometry> {
  let at = 0;
  const read = ({ corners, size, triangles }: PartInfo) => {
    const whole = new Int16Array(file, at, corners * size);
    const index = new Uint16Array(file, at + whole.byteLength, triangles * 3);
    at += whole.byteLength + index.byteLength;
    const geometry = new THREE.BufferGeometry();
    const pick = (from: number, count: number) => Float32Array.from({ length: corners * count }, (_, i) => whole[Math.floor(i / count) * size + from + (i % count)] * step);
    geometry.setAttribute('position', new THREE.BufferAttribute(pick(0, 3), 3));
    if (size === 5) geometry.setAttribute('uv', new THREE.BufferAttribute(pick(3, 2), 2));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    return geometry;
  };
  return { room: read(parts.room), front: read(parts.front), plan: read(parts.plan) };
}

/** How the crew's shadows by the candle are laid out on their picture: all round it that is ahead of it, as in a fish's eye. */
export const SHADOW_REACH = 0.7;
export const SHADOW_FAR = 6;
/** Where a place is on that picture, and how much of the candle's light gets there. */
export const SHADOWS = `
  uniform sampler2D crewShadow;
  uniform vec3 candleAt;
  vec2 onShadow(vec3 way) { return way.xy / (1.0 + max(-way.z, -0.9)) * ${SHADOW_REACH.toFixed(2)} * 0.5 + 0.5; }
  float candleReaches(vec3 place, float soft, float bias) {
    vec3 from = place - candleAt;
    float far = length(from);
    if (from.z > far * 0.55) return 1.0;
    vec2 middle = onShadow(from / far);
    float turned = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) * 6.2832;
    float lit = 0.0;
    for (int i = 0; i < 9; i++) {
      float k = float(i);
      float angle = turned + k * 2.4;
      vec2 off = vec2(cos(angle), sin(angle)) * sqrt((k + 0.5) / 9.0) * soft;
      lit += step(far - bias, texture2D(crewShadow, middle + off).r * ${SHADOW_FAR.toFixed(1)});
    }
    return lit / 9.0;
  }`;

const VERTEX = `
  uniform mat4 painted;
  varying vec4 vPainted;
  varying vec3 vPlace;
  varying vec2 vSheet;
  void main() {
    vPlace = position;
    vPainted = painted * vec4(position, 1.0);
    #ifdef SHEET
      vSheet = uv;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const FRAGMENT = `
  uniform sampler2D candleLit, fireLit, moonLit, sheet;
  uniform vec3 most, strengths;
  uniform vec4 box;
  varying vec4 vPainted;
  varying vec3 vPlace;
  varying vec2 vSheet;
  ${SHADOWS}
  vec3 light(sampler2D picture, vec2 at, float brightest) { vec3 root = texture2D(picture, at).rgb * brightest; return root * root * root; }
  void main() {
    vec2 at = ((vPainted.xy / vPainted.w * 0.5 + 0.5) - box.xy) / (box.zw - box.xy);
    float candle = strengths.x;
    #ifndef FRONT
      // Some of the light comes round by the walls, whoever is in the way. The walls have more of it than they would, for the shadows' sake.
      candle *= mix(0.12, 2.8, candleReaches(vPlace, 0.007, 0.12));
      // Its glow is gathered behind the table, and the corners are left to the dark.
      vec2 aside = (vPlace.xy - vec2(0.1, 1.35)) * vec2(0.62, 0.85);
      candle *= 0.3 + 0.8 * exp(-dot(aside, aside) * 2.1);
    #else
      // The wood takes more of it close to the flame.
      candle *= 1.0 + 1.1 * exp(-dot(vPlace.xz - candleAt.xz, vPlace.xz - candleAt.xz) * 14.0);
    #endif
    vec3 colour = light(candleLit, at, most.x) * candle + light(fireLit, at, most.y) * strengths.y + light(moonLit, at, most.z) * strengths.z;
    #ifdef SHEET
      vec3 drawn = texture2D(sheet, vSheet).rgb;
      // Brighter than it would be, for it is what the scene is about, and the most so by the candle.
      colour *= drawn * drawn * mix(1.1, 2.5, (1.0 - smoothstep(0.12, 0.72, distance(vPlace.xz, candleAt.xz))));
    #endif
    gl_FragColor = vec4(colour, 1.0);
  }`;

async function picture(address: string): Promise<THREE.Texture> {
  const texture = await new THREE.TextureLoader().loadAsync(address);
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  // What is in it is worked out by the shader, not by the browser.
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

export interface Room {
  readonly object: THREE.Group;
  /** The candle's flame's place and the crew's shadows, for whatever else the candle lights. */
  readonly shadow: { readonly crewShadow: { value: THREE.Texture | null }; readonly candleAt: { value: THREE.Vector3 } };
  light(strengths: Strengths): void;
  dispose(): void;
}

/** Fetches the pictures and the shapes. `sheet` is what is drawn on the plan. */
export async function openRoom(sheet: THREE.Texture, tavern: TavernName): Promise<Room> {
  const [info, fileOf] = [INFOS[`./pictures/${tavern}/shapes.json`], (name: string) => FILES[`./pictures/${tavern}/${name}`]];
  const [file, room, front] = await Promise.all([
    fetch(fileOf('shapes.bin')).then((answer) => { if (!answer.ok) throw new Error(`The tavern's shapes cannot be fetched (${answer.status}).`); return answer.arrayBuffer(); }),
    ...(['room', 'front'] as const).map((layer) => Promise.all(LIGHTS.map((light) => picture(fileOf(`${layer}-${light}.webp`))))),
  ]) as [ArrayBuffer, THREE.Texture[], THREE.Texture[]];
  const shapes = readShapes(file, info.parts, info.step);

  // The camera that the pictures were made through.
  const maker = new THREE.PerspectiveCamera(info.field, info.aspect, 0.1, 50);
  maker.position.set(...info.camera as [number, number, number]);
  maker.lookAt(...info.lookAt as [number, number, number]);
  maker.updateMatrixWorld();
  const painted = new THREE.Matrix4().multiplyMatrices(maker.projectionMatrix, maker.matrixWorldInverse);

  const strengths = { value: new THREE.Vector3(1, 1, 1) };
  const shadow = { crewShadow: { value: null as THREE.Texture | null }, candleAt: { value: new THREE.Vector3(...CANDLE) } };
  const material = (layer: 'room' | 'front', pictures: THREE.Texture[], defines: Record<string, string>) => {
    const { at, most } = info.pictures[layer];
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, defines, side: THREE.DoubleSide,
      uniforms: {
        painted: { value: painted }, strengths, ...shadow, sheet: { value: sheet }, box: { value: new THREE.Vector4(...at as [number, number, number, number]) },
        candleLit: { value: pictures[0] }, fireLit: { value: pictures[1] }, moonLit: { value: pictures[2] },
        most: { value: new THREE.Vector3(most.candle, most.fire, most.moon) },
      },
    });
  };
  const materials = [material('room', room, {}), material('front', front, { FRONT: '' }), material('front', front, { FRONT: '', SHEET: '' })];
  const object = new THREE.Group();
  (['room', 'front', 'plan'] as const).forEach((part, i) => {
    const mesh = new THREE.Mesh(shapes[part], materials[i]);
    mesh.name = part;
    object.add(mesh);
  });
  return {
    object, shadow,
    light({ candle, fire, moon }) { strengths.value.set(candle, fire, moon); },
    dispose() {
      for (const one of [...Object.values(shapes), ...materials, ...room, ...front]) one.dispose();
    },
  };
}
