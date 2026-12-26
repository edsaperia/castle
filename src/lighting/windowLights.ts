import * as THREE from 'three';
import { hash01 } from '../materials/noise';
import { skyward } from '../render/skyDome';
import type { Colour } from '../sky/colour';
import type { Sky } from '../sky/sky';
import { CHORD_ANGLES, CHORD_OFFSETS, chordPicture, FURTHEST, type Pixels } from './chordPicture';
import { openingPicture } from './openingPicture';
import { createPictureLight, type PictureLight } from './pictureLight';
import { poolsOf, shaftLength, type Pool, type Side } from './pools';
import { eyesUsedTo, glassGlow, rightOf, shaftThrough, type Point, type Shaft, type WindowPane } from './shaft';

/** Pools of light lie this far off the floor and walls: over the thickest carpet, 0.01, and its binding, 0.012. */
export const POOL_LIFT = 0.014;

/** A window that lets light into a room. */
export interface LightWindow {
  pane: WindowPane;
  /** What the light through it looks like, filling the pane; black wherever none comes through. */
  picture: THREE.DataTexture;
  /** The room it lights: its floor and walls, as `roomSides` gives them. */
  sides: readonly Side[];
  /** The window's own glass, to shine as brightly as the sky behind it. */
  glass?: THREE.MeshStandardMaterial;
  /** Lights the room with a real lamp that throws the picture and shadows, so that it falls on everything. For one or two windows in sight. */
  isHero?: boolean;
}

/** What a side of a room is made of, so that light on it shows its stone. `span` is the length one repeat covers. */
export interface SideStone { map: THREE.Texture; span: number }

export interface WindowLightsOptions {
  stoneOf?: (side: Side) => SideStone | undefined;
  /** How far a shaft goes when nothing stops it, in grid units. */
  reach?: number;
  /** Motes of dust in each shaft. */
  motes?: number;
  /** Whether to draw the light where it lands. Leave it out where the scene's own light does that. */
  hasPools?: boolean;
  /** How much of the light the dusty air throws aside in one grid unit: 0.13, unless there are many shafts in one place. */
  haze?: number;
}

export interface WindowLights {
  object: THREE.Object3D;
  show(sky: Sky): void;
  /** Call with the time before each picture: the dust drifts by it, and each shaft is drawn for where the camera is. */
  draw(seconds: number, camera: THREE.Camera): void;
  /** Shafts and pools in the last sky shown. */
  count(): { shafts: number; pools: number };
  dispose(): void;
}

/** The shaft and its dust are clipped to as many of the room's sides as it lands on: a floor and a few walls. */
const MOST_SIDES = 6;
/** Light spreads by this much of the way it has come, as from a sun or moon a little larger than life. */
const SPREAD = 0.012;
/** The glass pictures are painted to look right shining; the light through them has to outshine a room's candles. */
const LET_THROUGH = 1.5;
/** Three's lights are in these units: a white wall square to a light of strength pi is as bright as it can be. */
const PER_PI = 1 / Math.PI;

const pointToThree = (point: Point) => skyward(point);

