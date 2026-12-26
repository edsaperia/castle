import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { MaterialLibrary } from '../materials/library';
import { deriveSeed } from '../materials/noise';
import { pointedArch, circle, slab } from '../props/arches';
import { chandelier, createFlicker, floorCandelabrum, tableCandelabrum, wallTorch } from '../props/candles';
import { contactShadowsIn } from '../props/contactShadow';
import { banner, lectern, painting, woodenDoor } from '../props/furnishings';
import { box, disposeProp, Parts, propBounds } from '../props/parts';
import { pointedWindow, roseWindow, traceriedWindow } from '../props/windows';
import { metres } from '../scale';
import type { Stage } from './stage';

const WIDTH = metres(8.4);
const DEPTH = metres(7);
const HEIGHT = metres(6.4);
const WALL = metres(0.3);
/** Light comes in through the great window, falling this far across and into the room for each unit down. */
const SLANT = { across: -0.28, into: 0.62 };

/** Everything the buttons can look at, by its name on the page. */
const VIEW_NAMES = [
  'Whole room', 'Chandelier', 'Floor candelabrum', 'Table candelabrum', 'Wall torch', 'Landscape painting', 'Portrait painting',
  'Banner', 'Wooden door', 'Lectern', 'Pointed window', 'Traceried window', 'Rose window',
] as const;
type ViewName = (typeof VIEW_NAMES)[number];

interface Hole { x: number; y: number; outline: THREE.Vector2[] }

/** A wall with openings, its inner face at z = 0. */
function wall(width: number, holes: readonly Hole[]): THREE.BufferGeometry {
  const outline = [[-width / 2, 0], [width / 2, 0], [width / 2, HEIGHT], [-width / 2, HEIGHT]].map(([x, y]) => new THREE.Vector2(x, y));
  // A little smaller than what fills them, so that no light shows round the edges.
  return slab(outline, WALL, holes.map(({ x, y, outline: hole }) => hole.map((p) => new THREE.Vector2(p.x * 0.96 + x, p.y * 0.98 + y + 0.005)))).translate(0, 0, -WALL);
}

