// The castle's candles and fires, drawn. Lamps of one kind are all drawn at once, and only those in the rooms in sight.
// The few nearest the player have the props' full detail; the rest have a far simpler shape.
import * as THREE from 'three';
import type { MaterialLibrary, MaterialName } from '../materials/library';
import { chandelier, floorCandelabrum, lantern, lanternCage, tallowStand, wallTorch } from '../props/candles';
import { fireplace } from '../props/fires';
import { bar, box, Parts, post } from '../props/parts';
import { createCopies, createFlames, flameMaterial, GLOW, type CornerLight, type Flame } from './copies';
import { metres } from '../scale';
import { lightByCorner, lightInRoom, type CastleLight } from './castleLight';
import type { InSight } from './feature';
import type { Ware } from './means';
import { EMBERS, type Snuffed } from './snuffed';
import { LANTERN, type Lamp, type LampKind } from './lamps';

type SharedKind = Exclude<LampKind, 'Fireplace'>;
const KINDS: readonly SharedKind[] = ['Chandelier', 'Floor candelabrum', 'Wall torch', 'Lantern'];

/** Lamps nearer than this are drawn in full, but no more of a kind than this many. */
const NEAR = 3.2;
const MOST_IN_FULL = 3;
/** The share of the sky's light that a lamp in a room gets. */
const SKY_SHARE = 0.12;
const LANTERN_SIZE = { height: LANTERN.high, projection: LANTERN.out, flame: LANTERN.light };
const FIREPLACE_WALL = { width: 1.46, height: 1.86 };

interface Shape {
  pieces: { geometry: THREE.BufferGeometry; material: THREE.Material }[];
  /** Where its flames stand, and how high they are. */
  flames: { at: THREE.Vector3; height: number }[];
}

/** Takes a prop apart: its solid pieces, and where its flames are. */
function shapeOf(prop: THREE.Group, light: CastleLight, materials: Map<string, THREE.Material>): Shape {
  const shape: Shape = { pieces: [], flames: [] };
  for (const child of prop.children) {
    if (child.name === 'Flame') shape.flames.push({ at: child.position.clone(), height: child.children[0].scale.y });
    else if (child instanceof THREE.Mesh) {
      const from = child.material as THREE.MeshStandardMaterial;
      if (!materials.has(from.name)) {
        const own = new THREE.MeshLambertMaterial({ map: from.map, color: from.color, emissive: from.emissive, emissiveIntensity: from.emissiveIntensity });
        materials.set(from.name, lightByCorner(own, light));
      }
      shape.pieces.push({ geometry: child.geometry, material: materials.get(from.name)! });
    }
  }
  return shape;
}

