import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { MaterialLibrary } from '../materials/library';
import { createFlicker } from '../props/candles';
import { metres } from '../scale';
import type { Sky } from '../sky/sky';
import { buildHall, HALL } from './hall';
import { eyesUsedTo } from './shaft';
import { createSharpness } from './sharpness';
import { createWindowLights } from './windowLights';

export interface HallView {
  show(sky: Sky): void;
  /** What the last picture cost: things drawn, triangles, and the sharpness settled on, in pixels to one on the page. */
  cost(): { draws: number; triangles: number; shafts: number; pools: number; sharpness: number };
  /** The shafts, dust, pools and the great window's lamp, to hide and so measure. */
  windowLights: THREE.Object3D;
  /** Stands the camera somewhere and points it at something, in Three.js's x, y and z. */
  look(from: THREE.Vector3Tuple, to: THREE.Vector3Tuple): void;
}

/** The camera stays this far from the walls. */
const ELBOW_ROOM = metres(0.5);
/** The share of the light outside that finds its way in without a direction, off the reveals and through the glass. */
const DAYLIGHT_INSIDE = 0.13;

/** Sixty pictures a second at most, whatever the screen can do, to spare a phone's battery. */
const FRAME = 1000 / 60;

/** `coveredBelow` says how many pixels at the bottom of the canvas are under the controls. */
export function createHallView(canvas: HTMLCanvasElement, library: MaterialLibrary, coveredBelow: () => number): HallView {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  // Only the great window's light throws shadows, and they change only with the sky.
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const hall = buildHall(library);
  const lights = createWindowLights(hall.windows, { stoneOf: hall.stoneOf });
  const ambient = new THREE.HemisphereLight();
  scene.add(hall.object, lights.object, ambient);
  const flicker = createFlicker(hall.object);

  const camera = new THREE.PerspectiveCamera(58, 1, 0.03, 40);
  camera.position.set(metres(2.9), metres(1.9), -metres(5.4));
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(-metres(0.9), metres(2.9), metres(1.2));
  controls.minDistance = 0.2;
  controls.maxDistance = HALL.length;
  controls.enablePan = false;
  controls.rotateSpeed = 0.5;
  const reach = [HALL.width / 2 - ELBOW_ROOM, HALL.length / 2 - ELBOW_ROOM];
  const keepInside = () => {
    const { position } = camera;
    position.x = THREE.MathUtils.clamp(position.x, -reach[0], reach[0]);
    position.y = THREE.MathUtils.clamp(position.y, metres(0.3), HALL.height - metres(0.9));
    position.z = THREE.MathUtils.clamp(position.z, -reach[1], reach[1]);
    camera.lookAt(controls.target);
  };

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setPixelRatio(sharpness.now());
    renderer.setSize(width, height, false);
    const clear = Math.max(height - coveredBelow(), height / 2);
    camera.aspect = width / clear;
    camera.setViewOffset(width, clear, 0, 0, width, height);
    camera.userData.pixelsHigh = clear * sharpness.now();
  }
  const sharpness = createSharpness(Math.min(window.devicePixelRatio, 2));
  new ResizeObserver(resize).observe(canvas);

  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let drawn = -Infinity;
  renderer.setAnimationLoop((now: number) => {
    if (now - drawn < FRAME - 4) return;
    drawn = now;
    if (sharpness.count(now)) resize();
    const seconds = still.matches ? 0 : now / 1000;
    controls.update();
    keepInside();
    camera.updateMatrixWorld();
    flicker(seconds);
    lights.draw(seconds, camera);
    renderer.render(scene, camera);
  });

  return {
    show(sky) {
      lights.show(sky);
      ambient.color.setHex(sky.ambient.sky);
      ambient.groundColor.setHex(sky.ambient.ground);
      // Shafts light the room a little too, off whatever they fall on.
      ambient.intensity = eyesUsedTo(sky) * (sky.ambient.strength * DAYLIGHT_INSIDE + lights.count().shafts * sky.direct.strength * 0.02);
      renderer.shadowMap.needsUpdate = true;
    },
    cost: () => ({ draws: renderer.info.render.calls, triangles: renderer.info.render.triangles, ...lights.count(), sharpness: sharpness.now() }),
    windowLights: lights.object,
    look(from, to) {
      camera.position.set(...from);
      controls.target.set(...to);
    },
  };
}
