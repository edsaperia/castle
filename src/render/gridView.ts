import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { Cell, Shape } from '../grid/grid';

/** Stand-in heights and stone tones, one per shape, until cells are filled by piece rules. */
const LOOKS: Record<Shape, { height: number; colour: number }> = {
  octagon: { height: 3.2, colour: 0xc4b99f },
  joining: { height: 2.4, colour: 0xa08f7b },
  tiltedSquare: { height: 1.6, colour: 0x90928c },
  diamond: { height: 0.6, colour: 0x747a80 },
};

const SKY = 0xcfd6da;
/** The sphere the camera keeps in view: the patch of 12 × 12 grid squares, with a little air. */
const VIEW_RADIUS = 9.8;
const VIEW_DIRECTION = new THREE.Vector3(0.55, 0.85, 1).normalize();

export interface GridView {
  show(cells: readonly Cell[]): void;
}

/** A plan point at a height. Plan y runs away from the viewer (three's -z), so the plan is not mirrored from above. */
const place = ([x, y]: readonly [number, number], height: number): [number, number, number] => [x, height, -y];

function columnGeometry(cell: Cell): THREE.BufferGeometry {
  const shape = new THREE.Shape(cell.outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: LOOKS[cell.shape].height, bevelEnabled: false });
  return geometry.rotateX(-Math.PI / 2);
}

/** The outline at the top of every column, and its upright edges. */
function outlineGeometry(cells: readonly Cell[]): THREE.BufferGeometry {
  const positions: number[] = [];
  for (const { outline, shape } of cells) {
    const { height } = LOOKS[shape];
    outline.forEach((p, i) => {
      const next = outline[(i + 1) % outline.length];
      positions.push(...place(p, height), ...place(next, height), ...place(p, 0), ...place(p, height));
    });
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
}

/** `coveredBelow` says how many pixels at the bottom of the canvas are under the buttons. */
export function createGridView(canvas: HTMLCanvasElement, coveredBelow: () => number): GridView {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.add(new THREE.HemisphereLight(0xf4f7ff, 0x8d8474, 1.9));

  const sun = new THREE.DirectionalLight(0xfff1d8, 2);
  sun.position.set(-9, 16, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 });
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(120, 48).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: 0xb6bcae }),
  );
  ground.position.y = -0.01;
  ground.receiveShadow = true;
  scene.add(ground);
  scene.fog = new THREE.Fog(SKY, 60, 110);

  // The faces sit very slightly back, so the outlines drawn on them stay whole.
  const material = (shape: Shape) => new THREE.MeshLambertMaterial({
    color: LOOKS[shape].colour, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  });
  const materials: Record<Shape, THREE.Material> = {
    octagon: material('octagon'),
    joining: material('joining'),
    tiltedSquare: material('tiltedSquare'),
    diamond: material('diamond'),
  };
  const lineMaterial = new THREE.LineBasicMaterial({ color: 0x4a443b });

  const camera = new THREE.PerspectiveCamera(40, 1, 0.5, 200);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 1, 0);
  controls.maxPolarAngle = Math.PI / 2 - 0.05; // never under the ground
  controls.minDistance = 5;
  controls.maxDistance = 60;

  let columns: THREE.Object3D[] = [];
  let userMoved = false;

  const render = () => renderer.render(scene, camera);

  /** Fits the patch in the narrower way across the window, until the viewer first moves the camera. */
  function resize() {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(clientWidth, clientHeight, false);
    // The camera is centred on the part above the buttons, and the picture carries on beneath them.
    const clearHeight = Math.max(clientHeight - coveredBelow(), clientHeight / 2);
    camera.aspect = clientWidth / clearHeight;
    camera.setViewOffset(clientWidth, clearHeight, 0, 0, clientWidth, clientHeight);
    if (!userMoved) {
      const halfUp = THREE.MathUtils.degToRad(camera.fov / 2);
      const halfAcross = Math.atan(Math.tan(halfUp) * camera.aspect);
      const distance = VIEW_RADIUS / Math.sin(Math.min(halfUp, halfAcross));
      camera.position.copy(controls.target).addScaledVector(VIEW_DIRECTION, distance);
      controls.update();
    }
    render();
  }

  controls.addEventListener('start', () => { userMoved = true; });
  // Drawn only when something changes, to spare a phone's battery.
  controls.addEventListener('change', render);
  new ResizeObserver(resize).observe(canvas);
  resize();

  return {
    show(cells) {
      for (const object of columns) {
        scene.remove(object);
        (object as THREE.Mesh | THREE.LineSegments).geometry.dispose();
      }
      columns = cells.map((cell) => {
        const column = new THREE.Mesh(columnGeometry(cell), materials[cell.shape]);
        column.castShadow = column.receiveShadow = true;
        return column;
      });
      columns.push(new THREE.LineSegments(outlineGeometry(cells), lineMaterial));
      scene.add(...columns);
      render();
    },
  };
}
