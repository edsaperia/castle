import * as THREE from 'three';
import type { Sky } from '../sky/sky';
import type { Direction } from '../sky/sun';
import { createSkyDome, skyward } from './skyDome';
import { createSkyLight } from './skyLight';

const GROUND = 0x8d918a;
const STONE = 0xc4c0b6;
/** Beyond the furthest the fog ever reaches, so the ground's edge is never seen. */
const GROUND_RADIUS = 2500;
/** The part of the scene that has shadows: this far each way from its middle. */
const SHADOW_REACH = 75;
const EYE_HEIGHT = 3;
const LOWEST_LOOK = -0.5;
const HIGHEST_LOOK = 1.45;

export interface SkyView {
  show(sky: Sky): void;
  /** Turns to look towards somewhere in the sky. */
  face(direction: Direction): void;
}

/** Blocks to catch the light: a small keep in front of the viewer, and towers further and further off for the fog to take. */
function createBlocks(): THREE.InstancedMesh {
  // Where each stands (x, then distance ahead), and its width, depth and height, in grid units.
  const blocks: [number, number, number, number, number][] = [[0, 0, 11, 11, 18], [0, -14, 5, 3, 9]];
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) blocks.push([side * 16, end * 16, 5, 5, 12]);
    blocks.push([side * 16, 0, 2, 28, 6], [side * 9, -16, 10, 2, 6]);
  }
  blocks.push([0, 16, 28, 2, 6]);
  // Round the horizon, each at its own distance, so that there is something to see whichever way one looks.
  [70, 110, 160, 90, 230, 330, 130, 470, 80, 650, 190, 290, 100, 850, 150, 400].forEach((distance, i) => {
    const angle = (i * 2.39996) % (Math.PI * 2);
    const size = 5 + distance * 0.03;
    blocks.push([Math.sin(angle) * distance, Math.cos(angle) * distance, size, size, 10 + distance * 0.11]);
  });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: STONE }), blocks.length);
  const matrix = new THREE.Matrix4();
  blocks.forEach(([x, ahead, width, depth, height], i) => {
    mesh.setMatrixAt(i, matrix.makeScale(width, height, depth).setPosition(x, height / 2, -ahead));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** `coveredBelow` says how many pixels at the bottom of the canvas are under the controls. */
export function createSkyView(canvas: HTMLCanvasElement, coveredBelow: () => number): SkyView {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  // Turning the head moves no shadow, so they are drawn only when the light changes.
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const dome = createSkyDome();
  const light = createSkyLight(scene, 200);
  light.direct.castShadow = true;
  light.direct.shadow.mapSize.set(2048, 2048);
  light.direct.shadow.normalBias = 0.12;
  Object.assign(light.direct.shadow.camera, {
    left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 400,
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(GROUND_RADIUS, 64).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: GROUND }));
  ground.receiveShadow = true;
  scene.add(dome.object, ground, createBlocks());

  // Looking south at the keep from one side, so that the sun crosses the picture behind it from left to right.
  // The plan's north is three's -z, so the viewer stands at a negative z and looks along +z.
  const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 4000);
  camera.position.set(-20, EYE_HEIGHT, -52);
  /** Which way the viewer faces: 0 is south, and it grows towards the west. */
  let turn = -0.25;
  let tilt = 0.2;
  let sky: Sky | undefined;

  function render() {
    if (!sky) return;
    const level = Math.cos(tilt);
    camera.lookAt(camera.position.clone().add(new THREE.Vector3(-Math.sin(turn) * level, Math.sin(tilt), Math.cos(turn) * level)));
    renderer.render(scene, camera);
  }

  let waiting = false;
  /** Draws once before the next frame, however many times it is asked. */
  function renderSoon() {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; render(); });
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    // The camera is centred on the part above the controls, and the picture carries on beneath them.
    const clear = Math.max(height - coveredBelow(), height / 2);
    camera.aspect = width / clear;
    camera.setViewOffset(width, clear, 0, 0, width, height);
    render();
  }

  const look = (turnBy: number, tiltBy: number) => {
    turn += turnBy;
    tilt = THREE.MathUtils.clamp(tilt + tiltBy, LOWEST_LOOK, HIGHEST_LOOK);
    renderSoon();
  };
  canvas.addEventListener('pointerdown', (event) => canvas.setPointerCapture(event.pointerId));
  canvas.addEventListener('pointermove', (event) => {
    if (!canvas.hasPointerCapture(event.pointerId) || !event.isPrimary) return;
    // The sky follows the finger.
    const perPixel = THREE.MathUtils.degToRad(camera.fov) / canvas.clientHeight;
    look(-event.movementX * perPixel, event.movementY * perPixel);
  });
  canvas.addEventListener('keydown', (event) => {
    const step = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[event.key];
    if (!step) return;
    event.preventDefault();
    look(step[0], step[1]);
  });
  new ResizeObserver(resize).observe(canvas);

  return {
    show(shown) {
      sky = shown;
      dome.show(sky);
      light.show(sky);
      renderer.shadowMap.needsUpdate = true;
      renderSoon();
    },
    face(direction) {
      const { x, y, z } = skyward(direction);
      turn = Math.atan2(-x, z);
      // A little below it, to keep some ground in the picture where that can be done.
      tilt = Math.max(Math.asin(y) - 0.2, 0.1);
      renderSoon();
    },
  };
}
