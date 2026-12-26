import * as THREE from 'three';
import { BANNER, pennantHeight } from '../fitting';
import { pictureBox, swatch, tailEdge, type ClothPicture, type Tail } from '../materials/flags';
import { metres } from '../scale';

/** How far a cloth can go, for whoever places it. All in grid units but the angle, which is down from level, in radians. */
export const REACH = {
  /** A limp flag hangs at this angle, and no lower. */
  limp: 1.2,
  /** A banner's rod stands this far off its wall, and in a storm its foot blows out this far. */
  rod: metres(0.14),
  out: metres(0.6),
} as const;

/** The light on a cloth, as `cornerLight` has it: its room's number, lamplight, and its share of the sky's light. In the open, all of that. */
export type ClothLight = readonly [number, number, number, number];
const IN_THE_OPEN: ClothLight = [0, 0, 0, 255];

export interface Flown {
  kind: 'Flag' | 'Pennant';
  /** The foot of its pole. */
  at: THREE.Vector3;
  pole: number;
  /** Its length, and its height at the pole. */
  width: number;
  height: number;
  house: number;
  /** Any number: it sets this cloth's moves apart from the others'. */
  phase: number;
}

export interface Hung {
  /** The middle of the top of its rod, against its wall; or, with no wall, over the middle of the cloth. */
  at: THREE.Vector3;
  /** The way it faces, a level unit vector. */
  facing: THREE.Vector3;
  width: number;
  middles: number;
  house: number;
  tail: Tail;
  phase: number;
  /** It hangs overhead indoors, on cords this long, and shows both its sides. Otherwise it is on an outside wall. */
  cords?: number;
  light?: ClothLight;
}

/** How a corner moves (`cloth.w`): not at all, from a pole, or hung from a rod, plus how much of the wind it gets. */
const [FIXED, FLYING, HANGING] = [0, 1, 2];
const INDOORS = 0.06;

/** Collects cloths with their poles and rods into one shape, so that any number of them is drawn at once. */
export class ClothMaker {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly cloth: number[] = [];
  private readonly light: number[] = [];
  private readonly index: number[] = [];

  private corner(p: THREE.Vector3, n: THREE.Vector3, [u, v]: readonly [number, number], cloth: readonly [number, number, number, number], light: ClothLight): number {
    this.position.push(p.x, p.y, p.z);
    this.normal.push(n.x, n.y, n.z);
    this.uv.push(u, v);
    this.cloth.push(...cloth);
    this.light.push(...light);
    return this.position.length / 3 - 1;
  }

