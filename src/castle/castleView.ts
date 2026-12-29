// What the player sees of the castle. Only the rooms in sight are drawn, and the outside and the land only when some of
// the outside is in sight; only its cloths and flames move, so its shadows are drawn once. It has to run on a phone.
import * as THREE from 'three';
import { EYE_HEIGHT, FIELD_OF_VIEW } from '../player/measures';
import type { View } from '../player/walk';
import { createWind } from '../props/cloths';
import { createSkyLight } from '../render/skyLight';
import { createSkyDome, skyward } from '../render/skyDome';
import { PLANT_TINTS } from '../render/grassColours';
import { createGroundMaterial } from '../render/terrainView';
import type { Sky } from '../sky/sky';
import { lightByCarried } from './carriedLight';
import { glassMaterials } from './castleLight';
import { liesOn, ON_GROUND, ON_TREES, ROCK_FROM } from './snow';
import { OUTDOORS } from './doors';
import type { Extent } from './extents';
import type { FeatureView } from './feature';
import { FEATURES, lightsOf, propsOf } from './features';
import { takenDown } from './ownLeaves';
import { createFurnishingsView, type FurnishingsView, type ModelStore } from './furnishingsView';
import type { HeldLight } from './carriedLight';
import type { CastleMaterials } from './castleMaterials';
import type { CastleShape } from './createCastle';
import { heistInPlay } from '../heist/live';
import { turnSky } from './ground';
import { glassSheetTexture, tileTexture } from './glassSheet';
import { SHEET } from './glassTiles';
import { createBatch, type Batch, type Stretch } from './batch';
import { createBladeMaterial, createTuftsView, GRASS, GRASS_ON_PHONE, layTurf, type TuftsView } from './grassView';
import { holeLine } from './halfWall';
import { isIndoors, type Storeys } from './storeys';
import { entrancesOf, inFrame } from './entrances';
import { isKept, toGroundsMap } from './grounds';
import { createLandView, type LandView } from './landView';
import type { Surface } from '../materials/surface';
import type { Glass } from './tasks';
import { LOOK_AGAIN } from './outlook';
import { curtainsInTheSun } from './sleepersInTheSun';
import { createShafts, FEWER_SHAFTS, MOST_SHAFTS, type Shafts } from './shafts';
import { toPitsMap } from './pits';
import { passageCover } from './secretPassage';
import { createStoneView, type StoneView } from './stoneView';
import { coverWithLid } from './lid';
import { facingOf, looksOut, sightBy, Sightlines, sightlinesOf, sightOfAll, type OuterDoor, type Sight } from './sight';

/** Nearer than the player's side ever is to a wall. */
const NEAREST = 0.04;
const FURTHEST = 2200;
/** Shadows reach this far round the middle of the castle: all of it, and the ground its shadow mostly falls on. */
const SHADOW_REACH = 34;
const SHARPEST = 2;
const COARSEST = 0.75;
/** Pictures slower than this, on average over a second, are tried with fewer pixels. */
const SLOW_PICTURE = 1 / 45;
/** A gap longer than this is a pause (loading, or a hidden page), not a slow picture. */
const PAUSE = 0.25;

/** Seconds between pictures while the player stands still. */
const STILL_PICTURE = 1 / 24;

/** Small things are shown this much further round than the camera sees, and chosen again when it has turned half as far, in radians. */
const TURN_AGAIN = 0.2;

/** What the last picture took. */
export interface Effort { triangles: number; draws: number; rooms: number; outside: boolean }

/** What is painted for one castle: its glass, and what its features `paint`, by their names. */
export interface CastlePictures { glass: Promise<Glass>; features: ReadonlyMap<string, Promise<Surface>> }

