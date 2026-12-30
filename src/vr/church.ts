// Draws the church of `plan.ts`, with light from its windows.
import * as THREE from 'three';
import { ribVault } from '../architecture/vaults';
import { sideOf, type Side } from '../lighting/pools';
import type { LightWindow, SideStone } from '../lighting/windowLights';
import { windowOfProp } from '../lighting/windowLights';
import type { MaterialLibrary } from '../materials/library';
import { deriveSeed } from '../materials/noise';
import { circle, pointedArch, slab } from '../props/arches';
import { chandelier, floorCandelabrum } from '../props/candles';
import { altar } from '../props/church';
import { woodenDoor } from '../props/furnishings';
import { box, Parts } from '../props/parts';
import { pointedWindow, roseWindow, traceriedWindow } from '../props/windows';
import { metres } from '../scale';
import { ALTAR, ARM, BAYS, CANDELABRA, CHANCEL, GALLERY, HALF, HEIGHT, NAVE, PIER, stairHeight, WALLS, type WindowPlace } from './plan';

const WALL = 0.8;
/** The window stands this far back from the wall's inner face. */
const BACK = WALL * 0.85;

export interface Church {
  object: THREE.Group;
  windows: LightWindow[];
  stoneOf(side: Side): SideStone;
  /** What lightning can strike. */
  solid: THREE.Mesh[];
}

/** A box given in metres, as everything in this file is. */
const block = (width: number, height: number, depth: number, x: number, y: number, z: number) =>
  box(metres(width), metres(height), metres(depth), metres(x), metres(y), metres(z));
const points = (outline: readonly (readonly [number, number])[]) => outline.map(([x, y]) => new THREE.Vector2(metres(x), metres(y)));

/** An arcade under the gallery, standing on its piers, `length` long in so many arches. */
function arcade(length: number, arches: number): THREE.BufferGeometry {
  const top = GALLERY.height - GALLERY.thick;
  const every = length / arches;
  const under = Array.from({ length: arches }, (_, k) => {
    const middle = -length / 2 + (k + 0.5) * every;
    const [left, right, ...over] = pointedArch(every - PIER.wide, top - 0.4).map(({ x, y }) => [x + middle, y] as const);
    return [left, ...over.reverse(), right];
  }).flat();
  return slab(points([[-length / 2, 0], ...under, [length / 2, 0], [length / 2, top], [-length / 2, top]]), metres(PIER.thick)).translate(0, 0, -metres(PIER.thick) / 2);
}

function addGallery(shell: Parts) {
  const { height, thick, inner, end, stairTop, stairFoot } = GALLERY;
  const deep = HALF - inner;
  shell.add('Flagstone floor', block(HALF * 2, thick, end - NAVE, 0, height - thick / 2, (end + NAVE) / 2));
  shell.add('Carved stone', arcade(inner * 2, 1).translate(0, 0, metres(end)));
  const railing = (from: THREE.Vector3, to: THREE.Vector3) => {
    const count = Math.round(Math.hypot(to.x - from.x, to.z - from.z) / 0.4);
    for (let k = 0; k <= count; k++) {
      const at = from.clone().lerp(to, k / count);
      const isStout = k % 6 === 0 || k === count;
      const width = isStout ? 0.14 : 0.06;
      shell.add('Rough timber', block(width, 1, width, at.x, at.y + 0.5, at.z));
    }
    const way = to.clone().sub(from);
    const rail = new THREE.Matrix4().compose(from.clone().lerp(to, 0.5).setY((from.y + to.y) / 2 + 1.02).multiplyScalar(metres(1)), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), way.clone().normalize()), new THREE.Vector3(1, 1, 1));
    shell.add('Rough timber', block(way.length(), 0.09, 0.14, 0, 0, 0), rail);
  };
  railing(new THREE.Vector3(-inner, height, end - 0.1), new THREE.Vector3(inner, height, end - 0.1));
  for (const side of [-1, 1]) {
    const middle = side * (inner + HALF) / 2;
    shell.add('Flagstone floor', block(deep, thick, stairTop - end, middle, height - thick / 2, (stairTop + end) / 2));
    shell.add('Carved stone', arcade(stairTop - end, (stairTop - end) / PIER.every).rotateY(Math.PI / 2).translate(metres(side * inner), 0, metres((stairTop + end) / 2)));
    const steps = 24;
    const run = (stairFoot - stairTop) / steps;
    for (let k = 0; k < steps; k++) {
      const z = stairFoot - (k + 0.5) * run;
      const top = stairHeight(z - run / 2);
      shell.add('Carved stone', block(deep, top, run, middle, top / 2, z));
    }
    const edge = side * (inner + 0.1);
    railing(new THREE.Vector3(edge, height, end), new THREE.Vector3(edge, height, stairTop));
    railing(new THREE.Vector3(edge, height, stairTop), new THREE.Vector3(edge, 0.1, stairFoot));
  }
}

