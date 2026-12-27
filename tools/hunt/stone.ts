// The hunter's checks on the castle's stone: what a look from inside meets, the vaults, faces that flicker, and pieces that
// touch nothing (docs/HUNTER.md).
import * as THREE from 'three';
import { ExtendedTriangle } from 'three-mesh-bvh';
import type { DressedCastle } from '../../src/castle/dressCastle';
import type { MeshData } from '../../src/castle/meshData';
import { Sightlines } from '../../src/castle/sight';
import type { FloorPlan } from '../../src/floorplan/floorPlan';
import { facesOf, look } from '../../test/helpers/castleChecks';
import type { Finding } from './finding';

export interface Built { plan: FloorPlan; dressed: DressedCastle }

/** Plan to drawing: y up. */
const toDrawn = (x: number, y: number, z: number) => new THREE.Vector3(x, z, -y);

/** Looks round from every room (`look` in test/helpers): holes, back faces, and rooms seen that are not drawn from there. */
export function lookFindings(castle: Built): Finding[] {
  const { tree } = facesOf(castle.dressed, true);
  const ray = new THREE.Ray();
  const sightlines = new Sightlines(castle.dressed.storeys, castle.dressed.windows.filter(({ isOpen }) => isOpen));
  let last = { at: '', sight: sightlines.from(0, 0, 0) };
  const found: Finding[] = [];
  look(castle, ({ room, x, y, feet }, hit) => {
    if (last.at !== `${x} ${y} ${feet}`) last = { at: `${x} ${y} ${feet}`, sight: sightlines.from(x, y, feet) };
    const from = `from ${x.toFixed(2)}, ${y.toFixed(2)}, ${(feet + 0.8).toFixed(2)} in ${room}`;
    if (!hit) {
      if (!last.sight.outside) found.push({ kind: 'hole', at: [x, y, feet + 0.8], room, detail: `a look ${from} meets nothing`, size: 1 });
      return;
    }
    const eye = [x, y, feet + 0.8] as const;
    // As `look` sets it: from its place, to what it met.
    const [origin, met] = [toDrawn(x, y, feet + 0.8), toDrawn(...hit.at)];
    ray.set(origin, met.clone().sub(origin).normalize());
    const isBack = hit.isBack && isTrulyBack(tree, ray, { distance: met.distanceTo(origin), face: { normal: ray.direction } });
    if (isBack) found.push({ kind: 'back face', at: hit.at, room, eye, detail: `the back of a face of ${hit.owner}, seen ${from}`, size: 1 });
    else if (!(hit.owner === 'outside' ? last.sight.outside : last.sight.rooms.has(hit.owner))) found.push({ kind: 'unseen room', at: hit.at, room, eye, detail: `${hit.owner} is seen ${from}, and is not drawn from there`, size: 1 });
  });
  return found;
}

/** Ways to look from each place in the dense look: spread over the sphere, more of them upwards, where the vaults are. */
const DENSE_WAYS: THREE.Vector3[] = Array.from({ length: 160 }, (_, i) => {
  // From straight up to a little below level, evenly over that cap of the sphere.
  const up = 1 - ((i + 0.5) / 160) * 1.3;
  const [level, turn] = [Math.sqrt(1 - up * up), i * 2.39996];
  return new THREE.Vector3(level * Math.cos(turn), up, level * Math.sin(turn));
});
/** Shares of the way from a cell's middle to each of its corners that the dense look stands at. */
const DENSE_PLACES = [0.35, 0.7];

/**
 * Looks from many places in every room with a ceiling, at the player's eye: the middle of each cell, and a third and two
 * thirds of the way to each of its corners, 160 ways, mostly up. What it meets from behind is a crack or a gap seen
 * into the stone, such as where a vault, a wall and an arch fail to meet by a corner.
 */
