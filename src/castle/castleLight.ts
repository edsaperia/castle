// How the castle's stone is lit, as numbers that all its materials share, and the shader that uses them.
//
// - The sky's soft light, by the share that gets to each corner (`daylight.ts`).
// - The sun or moon itself, through the scene's one shadow map. Indoors it has come through a window, and takes the
//   colours of the glass from a second small map, drawn once from where the sun is.
// - Lamps, worked out for each pixel from the few in its own room. They are looked up in a small picture by the room's
//   number, so that the number of lamps in the castle costs nothing, and no lamp shines through a wall.
// - The player's own light (`carriedLight.ts`), where there is little other.
import type { CornerLight } from './copies';
import * as THREE from 'three';
import { eyesUsedTo } from '../lighting/shaft';
import type { View } from '../player/walk';
import type { CastleRecipe } from '../recipe/recipe';
import type { Sky } from '../sky/sky';
import { ADD_CARRIED_LIGHT, CARRIED_LIGHT, CARRIED_UNIFORMS, carriedBy, carriedFlicker, USUAL_LIGHT, type CarriedUniforms, type HeldLight } from './carriedLight';
import type { RoomLamp } from './daylight';
import type { Snuffed } from './snuffed';
import { ON_STONE, SNOW_PARS, snowOn, snowUnder, type SnowUniforms } from './snow';
import { MOST_LAMPS, MOST_LAMPS_OUTSIDE } from './lamps';

/** Candlelight, as the props' own lamps have it. */
const FLAME_LIGHT = new THREE.Color(0xffae6a);
/** The props' lamps are given for Three.js; this much brighter reads well on white stone. */
const LAMP_GAIN = 1.35;
/** The glass pictures are painted to look right shining; the light through them has to outshine the candles. */
const LET_THROUGH = 1.7;
/** Fog indoors is this much of the fog outside. */
const INDOOR_FOG = 0.12;
/** How much brighter a wall that faces the bright side of the sky is than one side on to it, under a clear sky and under cloud. */
const FROM_BRIGHT_SIDE = { clear: 0.16, cloud: 0.36 };
/** The palest stone reflects this much. Under cloud, a wall of it is no brighter than this share of the sky behind it. */
const PALEST_STONE = 0.8;
const UNDER_THE_SKY = 0.72;

