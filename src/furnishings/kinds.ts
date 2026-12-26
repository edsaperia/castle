import type * as THREE from 'three';
import {
  fitBanquetTable, fitBookshelf, fitBrazier, fitCarpet, fitFireplace, fitFirePit, fitGreatWindow, fitHighTable, fitLancetRow, fitLongHearth, fitRoseWindow, fitTapestry,
  TAPESTRY_DESIGNS, type CarpetKind, type TableKind, type TapestryDesign,
} from '../fitting';
import { BOOKSHELF_KINDS, type BookshelfKind } from '../materials/bookshelves';
import { CARPET_DESIGNS, type CarpetDesign } from '../materials/carpets';
import { GLAZING_DESIGNS, type GlazingDesign } from '../materials/glazing';
import type { MaterialLibrary } from '../materials/library';
import { bookshelf } from '../props/bookshelves';
import { carpet } from '../props/carpets';
import { brazier, fireplace, firePit, longHearth } from '../props/fires';
import { banquetTable, highTable } from '../props/tables';
import { fittedRoseWindow, greatWindow, lancetRow } from '../props/tallWindows';
import { wallTapestry } from '../props/wallTapestry';
import { TRACERIES, type Tracery } from '../props/windowPlans';

/** A furnishing the page can show. Sizes are in grid units; `other` is a wall's height or a floor's length. */
export interface Kind {
  name: string;
  /** What it fills, and so where the page puts it. */
  place: 'window' | 'wall' | 'floor' | 'floor by the wall';
  designs: readonly string[];
  /** Shown in a dim room, for its fire to light. */
  isFire?: boolean;
  /** Hung from the top of the wall, rather than stood on the floor. */
  isHung?: boolean;
  /** The size of the space at first and at most. */
  first: readonly [number, number];
  most: readonly [number, number];
  /** What fits, in words and as its own size; nothing if it does not fit. */
  fit(width: number, other: number, design: string): { counts: string; size: readonly [number, number] } | undefined;
  make(library: MaterialLibrary, width: number, other: number, design: string): THREE.Group | undefined;
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const rug = (kind: CarpetKind, first: readonly [number, number], most: readonly [number, number]): Kind => ({
  name: kind, place: 'floor', designs: CARPET_DESIGNS, first, most,
  fit(width, length) {
    const found = fitCarpet({ width, length }, kind);
    return found && { counts: `${found.across} × ${found.along} repeats`, size: [found.width, found.length] };
  },
  make: (library, width, length, design) => carpet(library, { width, length }, { kind, design: design as CarpetDesign }),
});

const LAID = ['Laid', 'Bare'];
const table = (kind: TableKind): Kind => ({
  name: kind, place: 'floor', designs: LAID, first: [2.2, 6.6], most: [6, 16],
  fit(width, length) {
    const found = fitBanquetTable({ width, length }, kind);
    return found && { counts: `two ends and ${count(found.middles, 'middle unit')}`, size: [found.width, found.length] };
  },
  make: (library, width, length, design) => banquetTable(library, { width, length }, { kind, isDressed: design === 'Laid' }),
});

const BURNING = ['Lit', 'Unlit'];
const burning = (design: string) => ({ isLit: design === 'Lit' });

const glazed = (design: string) => ({ glazing: design as GlazingDesign });

export const KINDS: readonly Kind[] = [
  {
    name: 'Lancet row', place: 'window', designs: GLAZING_DESIGNS, first: [3.4, 2], most: [12, 6],
    fit(width, height) {
      const found = fitLancetRow({ width, height });
      return found && { counts: `${count(found.lights, 'light')}, ${count(found.panels, 'panel')} high`, size: [found.width, found.height] };
    },
    make: (library, width, height, design) => lancetRow(library, { width, height }, glazed(design)),
  },
  ...TRACERIES.map((tracery: Tracery): Kind => ({
    name: `Great window, ${tracery.toLowerCase()}`, place: 'window', designs: GLAZING_DESIGNS, first: [3.6, 4.8], most: [8, 10],
    fit(width, height) {
      const found = fitGreatWindow({ width, height });
      return found && { counts: `${count(found.lights, 'light')}, ${count(found.panels, 'panel')} high`, size: [found.width, found.height] };
    },
    make: (library, width, height, design) => greatWindow(library, { width, height }, { ...glazed(design), tracery }),
  })),
  {
    name: 'Rose window', place: 'window', designs: GLAZING_DESIGNS, first: [2.4, 2.4], most: [7, 7],
    fit(width, height) {
      const found = fitRoseWindow({ width, height });
      return found && { counts: `${count(found.petals, 'petal')} in the outer ring, ${count(found.rings, 'ring')}`, size: [found.width, found.height] };
    },
    make: (library, width, height, design) => fittedRoseWindow(library, { width, height }, glazed(design)),
  },
  rug('Large rug', [2.4, 3.6], [12, 16]),
  rug('Runner', [0.8, 6], [2, 16]),
  table('Trestle table'),
  table('Feasting table'),
  {
    name: 'High table', place: 'floor by the wall', designs: LAID, first: [4, 2], most: [12, 6],
    fit(width, length) {
      const found = fitHighTable({ width, length });
      return found && { counts: `two ends and ${count(found.middles, 'middle unit')}, on a dais`, size: [found.width, found.length] };
    },
    make: (library, width, length, design) => highTable(library, { width, length }, { isDressed: design === 'Laid' }),
  },
  {
    name: 'Tapestry', place: 'wall', isHung: true, designs: TAPESTRY_DESIGNS, first: [3, 1.9], most: [12, 6],
    fit(width, height, design) {
      const found = fitTapestry({ width, height }, design as TapestryDesign);
      return found && { counts: `${found.across} × ${found.up} repeats`, size: [found.width, found.height] };
    },
    make: (library, width, height, design) => wallTapestry(library, { width, height }, { design: design as TapestryDesign }),
  },
  {
    name: 'Fireplace', place: 'wall', designs: BURNING, isFire: true, first: [3.4, 1.9], most: [8, 6],
    fit(width, height) {
      const found = fitFireplace({ width, height });
      return found && { counts: `${count(found.units, 'carved unit')}`, size: [found.width, found.height] };
    },
    make: (library, width, height, design) => fireplace(library, { width, height }, burning(design)),
  },
  {
    name: 'Fire-pit', place: 'floor', designs: BURNING, isFire: true, first: [2.2, 2.2], most: [6, 6],
    fit(width, length) {
      const found = fitFirePit({ width, length });
      return found && { counts: count(found.stones, 'kerb stone'), size: [found.width, found.length] };
    },
    make: (library, width, length, design) => firePit(library, { width, length }, burning(design)),
  },
  {
    name: 'Long hearth', place: 'floor', designs: BURNING, isFire: true, first: [2.2, 4.6], most: [6, 10],
    fit(width, length) {
      const found = fitLongHearth({ width, length });
      return found && { counts: `two ends and ${count(found.middles, 'middle unit')}`, size: [found.width, found.length] };
    },
    make: (library, width, length, design) => longHearth(library, { width, length }, burning(design)),
  },
  {
    name: 'Brazier', place: 'floor', designs: BURNING, isFire: true, first: [1.2, 1.2], most: [3, 3],
    fit(width, length) {
      const found = fitBrazier({ width, length });
      return found && { counts: count(found.bars, 'bar'), size: [found.width, found.length] };
    },
    make: (library, width, length, design) => brazier(library, { width, length }, burning(design)),
  },
  {
    name: 'Bookshelf', place: 'wall', designs: BOOKSHELF_KINDS, first: [3, 1.9], most: [12, 6],
    fit(width, height) {
      const found = fitBookshelf({ width, height });
      return found && { counts: `${count(found.bays, 'bay')}, ${count(found.shelves, 'shelf', 'shelves')} high`, size: [found.width, found.height] };
    },
    make: (library, width, height, design) => bookshelf(library, { width, height }, { kind: design as BookshelfKind }),
  },
];
