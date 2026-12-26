// What the player sees of the practice ground. One draw for each material, one light with shadows drawn once, and no
// picture drawn while nothing moves: it has to run on a phone.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Tone } from '../architecture/parts';
import { createMaterialLibrary, type MaterialName } from '../materials/library';
import type { View } from '../player/walk';
import {
  createGroundMaterial, createSky, EARTH, groundGeometry, HORIZON, sidesGeometry, treeGeometry, waterGeometry,
} from '../render/terrainView';
import type { Terrain } from '../terrain/terrain';
import type { PracticeGround } from './practiceGround';

const MATERIALS: Record<Tone, MaterialName> = {
  wall: 'Ashlar wall', dressing: 'Carved stone', web: 'Carved stone', floor: 'Flagstone floor', roof: 'Roof slates', figure: 'Tapestry',
};
const SUN = new THREE.Vector3(-0.62, 0.55, 0.42).normalize();
/** Shadows are cast this far round the middle of the castle site: all the buildings, finely, and nothing beyond. */
const SHADOW_REACH = 25;
const SEE_FURTHEST = 420;
/** Upright angle of view. On a phone held sideways this shows about 100° across. */
const FIELD_OF_VIEW = 60;
/** Nearer than the player's side ever is to a wall, so that no wall is cut open by coming up to it. */
const NEAREST = 0.03;

const SHARPEST = 2;
const COARSEST = 0.75;
/** Pictures slower than this, on average over a second, are tried with fewer pixels. */
const SLOW_PICTURE = 1 / 45;
/** A gap longer than this is a pause (loading, or a hidden page), not a slow picture. */
const PAUSE = 0.25;

export interface WalkView {
  show(ground: PracticeGround): void;
  /** Draws from a place, if anything has changed since the last picture. `seconds` is how long that one stood. */
  draw(view: View, seconds: number): void;
}

/**
 * Lays a material flat on every triangle, by the way it faces: across is level, and up is up the wall or the roof. The
 * sketches carry no such coordinates of their own. `span` is the length one repeat covers.
 */
function layFlat(geometry: THREE.BufferGeometry, span: number): void {
  const position = geometry.getAttribute('position');
  const uv = new Float32Array(position.count * 2);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const [normal, across, up] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i += 3) {
    [a, b, c].forEach((corner, k) => corner.fromBufferAttribute(position, i + k));
    normal.subVectors(b, a).cross(up.subVectors(c, a)).normalize();
    across.set(normal.z, 0, -normal.x);
    if (across.length() < 0.01) across.set(1, 0, 0);
    across.normalize();
    up.crossVectors(normal, across);
    [a, b, c].forEach((corner, k) => uv.set([corner.dot(across) / span, corner.dot(up) / span], (i + k) * 2));
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

export function createWalkView(canvas: HTMLCanvasElement): WalkView {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;

  const scene = new THREE.Scene();
  const sky = createSky();
  sky.scale.setScalar(0.25);
  scene.add(sky);
  scene.fog = new THREE.Fog(HORIZON, 60, SEE_FURTHEST * 0.95);
  scene.add(new THREE.HemisphereLight(0xdbe9f7, 0x8c8063, 1.7));
  const sun = new THREE.DirectionalLight(0xffecd0, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, {
    left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 120,
  });
  scene.add(sun, sun.target);
  // From the other side and with no shadows, so that one wall in the shade can be told from the next.
  const fill = new THREE.DirectionalLight(0xc9dcf2, 0.55);
  fill.position.set(0.8, 0.25, -0.35);
  scene.add(fill);

  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, NEAREST, SEE_FURTHEST);
  camera.rotation.order = 'YXZ';

  const groundMaterial = createGroundMaterial();
  const plain = (options: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(options);
  const sidesMaterial = plain({ color: EARTH, side: THREE.DoubleSide });
  const waterMaterial = plain({ vertexColors: true, transparent: true });
  const treeMaterial = plain({ vertexColors: true, side: THREE.DoubleSide });
  const library = createMaterialLibrary(1);
  /** The material's pictures under the simplest light there is, which a phone draws much faster. */
  const stones = new Map<MaterialName, THREE.Material>();
  const stoneOf = (name: MaterialName) => {
    if (!stones.has(name)) {
      const { map, normalMap } = library.get(name);
      stones.set(name, plain({ map, normalMap, side: THREE.DoubleSide }));
    }
    return stones.get(name)!;
  };

  let drawn: THREE.Mesh[] = [];
  let changed = true;
  let last: View | undefined;
  let sharpness = SHARPEST;
  let [slow, counted] = [0, 0];
  /** What the last cut in pixels started from, until it is known whether it helped; and whether to try another. */
  let trial: { sharpness: number; average: number } | undefined;
  let canCut = true;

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

  function trees({ trees: planted }: Terrain): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(treeGeometry(), treeMaterial, planted.length);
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

  return {
    show({ terrain, parts }) {
      for (const mesh of drawn) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
      }
      const buildings = [...new Set(Object.values(MATERIALS))].flatMap((name) => {
        const pieces = parts.filter(({ tone }) => MATERIALS[tone] === name).map(({ geometry }) => {
          const piece = geometry.index ? geometry.toNonIndexed() : geometry.clone();
          piece.clearGroups();
          return piece;
        });
        if (!pieces.length) return [];
        for (const piece of pieces) layFlat(piece, library.span(name));
        const mesh = new THREE.Mesh(mergeGeometries(pieces), stoneOf(name));
        mesh.castShadow = mesh.receiveShadow = true;
        return [mesh];
      });
      const land = new THREE.Mesh(groundGeometry(terrain), groundMaterial);
      land.receiveShadow = true;
      drawn = [
        ...buildings, land, new THREE.Mesh(sidesGeometry(terrain.field), sidesMaterial),
        new THREE.Mesh(waterGeometry(terrain), waterMaterial), trees(terrain),
      ];
      // Nothing here ever moves.
      for (const mesh of drawn) mesh.matrixAutoUpdate = false;
      scene.add(...drawn);
      const { site } = terrain;
      sun.target.position.set(site.x, site.height + 4, -site.y);
      sun.position.copy(sun.target.position).addScaledVector(SUN, 60);
      renderer.shadowMap.needsUpdate = true;
      changed = true;
    },

    draw(view, seconds) {
      const same = last && (Object.keys(view) as (keyof View)[]).every((key) => view[key] === last![key]);
      if (same && !changed) {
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
      camera.position.set(view.x, view.y, view.z);
      camera.rotation.set(view.pitch, view.yaw, 0);
      sky.position.copy(camera.position);
      renderer.render(scene, camera);
    },
  };
}
