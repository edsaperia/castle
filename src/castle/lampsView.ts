// The castle's candles and fires, drawn. Lamps of one kind are all drawn at once, and only those in the rooms in sight.
// The few nearest the player have the props' full detail; the rest have a far simpler shape.
import * as THREE from 'three';
import type { MaterialLibrary, MaterialName } from '../materials/library';
import { chandelier, floorCandelabrum, wallTorch } from '../props/candles';
import { fireplace } from '../props/fires';
import { Parts, post, box } from '../props/parts';
import { metres } from '../scale';
import { lightByCorner, lightInRoom, type CastleLight } from './castleLight';
import type { Lamp, LampKind } from './lamps';

type SharedKind = Exclude<LampKind, 'Fireplace'>;
const KINDS: readonly SharedKind[] = ['Chandelier', 'Floor candelabrum', 'Wall torch'];

/** Lamps nearer than this are drawn in full, but no more of a kind than this many. */
const NEAR = 3.2;
const MOST_IN_FULL = 3;
/** The share of the sky's light that a lamp in a room gets. */
const SKY_SHARE = 0.12;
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

/** Every flame in sight, each one square that turns to face the camera: a drop of fire with a soft glow round it. */
function flameMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { seconds: { value: 0 } },
    vertexShader: `
      attribute vec4 flame;
      uniform float seconds;
      varying vec2 spot;
      varying float wave;
      void main() {
        float phase = fract(dot(flame.xyz, vec3(3.17, 5.31, 7.77))) * 100.0;
        wave = 0.5 + 0.22 * sin(seconds * 7.3 + phase) + 0.17 * sin(seconds * 12.7 + phase * 2.0) + 0.11 * sin(seconds * 23.9 + phase * 3.0);
        // The square is five flames high and stands with its middle a little way up the flame.
        spot = position.xy * 5.0;
        vec4 seen = viewMatrix * modelMatrix * vec4(flame.xyz + vec3(0.0, flame.w * 0.4, 0.0), 1.0);
        seen.xy += position.xy * flame.w * 5.0;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      varying vec2 spot;
      varying float wave;
      void main() {
        float tall = 0.82 + 0.18 * wave;
        float up = (spot.y + 0.4) / tall;
        float wide = 0.2 * sqrt(max(up, 0.0)) * pow(max(1.0 - up, 0.0), 0.7) * 2.2;
        float body = up > 0.0 && up < 1.0 ? smoothstep(wide, wide * 0.55, abs(spot.x + 0.05 * (wave - 0.5) * up)) : 0.0;
        vec3 fire = mix(vec3(1.0, 0.42, 0.09), vec3(1.0, 0.86, 0.5), smoothstep(0.0, 0.35, up) * smoothstep(1.0, 0.5, up));
        float glow = max(0.0, 1.0 - length(spot) / 2.5);
        gl_FragColor = vec4(fire * body + vec3(1.0, 0.5, 0.17) * glow * glow * glow * (0.3 + 0.12 * wave), 1.0);
        #include <colorspace_fragment>
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
}

export interface LampsView {
  readonly object: THREE.Object3D;
  /** Shows the lamps of the rooms in sight, those nearest the eye in full. */
  showFor(rooms: ReadonlySet<string>, outside: boolean, eye: { x: number; y: number; z: number }): void;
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
  ]);
  const simple = new Map(KINDS.map((kind) => [kind, shapeOf(simpleShape(kind, library, full.get(kind)!), light, materials)] as const));
  const chain = new THREE.CylinderGeometry(metres(0.014), metres(0.014), 1, 4, 1, true).translate(0, 0.5, 0);
  const iron = materials.get('Wrought iron')!;
  return { full, simple, chain, iron, flames: flameMaterial() };
}

export type LampShapes = ReturnType<typeof createLampShapes>;

export function createLampsView(lamps: readonly Lamp[], roomNumbers: ReadonlyMap<string, number>, shapes: LampShapes, library: MaterialLibrary, light: CastleLight, roomObjects: ReadonlyMap<string, THREE.Object3D>): LampsView {
  const object = new THREE.Group();
  object.name = 'Lamps';
  const shared = lamps.filter((lamp): lamp is Lamp & { kind: SharedKind } => lamp.kind !== 'Fireplace');
  const matrices = new Map(lamps.map((lamp) => {
    const { at: [x, y, z], facing } = lamp;
    return [lamp, new THREE.Matrix4().makeRotationAxis(UP, facing + Math.PI / 2).setPosition(x, z, -y)] as const;
  }));

  /** One drawing of up to `most` copies of a shape's pieces. */
  function copies(pieces: Shape['pieces'], most: number) {
    const corner = new THREE.InstancedBufferAttribute(new Uint8Array(Math.max(1, most) * 4), 4, true);
    const meshes = pieces.map(({ geometry, material }) => {
      const own = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(geometry.attributes)) own.setAttribute(name, attribute);
      own.setIndex(geometry.index).setAttribute('cornerLight', corner);
      const mesh = new THREE.InstancedMesh(own, material, Math.max(1, most));
      mesh.count = 0;
      // The copies in sight are chosen by room.
      mesh.frustumCulled = false;
      object.add(mesh);
      return mesh;
    });
    return {
      show(which: readonly { matrix: THREE.Matrix4; room: number }[]) {
        for (const mesh of meshes) {
          which.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
          mesh.count = which.length;
          mesh.visible = which.length > 0;
          mesh.instanceMatrix.needsUpdate = true;
        }
        which.forEach(({ room }, i) => corner.setXYZW(i, (room & 255) / 255, (room >> 8) / 255, 0.1, room ? SKY_SHARE : 1));
        corner.needsUpdate = true;
      },
      dispose() { for (const mesh of meshes) { mesh.dispose(); mesh.geometry.dispose(); } },
    };
  }
  const drawn = new Map(KINDS.map((kind) => {
    const count = shared.filter((lamp) => lamp.kind === kind).length;
    return [kind, { full: copies(shapes.full.get(kind)!.pieces, MOST_IN_FULL), simple: copies(shapes.simple.get(kind)!.pieces, count) }] as const;
  }));
  const hanging = shared.filter(({ chain }) => chain > 0);
  const chains = copies([{ geometry: shapes.chain, material: shapes.iron }], hanging.length);

  const flameCount = shared.reduce((sum, { kind }) => sum + shapes.full.get(kind)!.flames.length, 0);
  const flamePlaces = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, flameCount) * 4), 4);
  const square = new THREE.InstancedBufferGeometry();
  square.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  square.setIndex([0, 1, 2, 0, 2, 3]).setAttribute('flame', flamePlaces);
  square.instanceCount = 0;
  const flames = new THREE.Mesh(square, shapes.flames);
  flames.name = 'Candle flames';
  flames.frustumCulled = false;
  flames.renderOrder = 5;
  object.add(flames);

  // A fireplace is one of a kind, and stands with its room.
  const fires: { room: string; burn: (seconds: number) => void }[] = [];
  lamps.forEach((lamp, i) => {
    if (lamp.kind !== 'Fireplace' || !lamp.room) return;
    const prop = fireplace(library, FIREPLACE_WALL, { seed: i });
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

  let inSight: ReadonlySet<string> = new Set();
  const spot = new THREE.Vector3();
  return {
    object,
    showFor(rooms, outside, eye) {
      inSight = rooms;
      const seen = shared.filter(({ room }) => (room === null ? outside : rooms.has(room)));
      const away = ({ at: [x, y, z] }: Lamp) => Math.hypot(x - eye.x, -y - eye.z, z - eye.y);
      const at = (lamp: Lamp) => ({ matrix: matrices.get(lamp)!, room: lamp.room === null ? 0 : roomNumbers.get(lamp.room)! });
      let count = 0;
      for (const kind of KINDS) {
        const own = seen.filter((lamp) => lamp.kind === kind).sort((a, b) => away(a) - away(b));
        const close = own.filter((lamp, i) => i < MOST_IN_FULL && away(lamp) < NEAR);
        drawn.get(kind)!.full.show(close.map(at));
        drawn.get(kind)!.simple.show(own.slice(close.length).map(at));
        for (const lamp of own) {
          for (const flame of shapes.full.get(kind)!.flames) {
            spot.copy(flame.at).applyMatrix4(matrices.get(lamp)!);
            flamePlaces.setXYZW(count++, spot.x, spot.y, spot.z, flame.height);
          }
        }
      }
      square.instanceCount = count;
      flames.visible = count > 0;
      flamePlaces.needsUpdate = true;
      chains.show(hanging.filter((lamp) => seen.includes(lamp)).map((lamp) => ({
        matrix: matrices.get(lamp)!.clone().multiply(new THREE.Matrix4().makeScale(1, lamp.chain, 1)), room: at(lamp).room,
      })));
    },
    burn(seconds) {
      shapes.flames.uniforms.seconds.value = seconds % 1000;
      for (const { room, burn } of fires) if (inSight.has(room)) burn(seconds);
    },
    dispose() {
      for (const { full, simple } of drawn.values()) { full.dispose(); simple.dispose(); }
      chains.dispose();
      square.dispose();
    },
  };
}