function buildRoom(library: MaterialLibrary) {
  const room = new THREE.Group();
  const [back, left, right] = [-DEPTH / 2, -WIDTH / 2, WIDTH / 2];
  const props = new Map<ViewName, THREE.Object3D>();
  const place = (prop: THREE.Object3D, x: number, y: number, z: number, turn = 0) => {
    prop.position.set(x, y, z);
    prop.rotation.y = turn;
    room.add(prop);
    // The first of a kind is the one its button shows.
    if (!props.has(prop.name as ViewName)) props.set(prop.name as ViewName, prop);
    return prop;
  };

  const great = { width: metres(2.9), height: metres(4.6), sill: metres(1.1) };
  const side = { width: metres(1.1), height: metres(2.4), sill: metres(1.6), z: -metres(1.6) };
  const rose = { diameter: metres(1.9), sill: metres(3.7), z: metres(1.5) };
  const door = { width: metres(1.6), height: metres(2.9) };

  const shell = new Parts(library);
  shell.add('Flagstone floor', box(WIDTH, 0.01, DEPTH, 0, -0.005, 0));
  shell.add('Carved stone', box(WIDTH, WALL, DEPTH, 0, -WALL / 2 - 0.01, 0));
  shell.add('Ashlar wall', wall(WIDTH + WALL * 2, [{ x: 0, y: great.sill, outline: pointedArch(great.width, great.height) }]).translate(0, 0, back));
  // Along the left wall, x runs from the front of the room to the back.
  shell.add('Ashlar wall', wall(DEPTH, [
    { x: -side.z, y: side.sill, outline: pointedArch(side.width, side.height) },
    { x: -rose.z, y: rose.sill, outline: circle(rose.diameter / 2, rose.diameter / 2) },
  ]).rotateY(Math.PI / 2).translate(left, 0, 0));
  // The right wall has fallen: its white facing steps down over a rough core.
  const steps = 6;
  for (let k = 0; k < steps; k++) {
    const length = DEPTH / steps;
    const tall = HEIGHT * [0.86, 0.6, 0.42, 0.24, 0.15, 0.07][k];
    const z = back + (k + 0.5) * length;
    shell.add('Ashlar wall', box(WALL * 0.4, tall, length, right + WALL * 0.2, tall / 2, z));
    shell.add('Rubble wall', box(WALL * 0.9, tall + metres(0.16), length * 0.97, right + WALL * 0.84, (tall + metres(0.16)) / 2, z));
  }
  for (const x of [left + metres(1.4), 0, right - metres(1.4)]) {
    shell.add('Rough timber', box(metres(0.22), DEPTH, metres(0.26)), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, HEIGHT - metres(0.2), 0));
  }
  shell.add('Carved stone', box(WIDTH, metres(0.12), metres(0.1), 0, metres(0.95), back + metres(0.05)));
  const table = { x: right - metres(1.5), z: back + metres(0.75), width: metres(1.5), height: metres(0.85), depth: metres(0.7) };
  shell.add('Tapestry', box(table.width, metres(0.03), table.depth, table.x, table.height, table.z));
  shell.add('Tapestry', box(table.width, metres(0.42), metres(0.012), table.x, table.height - metres(0.2), table.z + table.depth / 2));
  for (const dx of [-1, 1]) {
    for (const dz of [-1, 1]) {
      shell.add('Rough timber', box(metres(0.09), table.height, metres(0.09), table.x + dx * table.width * 0.44, table.height / 2, table.z + dz * table.depth * 0.38));
    }
  }
  room.add(shell.build('Room'));

  const seed = (label: string) => deriveSeed(library.seed, label);
  const window = place(traceriedWindow(library, { width: great.width, height: great.height, seed: seed('great') }), 0, great.sill, back - WALL * 0.8);
  place(pointedWindow(library, { width: side.width, height: side.height, seed: seed('side') }), left - WALL * 0.6, side.sill, side.z, Math.PI / 2);
  place(roseWindow(library, { diameter: rose.diameter, seed: seed('rose') }), left - WALL * 0.6, rose.sill, rose.z, Math.PI / 2);
  place(woodenDoor(library, { width: door.width, height: door.height }), left, 0, rose.z, Math.PI / 2);
  place(chandelier(library), 0, HEIGHT - metres(0.33), metres(0.5));
  place(floorCandelabrum(library), -metres(1.5), 0, back + metres(1.5), 0.3);
  place(tableCandelabrum(library), table.x, table.height + metres(0.015), table.z);
  place(wallTorch(library), left, metres(1.7), metres(0.05), Math.PI / 2);
  place(wallTorch(library), left, metres(1.7), rose.z + metres(1.3), Math.PI / 2);
  place(painting(library, { subject: 'landscape', seed: seed('landscape') }), table.x + metres(0.1), metres(1.8), back);
  place(painting(library, { subject: 'portrait', seed: seed('portrait') }), left + metres(0.75), metres(1.7), back);
  place(banner(library, { seed: seed('banner') }), -metres(2.1), metres(2.6), back);
  place(banner(library, { seed: seed('second banner') }), metres(2.1), metres(3.2), back);
  place(lectern(library), metres(0.3), 0, back + metres(1.5));

  // Glass stops the sun here, and the great window's own picture is laid where its light would fall:
  // cheap, and in the right colours.
  window.traverse((object) => {
    if (!(object instanceof THREE.Mesh) || !(object.material as THREE.MeshStandardMaterial).emissiveMap) return;
    const glass = object.material as THREE.MeshStandardMaterial;
    const pool = object.geometry.clone() as THREE.BufferGeometry;
    const position = pool.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i) + great.sill;
      position.setXYZ(i, position.getX(i) + SLANT.across * y, 0.006, back + SLANT.into * y);
    }
    room.add(new THREE.Mesh(pool, new THREE.MeshBasicMaterial({
      map: glass.emissiveMap, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide,
    })));
  });
  const shadows = contactShadowsIn(room);
  if (shadows) room.add(shadows);
  return { room, props };
}

const HORIZON = 0xc4b8d2;

