// The castle in the tavern's window: the outline of the one on the plan, seen from before its gate, far off on its hill.
import * as THREE from 'three';
import { isRoom, Storeys } from '../castle/storeys';
import type { FloorPlan } from '../floorplan/floorPlan';
import { BACK_WALL, WINDOW } from './places';

/** An upright piece of the outline, in grid units: where its middle is across, how wide, how high, and the spire on it, if it stands over all beside it. */
export interface Rise { readonly at: number; readonly wide: number; readonly high: number; readonly spire: number }

/** What of a castle stands against the sky, from before its gate. */
export function skylineOf(plan: FloorPlan): Rise[] {
  const storeys = new Storeys(plan);
  const heights = new Map<string, number>();
  for (const { id } of storeys.cells.values()) {
    if (!storeys.isInside(id)) continue;
    let floor = storeys.highest;
    while (floor > 0 && storeys.at(floor, id) === undefined) floor--;
    // A court is open to the sky from its floor up, and so is a wall-walk.
    while (floor > 1) {
      const here = storeys.at(floor, id);
      if (!isRoom(here) || !(here.openToSky || here.kind === 'wallWalk')) break;
      floor--;
    }
    heights.set(id, floor * 2);
  }
  return [...heights].map(([id, high]) => {
    const { centre: [x, y], sides } = storeys.cells.get(id)!;
    const beside = sides.map(({ beyond }) => heights.get(beyond ?? '') ?? 0);
    const isTower = high >= 4 && beside.filter((other) => other >= high).length <= 1;
    return { at: (x - y) * Math.SQRT1_2, wide: 1.5, high, spire: isTower ? 2.6 : 0 };
  });
}

export interface Skyline {
  readonly object: THREE.Object3D;
  show(plan: FloorPlan): void;
  /** How strong the moon is, for the dark of it. */
  light(moon: number): void;
  dispose(): void;
}

const [WIDE, HIGH] = [256, 256];
/** The part of the window it is drawn on, in metres: across, up, and its foot, on the hill's top. */
const PART = { wide: 0.5, high: 0.5, foot: WINDOW.y - 0.09 };
/** As wide as this, in metres, whatever the castle, unless it is so high that it must be smaller. */
const [ACROSS, UP] = [0.27, 0.3];

export function createSkyline(): Skyline {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDE, HIGH];
  const pen = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  const moonlight = { value: 1 };
  // Its dark is in the red, and its lit windows in the green.
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { picture: { value: texture }, moonlight },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D picture; uniform float moonlight; varying vec2 vAt;
      void main() {
        vec4 drawn = texture2D(picture, vAt);
        gl_FragColor = vec4(vec3(0.006, 0.016, 0.034) * moonlight + vec3(1.0, 0.45, 0.1) * drawn.g * 2.2, drawn.r * 0.93);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(PART.wide, PART.high).translate(WINDOW.x + 0.033, PART.foot + PART.high / 2, BACK_WALL - 0.225), material);
  mesh.visible = false;
  mesh.renderOrder = 1;

  return {
    object: mesh,
    show(plan) {
      const rises = skylineOf(plan);
      const [left, right] = [Math.min(...rises.map(({ at }) => at)), Math.max(...rises.map(({ at }) => at))];
      const top = Math.max(...rises.map(({ high, spire }) => high + spire));
      // Taller than life, as far castles are in pictures.
      const scale = Math.min((ACROSS / PART.wide) * WIDE / (right - left + 1.5), (UP / PART.high) * HIGH / (top * 1.35));
      const [x, y] = [(at: number) => WIDE / 2 + (at - (left + right) / 2) * scale, (up: number) => HIGH - up * scale * 1.35];
      pen.globalCompositeOperation = 'source-over';
      pen.fillStyle = '#000';
      pen.fillRect(0, 0, WIDE, HIGH);
      pen.fillStyle = '#f00';
      pen.beginPath();
      for (const { at, wide, high, spire } of rises) {
        pen.rect(x(at - wide / 2), y(high), wide * scale, HIGH - y(high));
        if (!spire) continue;
        pen.moveTo(x(at - wide * 0.62), y(high));
        pen.lineTo(x(at + wide * 0.62), y(high));
        pen.lineTo(x(at), y(high + spire));
      }
      pen.fill();
      // A few windows are lit, in the towers.
      pen.globalCompositeOperation = 'lighter';
      pen.fillStyle = '#0f0';
      rises.filter(({ spire }) => spire > 0).forEach(({ at, high }, i) => { if (i % 3 === 0) pen.fillRect(x(at) - 1.5, y(high - 1), 3, 5); });
      texture.needsUpdate = true;
      mesh.visible = true;
    },
    light(moon) { moonlight.value = moon; },
    dispose() {
      for (const one of [texture, material, mesh.geometry]) one.dispose();
    },
  };
}