const SHAFT_VERTEX = `
  uniform float reach;
  varying vec3 place;
  varying vec3 fromEye;
  flat varying vec3 eye;
  void main() {
    // In the shaft's own space: across the pane, up it, and how far the light has come.
    place = position * vec3(1.0, 1.0, reach);
    eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
    vec4 world = modelMatrix * vec4(place, 1.0);
    fromEye = world.xyz - cameraPosition;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

/**
 * No steps along the ray: where the ray enters and leaves the shaft is worked out exactly. The light is as strong as the
 * lit air between is thick, so it fades to nothing at the shaft's sides and runs smoothly into the floor and walls.
 * Its colour takes two texture reads. A ray that crosses the whole shaft takes the average along that line of the glass,
 * worked out beforehand; one that crosses only a little of it takes the colour of the glass there.
 */
const SHAFT_FRAGMENT = `
  #include <common>
  uniform sampler2D picture, chords;
  uniform vec3 light, travel;
  uniform vec4 open;
  uniform vec4 sides[${MOST_SIDES}];
  uniform int sideCount;
  uniform float reach, haze, fade;
  uniform vec2 paneSize;
  varying vec3 place;
  varying vec3 fromEye;
  flat varying vec3 eye;
  void main() {
    vec3 ray = place - eye;
    // A tiny nudge, so that a ray exactly along a face never divides by nothing.
    ray += vec3(lessThan(abs(ray), vec3(1e-6))) * 1e-6;
    vec3 a = (vec3(open.xz, 0.0) - eye) / ray;
    vec3 b = (vec3(open.yw, reach) - eye) / ray;
    vec3 first = min(a, b), last = max(a, b);
    float enter = max(max(max(first.x, first.y), first.z), 0.0);
    float leave = min(min(last.x, last.y), last.z);
    for (int i = 0; i < sideCount; i++) {
      float depth = dot(sides[i], vec4(eye, 1.0));
      float change = dot(sides[i].xyz, ray);
      if (change < 0.0) leave = min(leave, -depth / change);
      else enter = max(enter, -depth / change);
    }
    if (leave <= enter) discard;
    vec3 middle = eye + ray * 0.5 * (enter + leave);
    vec3 through = ray * (leave - enter);
    float thickness = (leave - enter) * length(fromEye);

    // How much of the whole line across the glass the ray's light came through.
    vec2 whole = (step(0.0, ray.xy) - eye.xy) / ray.xy, start = (step(ray.xy, vec2(0.0)) - eye.xy) / ray.xy;
    float share = clamp((leave - enter) / max(min(whole.x, whole.y) - max(start.x, start.y), 1e-6), 0.0, 1.0);
    float soft = 0.02 + ${SPREAD} * middle.z;
    vec2 size = vec2(textureSize(picture, 0));
    float blur = max(length(through.xy * size) * 0.5, soft / paneSize.x * size.x);
    vec3 here = textureLod(picture, middle.xy, log2(blur)).rgb;
    vec2 way = normalize(ray.y < 0.0 ? -ray.xy : ray.xy);
    float offset = dot(middle.xy - 0.5, vec2(-way.y, way.x));
    vec2 line = vec2(0.5 + offset / ${(2 * FURTHEST).toFixed(6)}, (acos(clamp(way.x, -1.0, 1.0)) / PI * ${CHORD_ANGLES}.0 + 0.5) / ${CHORD_ANGLES + 1}.0);
    vec3 across = textureLod(chords, line, log2(max(soft * ${CHORD_OFFSETS / 2}.0, 1.0))).rgb;
    vec3 glass = mix(here, across, smoothstep(0.1, 0.6, share));

    // Dust throws light on more than back, so a shaft is brightest looking towards its window.
    float ahead = 0.5 - 0.5 * dot(normalize(fromEye), travel);
    float scattered = 0.55 + 1.1 * ahead * ahead * ahead;
    float amount = (1.0 - exp(-haze * thickness)) * exp(-middle.z / fade);
    vec3 colour = glass * light * scattered * amount;
    gl_FragColor = vec4(colour, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // A grain too fine to see, or the faint gradients would show steps.
    gl_FragColor.rgb += fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) / 255.0 - 0.5 / 255.0;
  }`;

const POOL_VERTEX = `
  attribute vec3 lit;
  varying vec3 place;
  varying vec2 stoneAt;
  uniform mat3 stoneFrom;
  void main() {
    place = lit;
    vec4 world = modelMatrix * vec4(position, 1.0);
    stoneAt = (stoneFrom * world.xyz).xy;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const POOL_FRAGMENT = `
  uniform sampler2D picture, stone;
  uniform vec3 light;
  uniform vec4 open;
  uniform vec2 paneSize;
  varying vec3 place;
  varying vec2 stoneAt;
  void main() {
    vec2 soft = (0.004 + ${SPREAD * 0.75} * place.z) / paneSize;
    // Four reads, a little apart, hide the squares of the small copies of the picture that a blurred read comes from.
    vec2 right = dFdx(place.xy) * 0.5 + vec2(soft.x * 0.5, 0.0), up = dFdy(place.xy) * 0.5 + vec2(0.0, soft.y * 0.5);
    vec3 glass = 0.25 * (textureGrad(picture, place.xy + 0.5 * right + 0.25 * up, right, up).rgb
      + textureGrad(picture, place.xy - 0.5 * right - 0.25 * up, right, up).rgb
      + textureGrad(picture, place.xy + 0.5 * up - 0.25 * right, right, up).rgb
      + textureGrad(picture, place.xy - 0.5 * up + 0.25 * right, right, up).rgb);
    vec2 low = smoothstep(open.xz, open.xz + soft, place.xy);
    vec2 high = smoothstep(open.yw, open.yw - soft, place.xy);
    gl_FragColor = vec4(glass * light * texture2D(stone, stoneAt).rgb * low.x * low.y * high.x * high.y, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const DUST_VERTEX = `
  attribute vec4 mote;
  uniform sampler2D picture;
  uniform vec3 light;
  uniform vec4 open;
  uniform vec4 sides[${MOST_SIDES}];
  uniform int sideCount;
  uniform float reach, fade, seconds, pixels;
  varying vec3 colour;
  void main() {
    // Each wanders its own small way, and drifts slowly along the shaft, starting again at the window.
    vec3 wander = 0.035 * sin(seconds * (0.13 + 0.12 * mote.yzx) + mote.wxy * 40.0);
    vec3 spot = vec3(mote.xy + wander.xy, fract(mote.z + seconds * 0.004 * (0.5 + mote.w)) * reach);
    spot.xy = mix(open.xz, open.yw, spot.xy);
    float inside = float(all(greaterThan(spot.xy, open.xz)) && all(lessThan(spot.xy, open.yw)));
    for (int i = 0; i < sideCount; i++) inside *= step(0.0, dot(sides[i], vec4(spot, 1.0)));
    vec4 seen = viewMatrix * modelMatrix * vec4(spot, 1.0);
    // Turning, a mote catches the light and loses it.
    float glint = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(seconds * (0.5 + mote.w) + mote.x * 90.0), 3.0);
    float size = pixels * (0.002 + 0.0025 * mote.w) / max(-seen.z, 0.05);
    // One smaller than a pixel is drawn a pixel wide and fainter; one very near is left out.
    vec3 glass = textureLod(picture, spot.xy, 4.0).rgb;
    glass = mix(vec3(dot(glass, vec3(0.3, 0.6, 0.1))), glass, 0.5);
    colour = glass * light * 0.6 * glint * min(size * size, 1.0) * exp(-spot.z / fade)
      * inside * smoothstep(0.15, 0.5, -seen.z);
    gl_PointSize = clamp(size, 1.0, 5.0);
    gl_Position = inside > 0.0 ? projectionMatrix * seen : vec4(2.0, 2.0, 2.0, 1.0);
  }`;

const DUST_FRAGMENT = `
  varying vec3 colour;
  void main() {
    float fromMiddle = length(gl_PointCoord - 0.5) * 2.0;
    gl_FragColor = vec4(colour * (1.0 - smoothstep(0.3, 1.0, fromMiddle)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

const uniform = <T>(value: T) => ({ value });
type Uniforms = Record<string, { value: unknown }>;
const additive = (uniforms: Uniforms, vertexShader: string, fragmentShader: string) => new THREE.ShaderMaterial({
  uniforms, vertexShader, fragmentShader, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
});

const WHITE = (() => {
  const texture = new THREE.DataTexture(new Uint8Array([190, 190, 190, 255]), 1, 1);
  texture.needsUpdate = true;
  return texture;
})();

function colourTexture({ width, height, data }: { width: number; height: number; data: Uint8Array }): THREE.DataTexture {
  const texture = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, width, height);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Turns places in a shaft (0 to 1 across and up the pane, and grid units along) into places in the scene. */
export function shaftMatrix(pane: WindowPane, { travel }: Pick<Shaft, 'travel'>): THREE.Matrix4 {
  const across = pointToThree(rightOf(pane)).multiplyScalar(pane.width);
  const corner = pointToThree(pane.foot).addScaledVector(across, -0.5);
  return new THREE.Matrix4().makeBasis(across, new THREE.Vector3(0, pane.height, 0), skyward(travel)).setPosition(corner);
}

/** A side's flat plane, as numbers that give how far inside it a place in the shaft is. */
function sidePlane({ outline, facing }: Side, matrix: THREE.Matrix4): THREE.Vector4 {
  const normal = pointToThree(facing);
  return new THREE.Vector4(normal.x, normal.y, normal.z, -normal.dot(pointToThree(outline[0]))).applyMatrix4(matrix.clone().transpose());
}

/** How `projectUVs` lays a repeating stone on a flat side. */
function stoneLaidOn({ facing }: Side, span: number): THREE.Matrix3 {
  const { x, y, z } = pointToThree(facing);
  const [ax, ay, az] = [Math.abs(x), Math.abs(y), Math.abs(z)];
  const s = 1 / span;
  if (ay > ax && ay > az) return new THREE.Matrix3(s, 0, 0, 0, 0, -s, 0, 0, 0);
  return ax > az ? new THREE.Matrix3(0, 0, s, 0, s, 0, 0, 0, 0) : new THREE.Matrix3(s, 0, 0, 0, s, 0, 0, 0, 0);
}

function poolGeometry({ corners, side }: Pool): THREE.BufferGeometry {
  // Just clear of the stone.
  const off = pointToThree(side.facing).multiplyScalar(POOL_LIFT);
  const geometry = new THREE.BufferGeometry().setFromPoints(corners.map(({ point }) => pointToThree(point).add(off)));
  geometry.setAttribute('lit', new THREE.Float32BufferAttribute(corners.flatMap(({ across, up, along }) => [across, up, along]), 3));
  geometry.setIndex(corners.slice(2).flatMap((_, i) => [0, i + 1, i + 2]));
  return geometry;
}

/** One unit cube, its corner at 0, for every shaft. */
const CUBE = new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5);

function dustGeometry(count: number, seed: number): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const motes = new Float32Array(count * 4).map((_, i) => hash01(i, seed));
  geometry.setAttribute('mote', new THREE.BufferAttribute(motes, 4));
  // Three counts the points by this one; the shader places them.
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  return geometry;
}

/** A picture's average colours along its lines, worked out once for all the windows that show it, and freed with it. */
const chordTextures = new WeakMap<THREE.DataTexture, THREE.DataTexture>();
function chordsOf(picture: THREE.DataTexture): THREE.DataTexture {
  let chords = chordTextures.get(picture);
  if (!chords) {
    chords = colourTexture(chordPicture(picture.image as Pixels));
    chordTextures.set(picture, chords);
    picture.addEventListener('dispose', chords.dispose.bind(chords));
  }
  return chords;
}

function createWindowLight(window: LightWindow, seed: number, { stoneOf, reach = 12, motes = 260, hasPools = true, haze = 0.13 }: WindowLightsOptions) {
  const { pane, glass } = window;
  const group = new THREE.Group();
  const chords = chordsOf(window.picture);
  const shared = {
    picture: uniform(window.picture),
    chords: uniform(chords),
    light: uniform(new THREE.Color()),
    travel: uniform(new THREE.Vector3()),
    open: uniform(new THREE.Vector4()),
    sides: uniform(Array.from({ length: MOST_SIDES }, () => new THREE.Vector4())),
    sideCount: uniform(0),
    reach: uniform(1),
    haze: uniform(haze),
    /** How far a shaft goes before it is about a third as bright. */
    fade: uniform(9),
    paneSize: uniform(new THREE.Vector2(pane.width, pane.height)),
    seconds: uniform(0),
    pixels: uniform(1),
  };
  const shaftMesh = new THREE.Mesh(CUBE, additive(shared, SHAFT_VERTEX, SHAFT_FRAGMENT));
  const dust = new THREE.Points(dustGeometry(motes, seed), additive(shared, DUST_VERTEX, DUST_FRAGMENT));
  shaftMesh.name = 'Light shaft';
  dust.name = 'Dust';
  for (const object of [shaftMesh, dust]) {
    object.matrixAutoUpdate = false;
    object.frustumCulled = false;
    group.add(object);
  }
  shaftMesh.renderOrder = 2;
  dust.renderOrder = 3;

  const lamp: PictureLight | undefined = window.isHero ? createPictureLight(window.picture) : undefined;
  if (lamp) group.add(lamp.object);
  let poolMeshes: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  const clearPools = () => {
    for (const mesh of poolMeshes) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    group.remove(...poolMeshes);
    poolMeshes = [];
  };

  let shaft: Shaft | undefined;
  let poolCount = 0;
  const toShaft = new THREE.Matrix4();
  const eye = new THREE.Vector3();

  return {
    group,
    counts: () => ({ shafts: shaft ? 1 : 0, pools: poolCount }),
    show(sky: Sky) {
      if (glass) {
        const glow = glassGlow(pane, sky);
        glass.emissive.setHex(glow.colour);
        glass.emissiveIntensity = glow.strength * eyesUsedTo(sky);
      }
      clearPools();
      shaft = shaftThrough(pane, sky.direct);
      shaftMesh.visible = dust.visible = shaft !== undefined;
      lamp?.show(undefined);
      poolCount = 0;
      if (!shaft) return;

      const pools = poolsOf(pane, shaft, window.sides);
      poolCount = pools.length;
      const length = shaftLength(pools, reach);
      const matrix = shaftMatrix(pane, shaft);
      for (const object of [shaftMesh, dust]) object.matrix.copy(matrix);
      toShaft.copy(matrix).invert();
      const { left, right, bottom, top } = shaft.open;
      shared.open.value.set(left, right, bottom, top);
      const strength = shaft.strength * eyesUsedTo(sky) * LET_THROUGH;
      shared.light.value.setHex(shaft.colour).multiplyScalar(strength);
      shared.travel.value.copy(skyward(shaft.travel));
      shared.reach.value = length;
      shared.sideCount.value = Math.min(pools.length, MOST_SIDES);
      pools.slice(0, MOST_SIDES).forEach(({ side }, i) => shared.sides.value[i].copy(sidePlane(side, matrix)));

      if (lamp) {
        lamp.show({ matrix, travel: skyward(shaft.travel), length, colour: shaft.colour, strength, pane });
        return;
      }
      if (!hasPools) return;
      poolMeshes = pools.map((pool) => {
        const stone = stoneOf?.(pool.side);
        const mesh = new THREE.Mesh(poolGeometry(pool), additive({
          picture: shared.picture, open: shared.open, paneSize: shared.paneSize,
          stone: uniform(stone?.map ?? WHITE),
          stoneFrom: uniform(stoneLaidOn(pool.side, stone?.span ?? 1)),
          light: uniform(shared.light.value.clone().multiplyScalar(pool.squareness * PER_PI)),
        }, POOL_VERTEX, POOL_FRAGMENT));
        mesh.name = 'Light pool';
        mesh.renderOrder = 1;
        return mesh;
      });
      if (poolMeshes.length) group.add(...poolMeshes);
    },
    draw(seconds: number, camera: THREE.Camera, pixels: number) {
      if (!shaft) return;
      shared.seconds.value = seconds;
      shared.pixels.value = pixels;
      // From outside, the near faces are drawn, so that things in front hide the shaft. From inside there are none to draw,
      // so the far ones are, whatever stands before them.
      eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(toShaft);
      const near = 0.05;
      const isInside = eye.x > -near / pane.width && eye.x < 1 + near / pane.width
        && eye.y > -near / pane.height && eye.y < 1 + near / pane.height && eye.z > -near && eye.z < shared.reach.value + near;
      const material = shaftMesh.material;
      material.side = isInside ? THREE.BackSide : THREE.FrontSide;
      material.depthTest = !isInside;
    },
    dispose() {
      clearPools();
      lamp?.dispose();
      shaftMesh.material.dispose();
      dust.geometry.dispose();
      dust.material.dispose();
    },
  };
}

/** The shafts and pools of light from some windows, for any sky. Call the renderer's shadow update after `show` if any window is a hero. */
export function createWindowLights(windows: readonly LightWindow[], options: WindowLightsOptions = {}): WindowLights {
  const object = new THREE.Group();
  object.name = 'Window lights';
  const lights = windows.map((window, k) => createWindowLight(window, k + 1, options));
  for (const { group } of lights) object.add(group);
  return {
    object,
    show(sky) { for (const light of lights) light.show(sky); },
    draw(seconds, camera) {
      // How many pixels high a thing one unit tall is, one unit away.
      const pixels = camera instanceof THREE.PerspectiveCamera ? camera.userData.pixelsHigh / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) : 500;
      for (const light of lights) light.draw(seconds, camera, pixels);
    },
    count: () => lights.map((light) => light.counts()).reduce((a, b) => ({ shafts: a.shafts + b.shafts, pools: a.pools + b.pools }), { shafts: 0, pools: 0 }),
    dispose() { for (const light of lights) light.dispose(); },
  };
}

