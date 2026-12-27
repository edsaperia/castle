import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLOOR_HEIGHT } from '../architecture/measures';
import type { Channel, FloorPlan, Route } from '../floorplan/floorPlan';
import { completeCells, type Cell, type Point } from '../grid/grid';
import type { Focus } from './floorPlanFocus';
import { buildBlocks, CHANNEL_DEPTH, landingSide, middleOf } from './floorPlanBlocks';

/** The colours of the paths on `topology.html` (`.path-1` and on, in topology.css), so that each route keeps its own. */
export const ROUTE_COLOURS = [0x257de0, 0xf47230, 0x00b894, 0xf2a600, 0xee7fac, 0x008a17, 0x6a4ce2, 0x9c4a1a];
const SKY = 0xcfd6da;
const LINE_RADIUS = 0.13;
/** How far over the floor a route is drawn. */
const LINE_HEIGHT = 0.4;

export interface FloorPlanView {
  /** Shows a castle, or with a focus, one grand thing of it by itself. */
  show(plan: FloorPlan, focus?: Focus | null): void;
  /** Shows the floors up to this one, looking into it. */
  showFloors(highest: number): void;
}

/** `covered` says how many pixels of the canvas lie under the page's controls on each side. */
export function createFloorPlanView(canvas: HTMLCanvasElement, covered: () => { right: number; bottom: number }): FloorPlanView {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true });
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 150, 420);
  scene.add(new THREE.HemisphereLight(0xf6f8ff, 0x9a8f7e, 2));
  const sun = new THREE.DirectionalLight(0xfff0d6, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.08;
  scene.add(sun, sun.target);

  // In plan coordinates, z upwards; three's y is up. Turning it keeps the plan unmirrored from above.
  const model = new THREE.Group();
  model.rotation.x = -Math.PI / 2;
  scene.add(model);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(600, 64), new THREE.MeshLambertMaterial({ color: 0xaeb8a0 }));
  ground.position.z = -0.06;
  ground.receiveShadow = true;
  const site = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshLambertMaterial({ color: 0xbcc4ac }));
  site.position.z = -0.03;
  site.receiveShadow = true;
  const channelLand = new THREE.Group();
  // Where a hall is sunk or a light well opens, the ground is left out: it is drawn only where these have not been.
  const pits = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: THREE.DoubleSide, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp }));
  pits.renderOrder = -1;
  for (const { material } of [ground, site]) leaveOutPits(material);
  model.add(pits, ground, site, channelLand);

  const blocks = new THREE.MeshLambertMaterial({ vertexColors: true });
  /** Each route's line, and the same line faintly where something stands in front of it. */
  const lines = ROUTE_COLOURS.map((color) => [
    new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.3 }),
    new THREE.MeshBasicMaterial({ color }),
  ]);
  const gold = new THREE.MeshLambertMaterial({ color: 0xffc928, emissive: 0x7a5a00 });

  const camera = new THREE.PerspectiveCamera(34, 1, 1, 900);
  const controls = new OrbitControls(camera, canvas);
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.minDistance = 8;
  controls.maxDistance = 260;

  let floors: { floor: number; under: THREE.Mesh; highest: THREE.Mesh; routes: THREE.Group }[] = [];
  /** How many floors there are from the ground up. */
  let storeys = 1;
  let crown: THREE.Group | null = null;
  let shown = Infinity;
  let radius = 24;
  let userMoved = false;
  let isCrossed = false;
  let focused: Focus | null = null;
  const render = () => renderer.render(scene, camera);

  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    // The camera is centred on the clear part of the window, and the picture carries on under the controls.
    const { right, bottom } = covered();
    const [clearWidth, clearHeight] = [Math.max(width - right, width / 3), Math.max(height - bottom, height / 3)];
    camera.aspect = clearWidth / clearHeight;
    camera.setViewOffset(clearWidth, clearHeight, 0, 0, width, height);
    if (!userMoved && focused) {
      const halfUp = THREE.MathUtils.degToRad(camera.fov / 2);
      const away = focused.radius / Math.tan(halfUp) / Math.min(1, camera.aspect);
      controls.target.set(focused.middle[0], (focused.height * FLOOR_HEIGHT) / 2, -focused.middle[1]);
      camera.position.copy(controls.target).add(new THREE.Vector3(focused.from[0], 0.42, -focused.from[1]).normalize().multiplyScalar(away));
      controls.update();
    } else if (!userMoved) {
      const halfUp = THREE.MathUtils.degToRad(camera.fov / 2);
      const across = (radius * 0.97) / (Math.tan(halfUp) * camera.aspect);
      const up = (radius * (0.86 + 0.02 * Math.max(0, storeys - 8))) / Math.tan(halfUp);
      // From before the gate, a little to one side, and high enough to look into the courts.
      // A castle on bridges is seen along the water, from the side the gate is on.
      const from = (isCrossed ? new THREE.Vector3(0.36, 0.5, 1) : new THREE.Vector3(-0.42, 0.78, 0.8)).normalize();
      controls.target.set(0, storeys * 0.7, 0);
      camera.position.copy(controls.target).addScaledVector(from, Math.max(across, up));
      controls.update();
    }
    render();
  }

  function applyFloors() {
    const top = Math.min(shown, storeys);
    floors.forEach(({ floor, under, highest, routes }) => {
      under.visible = floor < top;
      highest.visible = floor === top;
      routes.visible = floor <= top;
    });
    if (crown) crown.visible = shown >= storeys;
    // Below ground there is no ground to look through.
    ground.visible = site.visible = !isCrossed && top > 0;
    channelLand.visible = top > 0;
    render();
  }

  controls.addEventListener('start', () => { userMoved = true; });
  // Drawn only when something changes, to spare a phone's battery.
  controls.addEventListener('change', render);
  new ResizeObserver(resize).observe(canvas);

  return {
    show(plan, focus = null) {
      if (focus?.name !== focused?.name || isCrossed !== (plan.channel !== undefined)) userMoved = false;
      isCrossed = plan.channel !== undefined;
      focused = focus;
      for (const { under, highest, routes } of floors) {
        for (const mesh of [under, highest, ...(routes.children as THREE.Mesh[])]) mesh.geometry.dispose();
        model.remove(under, highest, routes);
      }
      if (crown) model.remove(crown);
      radius = plan.footprint.radius;
      site.scale.set(radius, radius, 1);
      storeys = plan.floors.length;
      pits.geometry.dispose();
      pits.geometry = pitsOf(plan);
      for (const part of channelLand.children as THREE.Mesh[]) part.geometry.dispose();
      channelLand.clear();
      if (plan.channel) {
        channelLand.add(...landBeside(plan.channel, radius));
        for (const { material } of channelLand.children as THREE.Mesh[]) leaveOutPits(material as THREE.Material);
      }

      const mesh = (geometry: THREE.BufferGeometry) => {
        const block = new THREE.Mesh(geometry, blocks);
        block.castShadow = block.receiveShadow = true;
        return block;
      };
      const routes = focus ? [] : plan.routes.map((route) => routeLines(plan, route));
      floors = buildBlocks(plan, focus).map(({ floor, under, highest }, i) => {
        const group = new THREE.Group();
        routes.forEach((byFloor, route) => {
          if (!byFloor[i]) return;
          for (const [layer, material] of lines[route].entries()) {
            const line = new THREE.Mesh(byFloor[i]!, material);
            line.renderOrder = 1 + layer;
            group.add(line);
          }
        });
        return { floor, under: mesh(under), highest: mesh(highest), routes: group };
      });
      for (const floor of floors) model.add(floor.under, floor.highest, floor.routes);

      crown = makeCrown(gold);
      crown.position.set(plan.crown.at[0], plan.crown.at[1], (plan.crown.floor - 1) * FLOOR_HEIGHT);
      if (!focus) model.add(crown);

      const size = radius * 1.05;
      Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: size * 5 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.position.set(-size * 1.3, size * 1.7, size * 0.5);
      applyFloors();
      resize();
    },
    showFloors(highest) {
      shown = highest;
      applyFloors();
    },
  };
}