export interface CastleView {
  /**
   * The pictures may still be on their way: they are waited for only where they are needed.
   *
   * Puts a castle together, a little at a time so that the page goes on, and then shows it in place of the last one.
   * `isWanted` says, along the way, whether it still should.
   */
  show(castle: CastleShape, pictures: CastlePictures, sky: Sky, isWanted?: () => boolean): Promise<void>;
  /** Puts the furnishings in the rooms of the castle shown. All its models must be in the store. */
  furnish(castle: CastleShape, store: ModelStore): Promise<void>;
  /**
   * Draws from a place, if anything has changed since the last picture. `seconds` is how long that one stood. `carrier`
   * is the eye of whoever holds the player's light, if that is not where the picture is drawn from (in third person).
   * `zoom` above 1 narrows the view, as down a sight; what is in sight is still worked out for the whole of it.
   */
  draw(view: View, seconds: number, carrier?: View, zoom?: number): void;
  /**
   * Puts something that moves in the scene, the player's own body, lit as the land is and shaded indoors, where the sky
   * does not reach it. It moves itself, and is where `carrier` is.
   */
  addFigure(object: THREE.Object3D, material: THREE.MeshLambertMaterial): void;
  /** Makes the next `draw` draw, even if nothing has changed: for a picture that must be copied as it is drawn. */
  redrawNext(): void;
  /** The triangles, nine numbers each, of the furnishings near a place in the castle shown. */
  furnishingsNear(at: { x: number; y: number; z: number }, reach: number): Float32Array;
  /** Which light the player carries, from the next picture on. */
  hold(light: HeldLight): void;
  readonly effort: Effort;
}

const CANDLELIT = new THREE.Color(0xffae6a).multiplyScalar(0.012);
/** How much of the sky's light a figure has under a roof, where the stone has only what comes in at the windows. */
const FIGURE_INDOORS = 0.55;

/** One castle, as it is drawn. */
interface Shown {
  dressed: CastleShape['dressed'];
  object: THREE.Group;
  rooms: Map<string, THREE.Object3D>;
  outside: THREE.Object3D;
  /** The dark sheets in the doors that lead out of rooms, drawn at once. */
  sheets: { batch: Batch; parts: readonly Stretch[] };
  sightlines: Sightlines;
  stone: StoneView;
  storeys: Storeys;
  shafts: Shafts;
  land: LandView;
  tufts: TuftsView;
  features: FeatureView[];
  /** The props of each feature that has some. */
  props: FurnishingsView[];
  /** Draws the shadows, and the colours of the light through the glass, of all of it whatever is in sight. */
  drawSunlight(): void;
  dispose(): void;
}

/** How long the work goes on before a picture may be drawn, in milliseconds (#267). */
const SLICE = 40;
/** When a picture could last be drawn. */
let pausedAt = 0;
/**
 * Lets a picture be drawn between two pieces of the work, once the work has gone on for `SLICE`: a pause after each piece,
 * however small, let the tavern's picture in each time, and on a slow phone each of those takes a long while (#267).
 */
const pause = () => (performance.now() - pausedAt < SLICE ? Promise.resolve() : new Promise<void>((resolve) => setTimeout(() => { pausedAt = performance.now(); resolve(); })));

/** Dark sheets across the doors in the open, for when the rooms behind them are not drawn. They face out. */
function darkDoors(doors: readonly OuterDoor[], material: THREE.Material): Shown['sheets'] {
  const [positions, index]: number[][] = [[], []];
  const parts = doors.map(({ from, to, width, foot, springing, top }): Stretch => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const line = holeLine(length, { width: width + 0.02, springing: springing - foot, top: top - foot + 0.02, sill: 0 });
    const [first, start] = [positions.length / 3, index.length];
    for (const [s, z] of line) positions.push(from[0] + ((to[0] - from[0]) * s) / length, foot + z, -(from[1] + ((to[1] - from[1]) * s) / length));
    for (let i = 2; i < line.length; i++) index.push(first, first + i - 1, first + i);
    return { from: start, count: index.length - start };
  });
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)).setIndex(new THREE.Uint32BufferAttribute(index, 1));
  const batch = createBatch(geometry, material);
  batch.mesh.name = 'Dark doors';
  return { batch, parts };
}

/**
 * Where the shadows are drawn. Three.js would make this itself, with a picture in full colour beside the depths that nobody
 * ever looks at: 16 MB of a phone's memory (#267). A target must have some colour, so it is of one channel. The rest is as
 * WebGLShadowMap has it for its usual shadows, whose type is therefore not to be changed.
 */