/** A dusk sky, violet above and pale at the horizon. */
function sky(): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(40, 24, 24);
  const position = geometry.getAttribute('position');
  const [high, low] = [new THREE.Color(0x33324e), new THREE.Color(HORIZON)];
  const colours = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const up = Math.min(1, Math.max(0, position.getY(i) / 40) * 1.9);
    const colour = low.clone().lerp(high, Math.sqrt(up));
    colours.set([colour.r, colour.g, colour.b], i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
}

export interface RoomView {
  show(library: MaterialLibrary, pause: () => Promise<boolean>): Promise<void>;
  draw(seconds: number): void;
}

export function createRoomView(canvas: HTMLCanvasElement, buttons: HTMLElement, stage: Stage): RoomView {
  const scene = new THREE.Scene();
  scene.add(sky(), new THREE.HemisphereLight(0xd4d4f0, 0x5c5660, 1.5));
  const ground = new THREE.Mesh(new THREE.CircleGeometry(39, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x55565a }));
  ground.position.y = -WALL - 0.02;
  scene.add(ground);
  scene.fog = new THREE.Fog(HORIZON, 6, 34);
  // The low sun beyond the great window.
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.6);
  sun.position.set(-SLANT.across * 9, 9, -SLANT.into * 9).add(new THREE.Vector3(0, 0, -DEPTH / 2));
  sun.target.position.set(0, 0, -DEPTH / 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
  sun.shadow.normalBias = 0.02;
  // Soft light from the open side, so that faces turned from the window still show.
  const fill = new THREE.DirectionalLight(0xd8d8f8, 0.9);
  fill.position.set(4, 3, 6);
  scene.add(sun, sun.target, fill);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.02, 100);
  const controls = new OrbitControls(camera, canvas);
  controls.maxPolarAngle = Math.PI * 0.62;
  controls.minDistance = 0.15;
  controls.maxDistance = 12;

  let built: ReturnType<typeof buildRoom> | undefined;
  let flicker: (seconds: number) => void = () => {};
  let view: ViewName | undefined = 'Whole room';
  let shape = 1;

  /** Points the camera at the chosen thing, square on or nearly, and fits it in the picture. */
  function aim() {
    if (!view || !built) return;
    const prop = built.props.get(view);
    const halfUp = THREE.MathUtils.degToRad(camera.fov / 2);
    const narrow = Math.min(halfUp, Math.atan(Math.tan(halfUp) * shape));
    if (prop) {
      const bounds = propBounds(prop);
      const size = bounds.getSize(new THREE.Vector3());
      bounds.getCenter(controls.target);
      const front = new THREE.Vector3(0.35, 0.12, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), prop.rotation.y).normalize();
      const across = Math.hypot(size.x, size.z) / 2;
      const distance = Math.max(size.y / 2 / Math.tan(halfUp), across / Math.tan(halfUp) / shape) * 1.2 + Math.min(size.x, size.z) / 2;
      camera.position.copy(controls.target).addScaledVector(front, distance);
    } else {
      controls.target.set(-metres(0.3), metres(2.6), -metres(0.8));
      camera.position.copy(controls.target).addScaledVector(new THREE.Vector3(0.42, 0.16, 1).normalize(), metres(narrow < halfUp ? 5 : 4.4) / Math.sin(narrow));
    }
    controls.update();
  }

  const buttonOf = new Map(VIEW_NAMES.map((name) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.addEventListener('click', () => choose(name));
    buttons.append(button);
    return [name, button];
  }));
  function choose(name: ViewName | undefined) {
    view = name;
    for (const [key, button] of buttonOf) button.setAttribute('aria-pressed', String(key === name));
    aim();
  }
  controls.addEventListener('start', () => choose(undefined));
  choose('Whole room');

  let visible = false;
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(canvas);

  return {
    async show(library, pause) {
      if (!(await pause())) return;
      if (built) {
        scene.remove(built.room);
        disposeProp(built.room);
      }
      built = buildRoom(library);
      scene.add(built.room);
      flicker = createFlicker(built.room);
      stage.renderer.shadowMap.needsUpdate = true;
      aim();
    },
    draw(seconds) {
      if (!visible || !built) return;
      const now = stage.fit(canvas);
      if (now !== shape) {
        shape = camera.aspect = now;
        camera.updateProjectionMatrix();
        aim();
      }
      flicker(seconds);
      stage.draw(scene, camera, canvas);
    },
  };
}

