// What each house's castle is built of (Ed, 2026-12-27: castles "can also have slightly different stone, floor, and roof
// textures (colour tint, stone size and pattern)"): how large its stones are and how they are laid, what its floors and its
// roofs are made of, and the tint of all of it. `USUAL_STONE` is the castle's own, for every castle that is nobody's.
//
// All of them are pale, smooth castles, told by tone and not by joints. Their pictures are as large as the usual ones and
// cover as much wall, so that one castle's can take the place of another's (`docs/TEXTURES.md`, "Whose castle it is").
import type { HouseName } from '../houses';
import type { Colour } from './surface';

/** Squared blocks in level courses. */
export interface AshlarStyle {
  /** Blocks and courses to 2.4 m. The courses are even in number, for each to break the joints of the last. */
  readonly across: number;
  readonly courses: number;
  /** How much lengths and heights differ, from 0. */
  readonly unevenLengths: number;
  readonly unevenCourses: number;
  /** How far the upright joints stray from half way over the block below, in pixels of 512. */
  readonly stray: number;
  readonly stones: readonly Colour[];
  readonly mortar: Colour;
  /** How dark the joints are, and how much one block's tone differs from the next, from 0 to 1. */
  readonly shadow: number;
  readonly variety: number;
  readonly mottle: number;
  /** How round the blocks' edges are, in pixels. */
  readonly bevel: number;
}

/** Smooth stone with no joints: its own tone, its shade and its stains. */
export interface CarvedStyle { readonly light: Colour; readonly grey: Colour; readonly warm: Colour }

/**
 * Paving, 4 m to a picture: `puzzle` slabs of many sizes, fitted together; `courses` of slabs of one breadth; a
 * `herringbone` of blocks three times as long as they are broad; or `dotted`, large squares with a small dark one at each corner.
 */
export interface PavingStyle {
  readonly pattern: 'puzzle' | 'courses' | 'herringbone' | 'dotted';
  /** The smallest slab's share of the picture is one of so many. */
  readonly cells: number;
  readonly uneven: number;
  readonly stones: readonly Colour[];
  readonly mortar: Colour;
  readonly dots?: Colour;
  readonly shadow: number;
  readonly variety: number;
}

/** Tiles in two colours, 1.6 m to a picture. `across` is even. With no colours of its own, they are rolled from the seed. */
export interface TileStyle { readonly across: number; readonly colours?: readonly [dark: Colour, light: Colour] }

/** Floorboards, 1.5 m to a picture. */
export interface PlankStyle { readonly boards: number; readonly wood: Colour; readonly grain: Colour }

/** What the roofs are laid with, 2 m to a picture. `courses` is even. */
export interface RoofStyle {
  readonly across: number;
  readonly courses: number;
  /** How round the lower corners are: 0 is square, and 1 half a circle. */
  readonly round: number;
  /** How ragged the lower edges are, against the usual slates' 1. */
  readonly ragged: number;
  readonly pieces: readonly Colour[];
  readonly lichen: Colour;
  readonly lichenShare: number;
  /** How much lighter or darker one is than the next, against the usual 1. */
  readonly variety: number;
}

export interface HouseStone {
  readonly ashlar: AshlarStyle;
  readonly carved: CarvedStyle;
  readonly paving: PavingStyle;
  readonly tiles: TileStyle;
  readonly planks: PlankStyle;
  readonly roof: RoofStyle;
}

export const USUAL_STONE: HouseStone = {
  ashlar: {
    across: 4, courses: 8, unevenLengths: 0.22, unevenCourses: 0.12, stray: 24,
    // The blocks are told apart by close, quiet tones and hardly at all by their edges, like old whitewash
    // (Ed, 2026-12-26). The other stones follow, each in its own colours.
    stones: [[240, 238, 232], [233, 229, 220], [224, 224, 222], [235, 230, 218], [216, 214, 210], [229, 228, 227], [226, 220, 212]],
    mortar: [217, 213, 205], shadow: 0.05, variety: 0.025, mottle: 0.45, bevel: 2.5,
  },
  carved: { light: [240, 237, 230], grey: [212, 212, 212], warm: [226, 213, 194] },
  paving: {
    pattern: 'puzzle', cells: 8, uneven: 0.3, shadow: 0.08, variety: 0.06,
    stones: [[204, 199, 188], [184, 182, 176], [212, 203, 184], [170, 170, 170], [194, 184, 170], [180, 186, 188]], mortar: [160, 154, 143],
  },
  tiles: { across: 4 },
  planks: { boards: 6, wood: [164, 124, 82], grain: [114, 80, 52] },
  roof: {
    across: 8, courses: 8, round: 0, ragged: 1, variety: 1,
    pieces: [[92, 101, 114], [80, 87, 98], [104, 108, 114], [92, 88, 100], [100, 110, 108]], lichen: [150, 148, 112], lichenShare: 0.6,
  },
};

const { ashlar } = USUAL_STONE;

