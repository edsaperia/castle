// What the player sees of the castle. Only the rooms in sight are drawn, and the outside and the land only when some of
// the outside is in sight; nothing in the castle moves, so its shadows are drawn once. It has to run on a phone.
import * as THREE from 'three';
import type { View } from '../player/walk';
import { distantHillsGeometry, distantSeaGeometry } from '../render/distantHillsView';
import { createSkyDome } from '../render/skyDome';
import { createSkyLight } from '../render/skyLight';
import { createGroundMaterial, groundGeometry, treeGeometry, waterGeometry } from '../render/terrainView';
import type { Sky } from '../sky/sky';
import type { Terrain } from '../terrain/terrain';
import { castleGeometry, createCastleMaterials, dimProp } from './castleMaterials';
import type { Castle } from './createCastle';
import { standingCrown } from './crown';
import { turnSky } from './ground';
import { holeLine } from './halfWall';
import type { MeshData } from './meshData';
import { Sightlines, type OuterDoor, type Sight } from './sight';

/** Upright angle of view. On a phone held sideways this shows about 100° across. */
const FIELD_OF_VIEW = 60;
/** Nearer than the player's side ever is to a wall. */
const NEAREST = 0.04;
const FURTHEST = 2200;
/** Shadows reach this far round the middle of the castle: all of it, and the ground its shadow mostly falls on. */
const SHADOW_REACH = 34;
/** The land is drawn in this many patches each way, so that what is behind the player is left out. */
const LAND_PATCHES = 8;

const SHARPEST = 2;
const COARSEST = 0.75;
/** Pictures slower than this, on average over a second, are tried with fewer pixels. */
const SLOW_PICTURE = 1 / 45;
/** A gap longer than this is a pause (loading, or a hidden page), not a slow picture. */
const PAUSE = 0.25;

/** What the last picture took. */
export interface Effort { triangles: number; draws: number; rooms: number; outside: boolean }

export interface CastleView {
  show(castle: Castle, sky: Sky): void;
  /** Draws from a place, if anything has changed since the last picture. `seconds` is how long that one stood. */
  draw(view: View, seconds: number): void;
  readonly effort: Effort;
}

/** The land cut into patches that share their corners, so that each can be left out of a picture by itself. */
function landPatches(terrain: Terrain): THREE.BufferGeometry[] {
  const whole = groundGeometry(terrain);
  const index = whole.getIndex()!.array;
  const position = whole.getAttribute('position');
  const half = -position.getX(0);
  const patches: number[][] = Array.from({ length: LAND_PATCHES ** 2 }, () => []);
  const of = (value: number) => Math.min(LAND_PATCHES - 1, Math.floor(((value + half) / (2 * half)) * LAND_PATCHES));
  for (let i = 0; i < index.length; i += 3) {
    patches[of(position.getZ(index[i])) * LAND_PATCHES + of(position.getX(index[i]))].push(index[i], index[i + 1], index[i + 2]);
  }
  const corner = new THREE.Vector3();
  return patches.map((patch) => {
    const geometry = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(Uint32Array.from(patch), 1));
    for (const name of ['position', 'normal', 'color']) geometry.setAttribute(name, whole.getAttribute(name));
    // Three.js would measure every corner of the land, not just this patch's.
    const box = new THREE.Box3();
    for (const i of patch) box.expandByPoint(corner.fromBufferAttribute(position, i));
    geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    return geometry;
  });
}

function trees({ trees: planted }: Terrain, material: THREE.Material): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(treeGeometry(), material, planted.length);
  const matrix = new THREE.Matrix4();
  const tint = new THREE.Color();
  planted.forEach((tree, i) => {
    const vary = (i * 0.618034) % 1;
    matrix.makeRotationY(vary * Math.PI).scale(new THREE.Vector3().setScalar(tree.height));
    matrix.setPosition(tree.x, tree.ground - 0.15, -tree.y);
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, tint.setHSL(0.27 + vary * 0.07, 0.34, 0.2 + ((i * 0.7548) % 1) * 0.08));
  });
  return mesh;
}

/** A dark sheet across a door in the open, for when the room behind it is not drawn. It faces out. */
function darkDoor({ from, to, width, foot, springing, top }: OuterDoor, material: THREE.Material): THREE.Mesh {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const line = holeLine(length, { width: width + 0.02, springing: springing - foot, top: top - foot + 0.02, sill: 0 });
  const positions = line.flatMap(([s, z]) => [from[0] + ((to[0] - from[0]) * s) / length, foot + z, -(from[1] + ((to[1] - from[1]) * s) / length)]);
  const index = line.slice(2).flatMap((_, i) => [0, i + 1, i + 2]);
  return new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)).setIndex(index), material);
}