function leaveOutPits(material: THREE.Material) {
  Object.assign(material, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc });
}

/** The outlines of all that lies open below the ground. */
function pitsOf(plan: FloorPlan): THREE.BufferGeometry {
  const { sunkenHalls = [], lightWells = [] } = plan.underground ?? {};
  const cells = new Set([...sunkenHalls.flatMap(({ room }) => plan.rooms.find(({ id }) => id === room)!.cells), ...lightWells.map(({ cell }) => cell),
    ...plan.rooms.filter(({ kind, floor }) => kind === 'straightStair' && floor === 0).flatMap(({ cells: own }) => own)]);
  const corners = completeCells(plan.floors[0].cuts).filter(({ id }) => cells.has(id)).flatMap(({ outline }) =>
    THREE.ShapeUtils.triangulateShape(outline.map(([x, y]) => new THREE.Vector2(x, y)), []).flatMap((three) => three.flatMap((i) => [...outline[i], 0])));
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
}

const WATER = 0x7ba7bd;
const ROCK = 0x8f8676;
/** How far the ground is drawn. */
const GROUND_REACH = 600;

/** The ground on both banks of a river or a gorge, its sides, and the water in it. */
function landBeside({ kind, angle, halfWidth }: Channel, siteRadius: number): THREE.Mesh[] {
  const depth = CHANNEL_DEPTH[kind];
  /** Its sides slope a little, as on the land's own sites. */
  const foot = halfWidth - (kind === 'river' ? 1.2 : 2.2);
  const flat = (geometry: THREE.BufferGeometry, color: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
    mesh.position.z = z;
    mesh.rotation.z = angle;
    mesh.receiveShadow = true;
    return mesh;
  };
  /** What is left of a disc beside the channel, on one side. */
  const half = (radius: number, side: 1 | -1) => {
    const from = Math.asin(halfWidth / radius);
    const arc = Array.from({ length: 49 }, (_, i) => from + ((Math.PI - 2 * from) * i) / 48);
    return new THREE.ShapeGeometry(new THREE.Shape(arc.map((turn) => new THREE.Vector2(radius * Math.cos(turn), side * radius * Math.sin(turn)))));
  };
  const bank = (side: 1 | -1) => {
    const [x, top, low] = [GROUND_REACH, side * halfWidth, side * foot];
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([
      -x, top, 0, x, top, 0, x, low, -depth, -x, top, 0, x, low, -depth, -x, low, -depth,
    ], 3));
    geometry.computeVertexNormals();
    return geometry;
  };
  const sides = [1, -1] as const;
  return [
    ...sides.map((side) => flat(half(GROUND_REACH, side), 0xaeb8a0, -0.06)), ...sides.map((side) => flat(half(siteRadius, side), 0xbcc4ac, -0.03)),
    ...sides.map((side) => flat(bank(side), kind === 'river' ? 0xa39a80 : ROCK, -0.03)),
    flat(new THREE.PlaneGeometry(2 * GROUND_REACH, 2 * halfWidth), WATER, 1 - depth),
  ];
}

