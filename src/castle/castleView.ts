// What the player sees of the castle. Only the rooms in sight are drawn, and the outside and the land only when some of
// the outside is in sight; only its cloths and flames move, so its shadows are drawn once. It has to run on a phone.
import * as THREE from 'three';
import type { View } from '../player/walk';
import { distantHillsGeometry, distantSeaGeometry } from '../render/distantHillsView';
import { createSkyLight } from '../render/skyLight';
import { createSkyDome, skyward } from '../render/skyDome';
import { createGroundMaterial, groundGeometry, treeGeometry, waterGeometry } from '../render/terrainView';
import type { Sky } from '../sky/sky';
import type { Terrain } from '../terrain/terrain';
import { glassMaterials, lightInRoom } from './castleLight';
import { castleGeometry, createCastleMaterials } from './castleMaterials';
import { placeCloths } from './cloths';
import { createClothsView, type ClothsView } from './clothsView';
import type { Castle } from './createCastle';
import { standingCrown } from './crown';
import { turnSky } from './ground';
import { designsFor, glassSheetTexture, paintTile, tileTexture } from './glassSheet';
import { holeLine } from './halfWall';
import { createLampShapes, createLampsView, type LampShapes, type LampsView } from './lampsView';
import type { MeshData } from './meshData';
import { createShafts, FEWER_SHAFTS, MOST_SHAFTS, type Shafts } from './shafts';
import { looksOut, Sightlines, type OuterDoor, type Sight } from './sight';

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

