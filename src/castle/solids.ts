// What of a dressed castle is solid, as geometry in the drawing's coordinates.
import * as THREE from 'three';
import type { DressedCastle } from './dressCastle';
import { propsOf, solidsOf } from './features';
import type { Block, Furnishing } from './furnish';
import type { MeshData } from './meshData';

export const geometryOf = ({ positions, index }: Pick<MeshData, 'positions' | 'index'>): THREE.BufferGeometry =>
  new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)).setIndex(new THREE.BufferAttribute(index, 1));

/** One walks through leaves and flowers, and wades. */
const NOT_SOLID: ReadonlySet<string> = new Set(['Ledge plants', 'Flowers', 'Water']);

/** A door's leaf that stands open, which the camera goes through. */
const isLeaf = ({ leaf, block }: Furnishing) => leaf !== undefined && block !== undefined;

/** Everything of the castle's that is solid: all there is to see of its stone, and what stands in its rooms; or all but the door leaves that stand open. */
export const castleSolids = (castle: DressedCastle, isWithLeaves = true): THREE.BufferGeometry[] =>
  [...[...castle.rooms.values(), ...castle.outside].flat().filter(({ material }) => !NOT_SOLID.has(material)).map(geometryOf), ...solidsOf(castle), ...propsOf(castle).flatMap(({ props }) => props.pieces.filter((piece) => isWithLeaves || !isLeaf(piece)).flatMap(propSolid))];
/** And those leaves by themselves. */
export const leafSolids = (castle: DressedCastle): THREE.BufferGeometry[] => propsOf(castle).flatMap(({ props }) => props.pieces.filter(isLeaf).flatMap(propSolid));

/** A prop is met as a plain block, or as a few. */
function propSolid({ at: [x, y, z], facing, block, more = [] }: Furnishing): THREE.BufferGeometry[] {
  return (block ? [block, ...more] : more).map(({ width, from, to, height, aside = 0 }: Block) => new THREE.BoxGeometry(to - from, height, width).translate((from + to) / 2, height / 2, -aside).rotateY(facing).translate(x, z, -y));
}
