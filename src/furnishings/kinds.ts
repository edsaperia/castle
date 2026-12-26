import type * as THREE from 'three';
import {
  fitBanner, fitBanquetTable, fitBookshelf, fitBrazier, fitCarpet, fitFireplace, fitFirePit, fitFlag, fitGreatWindow, fitHighTable, fitLancetRow, fitLongHearth, fitPennant, fitRoseWindow, fitStreamers, fitTapestry,
  TAPESTRY_DESIGNS, type CarpetKind, type TableKind, type TapestryDesign,
} from '../fitting';
import { ARMOUR, fitDisplay, fitWeaponRack, SHIELD_BEFORE, SHIELD_FORMS, WEAPONS, type Display, type ShieldForm, type Weapon } from '../armsFitting';
import { designsOf, fitFurniture, FURNITURE_KINDS, sizesOf, type FurnitureKind } from '../furnitureFitting';
import { archedWay, fitIronGate, fitLeaves, fitPortcullis, fitWicket } from '../doorFitting';
import { BOOKSHELF_KINDS, type BookshelfKind } from '../materials/bookshelves';
import { CARPET_DESIGNS, type CarpetDesign } from '../materials/carpets';
import { GLAZING_DESIGNS, type GlazingDesign } from '../materials/glazing';
import type { MaterialLibrary } from '../materials/library';
import { suitOfArmour, wallArms, weaponRack } from '../props/arms';
import { bookshelf } from '../props/bookshelves';
import { carpet } from '../props/carpets';
import { altar, CHURCH, font, FRONTALS, pew, pulpit, tomb, type FrontalColour } from '../props/church';
import { bannerOnWall, flagOnPole, streamers } from '../props/clothPieces';
import { DOOR_KINDS, doorIn, leavesOf, type DoorKind } from '../props/doors';
import { fitBench, fitHedge, fitPath, fitRound, PILLAR_STATES, STATUE_FIGURES, type GardenModel, type RoundKind, fitFlowerBed, fitKnot, KNOT_PATTERNS, TOPIARY_SHAPES } from '../gardenFitting';
import { FLOWER_SEASONS } from '../materials/flowers';
import { gardenPiece } from '../props/garden';
import { brazier, fireplace, firePit, longHearth } from '../props/fires';
import { furniture } from '../props/furniture';
import { banquetTable, highTable } from '../props/tables';
import { fittedRoseWindow, greatWindow, lancetRow } from '../props/tallWindows';
import { wallTapestry } from '../props/wallTapestry';
import { painting } from '../props/furnishings';
import { altarpiece } from '../props/altarpiece';
import { fitAltarpiece, CANVAS_SIZES, PAINTING_SUBJECTS, sizeOf, type PaintingChoice, type PaintingFrame, type PaintingSubject } from '../paintingFitting';
import { METRES_PER_UNIT } from '../scale';
import { TRACERIES, type Tracery } from '../props/windowPlans';