export function denseLookFindings(castle: Built): Finding[] {
  const { tree, owners } = facesOf(castle.dressed);
  const { storeys } = castle.dressed;
  const isInside = insideOf(tree);
  const ray = new THREE.Ray();
  const found: Finding[] = [];
  const steps = new Set(castle.plan.stairs.flatMap(({ bottom, over }) => (over ?? []).map((cell) => `${bottom.floor} ${cell}`)));
  for (const room of castle.plan.rooms) {
    if (room.openToSky || NOT_LOOKED_UP.has(room.kind) || room.kind === 'stairwell') continue;
    for (let floor = room.floor; floor < room.floor + room.floorsHigh; floor++) {
      const feet = (floor - 1) * 2;
      for (const id of room.cells) {
        if (steps.has(`${floor} ${id}`)) continue;
        const { centre: [cx, cy], cell } = storeys.cells.get(id)!;
        const places: [number, number][] = [[cx + 0.013, cy + 0.007], ...DENSE_PLACES.flatMap((share) => cell.outline.map(([x, y]): [number, number] => [cx + (x - cx) * share + 0.011, cy + (y - cy) * share + 0.005]))];
        for (const [x, y] of places) {
          const origin = toDrawn(x, y, feet + 0.8);
          if (isInside(origin)) continue;
          for (const way of DENSE_WAYS) {
            ray.set(origin, way);
            const hit = tree.raycastFirst(ray, THREE.DoubleSide);
            if (!hit || !isTrulyBack(tree, ray, hit)) continue;
            found.push({ kind: 'back face', at: [hit.point.x, -hit.point.z, hit.point.y], room: room.id, eye: [x, y, feet + 0.8], detail: `the back of a face of ${owners[hit.faceIndex!]}, seen from ${x.toFixed(2)}, ${y.toFixed(2)}, ${(feet + 0.8).toFixed(2)} in ${room.id}`, size: 1 });
          }
        }
      }
    }
  }
  return found;
}

/** Kinds of room whose ceilings are not looked at: on a stair the eye is in its steps. */
const NOT_LOOKED_UP: ReadonlySet<string> = new Set(['stairTower', 'straightStair']);
/** Ways up from each place: straight up, and two rings round it. */
const UP: THREE.Vector3[] = [new THREE.Vector3(0, 1, 0), ...[25, 50].flatMap((tilt) => Array.from({ length: 8 }, (_, i) => {
  const [t, turn] = [(tilt * Math.PI) / 180, ((i + (tilt === 50 ? 0.5 : 0)) * Math.PI) / 4];
  return new THREE.Vector3(Math.sin(t) * Math.cos(turn), Math.cos(t), Math.sin(t) * Math.sin(turn));
}))];
const LEVEL: THREE.Vector3[] = Array.from({ length: 6 }, (_, i) => new THREE.Vector3(Math.cos((i * Math.PI) / 3), 0, Math.sin((i * Math.PI) / 3)));

/** A front face this close behind the back of one is what the player sees there, as near as makes no odds: 60 cm. */
const SEE_THROUGH = 0.3;

/**
 * Whether what a look met first, the back of a face, shows as a gap. The graphics chip draws no backs of faces, so the
 * player sees the first front face along the look: where that is close behind, as where a sheet of stone seen from both
 * sides has two faces in one place (the vault builder, #82) or one wall's face pokes into another's from behind, all is
 * well; where it is far behind, or there is none, the player sees through.
 */
function isTrulyBack(tree: ReturnType<typeof facesOf>['tree'], ray: THREE.Ray, hit: { distance: number; face?: { normal: THREE.Vector3 } | null }): boolean {
  if (hit.face!.normal.dot(ray.direction) <= 1e-4) return false;
  const front = tree.raycast(ray, THREE.DoubleSide).filter(({ face }) => face!.normal.dot(ray.direction) < 0).reduce((least, { distance }) => Math.min(least, distance), Infinity);
  return front > hit.distance + SEE_THROUGH;
}

/** Whether a place, in the drawing's frame, is inside the stone: a look across from it meets the back of a face close by. */
function insideOf(tree: ReturnType<typeof facesOf>['tree']): (origin: THREE.Vector3) => boolean {
  const ray = new THREE.Ray();
  return (origin) => LEVEL.some((way) => {
    ray.set(origin, way);
    const hit = tree.raycastFirst(ray, THREE.DoubleSide);
    return hit !== null && hit.distance < 0.6 && hit.face!.normal.dot(way) > 1e-4;
  });
}

/** Under great arches the ground is so far down at least, and the vault so high at most. */
const UNDER_ARCH = { deepest: 12, highest: 1.3 };

/**
 * The ceilings to look up at: of every room with one, from the floor of its top storey, and of every great arch over
 * open space, from what is under it. Each with whose faces its ceiling is made of, and the floor to look up from.
 */
