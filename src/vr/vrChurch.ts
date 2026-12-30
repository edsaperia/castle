// A church to walk about in with a VR headset (WebXR).
import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { eyesUsedTo } from '../lighting/shaft';
import { createWindowLights } from '../lighting/windowLights';
import type { MaterialLibrary } from '../materials/library';
import { createFlicker } from '../props/candles';
import { METRES_PER_UNIT, metres } from '../scale';
import { buildChurch } from './church';
import { isInside, walkBy } from './plan';
import { createSky } from '../sky/sky';
import { createTurner, hourAfter, stepOf } from './steps';
import { createStorm, type Storm } from './storm';

export interface VrChurch {
  /** Enters VR, or says that there is none. */
  button: HTMLElement;
  /** The player's place in the church, in grid units; the headset moves about within it, in metres. */
  rig: THREE.Object3D;
  hour(): number;
  renderer: THREE.WebGLRenderer;
  storm: Storm;
}

/** The share of the light outside that finds its way in without a direction: little, so that the corners are dark and the sun tells. */
const DAYLIGHT_INSIDE = 0.05;
/** What comes off the stone that the sun falls on, for all the windows together. */
const OFF_THE_STONE = 0.05;
/** The sun in here is yellower than outside, and stronger. */
const SUN = { colour: 0xffe066, strength: 1.6 };
const TURN = Math.PI / 6;
/** The sky is made anew at most this often, in seconds, as the sun moves: its pools and shadows are too. */
const SKY_EVERY = 1 / 20;