/** The floor and walls that light lands on, of the long part of the cross and of the one across it: walls only where there are any. */
function landings(): { long: Side[]; across: Side[] } {
  // In the plan's own coordinates y is north, which is -z here.
  const at = ([x, y]: readonly [number, number], z: number) => ({ x: metres(x), y: metres(y), z: metres(z) });
  type Edge = readonly [readonly [number, number], readonly [number, number]];
  const sides = (plan: readonly (readonly [number, number])[], edges: readonly Edge[]) => [
    sideOf(plan.map((corner) => at(corner, 0))),
    ...edges.map(([a, b]) => sideOf([at(b, 0), at(a, 0), at(a, HEIGHT), at(b, HEIGHT)])),
  ];
  const [n, s, h, a] = [-NAVE, -CHANCEL, HALF, ARM];
  return {
    long: sides([[-h, s], [h, s], [h, n], [-h, n]], [[[-h, s], [h, s]], [[h, s], [h, -h]], [[h, h], [h, n]], [[h, n], [-h, n]], [[-h, n], [-h, h]], [[-h, -h], [-h, s]]]),
    across: sides([[-a, -h], [a, -h], [a, h], [-a, h]], [[[-a, -h], [-h, -h]], [[h, -h], [a, -h]], [[a, -h], [a, h]], [[a, h], [h, h]], [[-h, h], [-a, h]], [[-a, h], [-a, -h]]]),
  };
}