function ceilingsOf({ plan }: Built, tree: ReturnType<typeof facesOf>['tree']): { owner: string; cells: readonly string[]; floorAt(x: number, y: number): number | undefined; isWell: boolean }[] {
  const ray = new THREE.Ray();
  const down = new THREE.Vector3(0, -1, 0);
  const rooms = plan.rooms.filter((room) => !room.openToSky && !NOT_LOOKED_UP.has(room.kind)).map((room) => {
    const feet = (room.floor + room.floorsHigh - 2) * 2;
    return { owner: room.id, cells: room.cells, floorAt: () => feet, isWell: room.kind === 'stairwell' };
  });
  const arches = plan.arches.filter(({ over }) => over !== 'hall').map(({ floor, cells }) => ({
    owner: 'outside', cells, isWell: false,
    // Down from just under the vault's crown to what it stands over, met from above.
    floorAt(x: number, y: number) {
      ray.set(toDrawn(x, y, (floor - 1) * 2 - UNDER_ARCH.highest), down);
      const hit = tree.raycastFirst(ray, THREE.DoubleSide);
      if (!hit || hit.distance > UNDER_ARCH.deepest || hit.face!.normal.y <= 0.5) return undefined;
      // Not where that is the top of a cap or a pier close under the vault, which would put the eye over the vault.
      ray.set(toDrawn(x, y, hit.point.y + 0.05), new THREE.Vector3(0, 1, 0));
      const over = tree.raycastFirst(ray, THREE.DoubleSide);
      return over && over.distance < 1.3 ? undefined : hit.point.y;
    },
  }));
  return [...rooms, ...arches];
}

/**
 * Looks up at every ceiling from 2.4 m over the floor of the top storey of each room, from the middle of each cell and
 * from half way to each of its corners: what is seen must be the room's own ceiling, from the front, or a room or the
 * outside that can be seen from there.
 */
export function vaultFindings(castle: Built): Finding[] {
  const { tree, owners } = facesOf(castle.dressed);
  const { storeys } = castle.dressed;
  const sightlines = new Sightlines(storeys);
  const ray = new THREE.Ray();
  const found: Finding[] = [];
  const isInside = insideOf(tree);
  for (const { owner: own, cells, floorAt } of ceilingsOf(castle, tree)) {
    for (const id of cells) {
      const { centre: [cx, cy], cell } = storeys.cells.get(id)!;
      const places: [number, number][] = [[cx + 0.013, cy + 0.007], ...cell.outline.map(([x, y]): [number, number] => [cx + (x - cx) * 0.55 + 0.011, cy + (y - cy) * 0.55 + 0.005])];
      for (const [x, y] of places) {
        const feet = floorAt(x, y);
        if (feet === undefined) continue;
        const eye = feet + 1.2;
        const origin = toDrawn(x, y, eye);
        if (isInside(origin)) continue;
        const sight = sightlines.from(x, y, feet);
        // The player's eye under the place, to see it from.
        const seen = [x, y, feet + 0.8] as const;
        const room = { id: own };
        for (const way of UP) {
          ray.set(origin, way);
          const hit = tree.raycastFirst(ray, THREE.DoubleSide);
          const from = `looking up ${way.y < 0.99 ? `${Math.round((Math.acos(way.y) * 180) / Math.PI)}° from straight ` : 'straight '}from ${x.toFixed(2)}, ${y.toFixed(2)}, ${eye.toFixed(2)} in ${room.id}`;
          if (!hit) {
            if (!sight.outside) found.push({ kind: 'vault gap', at: [x, y, eye + 1], room: room.id, eye: seen, detail: `nothing is met ${from}`, size: 1 });
            continue;
          }
          const owner = owners[hit.faceIndex!];
          const at = [hit.point.x, -hit.point.z, hit.point.y] as const;
          if (isTrulyBack(tree, ray, hit)) found.push({ kind: 'vault gap', at, room: room.id, eye: seen, detail: `the back of a face of ${owner} is met ${from}`, size: 1 });
          else if (owner !== own && !(owner === 'outside' ? sight.outside : sight.rooms.has(owner))) found.push({ kind: 'vault gap', at, room: room.id, eye: seen, detail: `${owner}, not drawn from there, is met ${from}`, size: 1 });
        }
      }
    }
  }
  return found;
}

