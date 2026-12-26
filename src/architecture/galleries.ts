// A gallery: an arcaded upper walkway over an aisle, open to the taller room beside it.
import type { Point } from '../grid/grid';
import { arcadeOpening, cellWalls, type Opening } from './arches';
import { FLOOR_HEIGHT, FLOOR_SLAB } from './measures';
import { prism, type Part } from './parts';

/** The height of the gallery's parapet, which is the sill of its arches. */
export const GALLERY_PARAPET = 0.4;

/** Two arches on a long edge, one on a short edge. Their sill is the parapet. */
export function galleryOpenings(edge: number): Opening[] {
  const count = edge > 1.5 ? 2 : 1;
  const width = edge / count - 0.26;
  return Array.from({ length: count }, (_, i) => ({
    at: (i + 0.5) / count, width, sill: GALLERY_PARAPET, springing: 0.42 * FLOOR_HEIGHT, rise: width * 0.8,
  }));
}

/**
 * One cell of a gallery, two floors high: a wide arch below and the walkway's arches above on each edge that faces the
 * taller room. The cell carries both walls, so the room beside it needs nothing.
 */
export function gallery(outline: readonly Point[], base: number, facesRoom: (edge: number) => boolean): Part[] {
  return [
    ...cellWalls(outline, base, FLOOR_HEIGHT, (i, length) => (facesRoom(i) ? [arcadeOpening(length, 'pointed')] : null)),
    { tone: 'floor', geometry: prism(outline, base + FLOOR_HEIGHT - FLOOR_SLAB, base + FLOOR_HEIGHT) },
    ...cellWalls(outline, base + FLOOR_HEIGHT, FLOOR_HEIGHT, (i, length) => (facesRoom(i) ? galleryOpenings(length) : null)),
  ];
}
