// The castle in the tavern's window: the outline of the one on the plan, seen from before its gate, far off on its hill.
import * as THREE from 'three';
import { isRoom, Storeys } from '../castle/storeys';
import type { FloorPlan } from '../floorplan/floorPlan';
import { BACK_WALL, WINDOW } from './places';

/** An upright piece of the outline, in grid units: where its middle is across, how wide, how high, and the spire on it, if it stands over all beside it. */
export interface Rise { readonly at: number; readonly wide: number; readonly high: number; readonly spire: number }

/** How wide a cell is, about; the most cells in a tower; and how high the least of spires is. */
const [CELL, MOST_IN_TOWER, SPIRE] = [1.5, 14, 1.6];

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
  const across = (id: string) => { const [x, y] = storeys.cells.get(id)!.centre; return (x - y) * Math.SQRT1_2; };
  // Cells as high as each other, side by side, are one block; a small one that stands over all beside it is a tower.
  const [rises, done]: [Rise[], Set<string>] = [[], new Set()];
  for (const [first, high] of heights) {
    if (done.has(first) || high === 0) continue;
    const block = [first];
    done.add(first);
    let isOverAll = true;
    for (const id of block) {
      for (const { beyond } of storeys.cells.get(id)!.sides) {
        const other = heights.get(beyond ?? '') ?? 0;
        if (other > high) isOverAll = false;
        if (other !== high || done.has(beyond!)) continue;
        done.add(beyond!);
        block.push(beyond!);
      }
    }
    const places = block.map(across);
    const [left, right] = [Math.min(...places), Math.max(...places)];
    if (isOverAll && block.length <= MOST_IN_TOWER) rises.push({ at: (left + right) / 2, wide: right - left + CELL, high, spire: SPIRE + (right - left) });
    else for (const at of places) rises.push({ at, wide: CELL, high, spire: 0 });
  }
  return rises;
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
const PART = { wide: 0.5, high: 0.5, foot: WINDOW.y - 0.2 };
/** How far over that foot the castle's own ground is: its walls go on down, dark into the dark of the hill. */
const GROUND = 0.1;
/** As wide as this, in metres, whatever the castle, unless it is so high that it must be smaller. */
const [ACROSS, UP] = [0.31, 0.36];
/** Taller than life, as far castles are in pictures. */
const TALLER = 1.9;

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
      const scale = Math.min((ACROSS / PART.wide) * WIDE / (right - left + 1.5), (UP / PART.high) * HIGH / (top * TALLER));
      const [x, y] = [(at: number) => WIDE / 2 + (at - (left + right) / 2) * scale, (up: number) => HIGH * (1 - GROUND / PART.high) - up * scale * TALLER];
      pen.globalCompositeOperation = 'source-over';
      pen.fillStyle = '#000';
      pen.fillRect(0, 0, WIDE, HIGH);
      pen.fillStyle = '#f00';
      for (const { at, wide, high, spire } of rises) {
        pen.fillRect(x(at - wide / 2), y(high), wide * scale, HIGH - y(high));
        if (!spire) continue;
        pen.beginPath();
        pen.moveTo(x(at - wide * 0.62), y(high));
        pen.lineTo(x(at + wide * 0.62), y(high));
        pen.lineTo(x(at), y(high + spire));
        pen.fill();
      }
      // A few windows are lit, in the towers.
      pen.globalCompositeOperation = 'lighter';
      pen.fillStyle = '#0f0';
      rises.filter(({ spire }) => spire > 0).forEach(({ at, high }, i) => { if (i % 2 === 0) pen.fillRect(x(at) - 1.5, y(high - 0.7), 3, 5); });
      texture.needsUpdate = true;
      mesh.visible = true;
    },
    light(moon) { moonlight.value = moon; },
    dispose() {
      for (const one of [texture, material, mesh.geometry]) one.dispose();
    },
  };
}