/** Seconds between pictures while the player stands still. */
const STILL_PICTURE = 1 / 24;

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
  const isPhone = window.matchMedia('(pointer: coarse)').matches;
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
  direct.shadow.mapSize.setScalar(isPhone ? 2048 : 4096);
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
  let lampShapes: LampShapes | undefined;
  let lamps: LampsView | undefined;
  let shafts: Shafts | undefined;
  let cloths: ClothsView | undefined;
  /** What to free when the next castle comes: the glass and its pictures. */
  let glassToFree: { dispose(): void }[] = [];
  /** The colours of the glass that sunlight has come through, as seen from the sun. */
  const sunThroughGlass = new THREE.WebGLRenderTarget(direct.shadow.mapSize.x / 2, direct.shadow.mapSize.y / 2, { depthBuffer: true });
  let [time, drawnAt] = [0, 0];
  let stoodAt = '';
  let changed = true;
  let last: View | undefined;
  let sharpness = SHARPEST;
  let [slow, counted] = [0, 0];
  let trial: { sharpness: number; average: number } | undefined;
  let canCut = true;
  const effort: Effort = { triangles: 0, draws: 0, rooms: 0, outside: true };

  const isGlass = ({ material }: MeshData) => material === 'Stained glass' || material === 'Stained glass from outside';
  const meshesOf = (all: readonly MeshData[]) => all.map((data) => {
    const mesh = new THREE.Mesh(castleGeometry(data), materials.get(data.material));
    // Glass lets the light through.
    mesh.castShadow = mesh.receiveShadow = !isGlass(data);
    mesh.name = data.material;
    return mesh;
  });

  /** Draws the glass from where the sun is, on white: what light has come through it takes its colours from this. */
  function mapSunThroughGlass(sheet: THREE.Texture, panes: THREE.Mesh[]) {
    const plain = new THREE.MeshBasicMaterial({ map: sheet, side: THREE.DoubleSide, fog: false });
    const glass = new THREE.Scene();
    glass.background = new THREE.Color(0xffffff);
    for (const { geometry } of panes) glass.add(new THREE.Mesh(geometry, plain));
    renderer.setRenderTarget(sunThroughGlass);
    renderer.render(glass, direct.shadow.camera);
    renderer.setRenderTarget(null);
    plain.dispose();
    materials.light.setSunThroughGlass(sunThroughGlass.texture);
  }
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
    // For the size of the dust.
    camera.userData.pixelsHigh = clientHeight * renderer.getPixelRatio();
    changed = true;
  }
  new ResizeObserver(resize).observe(canvas);

  let sight: Sight | undefined;

  function showWhatIsSeen() {
    if (!sight) return;
    for (const [id, room] of rooms) room.visible = sight.rooms.has(id);
    for (const { room, sheet } of doors) sheet.visible = sight.outside && !sight.rooms.has(room);
    const eye = { x: last!.x, y: last!.y, z: last!.z };
    lamps!.showFor(sight.rooms, sight.outside, eye);
    shafts!.showFor(sight.rooms, eye);
    effort.rooms = sight.rooms.size;
  }

  return {
    effort,

    show({ plan, dressed, ground }, sky) {
      shown.removeFromParent();
      shown.traverse((object) => {
        if (object instanceof THREE.InstancedMesh) object.dispose();
        if (object instanceof THREE.Mesh) object.geometry.dispose();
      });
      lamps?.dispose();
      shafts?.dispose();
      cloths?.dispose();
      for (const one of glassToFree) one.dispose();
      const seen = turnSky(sky, ground.turn);
      dome.show(seen);
      light.show(seen);
      materials.light.setSky(seen);
      materials.light.setLamps(dressed.lamps, dressed.roomNumbers);

      const designs = designsFor(plan.seed);
      const pictures = dressed.glass.map((tile) => paintTile(tile, designs, 1));
      const sheet = glassSheetTexture(pictures);
      const glass = glassMaterials(sheet);
      glass.setSky(seen, skyward(seen.direct.direction));
      materials.setGlass(glass.inside, glass.outside);
      const tiles = new Map<number, THREE.DataTexture>();
      const pictureOf = (tile: number) => {
        if (!tiles.has(tile)) {
          tiles.set(tile, tileTexture(pictures[tile]));
          glassToFree.push(tiles.get(tile)!);
        }
        return tiles.get(tile)!;
      };
      glassToFree = [sheet, glass.inside, glass.outside];

      sightlines = new Sightlines(dressed.storeys);
      rooms = new Map([...dressed.rooms].map(([id, meshes]) => [id, groupOf(meshesOf(meshes))]));
      const topRoom = plan.rooms.find(({ kind }) => kind === 'topRoom')!.id;
      const crown = standingCrown(materials.library, dressed.crown);
      lightInRoom(crown, materials.light, dressed.roomNumbers.get(topRoom)!, 0.2);
      rooms.get(topRoom)!.add(crown);
      doors = sightlines.doors.map((door) => ({ room: door.room, sheet: darkDoor(door, darkMaterial) }));
      lampShapes ??= createLampShapes(materials.library, materials.light);
      lamps = createLampsView(dressed.lamps, dressed.roomNumbers, lampShapes, materials.library, materials.light, rooms);
      shafts = createShafts(dressed, seen, pictureOf, isPhone ? FEWER_SHAFTS : MOST_SHAFTS);

      cloths = createClothsView(dressed, placeCloths(dressed), seen.wind, materials.light);
      for (const [id, banners] of cloths.inRooms) rooms.get(id)!.add(banners);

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
      const stone = dressed.outside.flatMap(meshesOf);
      outside = groupOf([...stone, ...doors.map(({ sheet }) => sheet), cloths.outside, land]);
      shown = groupOf([...rooms.values(), outside, lamps.object]);
      scene.add(shown);
      light.direct.updateMatrixWorld();
      shown.updateMatrixWorld(true);
      shown.traverse((object) => { object.matrixAutoUpdate = object.matrixWorldAutoUpdate = false; });
      // These come and go, and set their own places.
      shafts.object.matrixWorldAutoUpdate = true;
      shown.add(shafts.object);

      // Everything casts its shadow, in sight or not, so this once it is all there. The dark sheets are not things.
      for (const { sheet } of doors) sheet.visible = false;
      renderer.shadowMap.needsUpdate = true;
      camera.position.set(0, 500, 0);
      camera.rotation.set(Math.PI / 2, 0, 0);
      renderer.render(scene, camera);
      mapSunThroughGlass(sheet, stone.filter(({ name }) => name === 'Stained glass from outside'));
      stoodAt = '';
      changed = true;
    },

    draw(view, seconds) {
      const same = last && (Object.keys(view) as (keyof View)[]).every((key) => view[key] === last![key]);
      if (!sightlines) return;
      time += Math.min(seconds, PAUSE);
      // Standing still, only the flames, the cloths and the dust move, which needs fewer pictures. It spares a phone's battery.
      if (same && !changed && time - drawnAt < STILL_PICTURE) return;
      const isStill = same && !changed;
      drawnAt = time;
      if (seconds < PAUSE && !isStill) {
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
        sight = sightlines.from(view.x, -view.z, view.y - 0.8);
        showWhatIsSeen();
      }
      // The outside is most of what there is to draw, so it is left out when no way out is in front of the player.
      effort.outside = looksOut(sight!, view, Math.atan(Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2)) * camera.aspect));
      outside!.visible = dome.object.visible = effort.outside;
      camera.position.set(view.x, view.y, view.z);
      camera.rotation.set(view.pitch, view.yaw, 0);
      camera.updateMatrixWorld();
      materials.light.flicker(time);
      lamps!.burn(time);
      cloths!.blow(time);
      shafts!.draw(time, camera);
      renderer.render(scene, camera);
      effort.triangles = renderer.info.render.triangles;
      effort.draws = renderer.info.render.calls;
    },
  };
}