/** A furnishing the page can show. Sizes are in grid units; `other` is a wall's height or a floor's length. */
export interface Kind {
  name: string;
  /** What it fills, and so where the page puts it. */
  place: 'window' | 'doorway' | 'wall' | 'floor' | 'floor by the wall' | 'open ground';
  designs: readonly string[];
  /** Shown in a dim room, for its fire to light. */
  isFire?: boolean;
  /** Hung from the top of the wall, rather than stood on the floor. */
  isHung?: boolean;
  /** Hung in the middle of the wall. */
  isAtEyeLevel?: boolean;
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

/** Each subject in the frame it is shown in here; the castle puts any in any. A house's portrait wears the arms of this page's seed. */
const PAINTING_DESIGNS = [...PAINTING_SUBJECTS, 'House portrait'] as const;
const FRAME_SHOWN: Record<(typeof PAINTING_DESIGNS)[number], PaintingFrame> = {
  Portrait: 'Dark wood', Landscape: 'Carved', Seascape: 'Gilt', 'Still life': 'Dark wood', Hunt: 'Gilt', Battle: 'Carved', Devotional: 'Gilt', 'Castle view': 'Gilt', 'House portrait': 'Carved',
};
/** The largest size of painting that fits a wall. */
function paintingFor(design: string, width: number, height: number, seed: number): PaintingChoice | undefined {
  const subject: PaintingSubject = design === 'House portrait' ? 'Portrait' : (design as PaintingSubject);
  const size = [...CANVAS_SIZES].reverse().find((one) => sizeOf({ subject, size: one }).width <= width && sizeOf({ subject, size: one }).height <= height);
  return size && { subject, size, seed, frame: FRAME_SHOWN[design as keyof typeof FRAME_SHOWN], ...((design === 'House portrait' || design === 'Battle' || design === 'Castle view') && { house: { seed, house: 0 } }) };
}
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

/** Cloths that move in the wind are shown in any of these, as `Sky.wind` has them. */
const WINDS = { Breeze: 0.4, Calm: 0.04, 'Strong wind': 0.65, Storm: 1 } as const;
const windOf = (design: string) => WINDS[design as keyof typeof WINDS];

const flown = (kind: 'Flag' | 'Pennant', fitOne: typeof fitFlag, first: readonly [number, number]): Kind => ({
  name: `${kind} on a pole`, place: 'open ground', designs: Object.keys(WINDS), first, most: [4, 6],
  fit(width, height) {
    const found = fitOne({ width, height });
    return found && { counts: `a ${(found.pole * METRES_PER_UNIT).toFixed(1)} m pole`, size: [found.width, found.height] };
  },
  make: (library, width, height, design) => flagOnPole(library, { width, height }, { kind, wind: windOf(design) }),
});

/** A door in an arched way as large as the space. */
const doorOf = (kind: DoorKind): Kind => ({
  name: kind, place: 'doorway', designs: kind === 'Portcullis' ? ['Raised', 'Lowered'] : ['Open', 'Closed'],
  first: kind === 'Door' || kind === 'Iron gate' ? [0.56, 1.3] : kind === 'Double doors' ? [0.9, 1.6] : [1.25, 1.75], most: [2, 3],
  fit(width, height) {
    const way = archedWay({ width, height });
    const size = [width, height] as const;
    if (kind === 'Portcullis') {
      const found = fitPortcullis(way);
      return found && { counts: `${count(found.uprights, 'upright')}, ${count(found.crossbars, 'crossbar')}`, size };
    }
    const { leaves, isIron, hasWicket } = leavesOf(kind, way);
    const found = fitLeaves(way, leaves);
    if (!found || (hasWicket && !fitWicket(way, found))) return undefined;
    return { counts: `${count(leaves, 'leaf', 'leaves')} of ${isIron ? count(fitIronGate(way, leaves)!.bars, 'bar') : count(found.planks, 'plank')}`, size };
  },
  make: (library, width, height, design) => doorIn(library, { width, height }, { kind, isOpen: design === 'Open' || design === 'Raised' }),
});

/** A piece for a court or a garden, whose fit is the piece itself. */
const outdoors = (name: string, place: Kind['place'], designs: readonly string[], first: Kind['first'], most: Kind['most'], fit: (width: number, other: number, design: string) => GardenModel | undefined, size: (model: GardenModel) => readonly [number, number] = ({ width, height }) => [width, height]): Kind => ({
  name, place, designs, first, most,
  fit(width, other, design) {
    const model = fit(width, other, design);
    return model && { counts: `${(model.width * METRES_PER_UNIT).toFixed(1)} m ${place === 'floor' ? 'long' : 'across'}`, size: size(model) };
  },
  make(library, width, other, design) {
    const model = fit(width, other, design);
    const piece = model && gardenPiece(library, model, FLOWER_SEASONS.find((season) => design.toLowerCase().endsWith(season)));
    // A path is made along x, and the page's floors run away from the eye.
    if (piece && place === 'floor') piece.rotation.y = Math.PI / 2;
    return piece;
  },
});
const VERSIONS = ['First', 'Second', 'Third'] as const;
const versioned = (kind: RoundKind, first: Kind['first'], most: Kind['most']): Kind => outdoors(kind, 'open ground', VERSIONS, first, most,
  (width, height, design) => { const model = fitRound(kind, { width, height }); return model && { ...model, version: VERSIONS.indexOf(design as 'First') }; });

/** Summer first. */
const IN_SEASON = ['summer', 'autumn', 'winter', 'spring'] as const;
const GARDEN: readonly Kind[] = [
  outdoors('Statue', 'open ground', [...STATUE_FIGURES, ...STATUE_FIGURES.map((figure) => `${figure}, worn`)], [0.6, 1.6], [2, 4], (width, height, design) => {
    const model = fitRound('Statue', { width, height });
    const [figure, worn] = design.split(', ');
    return model && { ...model, design: figure, isWorn: worn !== undefined };
  }),
  outdoors('Pillar', 'open ground', PILLAR_STATES, [0.5, 2], [1.5, 4], (width, height, design) => { const model = fitRound('Pillar', { width, height }); return model && { ...model, design }; }),
  outdoors('Tiered fountain', 'open ground', ['Flowing'], [2.4, 1.6], [6, 4], (width, height) => fitRound('Tiered fountain', { width, height })),
  outdoors('Basin fountain', 'open ground', ['Flowing'], [1.6, 1], [4, 3], (width, height) => fitRound('Basin fountain', { width, height })),
  outdoors('Bird bath', 'open ground', ['Plain'], [0.45, 0.6], [2, 2], (width, height) => fitRound('Bird bath', { width, height })),
  outdoors('Well', 'open ground', ['Windlass'], [0.9, 1.3], [2, 2], (width, height) => fitRound('Well', { width, height })),
  outdoors('Sundial', 'open ground', ['Plain'], [0.5, 0.6], [2, 2], (width, height) => fitRound('Sundial', { width, height })),
  versioned('Urn', [0.4, 0.7], [2, 2]),
  versioned('Planter', [0.5, 0.9], [2, 2]),
  outdoors('Stone bench', 'open ground', ['Plain'], [1.2, 0.5], [4, 1], (width) => fitBench(width)),
  outdoors('Box hedge', 'open ground', ['Clipped'], [2, 0.3], [8, 1], (width, height) => fitHedge(width, height)),
  outdoors('Topiary', 'open ground', TOPIARY_SHAPES, [0.6, 1.2], [2.4, 3], (width, height, design) => { const model = fitRound('Topiary', { width, height }); return model && { ...model, design }; }),
  outdoors('Rose bush', 'open ground', ['Pink', 'White'].flatMap((colour) => IN_SEASON.map((season) => `${colour}, ${season}`)), [0.6, 0.6], [2, 2], (width, height, design) => { const model = fitRound('Rose bush', { width, height }); return model && { ...model, design: design.split(', ')[0] }; }),
  outdoors('Rose arbour', 'open ground', ['Summer', 'Autumn', 'Winter', 'Spring'], [1, 1.4], [3, 3], (width, height) => fitRound('Rose arbour', { width, height })),
  outdoors('Flower bed', 'open ground', ['Box', 'Stone'].flatMap((edge) => IN_SEASON.map((season) => `${edge}, ${season}`)), [2, 1.2], [4, 4], (width, depth, design) => fitFlowerBed({ width, depth }, design.split(', ')[0] as 'Box' | 'Stone')),
  outdoors('Knot garden', 'open ground', KNOT_PATTERNS.flatMap((pattern) => IN_SEASON.map((season) => `${pattern}, ${season}`)), [3, 3], [5, 5], (width, depth, design) => fitKnot(Math.min(width, depth), design.split(', ')[0] as 'Rings')),
  outdoors('Garden path', 'floor', ['Gravel', 'Flags'], [0.7, 3], [4, 12], (width, length, design) => fitPath({ width, length }, design as 'Gravel' | 'Flags'), ({ width, height }) => [height, width]),
];

/** Shields and weapons on a wall, whose arms are the castle's own. */
const armsOf = (kind: Display['kind'], designs: readonly string[], first: readonly [number, number], displayOf: (design: string) => Display, counts: string): Kind => ({
  name: kind, place: 'wall', isAtEyeLevel: true, designs, first, most: [3, 2],
  fit(width, height, design) {
    const found = fitDisplay({ width, height }, displayOf(design));
    return found && { counts, size: [found.width, found.height] };
  },
  make: (library, width, height, design) => wallArms(library, { width, height }, displayOf(design)),
});

/** A chapel's furniture, each of one size: it fits a space at least as large. */
const churchPiece = (name: string, place: Kind['place'], size: { width: number; depth: number }, make: (library: MaterialLibrary, design: string) => THREE.Group, designs: readonly string[] = ['Plain']): Kind => ({
  name, place, designs, first: [size.width + 0.4, size.depth + 0.4], most: [4, 4],
  fit: (width, depth) => (width >= size.width && depth >= size.depth ? { counts: 'one', size: [size.width, size.depth] } : undefined),
  make: (library, _width, _depth, design) => make(library, design),
});
const CHURCH_KINDS: Kind[] = [
  churchPiece('Altar', 'floor by the wall', { width: CHURCH.altar.width, depth: CHURCH.altar.depth }, (library, design) => altar(library, { colour: design as FrontalColour }), Object.keys(FRONTALS)),
  churchPiece('Pew', 'floor', { width: CHURCH.pew.width, depth: CHURCH.pew.depth }, (library) => pew(library)),
  churchPiece('Choir stall', 'floor', { width: CHURCH.pew.width, depth: CHURCH.pew.depth }, (library) => pew(library, { isStall: true })),
  churchPiece('Pulpit', 'floor by the wall', { width: CHURCH.pulpit.width + 0.4, depth: CHURCH.pulpit.depth }, (library) => pulpit(library)),
  churchPiece('Font', 'floor', { width: CHURCH.font.width, depth: CHURCH.font.depth }, (library) => font(library)),
  churchPiece('Tomb', 'floor by the wall', { width: CHURCH.tomb.width, depth: CHURCH.tomb.depth }, (library) => tomb(library)),
];

/** Furniture for a chamber, against a wall two units high. What stands out on the floor is shown there too. */
const chamberPiece = (kind: FurnitureKind): Kind => {
  const [largest] = sizesOf(kind, designsOf(kind)[0]);
  const space = (width: number, depth: number) => ({ width, depth, height: 2 });
  return {
    name: kind, place: 'floor by the wall', designs: designsOf(kind), first: [largest.width + 0.4, largest.depth + 0.4], most: [3, 3],
    fit(width, depth, design) {
      const found = fitFurniture(kind, design, space(width, depth));
      return found && { counts: `${(found.height * METRES_PER_UNIT).toFixed(1)} m high`, size: [found.width, found.depth] };
    },
    make: (library, width, depth, design) => furniture(library, kind, space(width, depth), { design }),
  };
};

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
    name: 'Painting', place: 'wall', isAtEyeLevel: true, designs: PAINTING_DESIGNS, first: [1.5, 1.2], most: [4, 3],
    fit(width, height, design) {
      const found = paintingFor(design, width, height, 1);
      return found && { counts: `a ${found.size.toLowerCase()} in a ${found.frame.toLowerCase()} frame`, size: [sizeOf(found).width, sizeOf(found).height] };
    },
    make(library, width, height, design) {
      const choice = paintingFor(design, width, height, library.seed);
      return choice && painting(library, { ...sizeOf(choice), choice });
    },
  },
  {
    name: 'Altarpiece', place: 'wall', isAtEyeLevel: true, designs: ['Wings open', 'Wings flat'], first: [2.4, 2], most: [4, 4],
    fit(width, height) {
      const found = fitAltarpiece({ width, height });
      return found && { counts: 'three panels, the middle twice as wide as each wing', size: [found.width, found.height] };
    },
    make: (library, width, height, design) => altarpiece(library, { width, height }, { open: design === 'Wings open' ? 0.3 : 0 }),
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
  {
    name: 'Banner on a wall', place: 'wall', isHung: true, designs: Object.keys(WINDS), first: [1.4, 4], most: [4, 8],
    fit(width, height) {
      const found = fitBanner({ width, height });
      return found && { counts: `a head, ${count(found.middles, 'middle')} and a tail`, size: [found.width, found.height] };
    },
    make: (library, width, height, design) => bannerOnWall(library, { width, height }, { wind: windOf(design) }),
  },
  armsOf('Shield', SHIELD_FORMS, [1, 1], (design) => ({ kind: 'Shield', shield: design as ShieldForm }), 'the arms of the castle’s house'),
  armsOf('Weapon', WEAPONS, [1, 1.4], (design) => ({ kind: 'Weapon', weapon: design as Weapon }), 'on two hooks'),
  armsOf('Crossed weapons', WEAPONS, [1.2, 1.4], (design) => ({ kind: 'Crossed weapons', weapon: design as Weapon, shield: SHIELD_BEFORE[design as Weapon] }), 'two behind a shield'),
  armsOf('Trophy', ['Spears and halberds', 'Swords and axes'], [1.6, 1.4], (design) => (design === 'Swords and axes' ? { kind: 'Trophy', weapon: 'Sword', shield: 'Round shield' } : { kind: 'Trophy', weapon: 'Spear', shield: 'Heater shield' }), 'six weapons behind a shield'),
  {
    name: 'Weapon rack', place: 'wall', designs: ['Spears and halberds'], first: [1.7, 1.5], most: [3, 2],
    fit(width, height) {
      const found = fitWeaponRack({ width, height });
      return found && { counts: count(found.weapons, 'weapon'), size: [found.width, found.height] };
    },
    make: (library, width, height) => weaponRack(library, { width, height }),
  },
  {
    name: 'Suit of armour', place: 'wall', designs: ['With a sword'], first: [1.2, 1.4], most: [3, 2],
    fit: (width, height) => (width >= ARMOUR.width && height >= ARMOUR.height ? { counts: 'on a stand', size: [ARMOUR.width, ARMOUR.height] } : undefined),
    make: (library, width, height) => (width >= ARMOUR.width && height >= ARMOUR.height ? suitOfArmour(library) : undefined),
  },
  ...FURNITURE_KINDS.map(chamberPiece),
  ...DOOR_KINDS.map(doorOf),
  flown('Flag', fitFlag, [2, 3]),
  flown('Pennant', fitPennant, [2.2, 3]),
  {
    name: 'Streamers in a row', place: 'open ground', designs: Object.keys(WINDS), first: [6, 1.5], most: [12, 3],
    fit(width, height) {
      const found = fitStreamers({ width, height });
      return found && { counts: `${count(found.repeats, 'pennant')} of ${(found.width * METRES_PER_UNIT).toFixed(1)} m`, size: [found.row, found.pole] };
    },
    make: (library, width, height, design) => streamers(library, { width, height }, { wind: windOf(design) }),
  },
  ...GARDEN,
  ...CHURCH_KINDS,
];