/** Mousehold: warm cream in small stones, cobbled-together floors, and weathered shingles gone blue-grey. */
const MOUSEHOLD: HouseStone = {
  ashlar: {
    ...ashlar, across: 6, courses: 12, unevenLengths: 0.3, unevenCourses: 0.16, variety: 0.03,
    stones: [[248, 241, 223], [243, 234, 212], [238, 231, 214], [246, 236, 216], [232, 222, 200], [240, 234, 221], [237, 225, 205]], mortar: [228, 217, 195],
  },
  carved: { light: [248, 241, 224], grey: [228, 220, 204], warm: [238, 218, 188] },
  paving: { pattern: 'puzzle', cells: 12, uneven: 0.32, shadow: 0.09, variety: 0.07, stones: [[208, 194, 166], [192, 178, 152], [216, 202, 172], [184, 172, 150], [200, 182, 154], [188, 182, 168]], mortar: [168, 154, 130] },
  tiles: { across: 6, colours: [[146, 108, 80], [216, 196, 158]] },
  planks: { boards: 8, wood: [184, 146, 98], grain: [134, 98, 62] },
  roof: { across: 12, courses: 10, round: 0.3, ragged: 1.3, variety: 0.9, pieces: [[124, 138, 144], [110, 126, 134], [138, 148, 148], [130, 134, 134], [114, 136, 148]], lichen: [168, 164, 128], lichenShare: 0.5 },
};

/** Belfry Crag: grey, in courses of blocks taller than they are long, with burnt tiles on its roofs. */
const BELFRY_CRAG: HouseStone = {
  ashlar: {
    ...ashlar, across: 8, courses: 4, unevenLengths: 0.16, unevenCourses: 0.12, shadow: 0.07,
    stones: [[220, 220, 221], [212, 212, 214], [204, 206, 209], [216, 213, 210], [196, 198, 202], [209, 209, 210], [205, 201, 199]], mortar: [194, 194, 196],
  },
  carved: { light: [222, 221, 220], grey: [194, 197, 202], warm: [210, 201, 190] },
  paving: { pattern: 'courses', cells: 10, uneven: 0.22, shadow: 0.09, variety: 0.06, stones: [[176, 177, 180], [162, 164, 168], [186, 184, 182], [152, 154, 159], [170, 166, 162]], mortar: [142, 142, 145] },
  tiles: { across: 4, colours: [[74, 68, 70], [198, 158, 116]] },
  planks: { boards: 7, wood: [146, 112, 80], grain: [98, 70, 50] },
  roof: { across: 9, courses: 10, round: 0, ragged: 0.8, variety: 0.95, pieces: [[150, 100, 70], [136, 92, 68], [162, 112, 78], [124, 90, 74], [146, 108, 84]], lichen: [160, 146, 104], lichenShare: 0.45 },
};

/** Houndsmoor: sandy, in long low blocks that nobody measured twice, with broad flags and blue slates. */
const HOUNDSMOOR: HouseStone = {
  ashlar: {
    ...ashlar, across: 3, courses: 10, unevenLengths: 0.38, unevenCourses: 0.34, stray: 60, variety: 0.032,
    stones: [[231, 215, 196], [222, 201, 179], [214, 199, 183], [227, 206, 184], [204, 186, 168], [223, 212, 199], [217, 194, 173]], mortar: [203, 184, 165],
  },
  carved: { light: [227, 211, 193], grey: [202, 188, 175], warm: [214, 184, 155] },
  paving: { pattern: 'puzzle', cells: 7, uneven: 0.42, shadow: 0.09, variety: 0.07, stones: [[200, 180, 158], [183, 166, 148], [208, 189, 166], [172, 158, 144], [193, 170, 146], [186, 175, 164]], mortar: [157, 140, 122] },
  tiles: { across: 4, colours: [[78, 90, 112], [212, 192, 152]] },
  planks: { boards: 5, wood: [168, 124, 76], grain: [116, 80, 46] },
  roof: { across: 7, courses: 8, round: 0, ragged: 1.5, variety: 1.05, pieces: [[92, 104, 130], [80, 92, 118], [106, 116, 136], [96, 100, 118], [98, 110, 128]], lichen: [158, 152, 116], lichenShare: 0.6 },
};

/** Goosemere: cool white and as regular as a parade, herringbone floors, and round-ended red tiles. */
const GOOSEMERE: HouseStone = {
  ashlar: {
    ...ashlar, across: 4, courses: 8, unevenLengths: 0.015, unevenCourses: 0.01, stray: 0, shadow: 0.06, variety: 0.022,
    stones: [[238, 242, 243], [230, 234, 236], [222, 228, 230], [235, 238, 236], [214, 220, 224], [228, 233, 236], [225, 228, 226]], mortar: [212, 218, 221],
  },
  carved: { light: [239, 242, 242], grey: [208, 215, 220], warm: [224, 224, 214] },
  paving: { pattern: 'herringbone', cells: 12, uneven: 0, shadow: 0.09, variety: 0.05, stones: [[204, 208, 208], [190, 196, 198], [212, 213, 209], [180, 187, 191], [200, 200, 194]], mortar: [164, 170, 172] },
  tiles: { across: 4, colours: [[142, 66, 56], [222, 220, 210]] },
  planks: { boards: 6, wood: [178, 146, 106], grain: [130, 100, 70] },
  roof: { across: 10, courses: 10, round: 0.95, ragged: 0.25, variety: 0.8, pieces: [[152, 90, 78], [140, 82, 72], [162, 102, 86], [134, 88, 82], [148, 98, 86]], lichen: [168, 154, 120], lichenShare: 0.35 },
};