/** A gold ring with eight points, standing over the floor of the top room. */
function makeCrown(material: THREE.Material): THREE.Group {
  const crown = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.36, 0.3, 24, 1, true).rotateX(Math.PI / 2), material);
  ring.position.z = 0.85;
  (material as THREE.MeshLambertMaterial).side = THREE.DoubleSide;
  crown.add(ring);
  for (let i = 0; i < 8; i++) {
    const point = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.35, 6).rotateX(Math.PI / 2), material);
    point.position.set(0.42 * Math.cos((i * Math.PI) / 4), 0.42 * Math.sin((i * Math.PI) / 4), 1.1);
    crown.add(point);
  }
  return crown;
}

/** A route as a tube, in one piece for each floor from the lowest. A climb belongs to the floor it starts from. */
function routeLines(plan: FloorPlan, route: Route): (THREE.BufferGeometry | undefined)[] {
  const cells = new Map(completeCells(plan.floors[0].cuts).map((cell) => [cell.id, cell]));
  const spirals = new Set(plan.stairs.filter(({ kind }) => kind === 'spiral').map(({ bottom }) => `${bottom.floor} ${bottom.cell}`));
  const edges = new Map(plan.openings.flatMap(({ floor, between: [one, other], edge: [p, q] }) => {
    const middle: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    return [[`${floor} ${one} ${other}`, middle], [`${floor} ${other} ${one}`, middle]] as const;
  }));
  const lowest = plan.underground?.lowest ?? 1;
  const pieces: THREE.BufferGeometry[][] = Array.from({ length: plan.floors.length + 1 - lowest }, () => []);
  let last: THREE.Vector3 | null = null;
  const goTo = ([x, y]: Point, z: number, floor: number) => {
    const next = new THREE.Vector3(x, y, z + LINE_HEIGHT);
    if (last && last.distanceTo(next) > 1e-6) pieces[floor - lowest].push(rod(last, next));
    last = next;
  };
  const { edge: [p, q], inward } = plan.gate;
  // From a few steps before the gate.
  goTo([(p[0] + q[0]) / 2 - inward[0] * 2, (p[1] + q[1]) / 2 - inward[1] * 2], 0, 1);
  /** How far up a straight flight has climbed at the middle of each of its two cells, as a share of a floor. */
  const climbed = new Map(plan.stairs.filter(({ kind }) => kind === 'straight').flatMap(({ room, bottom }) =>
    plan.rooms.find(({ id }) => id === room)!.cells.map((cell) => [`${bottom.floor} ${cell}`, cell === bottom.cell ? 0.75 : 0.25] as const)));
  const flights = new Map(plan.stairs.flatMap(({ kind, bottom, over }) => (kind === 'flight' ? [[`${bottom.floor} ${bottom.cell}`, over!] as const] : [])));
  route.forEach(({ floor, cell: id }, i) => {
    const cell = cells.get(id)!;
    const base = (floor - 1) * FLOOR_HEIGHT;
    const [before, next] = [route[i - 1], route[i + 1]];
    const share = climbed.get(`${floor} ${id}`);
    if (before && before.floor === floor) {
      const onFlight = share !== undefined && climbed.has(`${floor} ${before.cell}`);
      goTo(edges.get(`${floor} ${before.cell} ${id}`)!, base + (onFlight ? FLOOR_HEIGHT / 2 : 0), floor);
    }
    const over = next && next.floor > floor ? flights.get(`${floor} ${id}`) : undefined;
    if (over) {
      // Level across the landing, then up over the cells between it and the next.
      goTo(middleOf(cell), base, floor);
      over.forEach((step, k) => goTo(middleOf(cells.get(step)!), base + ((k + 1) / (over.length + 1)) * FLOOR_HEIGHT, floor));
      goTo(middleOf(cells.get(next!.cell)!), base + FLOOR_HEIGHT, floor);
      return;
    }
    // Where a stair comes out, the line is there already.
    if (before && before.floor < floor) return;
    // Down a straight flight it goes on from the door to the steps.
    if (next && next.floor < floor && climbed.has(`${next.floor} ${id}`)) return;
    if (next && next.floor > floor && spirals.has(`${floor} ${id}`)) climb(cell, floor, base);
    else goTo(middleOf(cell), base + (share ?? 0) * FLOOR_HEIGHT, floor);
  });

  /** Once round the stair, from its landing back to its landing. */
  function climb(cell: Cell, floor: number, base: number) {
    const [x, y] = middleOf(cell);
    const side = landingSide(plan, cell, floor);
    const [p, q] = [cell.outline[side], cell.outline[(side + 1) % cell.outline.length]];
    const start = Math.atan2((p[1] + q[1]) / 2 - y, (p[0] + q[0]) / 2 - x);
    for (let i = 0; i <= 14; i++) {
      const angle = start + (i / 14) * 2 * Math.PI;
      goTo([x + 0.62 * Math.cos(angle), y + 0.62 * Math.sin(angle)], base + (i / 14) * FLOOR_HEIGHT, floor);
    }
  }
  return pieces.map((rods) => (rods.length > 0 ? mergeGeometries(rods) : undefined));
}

function rod(from: THREE.Vector3, to: THREE.Vector3): THREE.BufferGeometry {
  const along = to.clone().sub(from);
  // A little longer than the way, so that rods overlap where the route turns.
  const geometry = new THREE.CylinderGeometry(LINE_RADIUS, LINE_RADIUS, along.length() + LINE_RADIUS, 6);
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize());
  const middle = from.clone().add(to).multiplyScalar(0.5);
  return geometry.applyQuaternion(turn).translate(middle.x, middle.y, middle.z);
}
