// A level made of triangles, held in a bounding volume hierarchy so that a castle of many rooms costs no more to walk
// than a small one.
import * as THREE from 'three';
import { MeshBVH, type SerializedBVH } from 'three-mesh-bvh';
import type { Hit, Level } from './level';

/** The triangles of a level as plain arrays, with nothing worked out yet. */
export interface Solids { positions: Float32Array; index: Uint32Array }

/**
 * Puts the triangles of many geometries, all in the drawing's coordinates, into one, as they were and in their order. Only
 * their positions are kept, and each place of a geometry once: a wall's corners are drawn several times over, for each
 * face's own light and picture, but only where they are matters here, and the level is kept all the while the castle is
 * walked (#267).
 */
export function mergeSolids(geometries: readonly THREE.BufferGeometry[]): Solids {
  const pieces = geometries.map((geometry) => ({ position: geometry.getAttribute('position'), index: geometry.getIndex() }));
  const positions = new Float32Array(pieces.reduce((sum, { position }) => sum + position.count * 3, 0));
  const index = new Uint32Array(pieces.reduce((sum, piece) => sum + (piece.index ?? piece.position).count, 0));
  const bits = new Uint32Array(positions.buffer);
  const most = pieces.reduce((sum, { position }) => Math.max(sum, position.count), 1);
  /** Which place each corner of a piece is. */
  const placeOf = new Uint32Array(most);
  // The places of a piece so far, by a number made of their coordinates' bits; one that is taken sends on to the next.
  const table = new Uint32Array(tableFor(most));
  let [places, corners] = [0, 0];
  for (const { position, index: own } of pieces) {
    const last = tableFor(position.count) - 1;
    table.fill(0, 0, last + 1);
    for (let i = 0; i < position.count; i++) {
      // Put where the next place goes, and left there if it is a new one.
      const now = places * 3;
      positions[now] = position.getX(i);
      positions[now + 1] = position.getY(i);
      positions[now + 2] = position.getZ(i);
      let hash = Math.imul(bits[now], 0x9e3779b1) ^ Math.imul(bits[now + 1], 0x85ebca77) ^ Math.imul(bits[now + 2], 0xc2b2ae3d);
      hash = Math.imul(hash ^ (hash >>> 15), 0x27d4eb2f);
      let at = (hash ^ (hash >>> 13)) & last;
      let known = table[at] - 1;
      while (known >= 0 && (bits[known * 3] !== bits[now] || bits[known * 3 + 1] !== bits[now + 1] || bits[known * 3 + 2] !== bits[now + 2])) {
        at = (at + 1) & last;
        known = table[at] - 1;
      }
      if (known < 0) {
        known = places++;
        table[at] = places;
      }
      placeOf[i] = known;
    }
    const count = (own ?? position).count;
    for (let i = 0; i < count; i++) index[corners + i] = placeOf[own ? own.getX(i) : i];
    corners += count;
  }
  return { positions: positions.slice(0, places * 3), index };
}
/** Room for so many places with a third of it to spare, a power of two. */
const tableFor = (count: number) => 2 ** Math.ceil(Math.log2(count * 1.5 + 1));

/** From above, an upright face is a line: twice its area is less than this, which is only rounding. Nobody can be inside it. */
const FLAT = 1e-5;

const treeOver = ({ positions, index }: Solids): MeshBVH =>
  new MeshBVH(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)).setIndex(new THREE.BufferAttribute(index, 1)));

/** A level as plain arrays: its triangles and the hierarchy over them, which take a while to work out. */
export interface PackedLevel { positions: Float32Array; tree: SerializedBVH }

/** Works out a level's hierarchy, for `openMeshLevel` to use, perhaps on another thread. */
export const packSolids = (solids: Solids): PackedLevel =>
  ({ positions: solids.positions, tree: MeshBVH.serialize(treeOver(solids), { cloneBuffers: false }) });
export const packMeshLevel = (geometries: readonly THREE.BufferGeometry[]): PackedLevel => packSolids(mergeSolids(geometries));

export function openMeshLevel({ positions, tree }: PackedLevel): Level {
  return levelOf(MeshBVH.deserialize(tree, new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3))));
}