  /** A sheet of cloth, `columns` by `rows`: `cornerAt` makes the corner at shares of the way across and up. */
  private grid(columns: number, rows: number, cornerAt: (across: number, up: number) => number) {
    const at = Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: columns + 1 }, (_, i) => cornerAt(i / columns, j / rows)));
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) this.index.push(at[j][i], at[j][i + 1], at[j + 1][i + 1], at[j][i], at[j + 1][i + 1], at[j + 1][i]);
    }
  }

  /** A straight stick between two places, of so many sides. */
  private stick(from: THREE.Vector3, to: THREE.Vector3, radius: number, of: 'gilding' | 'wood', light: ClothLight, sides = 5) {
    const along = to.clone().sub(from).normalize();
    const one = new THREE.Vector3(Math.abs(along.y) > 0.9 ? 1 : 0, Math.abs(along.y) > 0.9 ? 0 : 1, 0).cross(along).normalize();
    const other = along.clone().cross(one);
    this.grid(sides, 1, (around, up) => {
      const out = one.clone().multiplyScalar(Math.cos(around * 2 * Math.PI)).addScaledVector(other, Math.sin(around * 2 * Math.PI));
      return this.corner((up ? to : from).clone().addScaledVector(out, radius), out, swatch(of), [0, 1, 0, FIXED], light);
    });
  }

  /** A gilded knob. */
  private knob(at: THREE.Vector3, size: number, light: ClothLight) {
    const ways = [[1, 0, 0], [0, 0, -1], [-1, 0, 0], [0, 0, 1]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const ring = ways.map((way) => this.corner(at.clone().addScaledVector(way, size), way, swatch('gilding'), [0, 1, 0, FIXED], light));
    const [top, foot] = [1, -1].map((up) => this.corner(at.clone().add(new THREE.Vector3(0, up * size, 0)), new THREE.Vector3(0, up, 0), swatch('gilding'), [0, 1, 0, FIXED], light));
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % 4];
      this.index.push(a, b, top, b, a, foot);
    });
  }

  /** A flag or a pennant at the top of its pole. The wind says which way it flies. */
  fly({ kind, at, pole, width, height, house, phase }: Flown): this {
    const top = at.y + pole;
    const thick = Math.max(metres(0.03), height * 0.03);
    this.stick(at, new THREE.Vector3(at.x, top + thick, at.z), thick, 'wood', IN_THE_OPEN);
    this.knob(new THREE.Vector3(at.x, top + thick * 3, at.z), thick * 2.4, IN_THE_OPEN);
    const [left, bottom, wide, high] = pictureBox(kind === 'Flag' ? 'flag' : 'pennant', house);
    const up = new THREE.Vector3(0, 1, 0);
    this.grid(kind === 'Flag' ? 14 : 18, kind === 'Flag' ? 4 : 2, (along, share) => {
      const tall = kind === 'Flag' ? height : pennantHeight(height, along);
      const p = new THREE.Vector3(at.x, top - height / 2 + (share - 0.5) * tall, at.z);
      return this.corner(p, up, [left + along * wide, bottom + share * high], [along * width, width, phase, FLYING], IN_THE_OPEN);
    });
    return this;
  }

  /** A banner on its rod: its head, its middles and its tail, each square. */
  hang({ at, facing, width, middles, house, tail, phase, cords, light = IN_THE_OPEN }: Hung): this {
    const right = new THREE.Vector3(0, 1, 0).cross(facing);
    const rod = cords === undefined ? REACH.rod : 0;
    const place = (across: number, down: number) => at.clone().addScaledVector(facing, rod).addScaledVector(right, across).add(new THREE.Vector3(0, -down, 0));
    const [thick, above] = [metres(0.025), BANNER.above];
    const down = above / 2 + (cords ?? 0);
    const ends = [-1, 1].map((way) => way * (width / 2 + metres(0.05)));
    this.stick(place(ends[0], down), place(ends[1], down), thick, 'wood', light);
    for (const end of ends) {
      this.knob(place(end, down), thick * 1.8, light);
      const held = end * 0.8;
      if (cords === undefined) this.stick(place(held, down).addScaledVector(facing, -rod), place(held, down), thick * 0.6, 'gilding', light, 4);
      else this.stick(place(held, down), place(0, 0), thick * 0.3, 'gilding', light, 3);
    }
    const long = (middles + 2) * width;
    const exposed = HANGING + (cords === undefined ? 1 : INDOORS);
    for (let k = 0; k < middles + 2; k++) {
      const picture: ClothPicture = k === 0 ? 'head' : k === middles + 1 ? 'tail' : k % 2 ? 'other middle' : 'middle';
      const [left, bottom, wide, high] = pictureBox(picture, house);
      this.grid(6, 3, (across, share) => {
        // The tail's rows close up towards its cut edge.
        const cut = picture === 'tail' ? (tailEdge(tail, across * 2 - 1) + 1) / 2 : 0;
        const up = cut + share * (1 - cut);
        const below = (k + 1 - up) * width;
        // The rod is in the head's top hem.
        return this.corner(place((across - 0.5) * width, down + below), facing, [left + across * wide, bottom + up * high], [below, long, phase, exposed], light);
      });
    }
    return this;
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3))
      .setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3))
      .setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
      .setAttribute('cloth', new THREE.Float32BufferAttribute(this.cloth, 4))
      .setAttribute('cornerLight', new THREE.Uint8BufferAttribute(this.light, 4, true))
      .setIndex(this.index);
    geometry.computeBoundingSphere();
    // The shape is at rest: the wind can carry a cloth as far as it is long.
    geometry.boundingSphere!.radius += Math.max(0, ...this.cloth.filter((_, i) => i % 4 === 1));
    return geometry;
  }
}

/** The wind that a scene's cloths share. */
export interface Wind {
  readonly uniforms: { windWay: { value: THREE.Vector2 }; windNow: { value: THREE.Vector2 } };
  /** `strength` as `Sky.wind`, and the way it blows as an angle in plan, anticlockwise from x. */
  set(strength: number, way: number): void;
  blow(seconds: number): void;
}

export function createWind(): Wind {
  const uniforms = { windWay: { value: new THREE.Vector2(1, 0) }, windNow: { value: new THREE.Vector2(0.4, 0) } };
  return {
    uniforms,
    set(strength, way) {
      uniforms.windNow.value.x = strength;
      uniforms.windWay.value.set(Math.cos(way), -Math.sin(way));
    },
    blow(seconds) { uniforms.windNow.value.y = seconds; },
  };
}