const brightnessOf = (hex: number) => {
  const { r, g, b } = new THREE.Color(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** How much of the sky's soft light the stone outside is given, so that it stands in its land and does not shine out of it. */
function stoneUnder({ ambient, gradient, sun }: Sky): number {
  const wall = (PALEST_STONE * ambient.strength * (brightnessOf(ambient.sky) + brightnessOf(ambient.ground))) / 2 / Math.PI;
  const share = Math.min(1, (brightnessOf(gradient.middle) * UNDER_THE_SKY) / wall);
  // Only as far as the sky is covered.
  return 1 - (1 - share) * (1 - sun.visibility);
}

/** The carved stone's chisel marks are kept faint: a candle close by throws them into relief like the grain of wood. */
export const CARVED_STONE_RELIEF = 0.25;

/** A lamp's light goes in so long as it is put out; and what is left of it. */
const [GOES_OUT, OUT] = [0.3, 1e-6];

export interface CastleLight {
  readonly uniforms: Record<string, { value: unknown }> & CarriedUniforms & SnowUniforms;
  /** `household`: where those whose castle it is are: with them asleep by day it is then light indoors, and in winter the snow is (docs/ASLEEP.md). */
  setSky(sky: Sky, household?: Household): void;
  /** The candlelit halls have as many lamps as the open has. */
  setLamps(lamps: readonly RoomLamp[], roomNumbers: ReadonlyMap<string, number>, snuffed?: Snuffed, candlelit?: ReadonlySet<string | null>): void;
  setSunThroughGlass(map: THREE.Texture | null): void;
  /** Makes the lamps flicker, the player's own too: the time in seconds. */
  flicker(seconds: number): void;
  /** Which light the player carries. */
  hold(light: HeldLight): void;
  /** Puts the player's own light where they hold it, for a camera that is in its place already. */
  carry(view: View, camera: THREE.Camera): void;
}

/** Each lamp takes two pixels of its room's row: where it is and how strong, then its reach and its own flicker. */
export function lampPixels(lamps: readonly RoomLamp[], roomNumbers: ReadonlyMap<string, number>, candlelit: ReadonlySet<string | null> = new Set()): { width: number; height: number; data: Float32Array<ArrayBuffer>; /** Where each lamp that lights a room has its strength in there. */ at: Map<RoomLamp, number> } {
  const [width, height] = [MOST_LAMPS_OUTSIDE * 2, roomNumbers.size + 1];
  const data = new Float32Array(width * height * 4);
  const counts = new Uint8Array(height);
  const places = new Map<RoomLamp, number>();
  lamps.forEach((lamp, i) => {
    const { room, light: [x, y, z], strength, reach } = lamp;
    const row = room === null ? 0 : roomNumbers.get(room);
    if (row === undefined || counts[row] >= (row === 0 || candlelit.has(room!) ? MOST_LAMPS_OUTSIDE : MOST_LAMPS)) return;
    const at = (row * width + counts[row]++ * 2) * 4;
    data.set([x, z, -y, strength, reach, (i * 0.618034) % 1, 0, 0], at);
    if (room !== null) places.set(lamp, at + 3);
  });
  return { width, height, data, at: places };
}

const BLANK = (() => {
  const texture = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  texture.needsUpdate = true;
  return texture;
})();

export function createCastleLight(): CastleLight {
  const uniforms = {
    lamps: { value: new THREE.DataTexture(new Float32Array(MOST_LAMPS_OUTSIDE * 8), MOST_LAMPS_OUTSIDE * 2, 1, THREE.RGBAFormat, THREE.FloatType) },
    lampColour: { value: FLAME_LIGHT.clone().multiplyScalar(LAMP_GAIN) },
    sunThroughGlass: { value: BLANK as THREE.Texture },
    throughGlass: { value: 1 },
    skyIndoors: { value: 1 },
    stoneOutdoors: { value: 1 },
    /** The level way to the bright side of the sky, as long as that counts for. In the drawing's coordinates. */
    brightWay: { value: new THREE.Vector3() },
    seconds: { value: 0 },
    snowLies: { value: 0 },
    snowRock: { value: 1e4 },
    carriedAt: { value: new THREE.Vector3() },
    carriedAhead: { value: new THREE.Vector3(0, 0, -1) },
    carriedColour: { value: new THREE.Color() },
    carriedNear: { value: USUAL_LIGHT.near },
  };
  uniforms.lamps.value.needsUpdate = true;
  let { strength } = USUAL_LIGHT;
  /** What burns in the rooms, for its light to go as it is put out. */
  let burning: { lamps: ReadonlyMap<RoomLamp, number>; data: Float32Array; snuffed: Snuffed; version: number; at: number } | undefined;
  /** Lets each lamp's light go, or come, as its candles have. */
  function fade(seconds: number) {
    if (!burning) return;
    const { lamps, data, snuffed, at } = burning;
    burning.at = seconds;
    if (burning.version === snuffed.version) return;
    const step = Math.min(0.1, Math.max(0, seconds - at)) / GOES_OUT;
    let isOver = true;
    for (const [{ room, light: [x, y], strength }, i] of lamps) {
      // Never quite nothing, which would be the end of the room's list.
      const goal = Math.max(OUT, strength * snuffed.shareOf(room, x, y));
      if (data[i] === goal) continue;
      data[i] = goal > data[i] ? Math.min(goal, data[i] + strength * step) : Math.max(goal, data[i] - strength * step);
      if (Math.abs(data[i] - goal) < 1e-4) data[i] = goal; else isOver = false;
    }
    if (isOver) burning.version = snuffed.version;
    uniforms.lamps.value.needsUpdate = true;
  }
  return {
    uniforms,
    setSky(sky, household: Household = 'any') {
      uniforms.throughGlass.value = LET_THROUGH * eyesUsedTo(sky);
      uniforms.skyIndoors.value = eyesUsedTo(sky) * dayIndoors(sky, household);
      uniforms.stoneOutdoors.value = stoneUnder(sky);
      uniforms.snowLies.value = snowUnder(sky);
      const { x, y } = sky.direct.direction;
      const { clear, cloud } = FROM_BRIGHT_SIDE;
      uniforms.brightWay.value.set(x, 0, -y).setLength(cloud + (clear - cloud) * sky.sun.visibility);
    },
    setLamps(lamps, roomNumbers, snuffed, candlelit) {
      const { width, height, data, at } = lampPixels(lamps, roomNumbers, candlelit);
      burning = snuffed && { lamps: at, data, snuffed, version: -1, at: 0 };
      uniforms.lamps.value.dispose();
      const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
      texture.needsUpdate = true;
      uniforms.lamps.value = texture;
    },
    setSunThroughGlass(map) { uniforms.sunThroughGlass.value = map ?? BLANK; },
    flicker(seconds) {
      fade(seconds);
      uniforms.seconds.value = seconds % 1000;
      uniforms.carriedColour.value.copy(FLAME_LIGHT).multiplyScalar(LAMP_GAIN * strength * carriedFlicker(seconds % 1000));
    },
    hold(light) {
      strength = light.strength;
      uniforms.carriedNear.value = light.near;
    },
    carry(view, { matrixWorldInverse }) {
      const { at, ahead } = carriedBy(view);
      uniforms.carriedAt.value.copy(at).applyMatrix4(matrixWorldInverse);
      uniforms.carriedAhead.value.copy(ahead).transformDirection(matrixWorldInverse);
    },
  };
}

const PARS = `
  uniform highp sampler2D lamps;
  uniform sampler2D sunThroughGlass;
  uniform vec3 lampColour;
  uniform float throughGlass, skyIndoors, stoneOutdoors, seconds;
  uniform vec3 brightWay;
  ${CARRIED_UNIFORMS}
  ${CARRIED_LIGHT}
  varying vec3 vPlace;
  /** The light that a room's lamps throw on a face there, before its own colour. Both are in the scene's coordinates. */
  vec3 lampsOn(int room, vec3 place, vec3 facing) {
    float sum = 0.0;
    for (int i = 0; i < ${MOST_LAMPS_OUTSIDE}; i++) {
      vec4 lamp = texelFetch(lamps, ivec2(i * 2, room), 0);
      if (lamp.w <= 0.0) break;
      vec2 more = texelFetch(lamps, ivec2(i * 2 + 1, room), 0).xy;
      vec3 way = lamp.xyz - place;
      float square = dot(way, way);
      float near = clamp(1.0 - pow(square / (more.x * more.x), 2.0), 0.0, 1.0);
      float t = seconds + more.y * 100.0;
      float flicker = 0.93 + 0.035 * sin(t * 7.3) + 0.025 * sin(t * 12.7) + 0.02 * sin(t * 23.9);
      sum += lamp.w * flicker * near * near * (0.85 * max(dot(facing, way) * inversesqrt(square), 0.0) + 0.15) / (square + 0.3);
    }
    return lampColour * sum;
  }`;

/** What the stone does once Three.js has added up its own lights. `room`, `spill` and `sky` are this corner's numbers. */
const lightCorner = (room: string, spill: string, sky: string) => `
  {
    int ownRoom = ${room};
    float skyShare = ${sky};
    float indoors = ownRoom > 0 ? 1.0 : 0.0;
    vec3 facing = inverseTransformDirection(normal, viewMatrix);
    #if NUM_HEMI_LIGHTS > 0
      // Indoors the sky's light has come off walls all round, so the ground's colour does not fill the vaults, and white
      // stone takes most of the blue out of it.
      vec3 roomLight = mix(hemisphereLights[0].groundColor, hemisphereLights[0].skyColor, 0.72 + 0.16 * dot(normal, hemisphereLights[0].direction));
      roomLight = 1.25 * skyIndoors * mix(roomLight, vec3((roomLight.r + roomLight.g + roomLight.b) / 3.0), 0.45);
      reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, roomLight * BRDF_Lambert(diffuseColor.rgb), indoors);
    #endif
    reflectedLight.indirectDiffuse *= skyShare * mix(stoneOutdoors * (1.0 + dot(facing, brightWay)), 1.0, indoors);
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
      if (ownRoom > 0) {
        vec4 fromSun = vDirectionalShadowCoord[0];
        vec3 glass = texture2D(sunThroughGlass, fromSun.xy / fromSun.w).rgb;
        // The map is coarse, and mixes neighbouring panes to a grey: this brings their colours back.
        glass = max(mix(vec3(dot(glass, vec3(0.3, 0.6, 0.1))), glass, 2.2), 0.0);
        reflectedLight.directDiffuse *= throughGlass * glass;
      }
    #endif
    vec3 lamplight = lampsOn(ownRoom, vPlace, facing) + lampColour * ${spill};
    reflectedLight.indirectDiffuse += lamplight * BRDF_Lambert(diffuseColor.rgb);
    ${ADD_CARRIED_LIGHT}
  }`;

const FOG = `
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor * FOG_SHARE);
  #endif`;

/** Lights a material by each corner's own numbers, as `MeshData.light` has them. Snow lies on it in the open, if it is not water. */
export function lightByCorner<T extends THREE.Material>(material: T, { uniforms }: CastleLight, isSnowedOn = true): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 cornerLight;\nvarying vec4 vCornerLight;\nvarying vec3 vPlace;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vCornerLight = cornerLight;
        #ifdef USE_INSTANCING
          vPlace = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
        #else
          vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vCornerLight;')
      .replace('#include <lights_pars_begin>', `#include <lights_pars_begin>\n${PARS}${isSnowedOn ? SNOW_PARS : ''}`)
      .replace('#include <lights_lambert_fragment>', `${isSnowedOn ? snowOn(ON_STONE) : ''}\n#include <lights_lambert_fragment>`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${lightCorner('int(vCornerLight.r * 255.0 + 0.5) + 256 * int(vCornerLight.g * 255.0 + 0.5)', 'vCornerLight.b', 'vCornerLight.a')}`)
      .replace('#include <fog_fragment>', FOG.replace('FOG_SHARE', `(vCornerLight.r + vCornerLight.g > 0.0 ? ${INDOOR_FOG} : 1.0)`));
  };
  material.customProgramCacheKey = () => `light by corner${isSnowedOn ? '' : ', with no snow'}`;
  return material;
}

/** Lights a material as all of what it is on would be at one place, instanced or not: `corner` is the light there, as `cornerLight` has it. */
export function lightAsAt<T extends THREE.Material>(material: T, { uniforms }: CastleLight, corner: CornerLight): T {
  const [room, spill, sky] = [Math.round(corner[0] * 255) + 256 * Math.round(corner[1] * 255), corner[2], corner[3]];
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { ownRoomNumber: { value: room }, ownSpill: { value: spill }, ownSkyShare: { value: sky } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vPlace = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
        #else
          vPlace = (modelMatrix * vec4(position, 1.0)).xyz;
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform int ownRoomNumber;\nuniform float ownSpill, ownSkyShare;')
      .replace('#include <lights_pars_begin>', `#include <lights_pars_begin>\n${PARS}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${lightCorner('ownRoomNumber', 'ownSpill', 'ownSkyShare')}`)
      .replace('#include <fog_fragment>', FOG.replace('FOG_SHARE', String(INDOOR_FOG)));
  };
  material.customProgramCacheKey = () => 'light as at';
  return material;
}

/** Lights a prop as a thing in one room, which gets one share of the sky's light all over. */
export function lightInRoom(prop: THREE.Object3D, { uniforms }: CastleLight, room: number, skyShare: number): void {
  const made = new Map<THREE.Material, THREE.Material>();
  prop.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !(object.material instanceof THREE.MeshStandardMaterial)) return;
    if (!made.has(object.material)) {
      const material = object.material.clone();
      if (material.name === 'Carved stone') material.normalScale.setScalar(CARVED_STONE_RELIEF);
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms, { ownRoomNumber: { value: room }, ownSkyShare: { value: skyShare } });
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = (modelMatrix * vec4(position, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform int ownRoomNumber;\nuniform float ownSkyShare;')
          .replace('#include <lights_pars_begin>', `#include <lights_pars_begin>\n${PARS}`)
          .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.indirectSpecular *= ownSkyShare;\n${lightCorner('ownRoomNumber', '0.0', 'ownSkyShare')}`)
          .replace('#include <fog_fragment>', FOG.replace('FOG_SHARE', String(INDOOR_FOG)));
      };
      material.customProgramCacheKey = () => 'light in room';
      made.set(object.material, material);
    }
    object.material = made.get(object.material)!;
  });
}

/**
 * How much more of the day comes in by the windows of a castle whose house sleeps by day (Ed's choice X218, #429): so that
 * from a doorway one knows at once that a room with its curtains drawn is dark, and the rest is day. All other castles are
 * dim by day as by night.
 */
export const DAY_INDOORS = 2.6;
/** And of a house shut up for the winter, whose lamps are out: the snow outside throws the evening in at the windows. */
export const SNOW_INDOORS = 2;
type Household = CastleRecipe['household'];
const dayIndoors = (sky: Pick<Sky, 'direct' | 'hasSnow'>, household: Household): number => (['asleep by day', 'out hunting'].includes(household) && sky.direct.source === 'sun' ? DAY_INDOORS : household === 'asleep until spring' && sky.hasSnow ? SNOW_INDOORS : 1);

/** The stained glass from inside: as bright as the sky behind it, and the sun or moon if it shines through. */
export function glassMaterials(sheet: THREE.Texture): { inside: THREE.ShaderMaterial; outside: THREE.ShaderMaterial; setSky(sky: Sky, sunWay: THREE.Vector3, household?: Household): void } {
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    skyGlow: { value: new THREE.Color() }, sunGlow: { value: new THREE.Color() }, sunWay: { value: new THREE.Vector3() },
    lampGlow: { value: new THREE.Color() }, sheen: { value: new THREE.Color() },
  }]);
  uniforms.sheet = { value: sheet };
  const vertexShader = `
    attribute vec4 cornerLight;
    varying float skyShare;
    varying vec2 onSheet;
    varying vec3 out3;
    #include <fog_pars_vertex>
    void main() {
      onSheet = uv;
      skyShare = cornerLight.a;
      out3 = normalize(mat3(modelMatrix) * normal);
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`;
  const make = (light: string, fogShare: string) => new THREE.ShaderMaterial({
    uniforms, vertexShader, fog: true,
    fragmentShader: `
      uniform sampler2D sheet;
      uniform vec3 skyGlow, sunGlow, sunWay, lampGlow, sheen;
      varying float skyShare;
      varying vec2 onSheet;
      varying vec3 out3;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec3 glass = texture2D(sheet, onSheet).rgb;
        ${light}
        #include <colorspace_fragment>
        ${FOG.replace('FOG_SHARE', fogShare)}
      }`,
  });
  return {
    // The inside sheet faces into the room, so the sun is behind it when it faces away.
    inside: make('gl_FragColor = vec4(glass * (skyGlow + sunGlow * smoothstep(0.0, 0.35, -dot(out3, sunWay))), 1.0);', String(INDOOR_FOG)),
    // From outside the glass is dark by day, with the sky faintly in it, and by night the candles show through.
    outside: make('gl_FragColor = vec4(glass * (lampGlow + skyGlow * 0.06 * skyShare) + sheen * skyShare, 1.0);', '1.0'),
    setSky(sky, sunWay, household: Household = 'any') {
      const eyes = eyesUsedTo(sky);
      const day = Math.sqrt(dayIndoors(sky, household));
      uniforms.skyGlow.value.setHex(sky.ambient.sky).multiplyScalar(sky.ambient.strength * 0.42 * eyes * day);
      uniforms.sunGlow.value.setHex(sky.direct.colour).multiplyScalar(sky.direct.strength * 0.4 * eyes);
      uniforms.sunWay.value.copy(sunWay);
      uniforms.sheen.value.setHex(sky.ambient.sky).multiplyScalar(sky.ambient.strength * 0.035 * stoneUnder(sky));
      uniforms.lampGlow.value.copy(FLAME_LIGHT).multiplyScalar(0.55 * Math.min(1, Math.max(0, eyes - 1)) + 0.04);
    },
  };
}
