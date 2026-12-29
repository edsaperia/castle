// What a feature of the castle is: one thing that a castle has, such as its doors, its lamps or its garden, in files of its
// own. `features.ts` lists them all, and nothing else has to know of a new one (docs/CASTLE.md, "Adding a feature").
//
// A feature is made in three places. All that goes from one to the next is plain data.
// - `make`, with the castle's stone, on one thread: what it is and where, and any stone of its own.
// - `land`, with the land under the castle, on another thread that has only the plan.
// - `view`, on the page: how it is drawn.
import type * as THREE from 'three';
import type { Point } from '../grid/grid';
import type { FloorPlan, Room } from '../floorplan/floorPlan';
import type { Surface } from '../materials/surface';
import type { Sky } from '../sky/sky';
import type { CastleMaterials } from './castleMaterials';
import type { CastleShape } from './createCastle';
import type { RoomLamp } from './daylight';
import type { BlindWay } from './doors';
import type { OnWall, Shell } from './dressCastle';
import type { Furnishings } from './furnish';
import type { Facet } from './greatVaults';
import type { CastleGround } from './ground';
import type { MeshData, MeshMaker } from './meshData';
import type { Storeys } from './storeys';

/** What the features have made, by name. Each feature that makes something adds it here, in its own file. */
export interface Made {}
/** The same for what they have made on the land. */
export interface MadeOnLand {}

type MadeAs<Name extends string> = Name extends keyof Made ? Made[Name] : void;
type MadeOnLandAs<Name extends string> = Name extends keyof MadeOnLand ? MadeOnLand[Name] : void;

/** The undersides of what is carried over open space, in one storey of some cells. */
export interface Vault { floor: number; cells: readonly string[]; facets: readonly Facet[] }

/** A castle whose own walls, floors and roofs stand, for features to add to. */
export interface Building extends Shell {
  /** The plan as it was asked for. `storeys.plan` has its open stairwells as rooms besides. */
  readonly plan: FloorPlan;
  readonly storeys: Storeys;
  /** From 0 to 1 by the castle's seed and a name. */
  chance(name: string): number;
  hasVault(room: Room): boolean;
  /** How high the ceiling is over the middle of a cell, where it is not the usual vault or timber ceiling. */
  ceilingOver(room: Room, floor: number, cell: string): number | undefined;
  /** Whether nothing can go on a wall, for a window or a blind way in it, or a low vault before it. */
  hasWindow(floor: number, cell: string, side: number): boolean;
  /** Where doors that lead nowhere are, by `blindKey`. */
  readonly blind: ReadonlyMap<string, BlindWay>;
  /** The vaults that hang over a cell in one storey. */
  undersideAt(floor: number, cell: string | undefined): readonly Facet[] | undefined;

  /** Where to put stone outside, near a place: it is drawn with the castle's own there, and costs no more draws. */
  outsideAt(at: Point): MeshMaker;
  /** Where to put stone in a room. */
  inRoom(room: string): MeshMaker;
  /** Adds what is outside and is to be drawn by itself. */
  addOutside(name: string, maker: MeshMaker): void;
  /** Keeps banners off a stretch of an outside wall. */
  takeWall(stretch: OnWall): void;
  /** Notes a pier that stands on the ground in the open, for grass to keep off it. */
  standOnGround(at: Point): void;

  /** What the features before this one in the list have made. */
  readonly made: Readonly<Made>;
}

/** The land, laid for one castle. */
export interface LaidLand { plan: FloorPlan; storeys: Storeys; chance(name: string): number; ground: CastleGround }

/** What is the same for every castle the page shows. */
export interface Page {
  materials: CastleMaterials;
  isPhone: boolean;
  /** The player's eye, up to date whenever something moves. */
  camera: THREE.PerspectiveCamera;
}

/** One castle, about to be drawn. */
export interface Stage {
  castle: CastleShape;
  /** As it stands over the turned castle. */
  sky: Sky;
  /** Each room's inside, to add to what is drawn with it. */
  rooms: ReadonlyMap<string, THREE.Object3D>;
  /** What the feature's `paint` has painted. */
  picture: Surface | undefined;
}

/** What is in sight: the rooms, whether the outside is, and from where. */
export interface InSight {
  rooms: ReadonlySet<string>;
  outside: boolean;
  eye: { x: number; y: number; z: number };
  /** Whether any of a thing may be seen, the way the player faces and a little to each side: by the ball round it as it is drawn, and its room, or null in the open. */
  sees(room: string | null, ball: THREE.Sphere): boolean;
}

/** How a feature is drawn in one castle. What it adds to a room goes with that room. */
export interface FeatureView {
  /** To be drawn whenever the outside is. */
  outside?: THREE.Object3D;
  /** To be drawn always. It shows and hides its own parts. */
  object?: THREE.Object3D;
  /** The player sees something else now, from somewhere else, or looking another way. */
  showFor?(seen: InSight): void;
  /** Draws all of it, for shadows that are drawn again, until `showFor` is next called: for one that chooses its own corners. */
  showAll?(): void;
  /** Before every picture: the time in seconds. */
  move?(seconds: number): void;
  dispose?(): void;
}

export interface CastleFeature<Name extends string = string> {
  /** Under this name the dressed castle has what the feature has made. */
  readonly name: Name;

  /** The vaults it hangs over open space, before the castle's walls are built. */
  vaults?(castle: { plan: FloorPlan; storeys: Storeys }): Vault[];
  /** Makes it. It may add stone, and it may read what the features before it have made. */
  make?(castle: Building): MadeAs<Name>;
  /** Its props: many copies of a few models. They are lit where they stand, are solid by their blocks, and are drawn with their rooms. */
  props?(made: MadeAs<Name>): Furnishings;
  /** The lights it brings to rooms, or to the open. */
  lights?(made: MadeAs<Name>): readonly RoomLamp[];
  /** What else of it the player meets, besides its stone and its props. */
  solids?(made: MadeAs<Name>): THREE.BufferGeometry[];
  /** Meshes outside that its `view` draws by itself, to be given the sky's light as the stone round them is. Nobody bumps into them. */
  meshes?(made: MadeAs<Name>): readonly MeshData[];

  readonly land?: {
    /** Cells beyond the castle's own whose ground is to be as level as its own. */
    level?(castle: Omit<LaidLand, 'ground'>): readonly string[];
    /** Makes what it has on the land, once the land is laid. */
    make?(land: LaidLand): MadeOnLandAs<Name>;
    /** Stone in the open, which is also walked on. */
    stone?(maker: MeshMaker, made: MadeOnLandAs<Name>): void;
    /** What is only seen there: the player meets the `solids` in its place. */
    shapes?(maker: MeshMaker, made: MadeOnLandAs<Name>): void;
    solids?(made: MadeOnLandAs<Name>): THREE.BufferGeometry[];
    /** Holes in the ground where it goes down through it, as convex outlines, anticlockwise. */
    pits?(made: MadeOnLandAs<Name>): readonly (readonly Point[])[];
    /** The share of the sky's light at a place in its stone, or undefined where that is what the open ground gets. */
    skyAt?(made: MadeOnLandAs<Name>, x: number, y: number, z: number): number | undefined;
  };

  /** Paints a picture for a castle's seed, on another thread and ahead of the rest. */
  paint?(seed: number): Surface;
  /** Asked once for the page, for what every castle shares, and then for each castle. */
  view?(page: Page): (stage: Stage) => FeatureView;
}

/** Writes a feature down, with its name and what it makes checked against each other. */
export const feature = <Name extends string>(own: CastleFeature<Name>): CastleFeature<Name> => own;