/** The same lamps with a tenth of the faces or fewer, for further off. Their flames are where the real ones are. */
function simpleShape(kind: SharedKind, library: MaterialLibrary, { flames }: Shape): THREE.Group {
  const parts = new Parts(library);
  const iron: MaterialName = 'Wrought iron';
  const candles = () => {
    for (const { at } of flames) parts.addWith(library.get('Carved stone'), new THREE.CylinderGeometry(metres(0.02), metres(0.02), metres(0.12), 5, 1, true).translate(at.x, at.y - metres(0.06), at.z));
  };
  if (kind === 'Chandelier') {
    const ring = metres(0.8);
    const y = -metres(1.38);
    parts.add(iron, new THREE.CylinderGeometry(ring, ring, metres(0.07), 16, 1, true).translate(0, y + metres(0.035), 0));
    parts.add(iron, new THREE.CylinderGeometry(ring - 0.01, ring - 0.01, metres(0.07), 16, 1, true).scale(-1, 1, 1).translate(0, y + metres(0.035), 0));
    parts.add(iron, box(ring * 2, metres(0.03), metres(0.03), 0, y + metres(0.03)));
    parts.add(iron, box(metres(0.03), metres(0.03), ring * 2, 0, y + metres(0.03)));
    const hub = new THREE.Vector3(0, -metres(0.5), 0);
    for (let k = 0; k < 4; k++) {
      const foot = new THREE.Vector3(Math.cos((k * Math.PI) / 2) * ring, y + metres(0.07), Math.sin((k * Math.PI) / 2) * ring);
      const along = hub.clone().sub(foot);
      const chain = new THREE.CylinderGeometry(metres(0.012), metres(0.012), along.length(), 3, 1, true)
        .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.clone().normalize()));
      const middle = foot.add(hub).multiplyScalar(0.5);
      parts.add(iron, chain.translate(middle.x, middle.y, middle.z));
    }
    parts.add(iron, new THREE.CylinderGeometry(metres(0.014), metres(0.014), metres(0.5), 4, 1, true).translate(0, -metres(0.25), 0));
  } else if (kind === 'Floor candelabrum') {
    const top = Math.max(...flames.map(({ at }) => at.y)) - metres(0.15);
    parts.add(iron, new THREE.CylinderGeometry(metres(0.018), metres(0.025), top, 5, 1, true).translate(0, top / 2, 0));
    parts.add(iron, new THREE.ConeGeometry(metres(0.2), metres(0.14), 6).translate(0, metres(0.07), 0));
    for (const { at } of flames) {
      const [x, y] = [at.x / 2, at.y - metres(0.16)];
      if (Math.abs(at.x) > 0.01) parts.add(iron, box(Math.abs(at.x), metres(0.02), metres(0.02), x, y));
      parts.add(iron, new THREE.CylinderGeometry(metres(0.045), metres(0.03), metres(0.02), 6).translate(at.x, y + metres(0.02), at.z));
    }
  } else if (kind === 'Lantern') {
    const { height, projection: out } = LANTERN_SIZE;
    const { half, low, high } = lanternCage(LANTERN_SIZE);
    parts.add(iron, box(metres(0.1), height, 0.01, 0, height / 2, 0.005));
    parts.add(iron, box(metres(0.03), metres(0.03), out, 0, height * 0.9, out / 2));
    parts.add(iron, bar([new THREE.Vector3(0, height * 0.35, 0), new THREE.Vector3(0, height * 0.9, out * 0.6)], metres(0.012), 3));
    parts.add(iron, box(half * 2, metres(0.03), half * 2, 0, low, out));
    parts.add(iron, new THREE.ConeGeometry(half * 1.6, height * 0.22, 4, 1, true).rotateY(Math.PI / 4).translate(0, high + height * 0.1, out));
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.add(iron, box(metres(0.02), high - low, metres(0.02), x * half * 0.92, (low + high) / 2, out + z * half * 0.92));
  } else {
    const [{ at }] = flames;
    parts.add(iron, box(metres(0.07), metres(0.27), 0.01, 0, metres(0.09), 0.005));
    parts.add(iron, box(metres(0.02), metres(0.02), at.z, 0, metres(0.3), at.z / 2));
    parts.add('Rough timber', post(metres(0.02), at.y, 0, 0, at.z, metres(0.026)));
    parts.add(iron, new THREE.CylinderGeometry(metres(0.055), metres(0.03), metres(0.09), 6, 1, true).translate(0, at.y, at.z));
    parts.add(iron, new THREE.CylinderGeometry(metres(0.054), metres(0.029), metres(0.09), 6, 1, true).scale(-1, 1, 1).translate(0, at.y, at.z));
    return parts.build(kind);
  }
  candles();
  return parts.build(kind);
}

export interface LampsView {
  readonly object: THREE.Object3D;
  /** Shows the lamps in sight, those nearest the eye in full. */
  showFor(seen: InSight): void;
  burn(seconds: number): void;
  dispose(): void;
}

const UP = new THREE.Vector3(0, 1, 0);

