// Draws the grass round the castle: the painted turf on the ground, in the colours of the season, and blades that stand up
// from it close to the player, all of them one shape drawn once.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { lessRepeated, LOOK_UP_TONES, varietyOf } from '../materials/variedMaterial';
import type { Wind } from '../props/cloths';
import { GRASSES, GRASS_HEIGHTS } from '../render/grassColours';
import type { Season } from '../sky/settings';
import { GROUNDS_MAP } from './grounds';
import { createMeadow, tuftsOf, TUFT_NUMBERS, type Ground, type SeasonChange } from './grass';
import type { DressedCastle } from './dressCastle';
import { PITS_MAP } from './pits';

/** What a season adds to the land's own colours, for each kind of grass. */
export function seasonChange(season: Season): SeasonChange {
  return GRASSES[season].flatMap((hex, kind) => {
    const [now, summer] = [new THREE.Color(hex), new THREE.Color(GRASSES.summer[kind])];
    return [now.r - summer.r, now.g - summer.g, now.b - summer.b];
  });
}

export interface GrassLook {
  /** How far from the eye the last blades are. */
  reach: number;
  /** How far apart tufts are, on average. A whole number of them fit in 1. */
  apart: number;
  /** How well the turf keeps its detail where it is seen at a low angle: Three.js's anisotropy. It is slow. */
  sharpness: number;
}
export const GRASS: GrassLook = { reach: 5, apart: 1 / 8, sharpness: 2 };
/** For a phone's chip. */
export const GRASS_ON_PHONE: GrassLook = { reach: 4, apart: 1 / 7, sharpness: 1 };

/** Nothing is laid out on the ground. */
const NO_GROUNDS = new THREE.DataTexture(new Uint8Array(4), 1, 1);
NO_GROUNDS.needsUpdate = true;
const NO_PITS = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RedFormat);
NO_PITS.needsUpdate = true;
/** One pass of the scythe is this wide: 1.1 m. */
const STRIPE = 0.55;
const [GRAVEL, EDGING, BED] = [0xb9ad97, 0xd6d1c4, 0x5b4a38];
const glsl = (hex: number) => `vec3(${new THREE.Color(hex).toArray().map((value) => value.toFixed(4)).join(', ')})`;

