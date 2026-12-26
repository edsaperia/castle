import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { roomSides } from '../lighting/pools';
import { eyesUsedTo } from '../lighting/shaft';
import { createSharpness } from '../lighting/sharpness';
import { archedWay, heightIn } from '../doorFitting';
import { createWindowLights, windowOfProp, type WindowLights } from '../lighting/windowLights';
import type { MaterialLibrary } from '../materials/library';
import { slab } from '../props/arches';
import { createFlicker } from '../props/candles';
import { contactShadowsIn } from '../props/contactShadow';
import { box, Parts, propBounds } from '../props/parts';
import { metres } from '../scale';
import { createSky } from '../sky/sky';
import type { Kind } from './kinds';

export interface FurnishingView {
  show(library: MaterialLibrary, kind: Kind, design: string, width: number, other: number): void;
  /** What the last picture cost. */
  cost(): { draws: number; triangles: number; milliseconds: number };
  /** Stands the camera somewhere and points it at something, in Three.js's x, y and z. */
  look(from: THREE.Vector3Tuple, to: THREE.Vector3Tuple): void;
}

const WALL = metres(0.4);
/** The low sun of an autumn afternoon, a little to one side of the window. */
const SKY = createSky({ hour: 13.2, season: 'autumn', weather: 'clear' });
const FRAME = 1000 / 60;

