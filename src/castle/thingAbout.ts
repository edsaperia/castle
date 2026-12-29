// What a camera has to know of a thing that a heist takes, besides where it is: how large it is as it lies, from its own
// shape, and what stands about it on its table (src/heist/scenes/lootShots.ts).
import * as THREE from 'three';
import type { Size } from '../heist/scenes/lootShots';
import { THING_SIZES, type ThingKind } from '../play/carry';
import { FACED } from '../props/lootThings';
import { thingShape } from '../props/playThings';
import { metres } from '../scale';
import type { CastleView } from './castleView';

const sizes = new Map<ThingKind, Omit<Size, 'turn'>>();

/** Across it, as it is made, from front to back, and up. */
export function sizeOf(kind: ThingKind): Omit<Size, 'turn'> {
  const known = sizes.get(kind);
  if (known) return known;
  const { height, radius } = THING_SIZES[kind];
  let size: Omit<Size, 'turn'> = { wide: radius * 2, deep: radius * 2, high: height };
  if (kind !== 'Crown') {
    const shape = thingShape(kind);
    const { x: wide, z: deep, y: high } = new THREE.Box3().setFromBufferAttribute(shape.getAttribute('position') as THREE.BufferAttribute).getSize(new THREE.Vector3());
    shape.dispose();
    size = { wide, deep, high, ...(FACED.has(kind) && { isFaced: true }) };
  }
  sizes.set(kind, size);
  return size;
}

/** The camera is never further off than this from what it shows. */
const REACH = metres(1.6);

export const aboutThing = (view: Pick<CastleView, 'furnishingsNear'> | undefined, kind: ThingKind, at: { x: number; y: number; z: number }, turn = 0) => ({ size: { ...sizeOf(kind), turn }, around: view?.furnishingsNear(at, REACH) });