/** The light picture of an opening with no glass picture of its own. */
export function plainPicture(outline: readonly { x: number; y: number }[], colour: Colour): THREE.DataTexture {
  const { width, height, pixels } = openingPicture(outline, colour);
  return colourTexture({ width, height, data: new Uint8Array(pixels) });
}

/** Reads the pane, its picture and its glass from a window made in `src/props/`, once it has been put in its place. */
export function windowOfProp(prop: THREE.Object3D, reveal: number): Pick<LightWindow, 'pane' | 'picture' | 'glass'> {
  prop.updateWorldMatrix(true, true);
  let found: ReturnType<typeof windowOfProp> | undefined;
  prop.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    const glass = object.material as THREE.MeshStandardMaterial;
    if (!glass.emissiveMap) return;
    object.geometry.computeBoundingBox();
    const { min, max } = object.geometry.boundingBox!;
    const foot = new THREE.Vector3((min.x + max.x) / 2, min.y, min.z).applyMatrix4(object.matrixWorld);
    const inward = new THREE.Vector3(0, 0, 1).transformDirection(object.matrixWorld);
    found = {
      // Three's -z is the plan's north.
      pane: { foot: { x: foot.x, y: -foot.z, z: foot.y }, inward: { x: inward.x, y: -inward.z }, width: max.x - min.x, height: max.y - min.y, reveal },
      // Glass made of repeating panels carries a picture of the whole window beside them.
      picture: (object.userData.lightPicture ?? glass.emissiveMap) as THREE.DataTexture,
      glass,
    };
  });
  if (!found) throw new Error(`${prop.name || 'This prop'} has no glass`);
  return found;
}