/** Places under a ceiling are this far apart, and kept this far in from the edges of their cell. */
const SAMPLE = { apart: 0.12, inset: 0.18 };
/** Two neighbouring places whose ceilings differ by more than this are on either side of a step: 70 cm. */
const STEP = 0.35;

/** Whether a point is inside a convex outline, and this far in from each of its sides. */
function isWellInside([x, y]: readonly [number, number], outline: readonly (readonly [number, number])[], inset: number): boolean {
  const turn = Math.sign(signedArea(outline));
  return outline.every((p, i) => {
    const q = outline[(i + 1) % outline.length];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return (turn * ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]))) / length >= inset;
  });
}

/**
 * Looks straight up from places close together under every ceiling, in from the edges of each cell, where no arch or
 * pier comes down: neighbouring places whose ceilings differ by more than a step are where two vaults, or two webs of
 * one, meet at different heights.
 */
export function vaultStepFindings(castle: Built): Finding[] {
  const { tree, owners } = facesOf(castle.dressed);
  const { storeys } = castle.dressed;
  const ray = new THREE.Ray();
  const up = new THREE.Vector3(0, 1, 0);
  const found: Finding[] = [];
  for (const { owner, cells, floorAt, isWell } of ceilingsOf(castle, tree)) {
    if (isWell) continue;
    const heights = new Map<string, number>();
    const feetAt = new Map<string, number>();
    for (const id of cells) {
      const { outline } = storeys.cells.get(id)!.cell;
      const [xs, ys] = [outline.map(([x]) => x), outline.map(([, y]) => y)];
      for (let i = Math.ceil(Math.min(...xs) / SAMPLE.apart); i * SAMPLE.apart <= Math.max(...xs); i++) {
        for (let j = Math.ceil(Math.min(...ys) / SAMPLE.apart); j * SAMPLE.apart <= Math.max(...ys); j++) {
          const at: [number, number] = [i * SAMPLE.apart + 0.003, j * SAMPLE.apart + 0.002];
          if (!isWellInside(at, outline, SAMPLE.inset)) continue;
          const feet = floorAt(...at);
          if (feet === undefined) continue;
          ray.set(toDrawn(at[0], at[1], feet + 1.2), up);
          const hit = tree.raycastFirst(ray, THREE.DoubleSide);
          if (hit && owners[hit.faceIndex!] === owner && hit.face!.normal.y < 0) {
            heights.set(`${i} ${j}`, hit.point.y);
            feetAt.set(`${i} ${j}`, feet);
          }
        }
      }
    }
    for (const [key, z] of heights) {
      const [i, j] = key.split(' ').map(Number);
      for (const [di, dj] of [[1, 0], [0, 1]]) {
        const other = heights.get(`${i + di} ${j + dj}`);
        if (other === undefined || Math.abs(other - z) <= STEP) continue;
        const [x, y] = [(i + di / 2) * SAMPLE.apart, (j + dj / 2) * SAMPLE.apart];
        found.push({ kind: 'vault step', at: [x, y, Math.max(z, other)], room: owner, eye: [x, y, feetAt.get(key)! + 0.8], detail: `the ceiling of ${owner} steps from ${Math.min(z, other).toFixed(2)} to ${Math.max(z, other).toFixed(2)} up, ${SAMPLE.apart} apart`, size: Math.abs(other - z) });
      }
    }
  }
  return found;
}

/** Places on either side of a seam are this far from it, and this far apart along it. */
const SEAM = { off: 0.05, apart: 0.1, ends: 0.25 };
/** Seams are looked up at from the height of the player's eye: by a corner a vault comes down lower than 1.2. */
const EYE = 0.8;
/** How far from a corner that cells share it is looked up round. */
const CORNER_RING = [0.03, 0.06, 0.12, 0.2, 0.3, 0.4];
/** Ceilings on either side of a seam that differ by more than this do not meet: 10 cm. */
const SEAM_STEP = 0.05;

/**
 * Looks straight up from either side of every way between two cells of one room, on the room's top storey: there the
 * vaults of the two cells meet, along the same arch or none, and so must be at one height, both seen from the front.
 */
