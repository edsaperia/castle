// A wall of loose stones that fills a way: the dungeon's, and one that Dog breaks through (docs/RAM.md).
import * as THREE from 'three';
import { metres } from '../scale';
import { HALF_WALL } from './measures';
import type { ShutWay } from './shutWays';

/** The loose stones of the wall: so many in a row, each about so high, and within the wall's own thickness. */
const STONES = { across: 3, high: metres(0.3), thick: HALF_WALL * 1.8, joint: metres(0.012), rough: metres(0.025), letIn: metres(0.04) };
const PALE = [0xa39a8a, 0x8f8778, 0xb3a994, 0x9b9484];

/** A number from 0 to 1 for each of the loose stones' choices: the same in every castle. */
const roll = (k: number): number => (((Math.sin(k * 91.7) * 43758.5) % 1) + 1) % 1;

export interface LooseWall {
  readonly mesh: THREE.Mesh;
  readonly rows: number;
  /** All of it on its way down, from 0, standing, to 1. */
  fall(share: number): void;
  /** Each stone so far on its way down, by its row from the floor, and by how late its turn comes: the highest at 0. */
  lay(shareOf: (row: number, delay: number) => number): void;
}

/** Rough blocks that fill a way, and tumble out of it to both sides. All are one shape, which is worked out again as they fall. */
export function looseWall({ half, high }: Pick<ShutWay, 'half' | 'high'>, picture: THREE.Texture, span: number, across: number = STONES.across): LooseWall {
  const rows = Math.round(high / STONES.high);
  const [edge, tall] = [half + STONES.letIn, high / rows];
  const wide = (edge * 2) / across;
  const block = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const corners = block.getAttribute('position');
  const stones = Array.from({ length: rows }, (_, row) => Array.from({ length: across + (row % 2) }, (_, k) => {
    const from = -edge + (k - (row % 2) / 2) * wide;
    return { row, left: Math.max(-edge, from), right: Math.min(edge, from + wide) };
  })).flat().map(({ row, left, right }, n) => ({
    row, size: [right - left - STONES.joint, tall - STONES.joint, STONES.thick * (0.8 + 0.2 * roll(n))] as const,
    from: new THREE.Vector3((left + right) / 2, (row + 0.5) * tall, 0),
    // To either side, and beside the way, for one to walk through it.
    to: new THREE.Vector3((n % 2 ? 1 : -1) * (half * 0.95 + roll(n + 3) * 0.22), tall * 0.35, (n % 3 ? -1 : 1) * (HALF_WALL + 0.12 + 0.3 * roll(n + 5))),
    turn: new THREE.Euler(roll(n + 11) - 0.5, roll(n + 13) * 3, roll(n + 17) - 0.5),
    // The highest go first.
    delay: ((rows - 1 - row) / rows) * 0.45,
  }));
  const shape = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(stones.length * corners.count * 3), 3);
  shape.setAttribute('position', positions);
  shape.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(stones.flatMap((_, n) => { const { r, g, b } = new THREE.Color(PALE[n % PALE.length]); return Array.from({ length: corners.count }, () => [r, g, b]).flat(); })), 3));
  // Each stone shows its own piece of the castle's smooth stone, face by face.
  const ways = block.getAttribute('normal');
  shape.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(stones.flatMap(({ size }, n) => Array.from({ length: corners.count }, (_, i) => {
    const at = [corners.getX(i) * size[0], corners.getY(i) * size[1], corners.getZ(i) * size[2]];
    const [u, v] = Math.abs(ways.getX(i)) > 0.5 ? [at[2], at[1]] : Math.abs(ways.getY(i)) > 0.5 ? [at[0], at[2]] : [at[0], at[1]];
    return [u / span + roll(n + 21), v / span + roll(n + 23)];
  }).flat())), 2));
  const place = new THREE.Vector3();
  const lie = new THREE.Matrix4();
  const lay = (shareOf: (row: number, delay: number) => number) => {
    stones.forEach(({ row, size, from, to, turn, delay }, n) => {
      const own = shareOf(row, delay);
      lie.makeRotationFromEuler(new THREE.Euler(turn.x * own, turn.y * own, turn.z * own));
      lie.setPosition(from.x + (to.x - from.x) * own, from.y + (to.y - from.y) * own * own, from.z + (to.z - from.z) * own);
      for (let i = 0; i < corners.count; i++) {
        // Each corner of a block is a little in from where it would be, the same for the faces that meet there.
        const corner = [corners.getX(i), corners.getY(i), corners.getZ(i)];
        const which = n * 8 + corner.reduce((sum, v, k) => sum + (v > 0 ? 1 << k : 0), 0);
        place.fromArray(corner.map((v, k) => v * size[k] - Math.sign(v) * STONES.rough * roll(which * 3 + k))).applyMatrix4(lie);
        positions.setXYZ(n * corners.count + i, place.x, place.y, place.z);
      }
    });
    positions.needsUpdate = true;
    shape.computeVertexNormals();
    shape.computeBoundingSphere();
  };
  const fall = (share: number) => lay((_, delay) => Math.min(1, Math.max(0, (share - delay) / 0.55)));
  fall(0);
  block.dispose();
  const mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ map: picture, vertexColors: true, roughness: 0.95 }));
  mesh.receiveShadow = true;
  return { mesh, rows, fall, lay };
}
