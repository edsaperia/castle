// What a house can afford (#213, docs/FURNISHINGS.md, *A house's means*; Ed, 2026-12-29: "The treasure has to be worth
// more than the scenery objects in the house"). Every part of the furnishing asks here: which piece gives way to which,
// what hangs on the walls, of what yarn its cloths are, how plain its windows are, and what can be knocked over. Plain data.
import type { FallKind } from '../clatter/kinds';
import type { FurnitureKind } from '../furnitureFitting';
import type { PaintingSubject } from '../paintingFitting';
import type { Means } from '../recipe/recipe';
import type { Purpose } from './chambers';

/** What its cloths are of: undyed and loosely woven; close, with one dull red; the house's dyes, worn; or the same, deep. Without one, the house's own clear dyes. */
export type Yarn = 'undyed' | 'close' | 'worn' | 'deep' | 'deepest';
/** What its furniture and its tableware are of (`src/props/furnitureWork.ts`): scrubbed pine, turned bowls and clay, or plain wood, iron and clay. */
export type Ware = 'humble' | 'plain';
/** What hangs on the walls of a house that has no pictures. */
export type HomelyKind = 'Brooms' | 'Herbs' | 'Cloaks' | 'Drawings';
type Piece = FurnitureKind | 'Bookshelf' | 'Lectern';

export interface Living {
  /** What stands in place of each piece, or nothing. A room that a heist's plan asked for keeps its own, but for a poor house's work rooms. */
  readonly instead: Partial<Record<Piece, Piece | null>>;
  /** What a room is for in place of what it would have been. */
  readonly purposes?: Partial<Record<Purpose, Purpose>>;
  /** The design it has of a piece, where it has no choice. */
  readonly designs?: Partial<Record<Piece, string>>;
  readonly yarn?: Yarn;
  readonly ware?: Ware;
  /** What its paintings are of: none, or those of a few subjects. Without it, any. */
  readonly paintings?: readonly PaintingSubject[];
  /** Hung where a picture would be, and in the poorest house in place of arms and banners too. */
  readonly homely?: readonly HomelyKind[];
  /** Suits of armour: anywhere, by the gate only, or none. */
  readonly armour?: 'by the gate' | 'none';
  /** Whether weapons, trophies and shields hang for show; in a gate hall and a guard room they are for use. */
  readonly hasNoShow?: true;
  /** The share of its banners that hang indoors, and of its rugs that are laid. */
  readonly banners?: number;
  readonly rugs?: number;
  /** Whether it has rooms of books where no plan asked for one. */
  readonly hasNoLibrary?: true;
  /** The richest of the castle's three designs of glass that it has, from 0; the chapel keeps its own but in the poorest. */
  readonly glass?: number;
  /** What stands to be knocked over in place of each. */
  readonly falls?: Partial<Record<FallKind, FallKind>>;
}

const POOR: Living = {
  instead: {
    'Four-poster bed': 'Straw bed', 'Canopy bed': 'Straw bed', 'Single bed': 'Straw bed', 'Truckle bed': 'Straw bed', 'Day bed': 'Bench',
    Wardrobe: 'Chest', Dresser: 'Churns', Desk: 'Plain table', 'Console table': 'Bench', Vanity: 'Washstand', 'Folding screen': 'Churns',
    'Chess table': 'Plain table', 'Card table': 'Plain table', Globe: 'Spinning wheel', Bookshelf: 'Bench', Lectern: null,
    'Tall bookcase': 'Bench', 'Bookcase and ladder': null, 'Reading table': 'Plain table', 'Bottle rack': 'Churns',
  },
  purposes: { 'dressing room': 'bedchamber', library: 'parlour' },
  designs: { 'Pan rack': 'Onions and herbs', Bath: 'Wooden tub', Washstand: 'Basin and ewer', Chest: 'Carved' },
  yarn: 'undyed', ware: 'humble', paintings: [], homely: ['Brooms', 'Herbs', 'Cloaks', 'Drawings'], armour: 'none', hasNoShow: true, banners: 0, hasNoLibrary: true, glass: 2,
  falls: { vase: 'churn', armour: 'pails', candlestick: 'pails' },
};

/** It has its libraries, besides its holy pictures: without them a long way through Belfry Crag went by nothing that could be named, and was one walk of 200 m. */
const PLAIN: Living = {
  instead: {
    'Four-poster bed': 'Single bed', 'Canopy bed': 'Single bed', 'Truckle bed': 'Single bed', 'Day bed': 'Bench', Wardrobe: 'Chest', 'Console table': 'Bench', Vanity: 'Washstand', 'Folding screen': null,
    'Chess table': 'Plain table', 'Card table': 'Plain table', Globe: null,
  },
  purposes: { 'dressing room': 'bedchamber' },
  designs: { Bath: 'Wooden tub', Washstand: 'Basin and ewer' },
  yarn: 'close', ware: 'plain', paintings: ['Devotional'], homely: ['Cloaks'], armour: 'none', hasNoShow: true, banners: 0.3, rugs: 0.5, glass: 2,
  falls: { vase: 'candlestick', armour: 'candlestick' },
};

const COMFORTABLE: Living = {
  instead: { 'Canopy bed': 'Single bed', Vanity: 'Washstand', 'Folding screen': null, Globe: null, 'Bookcase and ladder': null, 'Tall bookcase': 'Bookshelf', 'Reading table': 'Plain table' },
  purposes: { library: 'parlour' },
  yarn: 'worn', paintings: ['Hunt'], homely: ['Cloaks'], armour: 'none', banners: 0.6, hasNoLibrary: true, glass: 1,
  falls: { vase: 'churn', armour: 'pails' },
};

/** What each can afford; `any`, and so free play, goes by nothing here. */
const LIVING: Readonly<Record<Means, Living>> = {
  any: { instead: {} },
  poor: POOR,
  plain: PLAIN,
  comfortable: COMFORTABLE,
  fine: { instead: {}, armour: 'by the gate', falls: { armour: 'vase' } },
  rich: { instead: {}, yarn: 'deep' },
  richest: { instead: {}, yarn: 'deepest' },
};
export const livingOf = (means: Means): Living => LIVING[means];

/** Of those with something in place of another, a room has one, or so many: a house of mice sleeps many to a room. */
export const MOST_IN_ROOM: Partial<Record<Piece, number>> = { 'Straw bed': 4, 'Single bed': 2, Bench: 2, Churns: 2, Chest: 2 };