export function vaultSeamFindings(castle: Built): Finding[] {
  const { tree, owners } = facesOf(castle.dressed);
  const materials = materialsOf(castle.dressed);
  const isInside = insideOf(tree);
  const ray = new THREE.Ray();
  const up = new THREE.Vector3(0, 1, 0);
  const found: Finding[] = [];
  const rooms = castle.plan.rooms.filter((room) => !room.openToSky && !NOT_LOOKED_UP.has(room.kind) && room.kind !== 'stairwell');
  for (const room of rooms) {
    const floor = room.floor + room.floorsHigh - 1;
    const feet = (floor - 1) * 2;
    const own = new Set(room.cells);
    for (const { floor: on, between: [a, b], edge: [p, q] } of castle.plan.openings) {
      if (on !== floor || !own.has(a) || !own.has(b)) continue;
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const [ux, uy] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
      const ceilingAt = (x: number, y: number) => {
        ray.set(toDrawn(x, y, feet + EYE), up);
        const hit = tree.raycastFirst(ray, THREE.DoubleSide);
        if (!hit) return { z: Infinity, isSeen: false, what: 'nothing' };
        const isSeen = owners[hit.faceIndex!] === room.id && hit.face!.normal.y < 0;
        return { z: hit.point.y, isSeen, isBeam: materials[hit.faceIndex!] === 'Rough timber', what: isSeen ? 'its ceiling' : `the ${hit.face!.normal.y < 0 ? 'front' : 'back'} of a face of ${owners[hit.faceIndex!]}` };
      };
      for (let along = SEAM.apart / 2; along < length - SEAM.apart / 4; along += SEAM.apart) {
        const [x, y] = [p[0] + ux * along, p[1] + uy * along];
        const sides: [number, number][] = [[x - uy * SEAM.off, y + ux * SEAM.off], [x + uy * SEAM.off, y - ux * SEAM.off]];
        // Beside a pushed-in corner a place this close may be in a third cell.
        if (!sides.every(([sx, sy]) => [a, b].includes(castle.dressed.storeys.cellAt(sx, sy) ?? ''))) continue;
        // Not from inside a pier or a corbel at the seam's end.
        if (sides.some(([sx, sy]) => isInside(toDrawn(sx, sy, feet + EYE)))) continue;
        const [left, right] = sides.map(([sx, sy]) => ceilingAt(sx, sy));
        // Both looks meet a pier or a column's top alike where one stands at the seam. A timber ceiling's beams stop at it.
        // Near the ends the vaults come down steeply to their corners, where only what is seen from behind counts.
        const isNearEnd = along < SEAM.ends || along > length - SEAM.ends;
        if (left.isSeen && right.isSeen && (isNearEnd || Math.abs(left.z - right.z) <= SEAM_STEP || left.isBeam || right.isBeam)) continue;
        if (!left.isSeen && !right.isSeen && left.what === right.what) continue;
        found.push({
          kind: 'vault seam', at: [x, y, Math.min(left.z, right.z, feet + 2)], room: room.id, eye: [x - ux * 0.8 + uy * 0.5, y - uy * 0.8 - ux * 0.5, feet + 0.8],
          detail: `over the way between ${a} and ${b} in ${room.id}, one side meets ${left.what} ${left.z.toFixed(2)} up and the other ${right.what} ${right.z.toFixed(2)} up`, size: 1,
        });
      }
    }
    // Round each corner that two or more of its cells share, close in: whatever is seen there must be seen from the front.
    const corners = new Map<string, { at: readonly [number, number]; count: number }>();
    for (const id of room.cells) {
      for (const at of castle.dressed.storeys.cells.get(id)!.cell.outline) {
        const key = `${at[0].toFixed(3)} ${at[1].toFixed(3)}`;
        corners.set(key, { at, count: (corners.get(key)?.count ?? 0) + 1 });
      }
    }
    for (const { at: [cx, cy], count } of corners.values()) {
      if (count < 2) continue;
      for (const reach of CORNER_RING) {
        for (let k = 0; k < 16; k++) {
          const [x, y] = [cx + reach * Math.cos((k + 0.5) * (Math.PI / 8)), cy + reach * Math.sin((k + 0.5) * (Math.PI / 8))];
          if (!own.has(castle.dressed.storeys.cellAt(x, y) ?? '')) continue;
          // Not from inside a pier or a column that stands at the corner.
          if (isInside(toDrawn(x, y, feet + EYE))) continue;
          ray.set(toDrawn(x, y, feet + EYE), up);
          const hit = tree.raycastFirst(ray, THREE.DoubleSide);
          if (!hit || !isTrulyBack(tree, ray, hit)) continue;
          found.push({
            kind: 'vault seam', at: [x, y, hit.point.y], room: room.id, eye: [cx + (x - cx) * 6, cy + (y - cy) * 6, feet + 0.8],
            detail: `beside the corner at ${cx.toFixed(2)}, ${cy.toFixed(2)} in ${room.id}, a look up meets the back of a face of ${owners[hit.faceIndex!]} ${hit.point.y.toFixed(2)} up`, size: 1,
          });
        }
      }
    }
  }
  return found;
}

