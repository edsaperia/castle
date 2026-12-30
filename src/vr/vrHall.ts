// The hall of light.html, to stand in with a VR headset (WebXR).
import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { buildHall, HALL } from '../lighting/hall';
import { eyesUsedTo } from '../lighting/shaft';
import { createWindowLights } from '../lighting/windowLights';
import type { MaterialLibrary } from '../materials/library';
import { createFlicker } from '../props/candles';
import { METRES_PER_UNIT, metres } from '../scale';
import { createSky } from '../sky/sky';
import { createStick, floorPointedAt } from './steps';

export interface VrHall {
  /** Enters VR, or says that there is none. */
  button: HTMLElement;
  /** The player's place in the hall, in grid units; the headset moves about within it, in metres. */
  rig: THREE.Object3D;
  hour(): number;
  renderer: THREE.WebGLRenderer;
}

const ELBOW_ROOM = metres(0.5);
/** As in `hallView.ts`. */
const DAYLIGHT_INSIDE = 0.13;
const TURN = Math.PI / 6;
/** Hours of the day for each second that the stick is held right over. */
const SUN_PACE = 2;
/** The sky is made anew at most this often, in seconds, while the sun moves: its pools and shadows are too. */
const SKY_EVERY = 1 / 15;

export function createVrHall(canvas: HTMLCanvasElement, library: MaterialLibrary): VrHall {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.xr.enabled = true;
  renderer.xr.setFoveation(1);

  const scene = new THREE.Scene();
  const hall = buildHall(library);
  const lights = createWindowLights(hall.windows, { stoneOf: hall.stoneOf });
  const ambient = new THREE.HemisphereLight();
  scene.add(hall.object, lights.object, ambient);

  // A headset measures in metres and the castle in grid units, so the player is made that much smaller. In VR, Three.js then works
  // out how far off a lamp is in metres too, and each has to reach further to look the same. On a flat screen it leaves a camera's
  // scale out, so there the lamps stay as they were made.
  const lamps: THREE.PointLight[] = [];
  hall.object.traverse((object) => { if (object instanceof THREE.PointLight) lamps.push(object); });
  function scaleLamps(by: number) {
    for (const lamp of lamps) {
      lamp.distance *= by;
      lamp.intensity *= by ** lamp.decay;
      if (lamp.userData.strength) lamp.userData.strength *= by ** lamp.decay;
    }
  }
  const flicker = createFlicker(hall.object);

  const rig = new THREE.Group();
  rig.scale.setScalar(metres(1));
  rig.position.z = -metres(3);
  rig.rotation.y = Math.PI;
  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 60);
  camera.position.y = 1.6;
  rig.add(camera);
  scene.add(rig);

  const marker = new THREE.Mesh(new THREE.RingGeometry(metres(0.2), metres(0.28), 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd080 }));
  marker.position.y = metres(0.02);
  marker.visible = false;
  scene.add(marker);

  const eye = new THREE.Vector3();
  /** Moves the player so that their head, wherever it is in the room at home, is over this place. */
  function goTo({ x, z }: { x: number; z: number }) {
    camera.getWorldPosition(eye);
    rig.position.x += x - eye.x;
    rig.position.z += z - eye.z;
  }
  /** Turns the player where they stand. */
  function turn(angle: number) {
    const { x, z } = camera.getWorldPosition(eye);
    rig.rotation.y += angle;
    rig.updateMatrixWorld(true);
    // In VR the camera's own place is written only as it draws, so it is worked out here from where it is on the rig.
    const now = rig.localToWorld(camera.position.clone());
    rig.position.x += x - now.x;
    rig.position.z += z - now.z;
  }

  const rayPoints = [new THREE.Vector3(), new THREE.Vector3(0, 0, -3)];
  const from = new THREE.Vector3();
  const way = new THREE.Vector3();
  const hands = [0, 1].map((k) => {
    const pointer = renderer.xr.getController(k);
    const ray = new THREE.Line(new THREE.BufferGeometry().setFromPoints(rayPoints), new THREE.LineBasicMaterial({ color: 0xffd080 }));
    const hand = { pointer, stick: createStick(), gamepad: undefined as Gamepad | undefined };
    pointer.add(ray);
    pointer.addEventListener('connected', ({ data }) => { hand.gamepad = data.gamepad; });
    pointer.addEventListener('disconnected', () => { hand.gamepad = undefined; });
    pointer.addEventListener('select', () => {
      const spot = pointedAt(pointer);
      if (spot) goTo(spot);
    });
    rig.add(pointer);
    return hand;
  });
  function pointedAt(pointer: THREE.Object3D) {
    pointer.getWorldPosition(from);
    pointer.getWorldDirection(way).negate();
    return floorPointedAt(from, way, HALL, ELBOW_ROOM);
  }

  let hour = 14.5;
  function showSky() {
    const sky = createSky({ hour, season: 'autumn', weather: 'clear' });
    lights.show(sky);
    ambient.color.setHex(sky.ambient.sky);
    ambient.groundColor.setHex(sky.ambient.ground);
    ambient.intensity = eyesUsedTo(sky) * (sky.ambient.strength * DAYLIGHT_INSIDE + lights.count().shafts * sky.direct.strength * 0.02);
    renderer.shadowMap.needsUpdate = true;
  }
  showSky();

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    // While a headset is drawn to, its size is the headset's own.
    if (!width || !height || renderer.xr.isPresenting) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  renderer.xr.addEventListener('sessionstart', () => scaleLamps(METRES_PER_UNIT));
  renderer.xr.addEventListener('sessionend', () => {
    scaleLamps(1 / METRES_PER_UNIT);
    camera.position.set(0, 1.6, 0);
    camera.quaternion.identity();
    camera.scale.setScalar(1);
    marker.visible = false;
    resize();
  });

  let before = 0;
  let skyShown = 0;
  let isSkyOld = false;
  renderer.setAnimationLoop((now: number) => {
    const seconds = now / 1000;
    const passed = Math.min(Math.max(seconds - before, 0), 0.1);
    before = seconds;
    if (renderer.xr.isPresenting) {
      marker.visible = false;
      for (const { pointer, stick, gamepad } of hands) {
        const spot = pointer.visible ? pointedAt(pointer) : undefined;
        if (spot) {
          marker.position.x = spot.x;
          marker.position.z = spot.z;
          marker.visible = true;
        }
        if (!gamepad) continue;
        // A thumbstick is the third and fourth of the standard axes; the first two are a touchpad's.
        const asked = stick(gamepad.axes[2] ?? 0, gamepad.axes[3] ?? 0);
        if (asked.turn) turn(-asked.turn * TURN);
        if (asked.sun) {
          hour = (hour + asked.sun * SUN_PACE * passed + 24) % 24;
          isSkyOld = true;
        }
      }
    }
    if (isSkyOld && seconds - skyShown > SKY_EVERY) {
      showSky();
      skyShown = seconds;
      isSkyOld = false;
    }
    // The dust is sized by how far off it is: in metres in VR, as the lamps are.
    const layer = renderer.xr.isPresenting ? renderer.xr.getBaseLayer() as XRWebGLLayer | null : null;
    camera.userData.pixelsHigh = layer ? layer.framebufferHeight * METRES_PER_UNIT : canvas.height;
    scene.updateMatrixWorld();
    flicker(seconds);
    lights.draw(seconds, camera);
    renderer.render(scene, camera);
  });

  return { button: VRButton.createButton(renderer), rig, hour: () => hour, renderer };
}
