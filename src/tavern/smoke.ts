// What hangs in the tavern's air: the candle's flame and its halo, and the fire's smoke, drifting through the light.
import * as THREE from 'three';
import { noiseField } from '../materials/noise';
import { COLOURS, type Strengths } from './lights';
import { TAVERNS } from './taverns';
import { CANDLE, FIRE, MOON_GOES, WINDOW, BACK_WALL, type Place } from './places';

export interface Air {
  readonly object: THREE.Group;
  advance(time: number, strengths: Strengths, viewer: THREE.Vector3): void;
  dispose(): void;
}

/** Where the sheets of smoke hang, from the back to the front, and how thick each is. */
const SHEETS = [[-1.45, 0.75], [-0.75, 0.6], [0.55, 0.5], [1.5, 0.4]] as const;
const list = (place: Place) => `vec3(${place.map((value) => value.toFixed(4)).join(', ')})`;

export function createAir(seed: number, fire: Place = TAVERNS.corner.fire): Air {
  const size = 256;
  const [slow, fine] = [noiseField(size, size, seed, { cells: [3, 3], octaves: 6 }), noiseField(size, size, seed + 1, { cells: [6, 6], octaves: 5 })];
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) pixels.set([slow[i] * 255, fine[i] * 255, 0, 255], i * 4);
  const noise = new THREE.DataTexture(pixels, size, size);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  noise.needsUpdate = true;

  const uniforms = { noise: { value: noise }, time: { value: 0 }, strengths: { value: new THREE.Vector3(1, 1, 1) }, candleAt: { value: new THREE.Vector3(...CANDLE) } };
  const smoke = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms,
    vertexShader: `
      attribute float thick;
      varying vec3 vPlace; varying vec2 vAcross; varying float vThick;
      void main() { vPlace = position; vAcross = uv; vThick = thick; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D noise; uniform float time; uniform vec3 strengths, candleAt;
      varying vec3 vPlace; varying vec2 vAcross; varying float vThick;
      void main() {
        vec2 at = vPlace.xy * vec2(0.19, 0.15) + vPlace.z * 0.37;
        vec2 bent = texture2D(noise, at * 0.7 + vec2(time * 0.004, -time * 0.006)).xy - 0.5;
        float body = texture2D(noise, at + bent * 0.4 + vec2(-time * 0.003, -time * 0.011)).x;
        float wisps = texture2D(noise, at * vec2(1.7, 1.5) + bent * 0.9 + vec2(-time * 0.005, -time * 0.02)).y;
        float dense = smoothstep(0.42, 0.8, body * 0.62 + wisps * 0.45);
        // It gathers under the ceiling, and thins at the sheet's edges.
        vec2 edge = smoothstep(vec2(0.0), vec2(0.18), vAcross) * smoothstep(vec2(0.0), vec2(0.18), 1.0 - vAcross);
        dense *= edge.x * edge.y * vThick * (0.55 + 0.6 * smoothstep(0.7, 2.3, vPlace.y));
        vec3 toCandle = candleAt - vPlace, toFire = ${list(FIRE)} - vPlace;
        float candle = 0.05 / (dot(toCandle, toCandle) + 0.2);
        float fire = 0.6 / (dot(toFire, toFire) + 0.6);
        // The moon's shaft: back along its way, does this come in by the window?
        vec3 way = ${list(MOON_GOES)};
        vec3 pane = vPlace - way * ((vPlace.z - ${BACK_WALL.toFixed(3)}) / way.z);
        vec2 off = abs(pane.xy - vec2(${WINDOW.x.toFixed(3)}, ${WINDOW.y.toFixed(3)})) / vec2(${(WINDOW.wide * 0.42).toFixed(3)}, ${(WINDOW.high * 0.44).toFixed(3)});
        float shaft = (1.0 - smoothstep(0.7, 1.25, off.x)) * (1.0 - smoothstep(0.7, 1.25, off.y)) * exp(-(vPlace.z - ${BACK_WALL.toFixed(3)}) * 0.55);
        vec3 light = ${list(COLOURS.candle)} * strengths.x * candle + ${list(fire)} * strengths.y * fire * 0.1 + ${list(COLOURS.moon)} * strengths.z * (shaft * 0.07 + 0.0012);
        gl_FragColor = vec4(light * (dense + shaft * 0.07 * edge.x * edge.y), dense * 0.03);
      }`,
  });
  const [corners, across, thick, index]: number[][] = [[], [], [], []];
  SHEETS.forEach(([z, much], i) => {
    const [wide, low, high] = [3.4, 0.2, 2.75];
    corners.push(-wide, low, z, wide, low, z, wide, high, z, -wide, high, z);
    across.push(0, 0, 1, 0, 1, 1, 0, 1);
    thick.push(much, much, much, much);
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4));
  });
  const sheets = new THREE.BufferGeometry();
  sheets.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
  sheets.setAttribute('uv', new THREE.Float32BufferAttribute(across, 2));
  sheets.setAttribute('thick', new THREE.Float32BufferAttribute(thick, 1));
  sheets.setIndex(index);
  const hanging = new THREE.Mesh(sheets, smoke);
  hanging.frustumCulled = false;
  hanging.renderOrder = 2;

  // The flame and the halo round it are one square that faces the viewer.
  const flame = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float time; uniform vec3 strengths; uniform sampler2D noise;
      varying vec2 vAt;
      void main() {
        float lit = strengths.x;
        // The flame, 5 cm high: round at the foot, drawn out to a tip that wavers.
        vec2 at = vAt * vec2(1.0, 1.0) / 0.027;
        float up = at.y + 0.9;
        at.x += (texture2D(noise, vec2(time * 0.11, up * 0.04 - time * 0.23)).x - 0.5) * pow(clamp(up, 0.0, 3.0), 2.0) * 0.22;
        float wide = 0.66 * sqrt(max(0.0, up)) * (1.0 - smoothstep(0.4, 3.0, up)) + 1e-3;
        float inside = (1.0 - smoothstep(wide * 0.35, wide, abs(at.x))) * smoothstep(0.0, 0.25, up);
        vec3 body = mix(vec3(1.0, 0.72, 0.3), vec3(1.0, 0.42, 0.08), smoothstep(1.2, 2.8, up)) * inside * 9.0;
        body *= mix(0.35, 1.0, smoothstep(0.1, 1.0, up));
        float far = length(vAt);
        float halo = 0.016 / (far * far + 0.012) * (1.0 - smoothstep(0.1, 0.75, far));
        gl_FragColor = vec4((body + ${list(COLOURS.candle)} * halo * 0.22) * lit, 0.0);
      }`,
  });
  const light = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), flame);
  light.position.set(...CANDLE);
  light.renderOrder = 3;

  const object = new THREE.Group();
  object.add(hanging, light);
  return {
    object,
    advance(time, { candle, fire, moon }, viewer) {
      uniforms.time.value = time;
      uniforms.strengths.value.set(candle, fire, moon);
      // Upright, but turned to the viewer.
      light.rotation.y = Math.atan2(viewer.x - CANDLE[0], viewer.z - CANDLE[2]);
    },
    dispose() {
      for (const one of [noise, smoke, sheets, flame, light.geometry]) one.dispose();
    },
  };
}