/** The south wall's inner face is at z = 0, and the room runs north, to -z. So what goes on the wall is turned about. */
export function createFurnishingView(canvas: HTMLCanvasElement, coveredBelow: () => number): FurnishingView {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x26252c);
  const ambient = new THREE.HemisphereLight(0xdfe2f4, 0x6a6058, 1);
  const lamp = new THREE.DirectionalLight(0xffecd2, 1);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.normalBias = 0.02;
  lamp.shadow.bias = -0.0005;
  scene.add(ambient, lamp, lamp.target);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 80);
  const controls = new OrbitControls(camera, canvas);
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.minDistance = 0.3;
  controls.maxDistance = 40;

  let place: THREE.Group | undefined;
  let lights: WindowLights | undefined;
  let flicker: (seconds: number) => void = () => {};
  /** Moves a cloth in its wind. */
  let blow: ((seconds: number) => void) | undefined;
  let shown: Kind | undefined;
  let reach = 1;
  let milliseconds = 0;

  function clear() {
    if (lights) {
      scene.remove(lights.object);
      lights.dispose();
      lights = undefined;
    }
    if (!place) return;
    scene.remove(place);
    // The pictures are the library's, and shared; a window's own light picture goes with its shape.
    place.traverse((object) => { if (object instanceof THREE.Mesh && object.parent?.name !== 'Flame') object.geometry.dispose(); });
  }

  function aim(kind: Kind, width: number, other: number) {
    const flat = kind.place.startsWith('floor');
    const middle = flat ? new THREE.Vector3(0, 0.1, -other / 2) : new THREE.Vector3(0, other / 2, 0);
    const [halfUp, shape] = [Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), camera.aspect];
    const next = flat
      ? (Math.hypot(width, other) * 0.56 + 0.3) / halfUp / Math.min(shape, 1.3)
      : Math.max((other * (kind.place === 'open ground' ? 0.72 : 0.62)) / halfUp, (width * 0.56) / halfUp / shape);
    if (shown !== kind) {
      const way = {
        window: [0.42, 0.06, -1], doorway: [0.42, 0.12, -1], 'open ground': [0.35, 0.05, -1], wall: [0.3, 0.05, -1], floor: [0.75, 0.75, -0.9], 'floor by the wall': [0.5, 0.45, -1],
      }[kind.place] as THREE.Vector3Tuple;
      controls.target.copy(middle);
      camera.position.copy(middle).addScaledVector(new THREE.Vector3(...way).normalize(), next);
    } else {
      // Keeps the way it is looked at, and steps back or closer as the space grows or shrinks.
      const from = camera.position.clone().sub(controls.target).multiplyScalar(next / reach);
      controls.target.copy(middle);
      camera.position.copy(middle).add(from);
    }
    if (camera.position.y < 0.2) camera.position.y = 0.2;
    reach = next;
    shown = kind;
    controls.update();
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setPixelRatio(sharpness.now());
    renderer.setSize(width, height, false);
    const clearHeight = Math.max(height - coveredBelow(), height / 2);
    camera.aspect = width / clearHeight;
    camera.setViewOffset(width, clearHeight, 0, 0, width, height);
    camera.userData.pixelsHigh = clearHeight * sharpness.now();
  }
  const sharpness = createSharpness(Math.min(window.devicePixelRatio, 2));
  new ResizeObserver(resize).observe(canvas);
  resize();

  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  let drawn = -Infinity;
  renderer.setAnimationLoop((now: number) => {
    if (now - drawn < FRAME - 4) return;
    drawn = now;
    if (sharpness.count(now)) resize();
    const seconds = still.matches ? 0 : now / 1000;
    controls.update();
    camera.updateMatrixWorld();
    flicker(seconds);
    blow?.(seconds);
    lights?.draw(seconds, camera);
    renderer.render(scene, camera);
  });

  return {
    show(library, kind, design, width, other) {
      const start = performance.now();
      clear();
      place = new THREE.Group();
      const shell = new Parts(library);
      const piece = kind.make(library, width, other, design);
      const isWindow = kind.place === 'window';
      const isBurning = kind.isFire && design === 'Lit';
      if (kind.place === 'open ground') {
        shell.add('Flagstone floor', box(Math.max(width, 2) + 2, WALL, 4, 0, -WALL / 2, 0));
      } else if (kind.place.startsWith('floor')) {
        // The floor is just the space asked for.
        shell.add('Flagstone floor', box(width, WALL, other, 0, -WALL / 2, -other / 2));
        if (kind.place === 'floor by the wall') shell.add('Ashlar wall', box(width, 2, WALL, 0, 1, WALL / 2));
      } else if (kind.place === 'doorway') {
        // A way through the wall, with a moulding round it.
        const [wide, high, way] = [Math.max(width, 2) + 3, other + 0.6, archedWay({ width, height: other })];
        const rim = (grow: number) => Array.from({ length: 33 }, (_, k) => {
          const across = ((1 - Math.cos((k / 32) * Math.PI)) / 2) * width;
          return new THREE.Vector2((across - width / 2) * (1 + (grow * 2) / width), heightIn(way, across) + grow);
        });
        const round = (line: THREE.Vector2[]) => [new THREE.Vector2(line[0].x, 0), ...line, new THREE.Vector2(line[32].x, 0)];
        const corners = [[wide / 2, 0], [wide / 2, high], [-wide / 2, high], [-wide / 2, 0]].map(([x, y]) => new THREE.Vector2(x, y));
        shell.add('Flagstone floor', box(wide, WALL, 6 + WALL, 0, -WALL / 2, WALL - (6 + WALL) / 2));
        shell.add('Ashlar wall', slab([...round(rim(0)), ...corners], WALL));
        shell.add('Carved stone', slab([...round(rim(0)), ...round(rim(0.065)).reverse()], 0.03).translate(0, 0, -0.03));
      } else {
        shell.add('Flagstone floor', box(Math.max(width, 6) + 4, WALL, 14, 0, -WALL / 2, -7));
        const corners = [[-width / 2, 0], [width / 2, 0], [width / 2, other], [-width / 2, other]].map(([x, y]) => new THREE.Vector2(x, y));
        const holes: THREE.Vector2[][] = [];
        if (isWindow && piece) {
          const size = propBounds(piece).getSize(new THREE.Vector3());
          piece.position.y = Math.max(0.01, (other - size.y) / 2);
          const edge = piece.userData.outline as THREE.Vector2[];
          // A little smaller than the window, so that no light shows round it.
          holes.push(edge.map((p) => new THREE.Vector2(p.x * 0.985, piece.position.y + size.y / 2 + (p.y - size.y / 2) * 0.985)));
        }
        shell.add('Ashlar wall', slab(corners, WALL, holes));
      }
      place.add(shell.build('Space'));
      if (piece) {
        if (kind.place !== 'floor') piece.rotation.y = Math.PI;
        if (kind.place === 'floor') piece.position.z = -other / 2;
        if (isWindow) piece.position.z = WALL * 0.95;
        if (kind.isHung) piece.position.y = other - propBounds(piece).max.y;
        if (kind.isAtEyeLevel) piece.position.y = (other - propBounds(piece).max.y) / 2;
        place.add(piece);
      }
      const shadows = contactShadowsIn(place);
      if (shadows) place.add(shadows);
      scene.add(place);
      flicker = createFlicker(place);
      blow = piece?.userData.blow as typeof blow;
      if (isWindow && piece) {
        const half = Math.max(width, 6) / 2 + 2;
        const sides = roomSides([{ x: -half, y: 0 }, { x: half, y: 0 }, { x: half, y: 14 }, { x: -half, y: 14 }], 0, 12);
        const glassAt = Math.abs(windowOfProp(piece, 0).pane.foot.y);
        lights = createWindowLights([{ ...windowOfProp(piece, glassAt), sides }], {
          stoneOf: ({ facing }) => (facing.z > 0.5 ? { map: library.get('Flagstone floor').map!, span: library.span('Flagstone floor') } : undefined),
        });
        lights.show(SKY);
        scene.add(lights.object);
      }
      const eyes = eyesUsedTo(SKY);
      // A great window of pale glass is far brighter than its room.
      renderer.toneMappingExposure = isWindow ? 0.6 : 1;
      ambient.intensity = isWindow ? 1.3 * eyes : isBurning ? 0.35 : 1.15;
      lamp.intensity = isWindow ? 0.5 : isBurning ? 0.12 : 2.2;
      const span = Math.max(width, other, 2);
      lamp.position.set(span * 0.7, span * 1.1, -span * 1.1 - other * (isWindow ? 0 : 0.5));
      lamp.target.position.set(0, 0, kind.place.startsWith('floor') ? -other / 2 : 0);
      Object.assign(lamp.shadow.camera, { left: -span * 0.8, right: span * 0.8, top: span * 0.8, bottom: -span * 0.8, near: 0.1, far: span * 5 });
      lamp.shadow.camera.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate = true;
      aim(kind, width, other);
      milliseconds = performance.now() - start;
    },
    cost: () => ({ draws: renderer.info.render.calls, triangles: renderer.info.render.triangles, milliseconds }),
    look(from, to) {
      camera.position.set(...from);
      controls.target.set(...to);
    },
  };
}
