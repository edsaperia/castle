// The hunter's checks on props and on what stands outside: props in each other, in the stone and in doorways, and trees
// and props on the road (docs/HUNTER.md).
import * as THREE from 'three';
import type { Approach } from '../../src/castle/approach';
import type { DressedCastle } from '../../src/castle/dressCastle';
import { propsOf } from '../../src/castle/features';
import { wayThrough } from '../../src/castle/measures';
import type { Furnishing } from '../../src/castle/furnish';
import type { CastleGround } from '../../src/castle/ground';
import { facesOf } from '../../test/helpers/castleChecks';
import type { Finding } from './finding';
import type { Built } from './stone';

/** What is met of a prop, in plan: its four corners on the ground, from its foot up to its top. */
interface Block { feature: string; kind: string; piece: Furnishing; corners: [number, number][]; low: number; high: number }

/** Each solid prop's block, made smaller all round by `inset`, and from `lift` over its foot. */
function blocksOf(dressed: DressedCastle, inset = 0, lift = 0): Block[] {
  return propsOf(dressed).flatMap(({ name, props: { models, pieces } }) => pieces.flatMap((piece): Block[] => {
    if (!piece.block) return [];
    const { width, from, to, height } = piece.block;
    const [c, s] = [Math.cos(piece.facing), Math.sin(piece.facing)];
    const [x, y, z] = piece.at;
    const [a, b, w] = [from + inset, to - inset, width / 2 - inset];
    if (a >= b || w <= 0) return [];
    const corners = [[a, -w], [b, -w], [b, w], [a, w]].map(([along, across]): [number, number] => [x + along * c - across * s, y + along * s + across * c]);
    return [{ feature: name, kind: models[piece.model].kind, piece, corners, low: z + lift, high: z + height - inset }];
  }));
}

/** Whether two convex outlines in plan overlap: no edge of either parts them. */
function overlaps(one: readonly [number, number][], other: readonly [number, number][]): boolean {
  for (const shape of [one, other]) {
    for (let i = 0; i < shape.length; i++) {
      const [p, q] = [shape[i], shape[(i + 1) % shape.length]];
      const [nx, ny] = [q[1] - p[1], p[0] - q[0]];
      const project = (points: readonly [number, number][]) => points.map(([x, y]) => x * nx + y * ny);
      const [a, b] = [project(one), project(other)];
      if (Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a)) return false;
    }
  }
  return true;
}

const middle = ({ corners, low }: Block): [number, number, number] => [corners.reduce((s, [x]) => s + x, 0) / 4, corners.reduce((s, [, y]) => s + y, 0) / 4, low];
const named = (block: Block) => `${block.kind} (${block.feature}) in ${block.piece.room}`;

/** Blocks closer than this are not counted as in each other: 2 cm. */
const SPARE = 0.01;

/** Solid props that stand in each other. */
export function propOverlapFindings({ dressed }: Built): Finding[] {
  const blocks = blocksOf(dressed, SPARE);
  const found: Finding[] = [];
  for (let i = 0; i < blocks.length; i++) {
    for (let j = i + 1; j < blocks.length; j++) {
      const [one, other] = [blocks[i], blocks[j]];
      if (one.high <= other.low || other.high <= one.low || !overlaps(one.corners, other.corners)) continue;
      found.push({ kind: 'props overlap', at: middle(one), room: one.piece.room, detail: `${named(one)} and ${named(other)}`, size: 1 });
    }
  }
  return found;
}

/** Solid props that stand in the stone: their blocks, a little smaller and lifted off the floor, meet a face of it. */
export function propInStoneFindings({ dressed }: Built): Finding[] {
  const { tree } = facesOf(dressed);
  const found: Finding[] = [];
  const box = new THREE.Box3();
  const toBox = new THREE.Matrix4();
  // Door leaves stand open against the wall, and railings run up to it.
  for (const block of blocksOf(dressed).filter(({ feature }) => feature !== 'doors' && feature !== 'railings')) {
    const { piece: { at: [x, y, z], facing, block: { width, from, to, height } } } = block as Block & { piece: { block: NonNullable<Furnishing['block']> } };
    const inset = 0.03;
    if (to - from <= 2 * inset || width <= 2 * inset || height <= 0.1) continue;
    // In the drawing's frame, y up: along the facing is x, across it z.
    box.min.set(from + inset, 0.05, -width / 2 + inset);
    box.max.set(to - inset, height - inset, width / 2 - inset);
    toBox.makeRotationY(facing).setPosition(x, z, -y);
    if (tree.intersectsBox(box, toBox)) found.push({ kind: 'prop in stone', at: middle(block), room: block.piece.room, detail: `${named(block)} meets the stone`, size: 1 });
  }
  return found;
}

