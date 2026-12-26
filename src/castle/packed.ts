// Shapes as plain arrays, so that they can be handed from one thread to another without being copied.
import * as THREE from 'three';

type Numbers = Float32Array | Int8Array | Uint8Array;

export interface PackedGeometry {
  attributes: { name: string; numbers: Numbers; size: number; isShare: boolean }[];
  index: Uint32Array | null;
}

export const packGeometry = (geometry: THREE.BufferGeometry): PackedGeometry => ({
  attributes: Object.entries(geometry.attributes).map(([name, attribute]) => ({
    name, numbers: attribute.array as Numbers, size: attribute.itemSize, isShare: attribute.normalized,
  })),
  index: geometry.index && Uint32Array.from(geometry.index.array),
});

export function openGeometry({ attributes, index }: PackedGeometry): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  for (const { name, numbers, size, isShare } of attributes) geometry.setAttribute(name, new THREE.BufferAttribute(numbers, size, isShare));
  return index ? geometry.setIndex(new THREE.BufferAttribute(index, 1)) : geometry;
}

/** Every buffer in some plain data, for a thread to give away instead of copying. */
export function buffersIn(data: unknown, found = new Set<ArrayBuffer>()): Set<ArrayBuffer> {
  if (data instanceof ArrayBuffer) found.add(data);
  else if (ArrayBuffer.isView(data)) found.add(data.buffer as ArrayBuffer);
  else if (data instanceof Map) for (const value of data.values()) buffersIn(value, found);
  else if (typeof data === 'object' && data) for (const value of Array.isArray(data) ? data : Object.values(data)) if (typeof value === 'object') buffersIn(value, found);
  return found;
}