const BLOWN = `
  attribute vec4 cloth; // how far along it, its whole length, its phase, and how it moves
  uniform vec2 windWay, windNow; // its strength and the time in seconds
  varying float vFlying;
  vec3 flown(vec3 pole, float along, float phase) {
    float t = windNow.y, share = along / cloth.y;
    float gust = windNow.x * (0.85 + 0.15 * sin(t * 0.7 + phase) * sin(t * 0.43 + phase * 2.0));
    float down = mix(1.12, 0.07, smoothstep(0.0, 0.6, gust)) + 0.05 * sin(t * 1.3 + phase);
    // It hangs in a curve, steeper towards its end: these are how far out and down that takes it.
    float from = 0.55 * down, bend = 0.75 * down / cloth.y;
    float out1 = (sin(from + bend * along) - sin(from)) / bend;
    float fall = (cos(from) - cos(from + bend * along)) / bend;
    float turn = 0.16 * sin(t * 0.5 + phase * 3.0);
    vec2 way = vec2(windWay.x * cos(turn) - windWay.y * sin(turn), windWay.x * sin(turn) + windWay.y * cos(turn));
    float wave = 6.2832 * share * 1.6 - t * (1.2 + 9.0 * windNow.x) + phase;
    float height = pole.y * 1.4;
    float deep = cloth.y * mix(0.035, 0.07, gust) * smoothstep(0.0, 0.5, share);
    float aside = deep * (sin(wave + height) + 0.4 * sin(wave * 1.9 - height + phase));
    vec2 level = way * out1 + vec2(-way.y, way.x) * aside;
    return pole + vec3(level.x, deep * 0.35 * sin(wave * 0.8) - fall, level.y);
  }
  vec3 hung(vec3 rest, vec3 facing, float below, float phase, float exposed) {
    float t = windNow.y, share = below / cloth.y, blow = windNow.x * exposed;
    vec3 right = vec3(facing.z, 0.0, -facing.x);
    float across = dot(rest, right);
    // Soft folds, and a swell that runs down it. It only ever goes out from the wall.
    float folds = ${(REACH.out * 0.06).toFixed(4)} * share * (1.0 + sin(across * 11.0 + phase));
    float swell = 0.5 + 0.3 * sin(t * (0.6 + 4.0 * blow) - below * 1.8 + phase) + 0.2 * sin(t * (0.9 + 6.5 * blow) - below * 3.1 + across * 2.0);
    float off = folds + ${(REACH.out * 0.75).toFixed(4)} * mix(0.02, 1.0, blow) * pow(share, 1.3) * swell;
    return rest + facing * off + right * 0.04 * blow * share * sin(t * 1.7 + phase);
  }`;

/** Moves a material's cloths in the wind, by its vertices, on top of whatever else has been done to it. The sun shows through a flag. */
export function blowInWind<T extends THREE.Material>(material: T, { uniforms }: Wind): T {
  const [before, key] = [material.onBeforeCompile.bind(material), material.customProgramCacheKey.bind(material)];
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${BLOWN}`)
      .replace('#include <beginnormal_vertex>', `
        vec3 blown = position, objectNormal = normal;
        const float STEP = 0.02;
        vFlying = 0.0;
        if (cloth.w > 1.5) {
          vec3 right = vec3(normal.z, 0.0, -normal.x);
          blown = hung(position, normal, cloth.x, cloth.z, cloth.w - 2.0);
          vec3 lower = hung(position - vec3(0.0, STEP, 0.0), normal, cloth.x + STEP, cloth.z, cloth.w - 2.0);
          vec3 beside = hung(position + right * STEP, normal, cloth.x, cloth.z, cloth.w - 2.0);
          objectNormal = normalize(cross(beside - blown, blown - lower));
        } else if (cloth.w > 0.5) {
          vFlying = 1.0;
          blown = flown(position, cloth.x, cloth.z);
          vec3 further = flown(position, cloth.x + STEP, cloth.z);
          vec3 higher = flown(position + vec3(0.0, STEP, 0.0), cloth.x, cloth.z);
          objectNormal = normalize(cross(further - blown, higher - blown));
        }`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = blown;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFlying;')
      .replace('#include <lights_fragment_end>', `
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.directDiffuse += vFlying * 0.45 * max(-dot(normal, directionalLights[0].direction), 0.0) * directionalLights[0].color * BRDF_Lambert(diffuseColor.rgb);
        #endif
        #include <lights_fragment_end>`);
  };
  material.customProgramCacheKey = () => `${key()} in the wind`;
  return material;
}