export function buildChurch(library: MaterialLibrary): Church {
  const object = new THREE.Group();
  const shell = new Parts(library);
  shell.add('Flagstone floor', block(HALF * 2, 0.02, CHANCEL - NAVE, 0, -0.01, (CHANCEL + NAVE) / 2));
  for (const side of [-1, 1]) shell.add('Flagstone floor', block(ARM - HALF, 0.02, HALF * 2, side * (ARM + HALF) / 2, -0.01, 0));
  for (const [x, z] of BAYS) {
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]): [number, number] => [metres(x + i * HALF), metres(-z + k * HALF)]);
    for (const { tone, geometry } of ribVault(corners, [metres(x), metres(-z)], { base: 0, top: metres(HEIGHT) })) {
      // The webs are made to be seen from over them, and here are only seen from under.
      if (tone === 'web') {
        geometry.index!.array.reverse();
        geometry.computeVertexNormals();
      }
      shell.add('Carved stone', geometry.rotateX(-Math.PI / 2));
    }
  }
  addGallery(shell);

  // Windows alike are made once and shown again; their glass is each wall's own, for the sun is behind one wall and not the next.
  const made = new Map<string, THREE.Group>();
  const glasses = new Map<string, THREE.MeshStandardMaterial>();
  const windowLike = ({ kind, width, height }: WindowPlace, turn: number) => {
    const name = `${kind} ${width} ${height}`;
    const size = { width: metres(width), height: metres(height), seed: deriveSeed(library.seed, name) };
    if (!made.has(name)) {
      made.set(name, kind === 'rose' ? roseWindow(library, { diameter: size.width, seed: size.seed, depth: metres(0.4) })
        : (kind === 'great' ? traceriedWindow : pointedWindow)(library, { ...size, depth: metres(0.35) }));
    }
    const prop = made.get(name)!.clone();
    prop.traverse((part) => {
      if (!(part instanceof THREE.Mesh) || !(part.material as THREE.MeshStandardMaterial).emissiveMap) return;
      const own = `${name} ${turn}`;
      if (!glasses.has(own)) glasses.set(own, (part.material as THREE.MeshStandardMaterial).clone());
      part.material = glasses.get(own)!;
    });
    return prop;
  };

  const lands = landings();
  const windows: LightWindow[] = [];
  for (const { x, z, turn, width, windows: places } of WALLS) {
    const holes = places.map(({ kind, along, sill, width: across, height }) =>
      (kind === 'rose' ? circle(metres(across) / 2, metres(across) / 2) : pointedArch(metres(across), metres(height)))
        .map((p) => new THREE.Vector2(p.x * 0.97 + metres(along), p.y * 0.985 + metres(sill) + 0.005)));
    // A hair short, so that no two walls have a face in one place where they meet.
    const half = width / 2 - 0.005;
    const outline = points([[-half, 0], [half, 0], [half, HEIGHT], [-half, HEIGHT]]);
    const placed = new THREE.Matrix4().makeRotationY(turn).setPosition(metres(x), 0, metres(z));
    shell.add('Ashlar wall', slab(outline, metres(WALL), holes).translate(0, 0, -metres(WALL)), placed);
    for (const place of places) {
      const prop = windowLike(place, turn);
      prop.position.set(metres(place.along), metres(place.sill), -metres(BACK)).applyMatrix4(placed);
      prop.rotation.y = turn;
      object.add(prop);
      const isLong = Math.abs(x) <= HALF;
      windows.push({ ...windowOfProp(prop, metres(BACK - 0.12)), sides: isLong ? lands.long : lands.across, isHero: place.kind === 'great' });
    }
  }

  const built = shell.build('Church');
  // The simplest light there is, which a headset draws much faster, for what fills most of the picture.
  const solid = built.children as THREE.Mesh[];
  for (const mesh of solid) {
    const { map, normalMap } = mesh.material as THREE.MeshStandardMaterial;
    mesh.material = new THREE.MeshLambertMaterial({ map, normalMap });
  }
  object.add(built);

  const place = (prop: THREE.Object3D, x: number, y: number, z: number, turn = 0) => {
    prop.position.set(metres(x), metres(y), metres(z));
    prop.rotation.y = turn;
    object.add(prop);
    return prop;
  };
  /** Lets a prop's flames light a church and not a room. */
  const shining = (prop: THREE.Object3D, strength: number, reach: number) => {
    prop.traverse((part) => {
      if (!(part instanceof THREE.PointLight)) return;
      part.intensity = part.userData.strength = strength;
      part.distance = metres(reach);
    });
    return prop;
  };
  place(altar(library), 0, 0, CHANCEL, Math.PI).scale.setScalar(ALTAR.scale);
  place(woodenDoor(library, { width: metres(2.4), height: metres(4) }), 0, 0, NAVE);
  for (const z of [-24, 0]) place(shining(chandelier(library, { diameter: metres(3.4), height: metres(11), candles: 12 }), 4, 30), 0, HEIGHT - 0.4, z);
  for (const { x, z } of CANDELABRA) place(shining(floorCandelabrum(library), 1.6, 14), x, 0, z);
  place(shining(floorCandelabrum(library), 2, 16), 0, GALLERY.height, NAVE + 1);

  const stone = (name: 'Flagstone floor' | 'Ashlar wall'): SideStone => ({ map: library.get(name).map!, span: library.span(name) });
  return { object, windows, solid, stoneOf: ({ facing }) => stone(facing.z > 0.5 ? 'Flagstone floor' : 'Ashlar wall') };
}