/** The material of each face, numbered as `facesOf` numbers them. */
function materialsOf({ rooms, outside }: DressedCastle): string[] {
  const all = [...[...rooms.values()].flat(), ...outside.flat().filter(({ material }) => material !== 'Ledge plants' && material !== 'Water' && material !== 'Flowers')];
  return all.flatMap(({ material, index }) => Array.from({ length: index.length / 3 }, () => material));
}

/** Every mesh of the castle's stone, with who it belongs to. */
function meshesOf({ rooms, outside }: DressedCastle): { owner: string; mesh: MeshData }[] {
  return [...[...rooms].flatMap(([owner, meshes]) => meshes.map((mesh) => ({ owner, mesh }))), ...outside.flat().map((mesh) => ({ owner: 'outside', mesh }))];
}

/** Triangles with no area, or with a corner that is not a number. */
export function degenerateFindings({ dressed }: Built): Finding[] {
  const found: Finding[] = [];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (const { owner, mesh } of meshesOf(dressed)) {
    const { positions: p, index } = mesh;
    for (let i = 0; i < index.length; i += 3) {
      a.fromArray(p, index[i] * 3);
      b.fromArray(p, index[i + 1] * 3);
      c.fromArray(p, index[i + 2] * 3);
      const isNaN = [a, b, c].some((v) => !Number.isFinite(v.x + v.y + v.z));
      const area = isNaN ? 0 : b.clone().sub(a).cross(c.clone().sub(a)).length() / 2;
      if (isNaN || area < 1e-7) found.push({ kind: 'degenerate triangle', at: isNaN ? [0, 0, 0] : [a.x, -a.z, a.y], room: owner, detail: `${isNaN ? 'a corner that is not a number' : `area ${area.toExponential(1)}`} in ${mesh.material} of ${owner}`, size: 1 });
    }
  }
  return found;
}

/**
 * Planes closer than this, and normals closer than this, are the same: 1 mm. The castle keeps faces that must not
 * flicker 4 mm apart or more (a threshold is sunk 0.002 under the floor), which the depth buffer tells apart 40 units off.
 */
const SAME_PLANE = 5e-4;
const SAME_NORMAL = 0.9995;
/** Overlaps smaller than this, in square units, are not counted: faces that only share an edge overlap by rounding. */
const SMALLEST_OVERLAP = 2e-3;

interface Tri { id: number; owner: string; material: string; a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; normal: THREE.Vector3; d: number }

/**
 * Faces of different materials in the same plane, facing the same way, that overlap: the graphics chip draws one or the
 * other by chance, and they flicker as the player moves. Faces are put in buckets by their plane, then by where they are.
 */