function depthOnly({ x: width, y: height }: THREE.Vector2): THREE.WebGLRenderTarget {
  const depthTexture = new THREE.DepthTexture(width, height, THREE.UnsignedIntType);
  depthTexture.format = THREE.DepthFormat;
  depthTexture.compareFunction = THREE.LessEqualCompare;
  depthTexture.minFilter = depthTexture.magFilter = THREE.LinearFilter;
  return new THREE.WebGLRenderTarget(width, height, { format: THREE.RedFormat, depthTexture });
}

/** Remembers which parts of something are drawn, and how much of each. Gives what makes it so again. */
function howItIsShown(object: THREE.Object3D): () => void {
  const parts: (() => void)[] = [];
  object.traverse((one) => {
    const { visible } = one;
    const [range, count] = one instanceof THREE.Mesh ? [{ ...(one.geometry as THREE.BufferGeometry).drawRange }, one instanceof THREE.InstancedMesh ? one.count : 0] : [undefined, 0];
    parts.push(() => {
      one.visible = visible;
      if (range) (one as THREE.Mesh).geometry.setDrawRange(range.start, range.count);
      if (one instanceof THREE.InstancedMesh) one.count = count;
    });
  });
  return () => { for (const part of parts) part(); };
}

export function createCastleView(canvas: HTMLCanvasElement, materials: CastleMaterials): CastleView {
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
  direct.shadow.map = depthOnly(direct.shadow.mapSize);
  direct.shadow.bias = -0.0006;
  direct.shadow.normalBias = 0.035;
  Object.assign(direct.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 5, far: 150 });
  // Three.js does this as it makes the map, which is made already.
  direct.shadow.camera.updateProjectionMatrix();
  direct.target.position.set(0, 4, 0);

  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, NEAREST, FURTHEST);
  camera.rotation.order = 'YXZ';

  const groundMaterial = createGroundMaterial();
  const grassLook = isPhone ? GRASS_ON_PHONE : GRASS;
  const turf = layTurf(groundMaterial, materials.library, grassLook);
  const grassWind = createWind();
  const blades = createBladeMaterial(grassWind, grassLook);
  const waterMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true });
  const treeMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const landMaterials = { ground: groundMaterial, water: waterMaterial, trees: treeMaterial };
  for (const material of [groundMaterial, blades.material, waterMaterial, treeMaterial]) lightByCarried(material, materials.light.uniforms);
  liesOn(groundMaterial, materials.light.uniforms, ON_GROUND);
  liesOn(treeMaterial, materials.light.uniforms, ON_TREES);
  const darkMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });

  let shown: Shown | undefined;
  /** The materials of the figures, and how much of the sky they have now. */
  const figures: THREE.MeshLambertMaterial[] = [];
  let figureShade = 1;
  const views = FEATURES.flatMap(({ name, view }) => (view ? [{ name, stage: view({ materials, isPhone, camera }) }] : []));
  /** The colours of the glass that sunlight has come through, as seen from the sun. */
  const sunThroughGlass = new THREE.WebGLRenderTarget(direct.shadow.mapSize.x / 2, direct.shadow.mapSize.y / 2, { depthBuffer: true });
  let [time, drawnAt] = [0, 0];
  let stoodAt = '';
  const lookedFrom = new THREE.Vector3();
  let changed = true;
  /** How far open the doors were that are only shut (src/heist/latched.ts), all of them together, and how many wide open, in the last picture. */
  let [doorsWere, wideWere] = [0, 0];
  let isResized = true;
  let last: View | undefined;
  let sharpness = SHARPEST;
  let [slow, counted] = [0, 0];
  let trial: { sharpness: number; average: number } | undefined;
  let canCut = true;
  const effort: Effort = { triangles: 0, draws: 0, rooms: 0, outside: true };

  /** Draws the glass from where the sun is, on white: what light has come through it takes its colours from this. */
  /** `curtains` are cloths that hang behind some of it, and keep the sun out: furniture casts no shadow of its own. */
  function mapSunThroughGlass(sheet: THREE.Texture, panes: THREE.Mesh[], curtains: THREE.BufferGeometry[]) {
    const plain = new THREE.MeshBasicMaterial({ map: sheet, side: THREE.DoubleSide, fog: false });
    const glass = new THREE.Scene();
    glass.background = new THREE.Color(0xffffff);
    for (const { geometry } of panes) glass.add(new THREE.Mesh(geometry, plain));
    const cloth = new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide, fog: false });
    for (const geometry of curtains) glass.add(new THREE.Mesh(geometry, cloth));
    renderer.setRenderTarget(sunThroughGlass);
    renderer.render(glass, direct.shadow.camera);
    renderer.setRenderTarget(null);
    for (const one of [plain, cloth, ...curtains]) one.dispose();
    materials.light.setSunThroughGlass(sunThroughGlass.texture);
  }
  // The shadows and the glass's colours are drawn once, and are gone when a phone takes the graphics away and gives them
  // back. Three.js, which hears of it first, draws all else again by itself.
  canvas.addEventListener('webglcontextrestored', () => {
    shown?.drawSunlight();
    stoodAt = '';
    changed = true;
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
    // For the size of the dust.
    camera.userData.pixelsHigh = clientHeight * renderer.getPixelRatio();
    changed = isResized = true;
  }
  new ResizeObserver(resize).observe(canvas);

  let sight: Sight | undefined;
  /** What the camera sees and a little more, for the turn the player may make before it is worked out again. */
  const wide = new THREE.PerspectiveCamera();
  const inFront = new THREE.Frustum();
  const lookedAlong = { yaw: 0, pitch: 0 };
  let lookedFromInside: View['sightFrom'];
  /** And what whoever is played was in then. */
  let lookedIn: ReturnType<Storeys['under']>;
  let lookedFromToo: View['alsoFrom'];

  /** Shows what is in sight and in front of the player: stone, land, pieces and lamps. */
  function showParts({ rooms: groups, sheets, stone, land, sightlines, features, props }: Shown, view: View, half: number) {
    const { x, y, z, yaw, pitch } = view;
    const { rooms, seesInRoom } = sight!;
    // As in `draw`, but for the turn that may come.
    const outside = looksOut(sight!, view, half + TURN_AGAIN);
    const upwards = Math.max(FIELD_OF_VIEW, camera.fov);
    const upright = THREE.MathUtils.degToRad(upwards / 2);
    wide.fov = upwards + 2 * THREE.MathUtils.radToDeg(TURN_AGAIN);
    // Wider by the same angle to each side.
    wide.aspect = Math.tan(Math.min(1.5, half + TURN_AGAIN)) / Math.tan(upright + TURN_AGAIN);
    wide.near = NEAREST;
    wide.far = FURTHEST;
    wide.updateProjectionMatrix();
    wide.position.set(x, y, z);
    wide.rotation.set(pitch, yaw, 0, 'YXZ');
    wide.updateMatrixWorld();
    inFront.setFromProjectionMatrix(wide.projectionMatrix.clone().multiply(wide.matrixWorldInverse));
    const near = new THREE.Sphere();
    const isInFront = (ball: THREE.Sphere) => {
      near.copy(ball).radius += LOOK_AGAIN;
      return inFront.intersectsSphere(near);
    };
    const sees = (room: string | null, ball: THREE.Sphere) => {
      const { center: { x: px, y: height, z: pz }, radius } = ball;
      if (!isInFront(ball)) return false;
      return room === null || room === OUTDOORS ? outside && sightlines.outlook.seesBall(px, -pz, height, radius) : seesInRoom(room, px, -pz, height, radius);
    };
    const { outlook, doorsAt, doors } = sightlines;
    const seesOutside = (extent: Extent) => outside && outlook.sees(extent);
    for (const [id, group] of groups) group.visible = rooms.has(id);
    stone.showFor(rooms, new THREE.Vector3(x, y, z), (room, ball) => (room === null ? outside && isInFront(ball) : sees(room, ball)), seesOutside);
    if (outside) {
      sheets.batch.show(sheets.parts.filter((_, i) => !rooms.has(doors[i].room) && outlook.sees(doorsAt[i])));
      land.showParts((ball, extent) => isInFront(ball) && outlook.sees(extent));
    }
    const eye = { x, y, z };
    for (const one of features) one.showFor?.({ rooms, outside, eye, sees });
    // Doors in the open are in no room.
    const places = outside ? new Set([...rooms, OUTDOORS]) : rooms;
    for (const one of props) one.showFor(places, eye, sees);
  }

  function showWhatIsSeen({ shafts, land, tufts }: Shown) {
    if (!sight) return;
    const eye = { x: last!.x, y: last!.y, z: last!.z };
    shafts.showFor(sight.rooms, eye);
    land.showFor(eye);
    tufts.showFor(eye);
    effort.rooms = sight.rooms.size;
  }

  return {
    effort,

    async show(castle, painted, sky, isWanted = () => true) {
      const { plan, dressed, land: made, turn, toPlan, stoneOnLand, grounds, pits } = castle;
      const seen = turnSky(sky, turn);
      const toFree: { dispose(): void }[] = [];
      const sheet = glassSheetTexture(new Uint8Array(0));
      const glass = glassMaterials(sheet);
      glass.setSky(seen, skyward(seen.direct.direction), plan.recipe.household);
      toFree.push(sheet, glass.inside, glass.outside);
      const own = { 'Stained glass': glass.inside, 'Stained glass from outside': glass.outside };
      const sightlines = sightlinesOf(dressed);
      const rooms = new Map([...dressed.rooms.keys()].map((id) => [id, new THREE.Group()]));
      const sheets = darkDoors(sightlines.doors, darkMaterial);
      const stone = createStoneView(dressed.rooms, [...dressed.outside, stoneOnLand].flat(), (name) => (name === 'Stained glass' || name === 'Stained glass from outside' ? own[name] : materials.get(name)));
      await pause();

      const { sheet: pixels, pictures } = await painted.glass;
      sheet.image = { data: pixels, width: SHEET.width, height: SHEET.height };
      const tiles = new Map<number, THREE.DataTexture>();
      const pictureOf = (tile: number) => {
        if (!tiles.has(tile)) {
          tiles.set(tile, tileTexture(pictures[tile]));
          toFree.push(tiles.get(tile)!);
        }
        return tiles.get(tile)!;
      };
      renderer.initTexture(sheet);
      await pause();

      const shafts = createShafts(dressed, seen, pictureOf, isPhone ? FEWER_SHAFTS : MOST_SHAFTS);
      await pause();

      const features: FeatureView[] = [];
      for (const { name, stage } of views) {
        features.push(stage({ castle, sky: seen, rooms, picture: await painted.features.get(name) }));
        await pause();
      }

      const [front] = entrancesOf(plan);
      const land = createLandView(made, toPlan, landMaterials);
      const tufts = createTuftsView(made, { ...dressed, garden: { ...dressed.garden, covered: [...dressed.garden.covered, ...passageCover(castle.onLand['secret passage'])] } }, toPlan, seen.season, blades.material, grassLook, grounds ? (x, y) => isKept(grounds, ...(inFrame(front, x, y) as [number, number])) : undefined);
      // The blades of grass are under the snow.
      tufts.object.visible = !seen.hasSnow;
      const outside = groupOf([sheets.batch.mesh, ...features.flatMap(({ outside: own }) => own ?? []), land.object, tufts.object]);
      const object = groupOf([...rooms.values(), ...stone.meshes, outside, ...features.flatMap(({ object: own }) => own ?? [])]);
      // Before its shaders are made, so that taking a room's lid off later costs nothing then (lid.ts).
      coverWithLid(object, object.getObjectByName('Minigame'));
      object.updateMatrixWorld(true);
      object.traverse((one) => { one.matrixAutoUpdate = one.matrixWorldAutoUpdate = false; });
      // These come and go, and set their own places.
      shafts.object.matrixWorldAutoUpdate = true;
      object.add(shafts.object);
      const next: Shown = {
        dressed, object, rooms, outside, sheets, sightlines, storeys: dressed.storeys, stone, shafts, land, tufts, features, props: [],
        drawSunlight() {},
        dispose() {
          object.traverse((one) => {
            if (one instanceof THREE.InstancedMesh) one.dispose();
            if (one instanceof THREE.Mesh) one.geometry.dispose();
          });
          for (const one of [shafts, land, tufts, ...next.props, ...toFree]) one.dispose();
          for (const one of features) one.dispose?.();
        },
      };
      // The graphics chip's own programs, which take the longest the first time. Browsers that can, make them on the side.
      await renderer.compileAsync(object, camera, scene);
      await pause();
      if (!isWanted()) {
        next.dispose();
        return;
      }

      // All at once from here, for the new castle's light must not fall on the old one.
      if (shown) {
        shown.object.removeFromParent();
        shown.dispose();
      }
      shown = next;
      dome.show(seen);
      light.show(seen);
      turf.setSeason(seen.season);
      turf.setGrounds(grounds && { map: grounds.map, toMap: toGroundsMap(front, toPlan) });
      turf.setPits(pits && { map: pits, toMap: toPitsMap(toPlan) });
      blades.setSeason(seen.season);
      (materials.get('Ledge plants') as THREE.MeshLambertMaterial).color.setRGB(...PLANT_TINTS[seen.season]);
      materials.setSeason(seen.season);
      grassWind.set(seen.wind, dressed.cloths.windWay);
      materials.light.setSky(seen, plan.recipe.household);
      materials.light.uniforms.snowRock.value = toPlan.clone().invert().elements[13] + ROCK_FROM;
      // A room seen from too far off to look into: a little of the sky, and a little candlelight.
      darkMaterial.color.setHex(seen.ambient.sky).multiplyScalar(seen.ambient.strength * 0.03).add(CANDLELIT);
      materials.light.setLamps(lightsOf(dressed), dressed.roomNumbers, castle.snuffed, new Set(dressed.candlelit.map(({ room }) => room)));
      scene.add(object);
      light.direct.updateMatrixWorld();
      // Everything casts its shadow, in sight or not, so this once it is all there. The dark sheets are not things.
      sheets.batch.mesh.visible = false;
      const asItIsWhole = howItIsShown(object);
      next.drawSunlight = () => {
        const asItWas = howItIsShown(object);
        asItIsWhole();
        for (const one of features) one.showAll?.();
        for (const one of next.props) one.object.visible = false;
        renderer.shadowMap.needsUpdate = true;
        camera.position.set(0, 500, 0);
        camera.rotation.set(Math.PI / 2, 0, 0);
        renderer.render(scene, camera);
        mapSunThroughGlass(sheet, stone.meshes.filter(({ name }) => name === 'Stained glass from outside'), curtainsInTheSun(dressed, seen.direct.direction));
        asItWas();
      };
      next.drawSunlight();
      stoodAt = '';
      changed = true;
    },

    furnishingsNear: (at, reach) => new Float32Array((shown?.props ?? []).flatMap((one) => one.near(at, reach))),

    async furnish({ dressed, snuffed }, store) {
      const into = shown;
      if (!into) return;
      const props = propsOf(dressed).map(({ name, props: own }) => createFurnishingsView(own, dressed.propLight[name], dressed.roomNumbers, store, snuffed, name === 'doors' ? () => takenDown(dressed) : undefined));
      const all = groupOf(props.map(({ object }) => object));
      all.traverse((one) => { one.matrixAutoUpdate = one.matrixWorldAutoUpdate = false; });
      coverWithLid(all);
      await renderer.compileAsync(all, camera, scene);
      if (into !== shown) {
        for (const one of props) one.dispose();
        return;
      }
      into.props = props;
      into.object.add(all);
      stoodAt = '';
      changed = true;
    },

    addFigure(object, material) {
      lightByCarried(material, materials.light.uniforms);
      figures.push(material);
      scene.add(object);
    },

    redrawNext() { changed = true; },
    hold(light) { materials.light.hold(light); },
    draw(view, seconds, carrier = view, aimed = 1) {
      const zoom = aimed * (view.zoom ?? 1);
      const fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2)) / (view.isWide ? zoom : Math.max(1, zoom))));
      if (Math.abs(fov - camera.fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
        changed = true;
      }
      const same = last && (Object.keys(view) as (keyof View)[]).every((key) => view[key] === last![key]);
      if (!shown) return;
      time += Math.min(seconds, PAUSE);
      // A door on its hinges moves in every picture, though nobody else does.
      const doors = heistInPlay(shown.dressed)?.latched ?? [];
      const doorsNow = doors.reduce((sum, { share }) => sum + share, doors.length);
      const wide = doors.filter(({ share }) => share === 1).length;
      if (doorsNow !== doorsWere) changed = true;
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
      const place = [view.x, view.y, view.z].map((value) => value.toFixed(1)).join(' ');
      // All of a narrower picture's usual width, and of a wider one's own.
      const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(Math.max(FIELD_OF_VIEW, fov) / 2)) * camera.aspect);
      const turned = Math.max(Math.abs(Math.atan2(Math.sin(view.yaw - lookedAlong.yaw), Math.cos(view.yaw - lookedAlong.yaw))), Math.abs(view.pitch - lookedAlong.pitch));
      const playedIn = shown.storeys.under(carrier.x, carrier.y - EYE_HEIGHT, carrier.z);
      // A door that is shut has nothing behind it to draw, and one that begins to open has; and once it is wide open it is drawn with the castle's others.
      const isDoorMoved = shown.sightlines.shut(doors.flatMap(({ door, share }) => (share === 0 ? [door] : []))) || wide !== wideWere;
      [doorsWere, wideWere] = [doorsNow, wide];
      const isOld = isDoorMoved || stoodAt === '' || playedIn !== lookedIn || isResized || view.sightFrom !== lookedFromInside || view.alsoFrom !== lookedFromToo || turned > TURN_AGAIN / 2 || Math.hypot(view.x - lookedFrom.x, view.y - lookedFrom.y, view.z - lookedFrom.z) > LOOK_AGAIN;
      if (isOld) {
        lookedFrom.set(view.x, view.y, view.z);
        Object.assign(lookedAlong, { yaw: view.yaw, pitch: view.pitch });
        // Not all round, for that would take three times as long; but all round from inside a room whose lid is off.
        const { sightFrom: from } = view;
        lookedFromInside = from;
        lookedFromToo = view.alsoFrom;
        lookedIn = playedIn;
        sight = from ? shown.sightlines.from(from.x, -from.z, from.y - EYE_HEIGHT, from.y) : sightBy(shown.sightlines, shown.storeys, view, carrier, facingOf(view, half + TURN_AGAIN));
        // From several rooms at once, what any of them sees.
        const { sightlines } = shown;
        if (from && view.alsoFrom?.length) sight = sightOfAll([sight, ...view.alsoFrom.map((one) => sightlines.from(one.x, -one.z, one.y - EYE_HEIGHT, one.y))]);
      }
      // A step of a hand's breadth is worth choosing again how finely to draw what is near.
      if (place !== stoodAt) {
        stoodAt = place;
        showWhatIsSeen(shown);
        showParts(shown, view, half);
      } else if (isOld) showParts(shown, view, half);
      isResized = false;
      // The outside is most of what there is to draw, so it is left out when no way out is in front of the player.
      effort.outside = looksOut(sight!, view, half);
      shown.outside.visible = dome.object.visible = effort.outside;
      camera.position.set(view.x, view.y, view.z);
      camera.rotation.set(view.pitch, view.yaw, 0);
      camera.updateMatrixWorld();
      materials.light.flicker(time);
      materials.light.carry(carrier, camera);
      // Into the shade of a roof over a few steps, as eyes would take it.
      figureShade += ((isIndoors(playedIn) ? FIGURE_INDOORS : 1) - figureShade) * (1 - Math.exp(-4 * Math.min(seconds, PAUSE)));
      for (const material of figures) material.color.setScalar(figureShade);
      for (const one of shown.features) one.move?.(time);
      grassWind.blow(time);
      materials.flow(time);
      for (const one of shown.props) one.burn(time);
      shown.shafts.draw(time, camera);
      renderer.render(scene, camera);
      effort.triangles = renderer.info.render.triangles;
      effort.draws = renderer.info.render.calls;
    },
  };
}