function mapTexture(pixels: Uint8Array<ArrayBuffer>): THREE.DataTexture {
  const texture = new THREE.DataTexture(pixels, GROUNDS_MAP.size, GROUNDS_MAP.size);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export interface Turf {
  setSeason(season: Season): void;
  /** Lays the lawns, paths and beds of a castle's grounds on it, or takes them away. `toMap` takes x and z on the land to the map, from 0 to 1. */
  setGrounds(grounds: { map: Uint8Array<ArrayBuffer>; toMap: THREE.Matrix3 } | null): void;
  /** Draws no ground in the holes where a castle goes down through it (`pits.ts`). */
  setPits(pits: { map: Uint8Array<ArrayBuffer>; toMap: THREE.Matrix3 } | null): void;
}

/** The average light of a picture. */
function meanOf({ image }: THREE.Texture): THREE.Vector3 {
  const { data } = image as { data: Uint8Array };
  const [mean, one] = [new THREE.Vector3(), new THREE.Color()];
  for (let i = 0; i < data.length; i += 4) {
    one.setRGB(data[i] / 255, data[i + 1] / 255, data[i + 2] / 255, THREE.SRGBColorSpace);
    mean.x += one.r;
    mean.y += one.g;
    mean.z += one.b;
  }
  return mean.divideScalar(data.length / 4);
}

/** Lays turf on the land's material wherever its `grasses` say there is grass. */
export function layTurf(ground: THREE.MeshLambertMaterial, library: MaterialLibrary, { sharpness }: GrassLook): Turf {
  const turf = library.get('Meadow grass');
  const uniforms = { turfMean: { value: meanOf(turf.map!) }, dryChange: { value: new THREE.Vector3() }, plainChange: { value: new THREE.Vector3() }, lushChange: { value: new THREE.Vector3() },
    groundsMap: { value: NO_GROUNDS }, toGrounds: { value: new THREE.Matrix3() }, pitsMap: { value: NO_PITS }, toPits: { value: new THREE.Matrix3() }, lawnColour: { value: new THREE.Color() } };
  ground.map = turf.map!.clone();
  ground.map.anisotropy = sharpness;
  ground.defines = { GROUND_BARE: '(1.0 - vGrasses.x - vGrasses.y - vGrasses.z)' };
  lessRepeated(ground, varietyOf(turf), false);
  const [before, key] = [ground.onBeforeCompile, ground.customProgramCacheKey()];
  ground.onBeforeCompile = (shader, renderer) => {
    before.call(ground, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 grasses;\nuniform mat3 toGrounds, toPits;\nvarying vec3 vGrasses;\nvarying vec2 vGrounds, vPits;')
      // The land is laid with it from above.
      .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = position.xz / ${library.span('Meadow grass').toFixed(4)};\nvGrasses = grasses;\nvGrounds = (toGrounds * vec3(position.xz, 1.0)).xy;\nvPits = (toPits * vec3(position.xz, 1.0)).xy;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', '#include <map_pars_fragment>\nuniform vec3 turfMean, dryChange, plainChange, lushChange, lawnColour;\nuniform sampler2D groundsMap, pitsMap;\nvarying vec3 vGrasses;\nvarying vec2 vGrounds, vPits;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (texture2D(pitsMap, vPits).r > 0.5) discard;')
      // The colour of the ground itself is multiplied in after this.
      .replace('#include <color_fragment>', `
        vec3 inSeason = vColor.rgb + dryChange * vGrasses.x + plainChange * vGrasses.y + lushChange * vGrasses.z;
        vec3 blades = vec3(1.0);
        // Far off, turf is all one colour, and looking it up is slow: it fades out where a pixel covers a whole tuft.
        float turfShare = (vGrasses.x + vGrasses.y + vGrasses.z) * (1.0 - smoothstep(0.02, 0.045, min(length(dFdx(vMapUv)), length(dFdy(vMapUv)))));
        if (turfShare > 0.01) {
          ${LOOK_UP_TONES}
          blades = mix(blades, sampledDiffuseColor.rgb / turfMean, turfShare);
        }
        vec3 shown = blades * inSeason;
        // How far inside a path, a lawn and a bed this is, below 0 outside, softened over one pixel. The map knows no further than 2.
        vec4 laid = texture2D(groundsMap, vGrounds);
        vec3 within = (laid.grb * 2.0 - 1.0) * ${GROUNDS_MAP.furthest.toFixed(1)};
        float pixel = min(max(0.012, 0.5 * ${GROUNDS_MAP.across.toFixed(1)} * (fwidth(vGrounds.x) + fwidth(vGrounds.y))), 1.0);
        vec3 kept = smoothstep(-pixel, pixel, within);
        // The lawn round them all ends where half the land about is mown.
        float mown = smoothstep(0.46, 0.54, laid.a);
        if (kept.x + mown > 0.0) {
          float stripe = smoothstep(-0.35, 0.35, sin(vGrounds.x * ${((GROUNDS_MAP.across * Math.PI) / STRIPE).toFixed(3)}));
          vec3 lawn = lawnColour * mix(1.0, 0.9 + 0.2 * stripe, 1.0 - smoothstep(0.15, 0.5, pixel)) * mix(vec3(1.0), blades, 0.4);
          shown = mix(shown, lawn, mown);
          if (kept.x > 0.0) {
            // Grains are too small to see from further off.
            float close = 1.0 - smoothstep(0.03, 0.12, pixel);
            vec3 gravel = ${glsl(GRAVEL)};
            vec3 earth = ${glsl(BED)};
            if (close > 0.0) {
              gravel *= 1.0 + close * (0.34 * grain(vPlace * 17.0) + 0.22 * grain(vPlace * 41.0) - 0.28);
              earth *= 1.0 + close * (0.5 * grain(vPlace * 9.0) - 0.25);
            }
            // A row of stones along its edge.
            gravel = mix(gravel, ${glsl(EDGING)}, 0.75 * (1.0 - smoothstep(0.045, 0.045 + pixel, abs(within.y + 0.045))));
            shown = mix(shown, mix(mix(gravel, lawn, kept.y), earth, kept.z), kept.x);
          }
        }
        diffuseColor.rgb = shown / max(vColor.rgb, vec3(0.001));
        #include <color_fragment>`);
  };
  ground.customProgramCacheKey = () => `${key} turf`;
  const colour = new THREE.Color();
  return {
    setGrounds(grounds) {
      if (uniforms.groundsMap.value !== NO_GROUNDS) uniforms.groundsMap.value.dispose();
      uniforms.groundsMap.value = grounds ? mapTexture(grounds.map) : NO_GROUNDS;
      if (grounds) uniforms.toGrounds.value.copy(grounds.toMap);
    },
    setPits(pits) {
      if (uniforms.pitsMap.value !== NO_PITS) uniforms.pitsMap.value.dispose();
      uniforms.pitsMap.value = NO_PITS;
      if (!pits) return;
      const texture = new THREE.DataTexture(pits.map, PITS_MAP.points, PITS_MAP.points, THREE.RedFormat);
      texture.needsUpdate = true;
      uniforms.pitsMap.value = texture;
      uniforms.toPits.value.copy(pits.toMap);
    },
    setSeason(season) {
      const change = seasonChange(season);
      [uniforms.dryChange, uniforms.plainChange, uniforms.lushChange].forEach(({ value }, kind) => value.fromArray(change, kind * 3));
      // Watered and cut: greener than the meadow round it.
      uniforms.lawnColour.value.set(GRASSES[season][1]).lerp(colour.set(GRASSES[season][2]), 0.55).multiplyScalar(1.12);
    },
  };
}

const BLADE = { height: 0.13, width: 0.013 };
const BLADES_IN_TUFT = 4;
/** Within this share of the reach every tuft stands. */
const WHOLE_WITHIN = 0.45;

/** A few blades that lean apart, their feet at 0: three triangles each. `y` runs from 0 at the foot to 1. */
function tuftShape(): THREE.InstancedBufferGeometry {
  const [positions, index]: [number[], number[]] = [[], []];
  for (let k = 0; k < BLADES_IN_TUFT; k++) {
    const turn = k * 2.4;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const [away, lean, high] = [0.025 + 0.012 * (k % 3), 0.035 + 0.02 * ((k * 2) % 3), 1 - 0.13 * (k % 3)];
    const first = positions.length / 3;
    for (const [side, up] of [[-1, 0], [1, 0], [-0.75, 0.55], [0.75, 0.55], [0, 1]]) {
      const out = away + lean * up * up;
      const wide = side * BLADE.width;
      positions.push(cos * out - sin * wide, up * high, sin * out + cos * wide);
    }
    index.push(first, first + 1, first + 3, first, first + 3, first + 2, first + 2, first + 3, first + 4);
  }
  // They all face up, to take the light just as the ground does.
  const normals = positions.map((_, i) => (i % 3 === 1 ? 1 : 0));
  return new THREE.InstancedBufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    .setIndex(index) as THREE.InstancedBufferGeometry;
}

/** The blades' own material: lit as the ground they stand on, darker at the foot and lighter at the tip. */
export function createBladeMaterial(wind: Wind, { reach }: GrassLook): { material: THREE.Material; setSeason(season: Season): void } {
  const uniforms = { ...wind.uniforms, bladeHeight: { value: BLADE.height } };
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 tuft; // its foot, and a number of its own
        attribute vec3 tuftColour;
        uniform vec2 windWay, windNow;
        uniform float bladeHeight;
        varying vec3 vBlade;`)
      .replace('#include <begin_vertex>', `
        // Further off there are fewer, and they sink into the ground, so that none is seen to come or go.
        float near = 1.0 - smoothstep(${WHOLE_WITHIN}, 1.0, distance(tuft.xyz, cameraPosition) / ${reach.toFixed(2)});
        float grown = smoothstep(0.0, 0.25, near - 0.75 * tuft.w) * (0.65 + 0.6 * fract(tuft.w * 31.0));
        float turn = tuft.w * 6.2832;
        vec2 out2 = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xz * min(1.0, grown * 2.0);
        float height = position.y * bladeHeight * grown;
        // Gusts cross the meadow with the wind, and each tuft shivers a little by itself.
        float t = windNow.y, along = dot(tuft.xz, windWay);
        float gust = 0.55 + 0.45 * sin(along * 0.9 - t * (0.8 + 2.2 * windNow.x) + 0.7 * sin(tuft.x * 0.6 + tuft.z * 0.4));
        float bend = windNow.x * (0.9 * gust + 0.18 * sin(t * (3.0 + 4.0 * windNow.x) + turn * 3.0)) * position.y * position.y;
        vec3 transformed = tuft.xyz + vec3(out2.x, height * (1.0 - 0.3 * bend * bend), out2.y) + vec3(windWay.x, 0.0, windWay.y) * bend * height;
        vBlade = tuftColour * mix(0.72, 1.22, position.y) * (0.9 + 0.2 * fract(tuft.w * 53.0));`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBlade;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vBlade;')
      // On both sides.
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  material.customProgramCacheKey = () => `blades of grass ${reach}`;
  return { material, setSeason: (season) => { uniforms.bladeHeight.value = BLADE.height * GRASS_HEIGHTS[season]; } };
}

export interface TuftsView {
  readonly object: THREE.Mesh;
  /** Grows them round an eye in the plan's drawing coordinates. */
  showFor(eye: { x: number; y: number; z: number }): void;
  dispose(): void;
}

export function createTuftsView(land: Ground, { storeys, standing, garden }: Pick<DressedCastle, 'storeys' | 'standing' | 'garden'>, toPlan: THREE.Matrix4, season: Season, material: THREE.Material, { reach, apart }: GrassLook, isKept?: (x: number, y: number) => boolean): TuftsView {
  const map = toPlan.clone().invert();
  const place = new THREE.Vector3();
  const meadow = createMeadow(land, storeys, garden.covered, (x, y) => {
    place.set(x, 0, -y).applyMatrix4(map);
    return [place.x, -place.z];
  }, map.elements[13], seasonChange(season), standing, isKept);
  const geometry = tuftShape();
  // Squares that any place in the player's own can see to.
  const squares: [column: number, row: number, highest: number][] = [];
  const far = Math.ceil(reach);
  for (let row = -far; row <= far; row++) {
    for (let column = -far; column <= far; column++) {
      const nearest = Math.hypot(Math.max(0, Math.abs(column) - 1), Math.max(0, Math.abs(row) - 1));
      // The shader has the same sum: tufts with higher numbers have sunk into the ground at that distance.
      const share = Math.min(1, Math.max(0, (nearest / reach - WHOLE_WITHIN) / (1 - WHOLE_WITHIN)));
      if (share < 1) squares.push([column, row, (1 - share * share * (3 - 2 * share)) / 0.75]);
    }
  }
  const most = squares.length * Math.round(1 / apart) ** 2;
  const buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(most * TUFT_NUMBERS), TUFT_NUMBERS).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer;
  geometry.setAttribute('tuft', new THREE.InterleavedBufferAttribute(buffer, 4, 0)).setAttribute('tuftColour', new THREE.InterleavedBufferAttribute(buffer, 3, 4));
  geometry.instanceCount = 0;
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), reach + 0.5);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'Blades of grass';
  mesh.receiveShadow = true;
  let grown = new Map<string, Float32Array>();
  let stood = '';

  return {
    object: mesh,
    showFor({ x, y, z }) {
      geometry.boundingSphere!.center.set(x, y, z);
      const [column, row] = [Math.floor(x), Math.floor(-z)];
      if (`${column} ${row}` !== stood) {
        stood = `${column} ${row}`;
        const kept = new Map<string, Float32Array>();
        let count = 0;
        for (const [dx, dy, highest] of squares) {
          const key = `${column + dx} ${row + dy}`;
          const tufts = grown.get(key) ?? tuftsOf(meadow, column + dx, row + dy, apart);
          kept.set(key, tufts);
          for (let i = 0; i < tufts.length && tufts[i + 3] < highest; i += TUFT_NUMBERS) {
            for (let k = 0; k < TUFT_NUMBERS; k++) buffer.array[count * TUFT_NUMBERS + k] = tufts[i + k];
            count++;
          }
        }
        grown = kept;
        geometry.instanceCount = count;
        buffer.clearUpdateRanges();
        buffer.addUpdateRange(0, count * TUFT_NUMBERS);
        buffer.needsUpdate = true;
      }
      // From high up, as on a wall-walk, none is near enough to be seen.
      let near = false;
      for (let i = 0; !near && i < geometry.instanceCount * TUFT_NUMBERS; i += TUFT_NUMBERS * 5) {
        near = Math.hypot(buffer.array[i] - x, buffer.array[i + 1] - y, buffer.array[i + 2] - z) < reach;
      }
      mesh.visible = near;
    },
    dispose() { geometry.dispose(); },
  };
}