export function zFightingFindings({ dressed }: Built): Finding[] {
  const buckets = new Map<string, Tri[]>();
  let count = 0;
  for (const { owner, mesh } of meshesOf(dressed)) {
    const { positions: p, index } = mesh;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromArray(p, index[i + k] * 3));
      const normal = b.clone().sub(a).cross(c.clone().sub(a));
      if (normal.length() < 1e-6) continue;
      normal.normalize();
      const d = normal.dot(a);
      const key = `${Math.round(normal.x * 50)} ${Math.round(normal.y * 50)} ${Math.round(normal.z * 50)} ${Math.round(d * 100)}`;
      let bucket = buckets.get(key);
      if (!bucket) buckets.set(key, (bucket = []));
      bucket.push({ id: count++, owner, material: mesh.material, a, b, c, normal, d });
    }
  }
  const found: Finding[] = [];
  const seen = new Set<string>();
  for (const [key, tris] of buckets) {
    // Planes near a bucket's edge may fall in the next bucket along: look there too.
    const [nx, ny, nz, d] = key.split(' ').map(Number);
    const others = [d - 1, d, d + 1].flatMap((k) => buckets.get(`${nx} ${ny} ${nz} ${k}`) ?? []);
    if (others.length < 2) continue;
    const grid = new Map<string, Tri[]>();
    const axes = planeAxes(tris[0].normal);
    const cellsOf = (t: Tri) => {
      const [us, vs] = [[t.a, t.b, t.c].map((v) => v.dot(axes[0])), [t.a, t.b, t.c].map((v) => v.dot(axes[1]))];
      const keys: string[] = [];
      for (let u = Math.floor(Math.min(...us)); u <= Math.floor(Math.max(...us)); u++) for (let v = Math.floor(Math.min(...vs)); v <= Math.floor(Math.max(...vs)); v++) keys.push(`${u} ${v}`);
      return keys;
    };
    for (const t of others) for (const k of cellsOf(t)) {
      let list = grid.get(k);
      if (!list) grid.set(k, (list = []));
      list.push(t);
    }
    for (const t of tris) {
      for (const k of cellsOf(t)) for (const o of grid.get(k)!) {
        if (o === t || o.material === t.material || o.normal.dot(t.normal) < SAME_NORMAL || Math.abs(o.d - t.d) > SAME_PLANE) continue;
        const pair = t.id < o.id ? `${t.id} ${o.id}` : `${o.id} ${t.id}`;
        if (seen.has(pair)) continue;
        seen.add(pair);
        const area = overlap(t, o, axes);
        if (area < SMALLEST_OVERLAP) continue;
        const m = t.a.clone().add(t.b).add(t.c).divideScalar(3);
        found.push({ kind: 'z-fighting', at: [m.x, -m.z, m.y], room: t.owner, detail: `${t.material} of ${t.owner} and ${o.material} of ${o.owner}, ${area.toFixed(3)} square units`, size: area });
      }
    }
  }
  return found;
}