/** The shapes are made once for all castles. */
export function createLampShapes(library: MaterialLibrary, light: CastleLight) {
  const materials = new Map<string, THREE.Material>();
  const full = new Map<SharedKind, Shape>([
    ['Chandelier', shapeOf(chandelier(library), light, materials)],
    ['Floor candelabrum', shapeOf(floorCandelabrum(library), light, materials)],
    ['Wall torch', shapeOf(wallTorch(library), light, materials)],
    ['Lantern', shapeOf(lantern(library, LANTERN_SIZE), light, materials)],
  ]);
  const simple = new Map(KINDS.map((kind) => [kind, shapeOf(simpleShape(kind, library, full.get(kind)!), light, materials)] as const));
  // Few faces as it is, so that there is no simpler one for further off.
  const humble = shapeOf(tallowStand(library), light, materials);
  const chain = new THREE.CylinderGeometry(metres(0.014), metres(0.014), 1, 4, 1, true).translate(0, 0.5, 0);
  const iron = materials.get('Wrought iron')!;
  return { full, simple, humble, chain, iron, flames: flameMaterial() };
}

export type LampShapes = ReturnType<typeof createLampShapes>;

export function createLampsView(lamps: readonly Lamp[], roomNumbers: ReadonlyMap<string, number>, shapes: LampShapes, library: MaterialLibrary, light: CastleLight, roomObjects: ReadonlyMap<string, THREE.Object3D>, mantels: readonly string[] = [], snuffed?: Snuffed, ware?: Ware): LampsView {
  // A poor house's candles stand on wood (#213).
  const isStand = (kind: SharedKind) => ware === 'humble' && kind === 'Floor candelabrum';
  const shapeFor = (kind: SharedKind) => (isStand(kind) ? shapes.humble : shapes.full.get(kind)!);
  const simpleFor = (kind: SharedKind) => (isStand(kind) ? shapes.humble : shapes.simple.get(kind)!);
  const object = new THREE.Group();
  object.name = 'Lamps';
  const shared = lamps.filter((lamp): lamp is Lamp & { kind: SharedKind } => lamp.kind !== 'Fireplace');
  const matrices = new Map(lamps.map((lamp) => {
    const { at: [x, y, z], facing } = lamp;
    return [lamp, new THREE.Matrix4().makeRotationAxis(UP, facing + Math.PI / 2).setPosition(x, z, -y)] as const;
  }));

  const drawn = new Map(KINDS.map((kind) => {
    const count = shared.filter((lamp) => lamp.kind === kind).length;
    return [kind, { full: createCopies(object, shapeFor(kind).pieces, MOST_IN_FULL), simple: createCopies(object, simpleFor(kind).pieces, count) }] as const;
  }));
  const hanging = shared.filter(({ chain }) => chain > 0);
  const chains = createCopies(object, [{ geometry: shapes.chain, material: shapes.iron }], hanging.length);

  /** Round each lamp where it hangs or stands, with the glow of its flames and its chain. */
  const balls = new Map(shared.map((lamp) => {
    const { full, simple } = drawn.get(lamp.kind)!;
    const ball = full.ball.clone().union(simple.ball);
    for (const { at, height } of shapeFor(lamp.kind).flames) ball.union(new THREE.Sphere(at, height * GLOW));
    if (lamp.chain > 0) ball.union(new THREE.Sphere(new THREE.Vector3(0, lamp.chain / 2, 0), lamp.chain / 2));
    return [lamp, ball.applyMatrix4(matrices.get(lamp)!)] as const;
  }));

  const flameCount = shared.reduce((sum, { kind }) => sum + shapeFor(kind).flames.length, 0);
  const flames = createFlames(object, flameCount, shapes.flames);

  // A fireplace is one of a kind, and stands with its room.
  const fires: { room: string; burn: (seconds: number) => void }[] = [];
  lamps.forEach((lamp, i) => {
    if (lamp.kind !== 'Fireplace' || !lamp.room) return;
    const prop = fireplace(library, FIREPLACE_WALL, { seed: i, isDentilled: mantels.includes(lamp.room), isEmbers: (snuffed?.shareOf(lamp.room, lamp.light[0], lamp.light[1]) ?? 1) <= EMBERS });
    if (!prop) return;
    const lights: THREE.Object3D[] = [];
    prop.traverse((part) => {
      if (part instanceof THREE.PointLight) lights.push(part);
      if (part.name === 'Fire') fires.push({ room: lamp.room!, burn: part.userData.burn as (seconds: number) => void });
      part.castShadow = false;
      part.receiveShadow = true;
    });
    for (const part of lights) part.removeFromParent();
    lightInRoom(prop, light, roomNumbers.get(lamp.room)!, SKY_SHARE);
    prop.applyMatrix4(matrices.get(lamp)!);
    roomObjects.get(lamp.room)!.add(prop);
  });

  const lightOf = ({ room }: Lamp): CornerLight => {
    const number = room === null ? 0 : roomNumbers.get(room)!;
    return [(number & 255) / 255, (number >> 8) / 255, 0.1, number ? SKY_SHARE : 1];
  };
  let inSight: ReadonlySet<string> = new Set();
  const spot = new THREE.Vector3();
  /** The flames in sight, each with its lamp. They are handed over again when one is put out. */
  let burning: { lamp: Lamp; flame: Flame }[] = [];
  let version = snuffed?.version;
  const showFlames = () => flames.show(burning.flatMap(({ lamp: { room, light: [x, y] }, flame: [fx, fy, fz, height] }): Flame[] => {
    const share = snuffed?.shareOf(room, x, y) ?? 1;
    // A night light's flame is a little lower; its light on the stone is less by all of it.
    return share === 0 ? [] : [[fx, fy, fz, height * (0.5 + share / 2)]];
  }));
  return {
    object,
    showFor({ rooms, outside, eye, sees }) {
      inSight = rooms;
      const seen = shared.filter(({ room }) => (room === null ? outside : rooms.has(room)));
      const away = ({ at: [x, y, z] }: Lamp) => Math.hypot(x - eye.x, -y - eye.z, z - eye.y);
      const at = (lamp: Lamp) => ({ matrix: matrices.get(lamp)!, light: lightOf(lamp) });
      const inView = new Set(seen.filter((lamp) => sees(lamp.room, balls.get(lamp)!)));
      burning = [];
      for (const kind of KINDS) {
        const own = seen.filter((lamp) => lamp.kind === kind).sort((a, b) => away(a) - away(b));
        const close = own.filter((lamp, i) => i < MOST_IN_FULL && away(lamp) < NEAR);
        // The nearest are chosen from all round, so that turning changes nothing.
        drawn.get(kind)!.full.show(close.filter((lamp) => inView.has(lamp)).map(at));
        drawn.get(kind)!.simple.show(own.slice(close.length).filter((lamp) => inView.has(lamp)).map(at));
        for (const lamp of own) {
          if (!inView.has(lamp)) continue;
          for (const flame of shapeFor(kind).flames) {
            spot.copy(flame.at).applyMatrix4(matrices.get(lamp)!);
            burning.push({ lamp, flame: [spot.x, spot.y, spot.z, flame.height] });
          }
        }
      }
      showFlames();
      chains.show(hanging.filter((lamp) => inView.has(lamp)).map((lamp) => ({
        matrix: matrices.get(lamp)!.clone().multiply(new THREE.Matrix4().makeScale(1, lamp.chain, 1)), light: lightOf(lamp),
      })));
    },
    burn(seconds) {
      shapes.flames.uniforms.seconds.value = seconds % 1000;
      if (snuffed && version !== snuffed.version) {
        version = snuffed.version;
        showFlames();
      }
      for (const { room, burn } of fires) if (inSight.has(room)) burn(seconds);
    },
    dispose() {
      for (const { full, simple } of drawn.values()) { full.dispose(); simple.dispose(); }
      chains.dispose();
      flames.dispose();
    },
  };
}