/** The geometries are read once and can be thrown away afterwards. */
export const createMeshLevel = (geometries: readonly THREE.BufferGeometry[]): Level => levelOf(treeOver(mergeSolids(geometries)));

function levelOf(tree: MeshBVH): Level {
  const ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(0, -1, 0));
  const anyRay = new THREE.Ray();

  // Working space for `nearest`: the box searched, and the part of a triangle between two heights, as x, z pairs.
  const search = new THREE.Box3();
  const slice = new Float64Array(16);
  let corners = 0;

  /** Adds where the line p → q comes between the heights: its start, and wherever it crosses one of them. */
  function addEdge(p: THREE.Vector3, q: THREE.Vector3, bottom: number, top: number) {
    const add = (k: number) => {
      slice[corners * 2] = p.x + (q.x - p.x) * k;
      slice[corners * 2 + 1] = p.z + (q.z - p.z) * k;
      corners++;
    };
    if (p.y >= bottom && p.y <= top) add(0);
    const crossing = (height: number) => ((p.y < height) !== (q.y < height) && p.y !== height && q.y !== height
      ? (height - p.y) / (q.y - p.y) : -1);
    const [low, high] = [crossing(bottom), crossing(top)];
    if (p.y < q.y) {
      if (low >= 0) add(low);
      if (high >= 0) add(high);
    } else {
      if (high >= 0) add(high);
      if (low >= 0) add(low);
    }
  }

  return {
    surfaceBelow(x, z, top, bottom) {
      ray.origin.set(x, top, z);
      const hit = tree.raycastFirst(ray, THREE.DoubleSide, 0, top - bottom);
      return hit?.point.y;
    },

    cast(x, y, z, dx, dy, dz, far): Hit | undefined {
      anyRay.origin.set(x, y, z);
      anyRay.direction.set(dx, dy, dz);
      const hit = tree.raycastFirst(anyRay, THREE.DoubleSide, 0, far);
      if (!hit?.face) return undefined;
      // Seen from behind, a face is still met: its normal is turned to face the line.
      const { x: nx, y: ny, z: nz } = hit.face.normal;
      const back = nx * dx + ny * dy + nz * dz > 0 ? -1 : 1;
      return { distance: hit.distance, nx: nx * back, ny: ny * back, nz: nz * back };
    },

    nearest(x, z, bottom, top, radius) {
      let [best, dx, dz] = [radius, 0, 0];
      let found = false;
      search.min.set(x - radius, bottom, z - radius);
      search.max.set(x + radius, top, z + radius);
      tree.shapecast({
        intersectsBounds: (box) => box.intersectsBox(search),
        intersectsTriangle: ({ a, b, c }) => {
          // Only touching the band from above or below, as a floor touches the feet, is not being in it.
          if (Math.max(a.y, b.y, c.y) <= bottom || Math.min(a.y, b.y, c.y) >= top) return false;
          corners = 0;
          addEdge(a, b, bottom, top);
          addEdge(b, c, bottom, top);
          addEdge(c, a, bottom, top);
          let [left, right, area] = [false, false, 0];
          for (let i = 0; i < corners; i++) {
            const j = (i + 1) % corners;
            const [px, pz] = [slice[i * 2] - x, slice[i * 2 + 1] - z];
            const [ex, ez] = [slice[j * 2] - x - px, slice[j * 2 + 1] - z - pz];
            const turn = px * ez - pz * ex;
            area += turn;
            if (turn > 0) left = true;
            if (turn < 0) right = true;
            const size = ex * ex + ez * ez;
            const k = size > 0 ? Math.min(1, Math.max(0, -(px * ex + pz * ez) / size)) : 0;
            const [nx, nz] = [px + ex * k, pz + ez * k];
            const distance = Math.hypot(nx, nz);
            if (distance < best) [best, dx, dz, found] = [distance, nx, nz, true];
          }
          // All its edges turn the same way round the line: the line goes through it.
          if (corners > 2 && left !== right && Math.abs(area) > FLAT) [best, dx, dz, found] = [0, 0, 0, true];
          return best === 0;
        },
      });
      return found ? { distance: best, dx, dz } : undefined;
    },
  };
}