function planeAxes(normal: THREE.Vector3): [THREE.Vector3, THREE.Vector3] {
  const helper = Math.abs(normal.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  const u = helper.clone().cross(normal).normalize();
  return [u, normal.clone().cross(u)];
}

/** The area two triangles in one plane share. */
function overlap(t: Tri, o: Tri, [u, v]: [THREE.Vector3, THREE.Vector3]): number {
  const flat = (x: Tri) => [x.a, x.b, x.c].map((p): [number, number] => [p.dot(u), p.dot(v)]);
  let polygon = flat(t);
  const clip = flat(o);
  // Both turned the same way round, so that the inside of each edge is to its left.
  if (signedArea(polygon) < 0) polygon.reverse();
  if (signedArea(clip) < 0) clip.reverse();
  for (let i = 0; i < 3 && polygon.length > 0; i++) {
    const [p, q] = [clip[i], clip[(i + 1) % 3]];
    const side = (r: [number, number]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const next: [number, number][] = [];
    polygon.forEach((r, k) => {
      const s = polygon[(k + 1) % polygon.length];
      const [sr, ss] = [side(r), side(s)];
      if (sr >= 0) next.push(r);
      if (sr * ss < 0) {
        const f = sr / (sr - ss);
        next.push([r[0] + (s[0] - r[0]) * f, r[1] + (s[1] - r[1]) * f]);
      }
    });
    polygon = next;
  }
  return polygon.length < 3 ? 0 : Math.abs(signedArea(polygon));
}

const signedArea = (points: readonly (readonly [number, number])[]) => points.reduce((sum, [x, y], i) => {
  const [nx, ny] = points[(i + 1) % points.length];
  return sum + (x * ny - nx * y) / 2;
}, 0);

/** Corners closer than this are one corner, and a piece nearer than this to another touches it. */
const TOUCH = 0.01;
/** Pieces of more faces than this are not looked at. */
const BIG_PIECE = 2000;
/** Land this near under a piece's corner has it lying on it. */
const ON_LAND = 0.05;
/** Further from anything than this, 2 m, is far. */
const MOST_AWAY = 1;

/**
 * Pieces of stone that touch nothing else: the faces of each mesh are joined into pieces through the corners they
 * share, and a piece none of whose faces comes within reach of another piece's faces, or of the land, is floating.
 */
export function floatingFindings({ dressed }: Built, landAt: (x: number, y: number, z: number) => number | undefined = () => undefined): Finding[] {
  const { tree } = facesOf(dressed);
  const found: Finding[] = [];
  let firstFace = 0;
  // In the order `facesOf` takes them, so that its faces can be told apart by number.
  for (const { owner, mesh } of meshesOf(dressed).filter(({ owner, mesh }) => owner !== 'outside' || !['Ledge plants', 'Water', 'Flowers'].includes(mesh.material))) {
    const { positions: p, index } = mesh;
    const corners = p.length / 3;
    // Corners at the same place are one.
    const id = new Int32Array(corners);
    const byPlace = new Map<string, number>();
    for (let i = 0; i < corners; i++) {
      const key = `${Math.round(p[i * 3] / TOUCH)},${Math.round(p[i * 3 + 1] / TOUCH)},${Math.round(p[i * 3 + 2] / TOUCH)}`;
      id[i] = byPlace.get(key) ?? byPlace.set(key, i).get(key)!;
    }
    const parent = Int32Array.from({ length: corners }, (_, i) => i);
    const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [root(id[index[i]]), root(id[index[i + 1]]), root(id[index[i + 2]])];
      parent[b] = a;
      parent[root(c)] = a;
    }
    const pieces = new Map<number, { faces: Set<number>; corners: number[] }>();
    for (let i = 0; i < index.length; i += 3) {
      const r = root(id[index[i]]);
      let piece = pieces.get(r);
      if (!piece) pieces.set(r, (piece = { faces: new Set(), corners: [] }));
      piece.faces.add(firstFace + i / 3);
      piece.corners.push(index[i], index[i + 1], index[i + 2]);
    }
    for (const { faces, corners: own } of pieces.values()) {
      // A piece as big as this is part of the walls, which stand.
      if (faces.size > BIG_PIECE) continue;
      const corner = (k: number) => new THREE.Vector3().fromArray(p, k * 3);
      const overLand = Math.min(...own.map((k) => { const at = corner(k); return at.y - (landAt(at.x, -at.z, at.y) ?? -Infinity); }));
      if (overLand < ON_LAND) continue;
      // Most pieces have a corner on another's face, which is quick to find; the rest are measured face to face.
      const near = new THREE.Vector3();
      const isCornerOn = own.some((k) => {
        const at = corner(k);
        let met = false;
        tree.shapecast({
          intersectsBounds: (box) => box.distanceToPoint(at) < TOUCH,
          intersectsTriangle: (triangle, face) => !faces.has(face) && (met = triangle.closestPointToPoint(at, near).distanceTo(at) < TOUCH),
        });
        return met;
      });
      if (isCornerOn) continue;
      const triangles: ExtendedTriangle[] = [];
      const bounds = new THREE.Box3();
      for (let i = 0; i < own.length; i += 3) {
        const triangle = new ExtendedTriangle(corner(own[i]), corner(own[i + 1]), corner(own[i + 2]));
        triangle.needsUpdate = true;
        triangles.push(triangle);
        bounds.expandByPoint(triangle.a).expandByPoint(triangle.b).expandByPoint(triangle.c);
      }
      bounds.expandByScalar(TOUCH);
      let touches = false;
      tree.shapecast({
        intersectsBounds: (box) => box.intersectsBox(bounds),
        intersectsTriangle: (triangle, face) => {
          if (faces.has(face)) return false;
          return (touches = triangles.some((own) => own.distanceToTriangle(triangle) < TOUCH));
        },
      });
      if (touches) continue;
      // How far it is from anything says how badly it shows: a finial a hair over its post, or a stone in mid-air.
      let away = Math.min(MOST_AWAY, overLand);
      for (const k of own) {
        const at = corner(k);
        tree.shapecast({
          intersectsBounds: (box) => box.distanceToPoint(at) < away,
          intersectsTriangle: (triangle, face) => { if (!faces.has(face)) away = Math.min(away, triangle.closestPointToPoint(at, near).distanceTo(at)); return false; },
        });
      }
      const at = corner(own[0]);
      const cm = Math.round(away * 200);
      found.push({ kind: 'floating piece', at: [at.x, -at.z, at.y], room: owner, detail: `${faces.size} faces of ${mesh.material} of ${owner} are ${cm} cm from anything else`, size: cm });
    }
    firstFace += index.length / 3;
  }
  return found;
}