export function createVrChurch(canvas: HTMLCanvasElement, library: MaterialLibrary): VrChurch {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.xr.enabled = true;
  renderer.xr.setFoveation(1);

  const scene = new THREE.Scene();
  const church = buildChurch(library);
  const lights = createWindowLights(church.windows, { stoneOf: church.stoneOf, reach: metres(40), haze: 0.07 });
  const ambient = new THREE.HemisphereLight();
  const place = { x: 0, y: 0, z: -9 };
  /** Clouds come not far from the player, up under the vault. */
  const storm = createStorm(() => {
    const [way, far] = [Math.random() * 2 * Math.PI, 4 + Math.random() * 10];
    const [x, z] = [place.x + far * Math.cos(way), place.z + far * Math.sin(way)];
    return isInside(x, z, 1.8) ? { x, y: 8.5 + Math.random() * 3, z } : undefined;
  }, church.solid);
  scene.add(church.object, lights.object, ambient, storm.object);

  // A headset measures in metres and the castle in grid units, so the player is made that much smaller. In VR, Three.js then works
  // out how far off a lamp is in metres too, and each has to reach further to look the same. On a flat screen it leaves a camera's
  // scale out, so there the lamps stay as they were made.
  const lamps: THREE.PointLight[] = [];
  church.object.traverse((object) => { if (object instanceof THREE.PointLight) lamps.push(object); });
  function scaleLamps(by: number) {
    for (const lamp of lamps) {
      lamp.distance *= by;
      lamp.intensity *= by ** lamp.decay;
      if (lamp.userData.strength) lamp.userData.strength *= by ** lamp.decay;
    }
  }
  const flicker = createFlicker(church.object);

  const rig = new THREE.Group();
  rig.scale.setScalar(metres(1));
  rig.position.set(metres(place.x), 0, metres(place.z));
  rig.rotation.y = Math.PI;
  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 100);
  camera.position.y = 1.6;
  rig.add(camera);
  scene.add(rig);

  const eye = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  /** Walks the player on the way they look, over the floor, the stairs and the gallery. */
  function walk(stick: { x: number; y: number }, seconds: number) {
    camera.getWorldDirection(ahead);
    const step = stepOf(stick, Math.atan2(-ahead.x, -ahead.z), seconds);
    if (!step.x && !step.z) return;
    camera.getWorldPosition(eye).multiplyScalar(METRES_PER_UNIT);
    // They may have walked about their own room too. Where that took them into a wall, they go on from where they last stood.
    const here = walkBy({ ...place }, { x: eye.x - place.x, z: eye.z - place.z });
    Object.assign(place, walkBy(here, step));
    rig.position.x += metres(place.x - eye.x);
    rig.position.z += metres(place.z - eye.z);
    rig.position.y = metres(place.y);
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

  const sticks: Partial<Record<XRHandedness, Gamepad>> = {};
  for (const k of [0, 1]) {
    const controller = renderer.xr.getController(k);
    let hand: XRHandedness = 'none';
    controller.addEventListener('connected', ({ data }) => {
      hand = data.handedness;
      sticks[hand] = data.gamepad;
    });
    controller.addEventListener('disconnected', () => { delete sticks[hand]; });
    storm.arm(controller);
    rig.add(controller);
  }
  const turner = createTurner();
  // A thumbstick is the third and fourth of the standard axes; the first two are a touchpad's.
  const stickOf = (hand: XRHandedness) => ({ x: sticks[hand]?.axes[2] ?? 0, y: sticks[hand]?.axes[3] ?? 0 });

  let hour = 14.5;
  let daylight = 1;
  function showSky() {
    const outside = createSky({ hour, season: 'autumn', weather: 'clear' });
    const { direct } = outside;
    const sky = direct.source === 'sun' ? { ...outside, direct: { ...direct, colour: SUN.colour, strength: direct.strength * SUN.strength } } : outside;
    lights.show(sky);
    ambient.color.setHex(sky.ambient.sky);
    ambient.groundColor.setHex(sky.ambient.ground);
    ambient.intensity = eyesUsedTo(sky) * (sky.ambient.strength * DAYLIGHT_INSIDE + (lights.count().shafts ? sky.direct.strength * OFF_THE_STONE : 0));
    daylight = Math.min(sky.ambient.strength / 2.3, 1);
    renderer.shadowMap.needsUpdate = true;
  }
  showSky();
  // Every new sky makes new pools, and Three.js forgets a shader as soon as nothing uses it. This one, too small to see, goes on
  // using the pools' shader, or it would be built again for each sky.
  const pool = lights.object.getObjectByName('Light pool') as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | undefined;
  if (pool) {
    // Of the same attributes as a pool, or it would have a shader of its own.
    const speck = new THREE.BufferGeometry().setFromPoints([0, 1, 2].map(() => new THREE.Vector3()));
    speck.setAttribute('lit', speck.getAttribute('position'));
    const keeper = new THREE.Mesh(speck, pool.material.clone());
    keeper.frustumCulled = false;
    scene.add(keeper);
  }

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
  renderer.xr.addEventListener('sessionstart', () => {
    scaleLamps(METRES_PER_UNIT);
    storm.wake();
  });
  renderer.xr.addEventListener('sessionend', () => {
    scaleLamps(1 / METRES_PER_UNIT);
    camera.position.set(0, 1.6, 0);
    camera.quaternion.identity();
    camera.scale.setScalar(1);
    resize();
  });

  let before = 0;
  let skyShown = 0;
  renderer.setAnimationLoop((now: number) => {
    const seconds = now / 1000;
    const passed = Math.min(Math.max(seconds - before, 0), 0.1);
    before = seconds;
    if (renderer.xr.isPresenting) {
      walk(stickOf('left'), passed);
      const side = turner(stickOf('right').x);
      if (side) turn(-side * TURN);
    }
    hour = hourAfter(hour, passed);
    if (seconds - skyShown > SKY_EVERY) {
      showSky();
      skyShown = seconds;
    }
    // The dust is sized by how far off it is: in metres in VR, as the lamps are.
    const layer = renderer.xr.isPresenting ? renderer.xr.getBaseLayer() as XRWebGLLayer | null : null;
    camera.userData.pixelsHigh = layer ? layer.framebufferHeight * METRES_PER_UNIT : canvas.height;
    scene.updateMatrixWorld();
    storm.draw(passed, daylight, renderer.xr.isPresenting ? METRES_PER_UNIT : 1);
    flicker(seconds);
    lights.draw(seconds, camera);
    renderer.render(scene, camera);
  });

  return { button: VRButton.createButton(renderer), rig, hour: () => hour, renderer, storm };
}