/** Bearbridge: honey, in blocks that took a bear to lift, with floors to match and heavy golden stone tiles. */
const BEARBRIDGE: HouseStone = {
  ashlar: {
    ...ashlar, across: 3, courses: 6, unevenLengths: 0.18, unevenCourses: 0.1, bevel: 5, shadow: 0.08,
    stones: [[242, 228, 194], [234, 216, 180], [226, 210, 178], [239, 221, 184], [216, 199, 166], [233, 220, 194], [228, 208, 172]], mortar: [212, 194, 160],
  },
  carved: { light: [233, 217, 184], grey: [208, 194, 165], warm: [221, 194, 149] },
  paving: { pattern: 'puzzle', cells: 6, uneven: 0.2, shadow: 0.1, variety: 0.06, stones: [[206, 182, 138], [190, 168, 128], [214, 190, 144], [178, 160, 128], [198, 172, 126]], mortar: [160, 138, 102] },
  tiles: { across: 4, colours: [[62, 80, 62], [214, 184, 124]] },
  planks: { boards: 4, wood: [160, 108, 58], grain: [106, 66, 34] },
  roof: { across: 6, courses: 6, round: 0.12, ragged: 1.2, variety: 0.9, pieces: [[160, 132, 84], [146, 120, 78], [172, 144, 94], [140, 118, 84], [154, 134, 96]], lichen: [128, 132, 84], lichenShare: 0.6 },
};

/** Owlscar: blue-white, in thin slabs like ice on a pond, floors in long narrow flags, and pale roofs that snow is lost on. */
const OWLSCAR: HouseStone = {
  ashlar: {
    ...ashlar, across: 3, courses: 16, unevenLengths: 0.3, unevenCourses: 0.24, stray: 50,
    stones: [[230, 237, 245], [220, 229, 239], [212, 221, 232], [226, 231, 237], [203, 213, 226], [218, 226, 234], [214, 219, 227]], mortar: [201, 210, 221],
  },
  carved: { light: [231, 237, 244], grey: [200, 210, 223], warm: [216, 217, 217] },
  paving: { pattern: 'courses', cells: 14, uneven: 0.3, shadow: 0.09, variety: 0.06, stones: [[186, 195, 206], [172, 182, 195], [196, 203, 210], [160, 171, 185], [180, 185, 192]], mortar: [148, 158, 171] },
  tiles: { across: 4, colours: [[62, 62, 74], [206, 212, 218]] },
  planks: { boards: 7, wood: [156, 136, 112], grain: [108, 92, 76] },
  roof: { across: 6, courses: 14, round: 0, ragged: 0.8, variety: 0.7, pieces: [[172, 170, 162], [156, 156, 152], [184, 181, 170], [146, 148, 150], [166, 163, 153]], lichen: [128, 128, 112], lichenShare: 0.4 },
};

/** Foxhall: the finest and the darkest, in great smooth blocks, black and white underfoot, and roofs like old bronze. */
const FOXHALL: HouseStone = {
  ashlar: {
    ...ashlar, across: 2, courses: 4, unevenLengths: 0.04, unevenCourses: 0.03, stray: 0, mottle: 0.36, variety: 0.02,
    stones: [[182, 180, 182], [174, 172, 176], [167, 166, 172], [178, 175, 174], [160, 160, 167], [172, 170, 172]], mortar: [150, 149, 153],
  },
  carved: { light: [186, 183, 184], grey: [156, 156, 163], warm: [174, 164, 155] },
  paving: { pattern: 'dotted', cells: 6, uneven: 0, shadow: 0.06, variety: 0.03, stones: [[198, 195, 194], [188, 186, 187], [204, 200, 196], [182, 180, 183]], mortar: [150, 147, 150], dots: [58, 54, 62] },
  tiles: { across: 2, colours: [[48, 45, 52], [222, 218, 212]] },
  planks: { boards: 5, wood: [122, 78, 48], grain: [76, 46, 30] },
  roof: { across: 10, courses: 12, round: 0.45, ragged: 0.3, variety: 0.7, pieces: [[104, 80, 54], [86, 68, 50], [118, 92, 58], [74, 62, 52], [96, 78, 56]], lichen: [110, 112, 84], lichenShare: 0.3 },
};

/** The campaign's castles by who holds them. Peacocks hold the fifth until the bears move in (#207). */
export const HOUSE_STONE: Readonly<Partial<Record<HouseName | 'scratch', HouseStone>>> = {
  crumb: MOUSEHOLD, dangle: BELFRY_CRAG, drool: HOUNDSMOOR, honk: GOOSEMERE, preen: BEARBRIDGE, scratch: BEARBRIDGE, hoot: OWLSCAR, swank: FOXHALL,
};

export const stoneOf = (house: string | undefined): HouseStone => HOUSE_STONE[house as HouseName] ?? USUAL_STONE;
