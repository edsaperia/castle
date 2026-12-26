import * as THREE from 'three';
import { BOOKSHELF, fitBookshelf, type Wall } from '../fitting';
import { BOOKSHELF_KINDS, BOOKSHELF_VERSIONS, bookshelfSheet, type BookshelfKind } from '../materials/bookshelves';
import { surfaceMaterial, type MaterialLibrary } from '../materials/library';
import { deriveSeed } from '../materials/noise';
import { pickVersions } from '../materials/sheet';
import { pick } from '../materials/surface';
import { createRng } from '../rng';
import { metres } from '../scale';
import { shared } from './shared';
import { fillWithVersions, Rectangles, slowTone } from './versionedFace';

export interface BookshelfOptions {
  kind?: BookshelfKind;
  seed?: number;
  /** How far its face stands out from the wall. */
  depth?: number;
}

/**
 * A wall of books: the largest that fits, in whole bays and shelves; nothing if none does. The books are painted on its
 * flat face. Its back is at z = 0, for the wall, and it stands on height 0.
 */
export function bookshelf(library: MaterialLibrary, wall: Wall, options: BookshelfOptions = {}): THREE.Group | undefined {
  const { seed = library.seed, depth = metres(0.3) } = options;
  const kind = options.kind ?? pick(BOOKSHELF_KINDS, createRng(deriveSeed(seed, 'bookshelf kind'))());
  const fit = fitBookshelf(wall);
  if (!fit) return undefined;
  const { bays, shelves, width, height } = fit;
  const { sheet, material } = shared(library, `bookshelf ${kind}`, () => {
    const { surface, ...made } = bookshelfSheet(kind, library.seed);
    const books = surfaceMaterial(surface);
    books.name = 'Bookshelf';
    books.vertexColors = true;
    return { sheet: made, material: books };
  });
  const face = new Rectangles(slowTone(seed, 0.7));
  fillWithVersions(face, sheet, pickVersions(deriveSeed(seed, 'shelves'), bays, shelves, BOOKSHELF_VERSIONS), bays,
    { width: BOOKSHELF.bay, height: BOOKSHELF.shelf }, -width / 2, 0);
  const group = new THREE.Group();
  group.name = 'Bookshelf';
  const front = new THREE.Mesh(face.build().translate(0, 0, depth), material);
  front.receiveShadow = true;
  // The sides, top and back of the case. Its front is just behind the books, out of sight.
  const box = new THREE.BoxGeometry(width, height, depth * 0.99).translate(0, height / 2, depth * 0.495);
  const span = library.span('Rough timber');
  const [position, uv] = [box.getAttribute('position'), box.getAttribute('uv')];
  for (let i = 0; i < position.count; i++) uv.setXY(i, (position.getX(i) + position.getZ(i)) / span, position.getY(i) / span);
  const wood = new THREE.Mesh(box, library.get('Rough timber'));
  wood.castShadow = wood.receiveShadow = true;
  return group.add(front, wood);
}
