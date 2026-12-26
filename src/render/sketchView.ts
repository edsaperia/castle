import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Part, Tone } from '../architecture/parts';
import type { Sketch } from '../architecture/sketches';

const COLOURS: Record<Tone, number> = {
  wall: 0xbdb29a,
  dressing: 0xd9d0ba,
  web: 0xa9a08c,
  floor: 0x938c7e,
  roof: 0x5f6b78,
  figure: 0xa8432f,
};
const SKY = 0xcfd6da;
const GROUND = 0xb6bcae;
/** Edges between faces that turn by less than this are part of a curve, and get no line. */
const CREASE_DEGREES = 28;

export interface SketchView {
  show(sketch: Sketch, covered: boolean): void;
  setCovered(covered: boolean): void;
}

/** `covered` says how many pixels at the top and bottom of the canvas lie under the caption and the buttons. */
export function createSketchView(canvas: HTMLCanvasElement, covered: () => { top: number; bottom: number }): SketchView {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.add(new THREE.HemisphereLight(0xf2f6ff, 0x8a8070, 1.7));
  const sun = new THREE.DirectionalLight(0xfff0d6, 2.3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  scene.add(sun, sun.target);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(300, 48), new THREE.MeshLambertMaterial({ color: GROUND }));
  ground.position.z = -0.07;
  ground.receiveShadow = true;

  const materials = {} as Record<Tone, THREE.Material>;
  for (const tone of Object.keys(COLOURS) as Tone[]) {
    materials[tone] = new THREE.MeshLambertMaterial({
      color: COLOURS[tone], side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    });
  }
  const creases = new THREE.LineBasicMaterial({ color: 0x4a443b, transparent: true, opacity: 0.55 });
  const faint = new THREE.LineBasicMaterial({ color: 0x8b9184 });
  const strong = new THREE.LineBasicMaterial({ color: 0x8c3b2a });

  // The features are in plan coordinates, z upwards; three's y is up. Turning them keeps the plan unmirrored from above.
  const plan = new THREE.Group();
  plan.rotation.x = -Math.PI / 2;
  plan.add(ground);
  scene.add(plan);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 400);
  const controls = new OrbitControls(camera, canvas);
  controls.maxPolarAngle = Math.PI / 2 - 0.02;

  let model = new THREE.Group();
  let coverings = new THREE.Group();
  const bounds = new THREE.Sphere(new THREE.Vector3(), 1);
  /** The feature's vertices, for framing it. */
  let corners: THREE.Vector3[] = [];
  const direction = new THREE.Vector3(0, 1, 1);
  let userMoved = false;
  const render = () => renderer.render(scene, camera);

  /** Points the camera at the middle of the feature as seen from `direction`, just far enough back to hold all of it. */
  function frame(slopeAcross: number, slopeUp: number) {
    const across = new THREE.Vector3(0, 1, 0).cross(direction).normalize();
    const up = new THREE.Vector3().crossVectors(direction, across);
    const seen = corners.map((corner) => [corner.dot(across), corner.dot(up), corner.dot(direction)] as const);
    // Each side of the picture is a plane leaning in towards the camera; the furthest corner out holds it.
    const reach = (axis: 0 | 1, slope: number, sign: 1 | -1) => seen.reduce((most, p) => Math.max(most, sign * p[axis] + p[2] * slope), -Infinity);
    const [right, left, top, bottom] = [reach(0, slopeAcross, 1), reach(0, slopeAcross, -1), reach(1, slopeUp, 1), reach(1, slopeUp, -1)];
    const back = Math.max((right + left) / (2 * slopeAcross), (top + bottom) / (2 * slopeUp));
    const middle = bounds.center.dot(direction);
    controls.target.set(0, 0, 0)
      .addScaledVector(across, (right - left) / 2).addScaledVector(up, (top - bottom) / 2).addScaledVector(direction, middle);
    camera.position.copy(controls.target).addScaledVector(direction, (back - middle) * 1.05);
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    // The camera is centred on the clear part between the caption and the buttons; the picture carries on beneath both.
    const { top, bottom } = covered();
    const clear = Math.max(height - top - bottom, height / 3);
    camera.aspect = width / clear;
    camera.setViewOffset(width, clear, 0, -top, width, height);
    if (!userMoved) {
      const halfUp = THREE.MathUtils.degToRad(camera.fov / 2);
      frame(Math.tan(halfUp) * camera.aspect, Math.tan(halfUp));
      controls.update();
    }
    render();
  }

  const lines = (outlines: readonly (readonly (readonly [number, number])[])[], z: number, material: THREE.Material) => {
    const positions = outlines.flatMap((outline) => outline.flatMap((p, i) => [...p, z, ...outline[(i + 1) % outline.length], z]));
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return new THREE.LineSegments(geometry, material);
  };

  /** One mesh and one set of crease lines for each tone, to keep a big sketch quick on a phone. */
  function meshes(parts: readonly Part[]): THREE.Group {
    const group = new THREE.Group();
    for (const tone of Object.keys(COLOURS) as Tone[]) {
      const pieces = parts.filter((part) => part.tone === tone).map(({ geometry }) => {
        const piece = geometry.index ? geometry.toNonIndexed() : geometry;
        piece.deleteAttribute('uv');
        piece.clearGroups();
        return piece;
      });
      if (!pieces.length) continue;
      const geometry = mergeGeometries(pieces);
      const mesh = new THREE.Mesh(geometry, materials[tone]);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      if (tone !== 'web' && tone !== 'figure') {
        for (const piece of pieces) group.add(new THREE.LineSegments(new THREE.EdgesGeometry(piece, CREASE_DEGREES), creases));
        const edges = group.children.splice(group.children.indexOf(mesh) + 1) as THREE.LineSegments[];
        group.add(new THREE.LineSegments(mergeGeometries(edges.map((edge) => edge.geometry)), creases));
      }
    }
    return group;
  }

  controls.addEventListener('start', () => { userMoved = true; });
  // Drawn only when something changes, to spare a phone's battery.
  controls.addEventListener('change', render);
  new ResizeObserver(resize).observe(canvas);

  return {
    show(sketch, isCovered) {
      model.traverse((object) => (object as Partial<THREE.Mesh>).geometry?.dispose());
      plan.remove(model);
      const { cells, around, parts } = sketch.build();
      model = meshes(parts.filter((part) => !part.cover));
      coverings = meshes(parts.filter((part) => part.cover));
      coverings.visible = isCovered;
      model.add(coverings);
      plan.add(model);
      plan.updateMatrixWorld(true);
      corners = [];
      model.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        const position = (object.geometry as THREE.BufferGeometry).getAttribute('position');
        for (let i = 0; i < position.count; i++) corners.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(plan.matrixWorld));
      });
      new THREE.Box3().setFromPoints(corners).getBoundingSphere(bounds);
      // The grid is added after the bounds are taken, so that the camera frames the feature.
      model.add(lines(around.map(({ outline }) => outline), -0.06, faint), lines(cells.map(({ outline }) => outline), 0.012, strong));

      const { radius } = bounds;
      Object.assign(sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 0.1, far: radius * 5 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.normalBias = radius * 0.004;

      const [x, y, z] = sketch.from;
      direction.set(x, z, -y).normalize();
      // The sun is over the viewer's left shoulder, so near walls are lit and shadows still show their depth.
      sun.target.position.copy(bounds.center);
      const sunward = new THREE.Vector3(direction.x, 0, direction.z).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.95);
      sun.position.copy(bounds.center).addScaledVector(sunward.setY(1).normalize(), radius * 2.5);
      controls.minDistance = radius * 0.3;
      controls.maxDistance = radius * 8;
      scene.fog = new THREE.Fog(SKY, radius * 9, radius * 24);
      userMoved = false;
      resize();
    },
    setCovered(isCovered) {
      coverings.visible = isCovered;
      render();
    },
  };
}