/** How far a doorway's space reaches out from its wall's middle to each side, and how high. */
const DOORWAY = { out: 0.4, high: 1 };

/**
 * Solid props, but for doors, that stand in a way between two rooms: the space of the opening from its floor up to 2 m.
 * Ways between two cells of one room are not looked at, for a room's furniture may stand across them.
 */
export function propInDoorwayFindings({ plan, dressed }: Built): Finding[] {
  const blocks = blocksOf(dressed, SPARE).filter(({ feature }) => feature !== 'doors');
  const found: Finding[] = [];
  const roomAt = (floor: number, cell: string) => plan.rooms.find((room) => floor >= room.floor && floor < room.floor + room.floorsHigh && room.cells.includes(cell))?.id;
  for (const { floor, kind, edge: [p, q], between } of plan.openings) {
    if (roomAt(floor, between[0]) === roomAt(floor, between[1])) continue;
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [ux, uy] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
    // As wide as the way through (`wayThrough`), in the middle of its side.
    const width = kind === 'open' ? length : wayThrough(kind, length).width;
    const [a, b] = [(length - width) / 2, (length + width) / 2];
    const space = [[a, -DOORWAY.out], [b, -DOORWAY.out], [b, DOORWAY.out], [a, DOORWAY.out]].map(([along, out]): [number, number] => [p[0] + ux * along - uy * out, p[1] + uy * along + ux * out]);
    const [low, high] = [(floor - 1) * 2, (floor - 1) * 2 + DOORWAY.high];
    for (const block of blocks) {
      if (block.high <= low + 0.05 || block.low >= high || !overlaps(block.corners, space)) continue;
      found.push({ kind: 'prop in doorway', at: middle(block), room: block.piece.room, detail: `${named(block)} stands in the way between ${between.join(' and ')} on floor ${floor}`, size: 1 });
    }
  }
  return found;
}

/** How far a point is from a line through places, in plan. */
function distanceToPath([x, y]: readonly [number, number], path: readonly { at: readonly [number, number] }[]): number {
  let best = Infinity;
  for (let i = 0; i + 1 < path.length; i++) {
    const [[ax, ay], [bx, by]] = [path[i].at, path[i + 1].at];
    const [dx, dy] = [bx - ax, by - ay];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

/** A tree's trunk is this thick round (`practiceGround.ts`). */
const TRUNK = 0.15;

/** Trees, and props in the open, that stand on the road. */
export function roadFindings({ dressed, ground }: Built & { ground: CastleGround }): Finding[] {
  const approach: Approach | null = ground.approach;
  if (!approach) return [];
  const found: Finding[] = [];
  const v = new THREE.Vector3();
  for (const { x, y, ground: foot } of ground.terrain.trees) {
    v.set(x, foot, -y).applyMatrix4(ground.toPlan);
    const at: [number, number] = [v.x, -v.z];
    const off = distanceToPath(at, approach.path);
    if (off < approach.halfWidth + TRUNK) found.push({ kind: 'prop on road', at: [at[0], at[1], v.y], detail: `a tree ${off.toFixed(2)} from the road’s middle, which is ${approach.halfWidth.toFixed(2)} wide each way`, size: 1 });
  }
  for (const block of blocksOf(dressed, SPARE)) {
    if (block.feature === 'doors') continue;
    const off = Math.min(...[...block.corners, middle(block)].map(([x, y]) => distanceToPath([x, y], approach.path)));
    if (off < approach.halfWidth) found.push({ kind: 'prop on road', at: middle(block), room: block.piece.room, detail: `${named(block)} is ${off.toFixed(2)} from the road’s middle`, size: 1 });
  }
  return found;
}