export function createCastleView(canvas: HTMLCanvasElement): CastleView {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const dome = createSkyDome();
  const light = createSkyLight(scene, 70);
  scene.add(dome.object);
  const { direct } = light;
  direct.castShadow = true;
  // Fine enough for a window's bars on a computer; a phone's chip gets a quarter of it.
  direct.shadow.mapSize.setScalar(window.matchMedia('(pointer: coarse)').matches ? 2048 : 4096);
  direct.shadow.bias = -0.0006;
  direct.shadow.normalBias = 0.035;
  Object.assign(direct.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 5, far: 150 });
  direct.target.position.set(0, 4, 0);

  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, NEAREST, FURTHEST);
  camera.rotation.order = 'YXZ';

  const groundMaterial = createGroundMaterial();
  const waterMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true });
  const treeMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const darkMaterial = new THREE.MeshBasicMaterial({ color: 0x07080b, side: THREE.DoubleSide });
  const materials = createCastleMaterials(1);

  let shown = new THREE.Group();
  let rooms = new Map<string, THREE.Object3D>();
  let outside: THREE.Object3D | undefined;
  let doors: { room: string; sheet: THREE.Mesh }[] = [];
  let sightlines: Sightlines | undefined;
  let stoodAt = '';
  let changed = true;
  let last: View | undefined;
  let sharpness = SHARPEST;
  let [slow, counted] = [0, 0];
  let trial: { sharpness: number; average: number } | undefined;
  let canCut = true;
  const effort: Effort = { triangles: 0, draws: 0, rooms: 0, outside: true };

  const meshesOf = (all: readonly MeshData[]) => all.map((data) => {
    const mesh = new THREE.Mesh(castleGeometry(data), materials.get(data.material));
    mesh.castShadow = true;
    mesh.receiveShadow = data.material !== 'Window glass';
    return mesh;
  });
  const groupOf = (children: THREE.Object3D[]) => {
    const group = new THREE.Group();
    group.add(...children);
    return group;
  };

  /** Gives up pixels for speed, one cut at a time, and takes the last one back if it bought none (a phone held to 30, say). */
  function tuneSharpness(average: number) {
    if (trial && average > trial.average * 0.92) {
      sharpness = trial.sharpness;
      canCut = false;
      resize();
    } else if (canCut && average > SLOW_PICTURE && sharpness > COARSEST) {
      const now = Math.min(window.devicePixelRatio, sharpness);
      trial = { sharpness: now, average };
      sharpness = Math.max(COARSEST, now * 0.8);
      resize();
      return;
    }
    trial = undefined;
  }

  function resize() {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, sharpness));
    renderer.setSize(clientWidth, clientHeight, false);
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    changed = true;
  }
  new ResizeObserver(resize).observe(canvas);

  function showWhatIsSeen(sight: Sight) {
    for (const [id, room] of rooms) room.visible = sight.rooms.has(id);
    outside!.visible = dome.object.visible = sight.outside;
    for (const { room, sheet } of doors) sheet.visible = sight.outside && !sight.rooms.has(room);
    effort.rooms = sight.rooms.size;
    effort.outside = sight.outside;
  }

  return {
    effort,

    show({ plan, dressed, ground }, sky) {
      shown.removeFromParent();
      shown.traverse((object) => {
        if (object instanceof THREE.InstancedMesh) object.dispose();
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
      const seen = turnSky(sky, ground.turn);
      dome.show(seen);
      light.show(seen);
      materials.setGlass(new THREE.Color(seen.gradient.horizon).lerp(new THREE.Color(0xffffff), 0.25));

      sightlines = new Sightlines(dressed.storeys);
      rooms = new Map([...dressed.rooms].map(([id, meshes]) => [id, groupOf(meshesOf(meshes))]));
      const crown = standingCrown(materials.library, dressed.crown);
      dimProp(crown, 0.55);
      rooms.get(plan.rooms.find(({ kind }) => kind === 'topRoom')!.id)!.add(crown);
      doors = sightlines.doors.map((door) => ({ room: door.room, sheet: darkDoor(door, darkMaterial) }));

      const { terrain } = ground;
      const patches = landPatches(terrain).map((geometry) => {
        const mesh = new THREE.Mesh(geometry, groundMaterial);
        mesh.receiveShadow = true;
        return mesh;
      });
      const land = groupOf([
        ...patches, trees(terrain, treeMaterial), new THREE.Mesh(waterGeometry(terrain), waterMaterial),
        new THREE.Mesh(distantHillsGeometry(terrain), groundMaterial), new THREE.Mesh(distantSeaGeometry(terrain), waterMaterial),
      ]);
      land.applyMatrix4(ground.toPlan);
      outside = groupOf([...dressed.outside.flatMap(meshesOf), ...doors.map(({ sheet }) => sheet), land]);
      shown = groupOf([...rooms.values(), outside]);
      scene.add(shown);
      shown.updateMatrixWorld(true);
      shown.traverse((object) => { object.matrixAutoUpdate = object.matrixWorldAutoUpdate = false; });

      // Everything casts its shadow, in sight or not, so this once it is all there. The dark sheets are not things.
      for (const { sheet } of doors) sheet.visible = false;
      renderer.shadowMap.needsUpdate = true;
      camera.position.set(0, 500, 0);
      camera.rotation.set(Math.PI / 2, 0, 0);
      renderer.render(scene, camera);
      stoodAt = '';
      changed = true;
    },

    draw(view, seconds) {
      const same = last && (Object.keys(view) as (keyof View)[]).every((key) => view[key] === last![key]);
      if (!sightlines || (same && !changed)) {
        [slow, counted] = [0, 0];
        return;
      }
      if (seconds < PAUSE) {
        slow += seconds;
        counted++;
      }
      if (slow > 1) {
        tuneSharpness(slow / counted);
        [slow, counted] = [0, 0];
      }
      last = view;
      changed = false;
      // A step of a hand's breadth is worth looking again.
      const place = [view.x, view.y, view.z].map((value) => value.toFixed(1)).join(' ');
      if (place !== stoodAt) {
        stoodAt = place;
        showWhatIsSeen(sightlines.from(view.x, -view.z, view.y - 0.8));
      }
      camera.position.set(view.x, view.y, view.z);
      camera.rotation.set(view.pitch, view.yaw, 0);
      renderer.render(scene, camera);
      effort.triangles = renderer.info.render.triangles;
      effort.draws = renderer.info.render.calls;
    },
  };
}
