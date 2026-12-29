// The furniture of the castle's chambers (docs/FURNITURE.md): one builder for every kind. Each stands on height 0 with its
// back at z = 0, its front towards +z and its middle at x = 0, and is one draw.
import type * as THREE from 'three';
import { designsOf, fitFurniture, type FurnitureKind, type Space } from '../furnitureFitting';
import type { MaterialLibrary } from '../materials/library';
import { canopyBed, dayBed, fourPoster, singleBed, truckleBed } from './beds';
import { chest, consoleTable, desk, dresser, vanity, wardrobe } from './cabinets';
import { clockFrame } from './clockFrame';
import { cellBench, gaolerTable, keyBoard, turnedPortrait, wallChain } from './dungeon';
import { inMetres, inWare, type FurnitureOptions, type Joinery, type Order } from './furnitureWork';
import { cardTable, chessTable, globeOnStand } from './pastimes';
import { bookcase, bookcaseAndLadder, readingTable } from './library';
import { breadOven, kitchenHearth, panRack, waterButt, workTable } from './kitchen';
import { cart, hayHeap, stalls, strewnStraw, tackRail, waterTrough } from './stables';
import { barrels, bottleRack, crates, firewood, ropes, sacks } from './stores';
import { bench, broomRail, chainedBook, churns, cloakPegs, drawings, herbRail, lockShelf, plainTable, spinningWheel, strawBed } from './homely';
import { bath, foldingScreen, washstand } from './washing';

const BUILDERS: Record<FurnitureKind, (order: Order) => Joinery> = {
  'Four-poster bed': fourPoster, 'Canopy bed': canopyBed, 'Single bed': singleBed, 'Truckle bed': truckleBed, 'Day bed': dayBed,
  Chest: chest, Dresser: dresser, Wardrobe: wardrobe, Desk: desk, 'Console table': consoleTable, Vanity: vanity,
  Washstand: washstand, Bath: bath, 'Folding screen': foldingScreen, 'Chess table': chessTable, 'Card table': cardTable, Globe: globeOnStand,
  'Kitchen hearth': kitchenHearth, 'Bread oven': breadOven, 'Work table': workTable, 'Pan rack': panRack, 'Water butt': waterButt,
  Barrels: barrels, Sacks: sacks, Crates: crates, 'Bottle rack': bottleRack, Ropes: ropes, Firewood: firewood, 'Clock frame': clockFrame,
  'Tall bookcase': bookcase, 'Bookcase and ladder': bookcaseAndLadder, 'Reading table': readingTable,
  Stalls: stalls, 'Tack rail': tackRail, 'Hay heap': hayHeap, 'Water trough': waterTrough, Cart: cart, Straw: strewnStraw,
  'Straw bed': strawBed, Bench: bench, 'Plain table': plainTable, 'Spinning wheel': spinningWheel, 'Chained book': chainedBook, Churns: churns,
  Brooms: broomRail, Herbs: herbRail, Cloaks: cloakPegs, Drawings: drawings, 'Lock shelf': lockShelf,
  'Cell bench': cellBench, 'Wall chain': wallChain, 'Gaoler table': gaolerTable, 'Key board': keyBoard, 'Turned portrait': turnedPortrait,
};

/** The largest of a kind that fits a space, or nothing if none does. */
export function furniture(library: MaterialLibrary, kind: FurnitureKind, space: Space, { design = designsOf(kind)[0], timber = 'oak', isLamp = true, ware }: FurnitureOptions = {}): THREE.Group | undefined {
  const fit = fitFurniture(kind, design, space);
  return fit && inWare(ware, () => BUILDERS[kind]({ ...inMetres(fit), design, timber })).finish(kind, library, isLamp);
}
