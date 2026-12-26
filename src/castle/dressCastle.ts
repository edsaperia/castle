// A floor plan dressed as solid architecture (docs/CASTLE.md): walls, floors, ceilings, roofs, stairs, battlements and
// windows, as plain meshes. The inside of each room is kept apart from the outside, so that only what can be seen is drawn.
import * as THREE from 'three';
import { PARAPET_THICKNESS } from '../architecture/battlements';
import { direction, facesTowards } from '../architecture/plan';
import type { FloorPlan, GreatArch, Room, Stairwell } from '../floorplan/floorPlan';
import { LONGEST_BAY } from '../floorplan/grand';
import { H, type Point } from '../grid/grid';
import { gardenShapes, type GardenShapes } from '../props/garden';
import { blindKey, chooseBlindWays, clearOfDoors, hangDoors, OUTDOORS, type BlindWay, type Doors } from './doors';
import { timberCeiling, vault } from './ceilings';
import { chanceOf } from './chance';
import { bakeLight, type LightSource, type LightWay } from './daylight';
import { DESIGNS_IN_A_CASTLE, glassFor, MOST_TILES, onSheet, tileKey, VERSIONS, type GlassTile } from './glassTiles';
import { bar, cornerOf, frameOf, halfWall, type HalfWall, lowWall, panel, pier, plainPier, shaft } from './halfWall';
import { COLUMN, FLOOR, HALF_WALL, PIER, TIMBER_CEILING, vaultHeights, wayThrough, type Hole } from './measures';
import { AGAINST_WALLS, furnish, type Furnishings } from './furnish';
import { chooseGrilles, openShare } from './grilles';
import { layGardens, type Garden, type GardenPiece } from './garden';
import { placeLamps, type Lamp } from './lamps';
import { MeshMaker, type CastleMaterial, type MeshData, type Place } from './meshData';
import { forecourtsOf, narrowsOf, railedWalls, standRailings, type Railings } from './railings';
import { layOutRoofs, PINNACLE, pinnacle, pitchedRoof, raiseTowers, spire, spireShape, type RoofCell } from './roofs';
import { shadeOutside } from './skyShade';
import { entrancesOf, isUnderEntrance, wallCoveredTo } from './entrances';
import { buildEntrance } from './entranceStone';
import { spiralFlight, straightFlight } from './stairs';
import { guardSide, openFlight, slab } from './flights';
import { corbelFacets, faceOver, heightOver, undersideOf, HALF_BAND, vaultFacets, type Facet, type Rows } from './greatVaults';
import { brokenWall, fallenStone, growIvy, growTuft } from './ruins';
import { depthsOf, spansOver, type Span } from './overChannel';
import { buildBalustrades, buildWalkway, guardBay, standBalusters, type Rails } from './walkways';
import { stairDeck } from '../floorplan/walkways';
import { withOpenWells } from './wells';
import { isBuilt, isIndoors, isRoom, Storeys, type Filling, type Grille, type PlanCell, type Side, type Standing } from './storeys';

/** A window in an outside wall. */
export interface CastleWindow {
  room: string;
  cell: string;
  /** Which of the cell's sides (as `Storeys` divides them) it is in. */
  side: number;
  floor: number;
  /** 1, or 2 for a tall window through two storeys of a hall. */
  storeys: number;
  width: number;
  /** The heights of its foot and of its point, over the plan's ground. */
  foot: number;
  top: number;
  /** Its glass, as a number in the castle's `glass`. */
  tile: number;
}

export interface DressedCastle {
  plan: FloorPlan;
  storeys: Storeys;
  /** The inside of each room with a ceiling, by its id. */
  rooms: ReadonlyMap<string, readonly MeshData[]>;
  /** Everything seen from outside, and all that is open to the sky, in square patches of the plan. */
  outside: readonly (readonly MeshData[])[];
  windows: readonly CastleWindow[];
  /** The pictures its windows need. */
  glass: readonly GlassTile[];
  lamps: readonly Lamp[];
  furnishings: Furnishings;
  /** Each piece's own light, as `MeshData.light` has it. */
  furnishingLight: Uint8Array;
  /** Its doors, gates and portcullises, open and closed, and the arches that lead nowhere. */
  doors: Doors;
  doorLight: Uint8Array;
  /** Its iron railings, their posts and their gates. */
  railings: Railings;
  railingLight: Uint8Array;
  /** Each room's number in its corners' light, from 1. */
  roomNumbers: ReadonlyMap<string, number>;
  /** What stands in its courts and before its gates. Their shapes are in `outside`. */
  garden: Garden;
  /** The crown's middle, on its floor, in plan coordinates. */
  crown: Place;
  roofs: ReadonlyMap<string, RoofCell>;
  /** How high the vaults of the widest halls are over the middle of each cell, by `room cell`. */
  wideCeilings: ReadonlyMap<string, number>;
  /** Where piers stand on the ground in the open. */
  standing: readonly Point[];
  /** Where slits and ivy are on the outside walls, so that no banner hangs over them. */
  onWalls: readonly OnWall[];
}

/** A stretch of an outside wall, between two places in plan as seen from the open cell on its left, and two heights. */
export interface OnWall { from: Point; to: Point; low: number; high: number }

/** How far outside walls go into the ground, which is not quite level. */
const FOOTING = 0.6;
/** The same for what stands in a river or a gorge, and how far down the walls along its banks go. */
const BED_FOOTING = 1;
const BANK_WALL = 3.4;
const PATCH = 14;
const SLIT: Hole = { width: 0.1, springing: 1.3, top: 1.4, sill: 0.7 };
/** The ledge at the top of an outside wall, and how far it stands out. */
const LEDGE = { proud: 0.05, deep: 0.15 };
/** The shares of towers that have lost their spires, and of wall-tops that are broken. */
const BROKEN_TOWERS = 0.13;
const BROKEN_WALLS = 0.07;
/** The share of bridges with a balustrade. */
const BALUSTRADES = 0.6;
/** The cells of paving before the gate. */
const PAVED_BEFORE_GATE = 4;

const pointKey = ([x, y]: Point) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;

/** Whether a cell in the open has paving on the ground: round the rim of a court, and on the way to each gate. The rest is grass. */
export function isPaved(storeys: Storeys, id: string): boolean {
  const [court, { centre, sides }] = [storeys.at(1, id), storeys.cells.get(id)!];
  if (isRoom(court)) {
    // A cloister's garden is grass right up to its arches.
    return sides.some(({ beyond }) => { const there = storeys.at(1, beyond); return there !== court && !(isRoom(there) && there.kind === 'cloister'); });
  }
  return storeys.plan.gates.some(({ edge: [p, q], inward }, i) => {
    // A porch and a bridge have paving of their own, and the ground before them is lower.
    const { porch, bridge } = entrancesOf(storeys.plan)[i];
    if (porch || bridge) return false;
    const [dx, dy] = [centre[0] - (p[0] + q[0]) / 2, centre[1] - (p[1] + q[1]) / 2];
    const out = -(dx * inward[0] + dy * inward[1]);
    return out > 0 && out < PAVED_BEFORE_GATE * 1.707 && Math.abs(dx * inward[1] - dy * inward[0]) < 0.5;
  });
}

/** Whether a hall is vaulted wide, from pier to pier, with no columns between: the high halls of a castle with large rooms. */
const isWideHall = ({ recipe }: FloorPlan, { kind, floorsHigh, cells }: Room): boolean =>
  recipe.roomSizes !== 'usual' && kind === 'greatHall' && floorsHigh > 1 && cells.length >= 9;

export function dressCastle(plan: FloorPlan): DressedCastle {
  return new Dresser(plan).dress();
}

/**
 * A corner in the middle of each piece's front, or over it if it lies on the floor, for each piece to be lit as one. The
 * light is read back, in the order of the pieces, once they have been lit.
 */
function litPieces({ models, pieces }: Furnishings): { lit: Map<string, MeshData[]>; open: MeshData[]; light(): Uint8Array } {
  const corners = pieces.map(({ at: [x, y, z], facing, model, room }): MeshData => {
    const { kind, length, door } = models[model];
    const isUpright = AGAINST_WALLS.has(kind) || room === OUTDOORS || door !== undefined;
    const [nx, ny] = [Math.cos(facing), Math.sin(facing)];
    return {
      material: 'Rough timber', index: new Uint32Array(0), uvs: new Float32Array(2), light: new Uint8Array(4),
      positions: Float32Array.of(x + (isUpright ? nx * 0.1 : 0), z + (isUpright ? length / 2 : 0.1), -(y + (isUpright ? ny * 0.1 : 0))),
      normals: isUpright ? Int8Array.of(Math.round(nx * 127), 0, Math.round(-ny * 127), 0) : Int8Array.of(0, 127, 0, 0),
    };
  });
  const lit = new Map<string, MeshData[]>();
  // What is in the open is shaded with the stone outside.
  const open = corners.filter((_, i) => pieces[i].room === OUTDOORS);
  pieces.forEach(({ room }, i) => { if (room !== OUTDOORS) lit.set(room, [...(lit.get(room) ?? []), corners[i]]); });
  return { lit, open, light: () => Uint8Array.from(corners.flatMap(({ light }) => [...light])) };
}

/** The part of a pier's profile between two heights. */
function between(profile: readonly (readonly [number, number])[], low: number, high: number): [number, number][] {
  const radiusAt = (z: number) => {
    const i = Math.max(1, profile.findIndex(([, height]) => height >= z));
    const [[r, from], [s, to]] = [profile[i - 1], profile[i]];
    return to - from < 1e-9 ? s : r + ((s - r) * (z - from)) / (to - from);
  };
  const [first, last] = [profile[0][1], profile.at(-1)![1]];
  const inside = profile.filter(([, z]) => z >= low && z <= high).map(([r, z]): [number, number] => [r, z]);
  return [...(low > first ? [[radiusAt(low), low] as [number, number]] : []), ...inside, ...(high < last ? [[radiusAt(high), high] as [number, number]] : [])];
}

/** Whether a pier stands where walls leave a corner in these ways: not where one just runs straight on. */
const hasPier = (ways: readonly number[]) => ways.length > 0 && !(ways.length === 2 && Math.abs(Math.abs(ways[0] - ways[1]) - 180) < 2);

/** What tells one side of a cell on a floor from another, whichever of the two cells beside it is asked. */
const alongKey = (floor: number, [px, py]: Point, [qx, qy]: Point) => `${floor} ${pointKey([(px + qx) / 2, (py + qy) / 2])}`;

/** The arches of cloisters that are no way through: each has a low wall in it. */
const cloisterArches = (storeys: Storeys): Grille[] => storeys.plan.rooms.filter(({ kind }) => kind === 'cloister').flatMap((walk) => walk.cells.flatMap((cell) =>
  storeys.cells.get(cell)!.sides.flatMap(({ from, to, beyond, length }): Grille[] => {
    const there = storeys.at(1, beyond);
    return beyond && isRoom(there) && there.kind === 'courtyard' && length > 1.5 && !storeys.opening(1, cell, beyond) ? [{ floor: 1, between: [cell, beyond], edge: [from, to], way: 'cloisterArch', kind: 'open arch' }] : [];
  })));

/** The ways walls leave each corner of a floor, in degrees. */
type WallsAt = Map<string, Set<number>>;

/** A block as wide as the foot of a garden piece, from there down into the ground. */
function footingUnder(shapes: GardenShapes, deep: number): THREE.BufferGeometry {
  const position = shapes.get('Carved stone')!.getAttribute('position');
  let [wide, long] = [0, 0];
  for (let i = 0; i < position.count; i++) {
    if (position.getY(i) < 0.01) [wide, long] = [Math.max(wide, Math.abs(position.getX(i))), Math.max(long, Math.abs(position.getZ(i)))];
  }
  return new THREE.BoxGeometry(wide * 2, deep, long * 2).translate(0, -deep / 2, 0).toNonIndexed();
}

class Dresser {
  private readonly storeys: Storeys;
  private readonly chance: (name: string) => number;
  private readonly roofs: Map<string, RoofCell>;
  private readonly rooms = new Map<string, MeshMaker>();
  private readonly patches = new Map<string, MeshMaker>();
  private readonly blind: ReadonlyMap<string, BlindWay>;
  private readonly windows: CastleWindow[] = [];
  private readonly onWalls: OnWall[] = [];
  private readonly standing: Point[] = [];
  /** The part of each window in one storey, by `floor cell side`, for the wall's two halves. */
  /** The walls that walkways run along, by `alongKey`, on each floor that nothing else may be on them. */
  private readonly taken: ReadonlySet<string>;
  private readonly rails: Rails = { bays: [], posts: [] };
  private readonly windowHoles = new Map<string, { hole: Hole; window: CastleWindow }>();
  private readonly glass = new Map<string, { index: number; tile: GlassTile }>();
  private readonly plan: FloorPlan;
  /** The vaults and corbels under what is carried over open space, by `floor cell` of the storey they are in. */
  private readonly undersides: ReadonlyMap<string, readonly Facet[]>;

  /** What stands over the river or the gorge. */
  private readonly spans: readonly Span[];

  constructor(private readonly whole: FloorPlan) {
    const plan = this.plan = withOpenWells(whole);
    this.chance = chanceOf(plan.seed);
    // The top room is as high as two floors: nothing stands over it, and it is where the crown is.
    const raised = new Map(plan.rooms.filter(({ kind }) => kind === 'topRoom').map(({ id }) => [id, 1]));
    const towers = raiseTowers(new Storeys(plan, raised), plan, this.chance);
    const bare = new Storeys(plan, raised, towers);
    this.taken = new Set(plan.walkways.flatMap(({ kind, floor, sides }) => sides.flatMap(({ edge: [p, q] }) =>
      Array.from({ length: kind === 'outsideStair' ? floor : 1 }, (_, i) => alongKey(floor - i, p, q)))));
    const isAlong = (storeys: Storeys, floor: number, cell: string, side: number) => { const { from, to } = storeys.cells.get(cell)!.sides[side]; return this.isTaken(floor, from, to); };
    // Nor is a wall seen through where a stair stands close before it.
    const stairCells = new Set(plan.walkways.flatMap(({ kind, sides }) => (kind === 'outsideStair' ? sides.map(({ cell }) => cell) : [])));
    const isByStair = (storeys: Storeys, floor: number, cell: string, side: number) => floor === 1 && [cell, storeys.cells.get(cell)!.sides[side].beyond].some((id) => id !== undefined && stairCells.has(id)) || isAlong(storeys, floor, cell, side);
    this.blind = new Map([...chooseBlindWays({ storeys: bare, chance: this.chance })].filter(([, { floor, cell, side }]) => !isAlong(bare, floor, cell, side)));
    const railed = railedWalls(bare, this.chance, (floor, cell, side) => this.isBlind(bare, floor, cell, side) || isByStair(bare, floor, cell, side));
    // A court with railings needs no portcullis besides.
    const railedCourts = new Set(railed.map(({ between }) => bare.at(1, between[1])));
    // The arches of a wide vault come down too low for a grille beside them.
    const isUnderWideVault = (floor: number, cell: string | undefined) => {
      const room = bare.at(floor, cell);
      return isRoom(room) && isWideHall(plan, room) && floor === room.floor + room.floorsHigh - 1;
    };
    const isTaken = (floor: number, cell: string, side: number) => isByStair(bare, floor, cell, side) || this.isBlind(bare, floor, cell, side) || isUnderWideVault(floor, cell) || isUnderWideVault(floor, bare.cells.get(cell)!.sides[side].beyond) || railedCourts.has(bare.at(floor, bare.cells.get(cell)!.sides[side].beyond));
    this.storeys = new Storeys(plan, raised, towers, [...railed, ...cloisterArches(bare), ...chooseGrilles(bare, this.chance, isTaken)]);
    this.roofs = layOutRoofs(this.storeys, (cell) => cell !== plan.crown.cell && this.chance(`broken tower ${cell}`) < BROKEN_TOWERS);
    this.spans = spansOver(this.storeys);
    this.undersides = this.layUndersides();
  }

  dress(): DressedCastle {
    const { storeys, plan } = this;
    this.chooseWindows();
    let wallsBefore: WallsAt = new Map();
    for (let floor = 1; floor <= storeys.highest + 1; floor++) {
      const walls = this.wallsAt(floor);
      this.wallsBelow = wallsBefore;
      wallsBefore = walls;
      for (const cell of storeys.cells.values()) {
        if (storeys.at(floor, cell.id) !== 'solid') this.dressCell(floor, cell, walls);
      }
    }
    for (const stair of plan.stairs) this.buildStair(stair);
    this.buildLandings();
    this.buildPiersUnderBridges();
    this.buildPiersOfArches();
    this.buildInChannel();
    this.buildWalkways();
    buildBalustrades(this.rails, (room, at) => (room === OUTDOORS ? this.outsideMaker(at) : this.roomMaker(room)));
    for (const entrance of entrancesOf(plan)) buildEntrance(this.outsideMaker(entrance.at), entrance);
    const rooms = new Map([...this.rooms].map(([id, maker]) => [id, maker.finish()] as const));
    const roomNumbers = new Map([...rooms.keys()].map((id, i) => [id, i + 1] as const));
    const about = {
      storeys, chance: this.chance, hasVault: (room: Room) => this.hasVault(room),
      ceilingOver: (room: Room, floor: number, cell: string) => {
        const over = this.vaultOver(room, floor, cell);
        return over && heightOver(over, storeys.cells.get(cell)!.centre) - 0.02;
      },
      hasWindow: (floor: number, cell: string, side: number) => this.windowHoles.has(`${floor} ${cell} ${side}`) || this.blind.has(blindKey(floor, cell, side)) || this.isUnderLowVault(floor, cell, side) || this.isAlong(floor, cell, side),
    };
    const lamps = placeLamps(about);
    const doors = hangDoors({ storeys, chance: this.chance, hasVault: about.hasVault, hasWindow: about.hasWindow, lamps, blind: this.blind, narrows: narrowsOf(storeys, this.chance).filter(({ cell, side }) => !this.isByStair(cell) && !this.isByStair(side.beyond!)) });
    const outsideRailings = standRailings(storeys, forecourtsOf(storeys, this.chance), doors.crossed);
    const railings = standBalusters(outsideRailings, this.rails);
    // Nothing is to hang where the tall gates across a court stand open, against its walls to either side.
    for (const { cell, side } of doors.crossed) {
      for (const id of [cell, side.beyond!]) {
        const { sides } = storeys.cells.get(id)!;
        const i = sides.findIndex(({ beyond }) => beyond === (id === cell ? side.beyond : cell));
        for (const { from, to } of [sides[(i + 1) % sides.length], sides[(i + sides.length - 1) % sides.length]]) this.onWalls.push({ from, to, low: 0, high: 1.9 });
      }
    }
    const furnishings = clearOfDoors(furnish({ ...about, lamps }), doors);
    const [{ lit, light: furnishingLight }, { lit: litDoors, open: openDoors, light: doorLight }, { lit: litRailings, open: openRailings, light: railingLight }] = [litPieces(furnishings), litPieces(doors), litPieces(railings)];
    const garden = layGardens({ storeys, chance: this.chance, isPaved: (cell) => isPaved(storeys, cell), doors, railings: outsideRailings, piers: this.standing });
    this.buildGarden(garden.pieces);
    const outside = [...this.patches.values()].map((maker) => maker.finish());
    shadeOutside([...outside, openDoors, openRailings], storeys);
    bakeLight(new Map([...rooms, ...lit, ...litDoors, ...litRailings].map(([id]) => [id, [rooms, lit, litDoors, litRailings].flatMap((all) => all.get(id) ?? [])])), (room) => roomNumbers.get(room)!, this.daylight(), this.waysBetweenRooms(), lamps);
    return {
      plan: this.whole, storeys, rooms, roomNumbers, garden, lamps, furnishings, furnishingLight: furnishingLight(), doors, doorLight: doorLight(), railings, railingLight: railingLight(), roofs: this.roofs, windows: this.windows, onWalls: this.onWalls, standing: this.standing,
      wideCeilings: new Map(plan.rooms.filter((room) => isWideHall(plan, room)).flatMap((room) => room.cells.map((id) => [`${room.id} ${id}`, about.ceilingOver(room, room.floor + room.floorsHigh - 1, id)! - 0.04] as const))),
      glass: [...this.glass.values()].map(({ tile }) => tile),
      outside,
      crown: [...plan.crown.at, (plan.crown.floor - 1) * FLOOR],
    };
  }

  // Where faces go.

  private roomMaker(id: string): MeshMaker {
    if (!this.rooms.has(id)) this.rooms.set(id, new MeshMaker());
    return this.rooms.get(id)!;
  }

  private outsideMaker([x, y]: Point): MeshMaker {
    const key = `${Math.floor(x / PATCH + 0.5)},${Math.floor(y / PATCH + 0.5)}`;
    if (!this.patches.has(key)) this.patches.set(key, new MeshMaker());
    return this.patches.get(key)!;
  }

  /**
   * Adds the garden's shapes to the outside. What is of the castle's own stone goes in with the stone near it, and so costs
   * no more draws; the rest is one shape for each material.
   */
  private buildGarden(pieces: readonly GardenPiece[]) {
    const known = new Map<string, GardenShapes>();
    const others = new MeshMaker();
    const up = new THREE.Vector3(0, 1, 0);
    for (const { model, at, facing, fall = 0, footing = 0 } of pieces) {
      const key = JSON.stringify(model);
      if (!known.has(key)) known.set(key, gardenShapes(model));
      const matrix = new THREE.Matrix4().makeRotationAxis(up, facing + Math.PI / 2).setPosition(at[0], -fall, -at[1]);
      for (const [material, geometry] of known.get(key)!) {
        const isStone = material === 'Carved stone' || material === 'Flagstone floor';
        (isStone ? this.outsideMaker(at) : others).shape(material, geometry, matrix, material === 'Water');
      }
      if (footing > 0) this.outsideMaker(at).shape('Carved stone', footingUnder(known.get(key)!, footing), matrix);
    }
    if (pieces.length) this.patches.set('garden', others);
  }

  private hasVault(room: Room): boolean {
    return room.kind !== 'chamber' || this.chance(`ceiling ${room.id}`) < 0.4;
  }

  private floorOf(room: Room): CastleMaterial {
    switch (room.kind) {
      case 'topRoom': case 'greatHall': return 'Chequered tile floor';
      case 'destinationRoom': return this.chance(`floor ${room.id}`) < 0.6 ? 'Chequered tile floor' : 'Plank floor';
      case 'chamber': case 'towerRoom': return this.chance(`floor ${room.id}`) < 0.65 ? 'Plank floor' : 'Flagstone floor';
      default: return 'Flagstone floor';
    }
  }

  // Windows.

  /**
   * How high over its floor a storey's wall is covered by a roof standing against its outside: 0 where it is clear, and
   * Infinity where the other side is not open air or a walk at all.
   */
  private coveredTo(floor: number, { beyond, from: p, to: q }: Side, from: string): number {
    if (beyond === undefined || isBuilt(this.storeys.at(floor, beyond))) return Infinity;
    // Not behind a gatehouse or a porch, either.
    if (!this.storeys.isInside(beyond) && wallCoveredTo(this.plan, p, q) > (floor - 1) * FLOOR + 0.5) return Infinity;
    const roof = this.roofs.get(`${floor} ${beyond}`);
    if (!roof) return 0;
    if (roof.kind !== 'pitched') return Infinity;
    const sides = this.storeys.cells.get(beyond)!.sides;
    return Math.max(0, ...sides.map((side, i) => (side.beyond === from ? Math.max(roof.rim[i], roof.rim[(i + 1) % sides.length]) : 0)));
  }

  /** The glass for a window: one design to a room, in one of its versions. */
  private glassOf(room: Room, name: string, width: number, height: number): number {
    const design = Math.floor(this.chance(`glass ${room.id}`) * DESIGNS_IN_A_CASTLE);
    const tile = glassFor(width, height, design, Math.floor(this.chance(`glass ${name}`) * VERSIONS));
    const key = tileKey(tile);
    if (!this.glass.has(key)) {
      if (this.glass.size >= MOST_TILES) return 0;
      this.glass.set(key, { index: this.glass.size, tile });
    }
    return this.glass.get(key)!.index;
  }

  private chooseWindows() {
    const { storeys, plan } = this;
    for (const room of plan.rooms) {
      if (room.openToSky || room.kind === 'cloister') continue;
      const share = room.kind === 'topRoom' ? 1 : room.kind === 'corridor' ? 0.55 : room.kind === 'stairTower' || room.kind === 'straightStair' ? 0.35 : 0.9;
      const isStair = room.kind === 'stairTower' || room.kind === 'straightStair';
      const isWell = room.kind === 'stairwell';
      // Where steps go up along a wall there is no window.
      const steps = new Set(isWell ? plan.stairs.flatMap(({ bottom, over }) => (over ?? []).map((cell) => `${bottom.floor} ${cell}`)) : []);
      for (const id of room.cells) {
        const top = storeys.topFloorOf(room, id);
        storeys.cells.get(id)!.sides.forEach((side, i) => {
          if (side.length < 0.99 || this.isBlind(storeys, room.floor, id, i) || this.chance(`window ${room.id} ${id} ${i}`) > share) return;
          const covered = (floor: number) => (steps.has(`${floor} ${id}`) || this.hasWay(floor, id, side) || this.isBehindStair(floor, side) ? Infinity : this.coveredTo(floor, side, id));
          const wide = side.length > 1.5 && !isStair;
          const width = isStair ? 0.26 : wide ? 0.84 : 0.5;
          const add = (floor: number, count: number, foot: number, highest: number) => {
            // Under the arches of a wide vault, a window is no higher than there is space for.
            const last = floor + count - 1;
            const { at } = frameOf(side.from, side.to, 0);
            const over = this.vaultOver(room, last, id);
            const point = !over ? highest : Math.min(highest, ...[-1, 0, 1].map((k) => {
              const [x, y] = at(side.length / 2 + (k * width) / 2, HALF_WALL, 0);
              // Only its point is as high as that, and its sides are lower by the arch.
              return heightOver(over, [x, y]) - (last - 1) * FLOOR - 0.12 + (k === 0 ? 0 : width * 0.6);
            }));
            if (point < (count > 1 ? 0 : foot) + width + 0.1) return;
            const [low, high] = [(floor - 1) * FLOOR + foot, (floor + count - 2) * FLOOR + point];
            const window = { room: room.id, cell: id, side: i, floor, storeys: count, width, foot: low, top: high, tile: this.glassOf(room, `${id} ${i} ${floor}`, width, high - low) };
            this.windows.push(window);
            const springing = point - (width * Math.sqrt(3)) / 2;
            const holes: Hole[] = count === 1 ? [{ width, springing, top: point, sill: foot }] : [
              { width, springing: FLOOR, top: FLOOR, sill: foot, opensAbove: true }, { width, springing, top: point, sill: 0, opensBelow: true },
            ];
            holes.forEach((hole, k) => this.windowHoles.set(`${floor + k} ${id} ${i}`, { hole, window }));
          };
          for (let floor = room.floor; floor <= top; floor++) {
            // A window stands clear of any roof below it, if that leaves it enough height.
            const low = covered(floor) > 0 ? covered(floor) + 0.12 : 0;
            if (low > 0.95) continue;
            // Low in a hall's lower storey there is a ledge first, as in the painting's bays.
            if (!isStair && !isWell && floor < top && covered(floor + 1) === 0 && !this.isAlong(floor + 1, id, i)) {
              add(floor, 2, 1, 1.62);
              floor++;
            } else if (isStair) add(floor, 1, 0.95, 1.6);
            else add(floor, 1, Math.max(low, floor > room.floor ? 0.25 : 0.55), 1.6);
          }
        });
      }
    }
  }

  // Walls.

  private wallsAt(floor: number): WallsAt {
    const walls: WallsAt = new Map();
    const add = (p: Point, q: Point) => {
      const key = pointKey(p);
      if (!walls.has(key)) walls.set(key, new Set());
      walls.get(key)!.add((Math.round((Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI) + 360) % 360);
    };
    for (const { id, sides } of this.storeys.cells.values()) {
      for (const side of sides) {
        if (this.storeys.standing(floor, id, side).kind !== 'wall') continue;
        add(side.from, side.to);
        add(side.to, side.from);
      }
    }
    return walls;
  }

  private dressCell(floor: number, cell: PlanCell, walls: WallsAt) {
    const { storeys, plan } = this;
    const { id, sides, centre } = cell;
    const here = storeys.at(floor, id);
    const indoors = isIndoors(here);
    const roof = this.roofs.get(`${floor} ${id}`);
    const base = (floor - 1) * FLOOR;
    const maker = indoors ? this.roomMaker(here.id) : this.outsideMaker(centre);
    // A cloister's low roof runs down to plain eaves.
    const below = storeys.at(floor - 1, id);
    const isOverCloister = isRoom(below) && below.kind === 'cloister';
    const stands: Standing[] = sides.map((side, i) => (roof
      ? (roof.edges[i] && !isOverCloister ? { kind: 'battlements' } : storeys.standing(floor, id, side))
      : storeys.standing(floor, id, side)));
    if (!here && !roof && stands.every(({ kind }) => kind === 'clear') && storeys.at(floor + 1, id) === undefined
      // Where a corner of a building only touches it, its share of the pier there goes in it all the same.
      && !sides.some(({ from }) => walls.has(pointKey(from)))) {
      if (floor === 1) this.pave(cell);
      return;
    }
    const isVaulted = indoors && this.hasVault(here);
    const top = indoors ? storeys.topFloorOf(here, id) : floor;
    const n = sides.length;

    sides.forEach((side, i) => {
      const stand = stands[i];
      if (stand.kind === 'clear') return;
      const frame = frameOf(side.from, side.to, base);
      if (stand.kind !== 'wall') {
        if (this.hasBalustrade(here)) {
          // Its posts are the round ones that stand wherever low walls end or turn.
          this.rails.bays.push({ room: OUTDOORS, from: frame.at(0.01, PARAPET_THICKNESS / 2, 0), to: frame.at(side.length - 0.01, PARAPET_THICKNESS / 2, 0) });
        } else if (roof?.kind === 'broken') {
          const heightAt = (at: Point) => 0.25 + 2.1 * this.chance(`broken corner ${pointKey(at)}`) ** 1.6;
          brokenWall(maker, frame, heightAt(side.from), heightAt(side.to), (k) => this.chance(`broken ${id} ${i} ${k}`), HALF_WALL + 0.04);
        } else if (roof && stand.kind === 'battlements' && this.chance(`broken wall ${id} ${i}`) < BROKEN_WALLS) {
          brokenWall(maker, frame, 0.5, 0.4, (k) => this.chance(`broken ${id} ${i} ${k}`));
          growTuft(maker, 'grass', frame.at(side.length * 0.55, 0.05, 0.2), 0.3, this.chance(`tuft ${id} ${i}`));
        } else lowWall(maker, frame, stand.kind);
        return;
      }
      const window = indoors ? this.windowHoles.get(`${floor} ${id} ${i}`) : this.windowFromOutside(floor, id, side);
      const blind = stand.opening ? undefined : this.blind.get(blindKey(floor, id, i));
      const isSlit = !indoors && !blind && !window && !stand.opening && this.hasSlit(floor, id, i, side);
      const hole = stand.opening ? wayThrough(stand.opening, side.length) : blind?.hole ?? window?.hole ?? (isSlit ? SLIT : undefined);
      if (blind) this.blindBack(maker, frame, blind);
      if (isSlit) this.takeWall(frame, SLIT.width, base + SLIT.sill, base + SLIT.top);
      if (isSlit) panel(maker, 'Wrought iron', frame, (side.length - SLIT.width) / 2 - 0.01, (side.length + SLIT.width) / 2 + 0.01, 0.004, SLIT.sill, SLIT.top);
      const mitre = (k: number, isWalled: boolean) => {
        if (!isWalled) return 0;
        const { from, to } = cornerOf(sides[(k + n - 1) % n].from, sides[k % n].from, sides[k % n].to);
        return 1 / Math.tan((to - from) / 2);
      };
      const mitres = [mitre(i, stands[(i + n - 1) % n].kind === 'wall'), mitre(i + 1, stands[(i + 1) % n].kind === 'wall')] as const;
      // The great doors stand open before a gate: nothing is to hang there.
      if (!indoors && stand.opening === 'gate' && hole) this.takeWall(frame, hole.width + 0.4, 0, hole.top + 0.1);
      // Over a gorge, a wall ends where the vault under it begins.
      const footing = floor > 1 || storeys.isOverChannel(id) && storeys.isOverChannel(side.beyond) && plan.channel!.lowest === 1 ? 0 : -FOOTING;
      const foot = !indoors && !hole ? footing : 0;
      halfWall(maker, frame, { material: 'Ashlar wall', mitres, hole, foot, bands: indoors ? undefined : this.lightBands(floor, id, side), glass: window && !stand.opening ? this.glassIn(window.window, side.length, base, indoors) : undefined, surround: stand.opening === null || !['arcade', 'narrowArcade', 'railing', 'railingOnBase', 'cloisterArch'].includes(stand.opening) });
      if (indoors && stand.opening && hole && floor > here.floor) {
        // The way's own floor, over the wall below it, running a little under the floors on both sides. Up in a hall there is no floor below a grille on this side, and it stops at the wall.
        const [near, far] = [(side.length - hole.width) / 2, (side.length + hole.width) / 2];
        const [out, into, sunk] = [-0.02, HALF_WALL + (stand.opening === 'grille' ? 0 : 0.02), -0.002];
        maker.face('Carved stone', [frame.at(near, out, sunk), frame.at(far, out, sunk), frame.at(far, into, sunk), frame.at(near, into, sunk)]);
      }
      if (!indoors && foot === 0 && footing < 0) panel(maker, 'Ashlar wall', frame, 0, side.length, HALF_WALL, footing, 0);
      if (!indoors) {
        // No banner hangs behind what stands before a gate.
        const hidden = storeys.isInside(id) ? 0 : wallCoveredTo(this.plan, side.from, side.to, true);
        if (hidden > base) this.takeWall(frame, side.length, base, hidden);
        // Under a room that hangs out over it, there is no ledge: its top would be in that room's floor.
        if (!isBuilt(storeys.at(floor + 1, id))) this.ledge(maker, frame, floor, side, mitres);
        this.plantsOnWall(maker, frame, floor, cell, i, hole !== undefined, stand.opening !== null);
      }
      // A ledge at the foot of a hall's upper storey, broken by its tall windows.
      if (indoors && floor === here.floor && floor < top && here.kind !== 'stairTower' && here.kind !== 'straightStair' && here.kind !== 'stairwell' && !window?.hole.opensAbove && !stand.opening) {
        bar(maker, 'Carved stone', frame, [mitres[0] * HALF_WALL, side.length - mitres[1] * HALF_WALL], [HALF_WALL, HALF_WALL + 0.06], [FLOOR - 0.1, FLOOR], { under: true });
      }
    });

    this.piers(maker, cell, floor, stands, walls, { indoors, isVaulted, isTopStorey: floor === top, floorsHigh: isRoom(here) ? floor - here.floor + 1 : 1, isStair: isRoom(here) && (here.kind === 'stairTower' || here.kind === 'straightStair') });

    if (isRoom(here)) this.floorAndCeiling(maker, cell, floor, here, isVaulted, floor === top);
    if (roof) this.buildRoof(maker, cell, roof);
    const above = storeys.at(floor + 1, id);
    const underside = this.undersides.get(`${floor} ${id}`);
    if (underside && !here) this.buildUnderside(cell, floor, underside);
    else if (isRoom(above) && above.floor === floor + 1 && !isBuilt(here) && !this.isLanding(floor + 1, id)) this.underBridge(maker, cell, floor);
    if (floor === 1 && !here) this.pave(cell);
  }

  /** The dark between the planks of doors that lead nowhere. */
  private blindBack(maker: MeshMaker, frame: ReturnType<typeof frameOf>, { hole: { width, top } }: BlindWay) {
    const [near, far] = [(frame.length - width) / 2 - 0.01, (frame.length + width) / 2 + 0.01];
    panel(maker, 'Wrought iron', frame, near, far, 0.004, 0, top + 0.01);
  }

  /** The picture of a window's glass on either half of its wall. Both show each pane in the same place. */
  private glassIn({ width, foot, top, tile }: CastleWindow, length: number, base: number, indoors: boolean): NonNullable<HalfWall['glass']> {
    return {
      material: indoors ? 'Stained glass' : 'Stained glass from outside',
      pictureAt: (along, height) => {
        const across = (along - (length - width) / 2) / width;
        // A side runs from right to left, as seen from its own cell.
        return onSheet(tile, indoors ? 1 - across : across, (base + height - foot) / (top - foot));
      },
    };
  }

  /** Whether a wall has a closed way that leads nowhere in it, on either of its faces. */
  private isBlind(storeys: Storeys, floor: number, id: string, i: number): boolean {
    const { from, beyond } = storeys.cells.get(id)!.sides[i];
    const other = beyond === undefined ? -1 : storeys.cells.get(beyond)!.sides.findIndex((side) => side.beyond === id && pointKey(side.to) === pointKey(from));
    return this.blind.has(blindKey(floor, id, i)) || other >= 0 && this.blind.has(blindKey(floor, beyond!, other));
  }

  private isTaken(floor: number, from: Point, to: Point): boolean {
    return this.taken.has(alongKey(floor, from, to));
  }

  /** Whether a walkway runs along a side of a cell on a floor, or a stair stands against it. */
  private isAlong(floor: number, id: string, side: number): boolean {
    const { from, to } = this.storeys.cells.get(id)!.sides[side];
    return this.isTaken(floor, from, to);
  }

  private hasWay(floor: number, id: string, side: Side): boolean {
    const stand = this.storeys.standing(floor, id, side);
    return stand.kind === 'wall' && stand.opening !== null || this.storeys.opening(floor, id, side.beyond) !== undefined;
  }

  private windowFromOutside(floor: number, id: string, { from, beyond }: Side): { hole: Hole; window: CastleWindow } | undefined {
    if (beyond === undefined) return undefined;
    const sides = this.storeys.cells.get(beyond)!.sides;
    const i = sides.findIndex((side) => side.beyond === id && pointKey(side.to) === pointKey(from));
    return this.windowHoles.get(`${floor} ${beyond} ${i}`);
  }

  /** Where the light on an outside wall changes fast: at its foot, and under the ledge at its top. */
  private lightBands(floor: number, id: string, { beyond }: Side): number[] {
    const hasFoot = floor === 1 || isBuilt(this.storeys.at(floor - 1, id));
    return [...(hasFoot ? [0, 0.3, 0.8] : []), ...(isBuilt(this.storeys.at(floor + 1, beyond)) ? [] : [FLOOR - LEDGE.deep - 0.45, FLOOR - LEDGE.deep])];
  }

  /** A narrow slit for archers, in some of the curtain wall's bare stretches. */
  private hasSlit(floor: number, id: string, i: number, { beyond, length }: Side): boolean {
    return length > 1.5 && this.storeys.at(floor, beyond) === 'solid' && !this.storeys.isInside(id) && this.chance(`slit ${id} ${i}`) < 0.5 && floor === 1 + Math.floor(this.chance(`slit floor ${id}`) * 2);
  }

  /** Notes that the middle of a wall is taken, to some width. */
  private takeWall({ at, length }: ReturnType<typeof frameOf>, width: number, low: number, high: number) {
    const [[fx, fy], [tx, ty]] = [at((length - width) / 2, 0, 0), at((length + width) / 2, 0, 0)];
    this.onWalls.push({ from: [fx, fy], to: [tx, ty], low, high });
  }

  /** What grows on an outside wall: grass along its foot and on its ledge, and ivy that hangs or climbs. */
  private plantsOnWall(maker: MeshMaker, frame: ReturnType<typeof frameOf>, floor: number, { id, sides }: PlanCell, i: number, hasHole: boolean, isWay: boolean) {
    const { length, beyond, from, to } = sides[i];
    if (length < 0.99 || this.isTaken(floor, from, to) || this.isTaken(floor + 1, from, to) || !this.storeys.isInside(id) && wallCoveredTo(this.plan, from, to) > (floor - 1) * FLOOR) return;
    // Nor on a porch's landing.
    if (floor === 1 && isUnderEntrance(this.plan, ...frame.at(length / 2, 0.4, 0).slice(0, 2) as [number, number], 0)) return;
    const roll = (what: string) => this.chance(`${what} ${floor} ${id} ${i}`);
    const isTop = !isBuilt(this.storeys.at(floor + 1, beyond));
    if (isTop && roll('ledge') < 0.2) {
      const along = 0.25 + roll('ledge along') * (length - 0.5);
      const plant = roll('ledge plant') < 0.55 ? 'grass' : roll('ledge plant') < 0.8 ? 'shrub' : 'flowers';
      growTuft(maker, plant, frame.at(along, HALF_WALL + 0.01, FLOOR - 0.01), 0.28 + 0.34 * roll('ledge size'), roll('ledge turn'));
      if (roll('hanging') < 0.35 && !hasHole) {
        const [wide, high] = [Math.min(length * 0.8, 1), 0.9 + 0.6 * roll('hanging long')];
        growIvy(maker, 'hanging ivy', frame, length / 2, HALF_WALL + LEDGE.proud + 0.015, FLOOR + 0.02, wide, high, roll('hanging'));
        this.takeWall(frame, wide, floor * FLOOR - high, floor * FLOOR);
      }
    }
    if (floor > 1 || this.storeys.isOverChannel(id) || isRoom(this.storeys.at(1, id)) && this.storeys.isInside(id) && roll('court') > 0.35) return;
    if (!hasHole && length > 1.5 && roll('climbing') < 0.14) {
      const high = 1.5 + 1.1 * roll('climbing high');
      growIvy(maker, 'climbing ivy', frame, length / 2, HALF_WALL + 0.025, -0.05, 1.5, high, roll('climbing'));
      this.takeWall(frame, 1.5, 0, high);
    }
    for (let k = 0; k < 3; k++) {
      if (roll(`foot ${k}`) > 0.42 || isWay || hasHole && k === 1) continue;
      growTuft(maker, roll(`foot plant ${k}`) < 0.86 ? 'grass' : 'flowers', frame.at(length * (0.2 + 0.3 * k), HALF_WALL + 0.05, -0.03), 0.2 + 0.3 * roll(`foot size ${k}`), roll(`foot turn ${k}`));
    }
  }

  /** On a tower without its spire: rubble, and what has grown in it since. Some of its stones lie on the ground outside. */
  private brokenTop(maker: MeshMaker, id: string, [x, y]: Point, base: number) {
    const roll = (what: string) => this.chance(`${what} ${id}`);
    for (let k = 0; k < 7; k++) {
      const [turn, out] = [roll(`rubble ${k}`) * 2 * Math.PI, 0.2 + 0.6 * roll(`rubble out ${k}`)];
      const at: Point = [x + Math.cos(turn) * out, y + Math.sin(turn) * out];
      if (k < 4) fallenStone(maker, at, base + 0.01, 0.2 + 0.16 * roll(`rubble size ${k}`), turn * 3, (roll(`rubble tip ${k}`) - 0.5) * 0.9);
      else growTuft(maker, k === 4 ? 'shrub' : 'grass', [...at, base], k === 4 ? 0.8 : 0.4, roll(`rubble plant ${k}`));
    }
    for (const [i, { beyond, from, to }] of this.storeys.cells.get(id)!.sides.entries()) {
      if (this.storeys.isInside(beyond)) continue;
      const { at, length } = frameOf(to, from, 0);
      for (let k = 0; k < 3; k++) {
        const own = (what: string) => roll(`fallen ${what} ${i} ${k}`);
        if (own('there') > 0.65) continue;
        const [fx, fy] = at(length * own('along'), 0.4 + 1.6 * own('out') ** 2, 0);
        if (entrancesOf(this.plan).some(({ kind, at: [gx, gy] }) => Math.hypot(fx - gx, fy - gy) < (kind === 'plain' ? 3 : 6))) continue;
        // What fell over a river or a gorge is gone.
        if (this.storeys.isOverChannel(this.storeys.cellAt(fx, fy))) continue;
        fallenStone(this.outsideMaker([fx, fy]), [fx, fy], -0.05, 0.22 + 0.3 * own('size'), own('turn') * Math.PI, (own('tip') - 0.5) * 0.9);
      }
    }
  }

  /** A moulded ledge along the top of an outside wall that goes no higher. */
  private ledge(maker: MeshMaker, frame: ReturnType<typeof frameOf>, floor: number, { beyond, length }: Side, mitres: readonly [number, number]) {
    if (isBuilt(this.storeys.at(floor + 1, beyond))) return;
    const out = HALF_WALL + LEDGE.proud;
    bar(maker, 'Carved stone', frame, [mitres[0] * out, length - mitres[1] * out], [0, out], [FLOOR - LEDGE.deep, FLOOR], { under: true });
  }

  /** The shafts and piers at a cell's corners. They cover the ends of walls that meet there, and carry the vault. */
  private piers(maker: MeshMaker, { cell, sides }: PlanCell, floor: number, stands: readonly Standing[], walls: WallsAt, { indoors, isVaulted, isTopStorey, floorsHigh, isStair }: { indoors: boolean; isVaulted: boolean; isTopStorey: boolean; floorsHigh: number; isStair: boolean }) {
    const n = sides.length;
    const base = (floor - 1) * FLOOR;
    const isTrueCorner = (p: Point) => cell.outline.some((q) => pointKey(q) === pointKey(p));
    sides.forEach(({ from: at, to: after }, i) => {
      const before = (i + n - 1) % n;
      const corner = cornerOf(sides[before].from, at, after);
      const angle = corner.to - corner.from;
      const [last, next] = [stands[before].kind, stands[i].kind];
      const ways = [...(walls.get(pointKey(at)) ?? [])];
      const bothWalled = last === 'wall' && next === 'wall';
      const coversEnds = hasPier(ways) && (bothWalled ? angle > Math.PI + 0.1 : true);
      if (indoors) {
        if (isVaulted && !isStair && (isTrueCorner(at) || !bothWalled)) {
          const isWide = this.isWideHall(cell.id, floor);
          if (!isWide) pier(maker, 'Carved stone', corner, base, this.shaftProfile(ways.length === 0 ? COLUMN : PIER, isTopStorey, floorsHigh));
          // Under a wide vault only the walls have shafts, right up into it.
          else if (ways.length > 0) pier(maker, 'Carved stone', corner, base, plainPier(PIER, 0, FLOOR));
        } else if (coversEnds) pier(maker, 'Carved stone', corner, base, plainPier(PIER, 0, FLOOR));
        return;
      }
      if (coversEnds) {
        const isTop = !(this.wallsGoOn(floor + 1, at));
        // Over open air it is closed underneath.
        const isHanging = floor > 1 && !hasPier([...(this.wallsBelow.get(pointKey(at)) ?? [])]);
        pier(maker, 'Carved stone', corner, base, [...(isHanging ? [[0, 0] as [number, number]] : []), ...plainPier(PIER, floor === 1 ? -this.wallFootAt(at) : 0, FLOOR, isTop)]);
      } else if (last !== 'wall' && next !== 'wall' && (last !== 'clear' || next !== 'clear') && (last === 'clear' || next === 'clear' || angle > Math.PI + 0.1)) {
        // Where low walls end or turn: a post.
        pier(maker, 'Carved stone', corner, base, plainPier(0.15, 0, 0.7, true));
      }
    });
  }

  private wallsBelow: WallsAt = new Map();
  private nextWalls?: { floor: number; walls: WallsAt };

  private wallsGoOn(floor: number, at: Point): boolean {
    if (this.nextWalls?.floor !== floor) this.nextWalls = { floor, walls: this.wallsAt(floor) };
    return this.nextWalls.walls.has(pointKey(at));
  }

  /** One storey of a shaft that runs from the room's floor to where the ribs spring in its top storey. */
  private shaftProfile(radius: number, isTopStorey: boolean, floorsHigh: number): (readonly [number, number])[] {
    const whole = shaft(radius, 0, isTopStorey ? vaultHeights(floorsHigh).springing : FLOOR);
    const [foot, head] = [whole.slice(0, 3), whole.slice(3)];
    return [...(floorsHigh === 1 ? foot : [[radius, 0] as const]), ...(isTopStorey ? head : [[radius, FLOOR] as const])];
  }

  private floorAndCeiling(maker: MeshMaker, { cell, sides, centre }: PlanCell, floor: number, room: Room, isVaulted: boolean, isTopStorey: boolean) {
    const base = (floor - 1) * FLOOR;
    if (floor === room.floor) {
      if (room.kind === 'courtyard') {
        if (isPaved(this.storeys, cell.id)) maker.level('Flagstone floor', centre, cell.outline, base + 0.01);
        return;
      }
      maker.level(this.floorOf(room), centre, cell.outline, base + (room.openToSky ? 0.01 : 0));
    }
    if (room.openToSky || !isTopStorey) return;
    const over = this.vaultOver(room, floor, cell.id);
    if (over) undersideOf(maker, over, centre, cell.outline);
    else if (isVaulted) {
      const floorsHigh = floor - room.floor + 1;
      const isOpen = (edge: number) => {
        const from = pointKey(cell.outline[edge]);
        const side = sides.find((one) => pointKey(one.from) === from);
        return side !== undefined && this.storeys.at(floor, side.beyond) === room;
      };
      vault(maker, cell.outline, centre, base, room.kind === 'stairTower' || room.kind === 'straightStair' ? 1 : floorsHigh, isOpen);
    } else {
      const way: Point = this.chance(`beams ${room.id}`) < 0.5 ? [Math.SQRT1_2, Math.SQRT1_2] : [-Math.SQRT1_2, Math.SQRT1_2];
      timberCeiling(maker, cell.outline, centre, base + TIMBER_CEILING, way);
    }
  }

  private buildRoof(maker: MeshMaker, { cell, centre }: PlanCell, roof: RoofCell) {
    if (roof.kind === 'pitched') {
      pitchedRoof(maker, this.storeys, roof);
      return;
    }
    const base = (roof.floor - 1) * FLOOR;
    maker.level('Flagstone floor', centre, cell.outline, base + 0.01);
    if (roof.kind === 'broken') {
      this.brokenTop(maker, cell.id, centre, base);
      return;
    }
    const { height, inset, hasPinnacles } = spireShape(cell.id, cell.id === this.plan.crown.cell, this.chance);
    spire(maker, cell.outline, centre, base, height, inset);
    if (hasPinnacles) cell.outline.forEach((at) => pinnacle(maker, at, base, PINNACLE.size));
  }

  // Walkways at height.

  /** In a castle with walkways, some of the bridges within its walls have a balustrade in place of battlements. The walls keep theirs. */
  private hasBalustrade(here: Filling): boolean {
    return isRoom(here) && here.kind === 'bridge' && this.plan.recipe.walkways !== 'none' && this.chance(`balustrade ${here.id}`) < BALUSTRADES;
  }

  /** Whether an outside stair stands against the other face of a wall. */
  private isBehindStair(floor: number, { from, to }: Side): boolean {
    return this.isTaken(floor, from, to) && this.plan.walkways.some(({ kind, sides }) => kind === 'outsideStair' && sides.some(({ edge: [p, q] }) => alongKey(0, p, q) === alongKey(0, from, to)));
  }

  /** Whether an outside stair stands in a cell, or in one next to it, for gates that swing to need all the space there is. */
  private isByStair(cell: string): boolean {
    const near = [cell, ...this.storeys.cells.get(cell)!.sides.map(({ beyond }) => beyond)];
    return this.plan.walkways.some(({ kind, sides }) => kind === 'outsideStair' && sides.some((side) => near.includes(side.cell)));
  }

  private buildWalkways() {
    const { plan, storeys } = this;
    for (const walkway of plan.walkways) {
      const { kind, over, floor, sides } = walkway;
      const middle = storeys.cells.get(sides[0].cell)!.centre;
      buildWalkway(kind === 'gallery' ? this.roomMaker(over!) : this.outsideMaker(middle), this.rails, kind === 'gallery' ? over! : OUTDOORS, storeys, walkway);
      if (kind === 'gallery') continue;
      // No banner hangs behind it, nor right over the heads of those on it.
      const deck = (floor - 1) * FLOOR;
      for (const { edge: [from, to] } of sides) this.onWalls.push({ from, to, low: kind === 'balcony' ? deck - 0.55 : 0, high: deck + 1.2 });
      if (kind !== 'outsideStair') continue;
      // No grass grows through it.
      for (const { side, from, to } of stairDeck(walkway).pieces) {
        const { at } = frameOf(...sides[side].edge, 0);
        for (let along = from; along < to + 0.3; along += 0.35) for (const out of [0.25, 0.6]) this.standing.push([at(along, out, 0)[0], at(along, out, 0)[1]]);
      }
    }
    // In a cloister's arches, over the low wall, a slender column in the middle of each.
    for (const { floor, kind, between: [one], edge: [p, q] } of storeys.grilles) {
      if (kind !== 'open arch') continue;
      const { sill, top } = wayThrough('cloisterArch', Math.hypot(q[0] - p[0], q[1] - p[1]));
      const base = (floor - 1) * FLOOR + sill;
      pier(this.roomMaker((storeys.at(floor, one) as Room).id), 'Carved stone', { at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], from: 0, to: 2 * Math.PI }, base,
        [[0.075, 0], [0.075, 0.05], [0.045, 0.1], [0.045, top - sill - 0.42], [0.09, top - sill - 0.3], [0.09, top - sill - 0.24], [0.03, top - sill + 0.02]]);
    }
  }

  // Bridges.

  /** Under a walk, or a room, with nothing built below it: round arches along its sides, and the underside of its deck. */
  private underBridge(maker: MeshMaker, { cell, sides, centre }: PlanCell, floor: number) {
    const { storeys } = this;
    const base = (floor - 1) * FLOOR;
    maker.level('Carved stone', centre, cell.outline, base + FLOOR - 0.12, true);
    for (const side of sides) {
      // Beside a great arch, the arch's own face ends it.
      if (isBuilt(storeys.at(floor, side.beyond)) || this.undersides.has(`${floor} ${side.beyond}`)) continue;
      const width = side.length - 2 * PIER;
      const hole: Hole | undefined = side.length < 0.9 ? undefined : { width, springing: FLOOR - 0.22 - width / 2, top: FLOOR - 0.22, sill: 0 };
      const over = storeys.at(floor + 1, side.beyond);
      // A landing in the open is a plain slab, and leaves this side to be seen.
      const isShared = isRoom(over) && over.floor === floor + 1 && !this.isLanding(floor + 1, side.beyond!);
      this.spandrel(maker, frameOf(side.from, side.to, base), hole, HALF_WALL);
      if (!isShared) this.spandrel(maker, frameOf(side.to, side.from, base), hole, 0);
      // The foot of the outer half of the wall over it, which stands out past the arch.
      if (isBuilt(storeys.at(floor + 1, cell.id)) && !isBuilt(over) && !isShared) {
        const { at } = frameOf(side.from, side.to, base);
        maker.face('Carved stone', [at(0, 0, FLOOR), at(side.length, 0, FLOOR), at(side.length, -HALF_WALL, FLOOR), at(0, -HALF_WALL, FLOOR)]);
      }
    }
  }

  /** The stone over a bridge's arch, with nothing below where the arch springs. */
  private spandrel(maker: MeshMaker, frame: ReturnType<typeof frameOf>, hole: Hole | undefined, into: number) {
    if (!hole) {
      panel(maker, 'Ashlar wall', frame, 0, frame.length, into, FLOOR - 0.5, FLOOR);
      return;
    }
    const side = (frame.length - hole.width) / 2;
    panel(maker, 'Ashlar wall', frame, 0, side, into, hole.springing - 0.25, FLOOR);
    panel(maker, 'Ashlar wall', frame, frame.length - side, frame.length, into, hole.springing - 0.25, FLOOR);
    halfWall(maker, frame, { material: 'Ashlar wall', mitres: [0, 0], hole: { ...hole, sill: hole.springing }, surround: false, thickness: into, onlyOver: true });
  }

  // Great arches, and what else is carried over open space.

  /** The two ways that rows of cells run, and how many cells along each some cells reach, with places counted in cells from the plan's middle. */
  private rowsOf(cells: readonly string[]): { rows: Rows; as: [number, number]; bs: [number, number] } {
    const step = Math.SQRT2 * H;
    const [as, bs] = [[], []] as [number[], number[]];
    for (const id of cells) {
      const [x, y] = this.storeys.cells.get(id)!.centre;
      as.push((x + y) / (2 * H));
      bs.push((y - x) / (2 * H));
    }
    const span = (all: number[]): [number, number] => [(Math.round(Math.min(...all)) - 0.5) * step, (Math.round(Math.max(...all)) + 0.5) * step];
    return { rows: { origin: [0, 0], a: [Math.SQRT1_2, Math.SQRT1_2], b: [-Math.SQRT1_2, Math.SQRT1_2] }, as: span(as), bs: span(bs) };
  }

  private layUndersides(): Map<string, readonly Facet[]> {
    const { plan, storeys } = this;
    const undersides = new Map<string, readonly Facet[]>();
    for (const arch of plan.arches) {
      if (arch.over === 'hall') continue;
      const { rows, bays, springing, top, widest } = this.shapeOf(arch);
      const facets = bays.flatMap(({ a, b, isEnd }) => vaultFacets(rows, a, b, isEnd, springing, top, widest));
      for (const id of arch.cells) undersides.set(`${arch.floor - 1} ${id}`, facets);
    }
    for (const tower of plan.towers) {
      if (!tower.standsOn) continue;
      const floor = tower.from - 1;
      const { rows, as, bs } = this.rowsOf(tower.stem);
      const base = (floor - 1) * FLOOR;
      const facets = corbelFacets(rows, as, bs, Math.SQRT2 * H, base + 0.35, base + FLOOR - 0.12);
      // Now and then the plan leaves out a corner that nothing could reach.
      for (const id of tower.cells) if (!isBuilt(storeys.at(floor, id)) && isBuilt(storeys.at(tower.from, id))) undersides.set(`${floor} ${id}`, facets);
    }
    for (const { cells, facets } of this.spans) for (const id of cells) undersides.set(`${plan.channel!.lowest - 1} ${id}`, facets);
    for (const room of plan.rooms) {
      if (!isWideHall(plan, room)) continue;
      const { rows, bays, springing, top, widest } = this.shapeOfHall(room);
      const facets = bays.flatMap(({ a, b, isEnd }) => vaultFacets(rows, a, b, isEnd, springing, top, widest));
      for (const id of room.cells) undersides.set(`${room.floor + room.floorsHigh - 1} ${id}`, facets);
    }
    return undersides;
  }

  /** The wide vault over a hall's top storey, if it has one. */
  private vaultOver(room: Room, floor: number, cell: string): readonly Facet[] | undefined {
    return isWideHall(this.plan, room) ? this.undersides.get(`${floor} ${cell}`) : undefined;
  }

  /** Whether the arches of a wide vault come down over a wall, so that nothing can hang on it. */
  private isUnderLowVault(floor: number, cell: string, i: number): boolean {
    const room = this.storeys.at(floor, cell);
    const over = isRoom(room) ? this.vaultOver(room, floor, cell) : undefined;
    if (!over) return false;
    const { from, to, length } = this.storeys.cells.get(cell)!.sides[i];
    const { at } = frameOf(from, to, 0);
    return [0.15, 0.5, 0.85].some((share) => {
      const [x, y] = at(length * share, HALF_WALL + 0.05, 0);
      return heightOver(over, [x, y]) < (floor - 1) * FLOOR + 1.6;
    });
  }

  private isWideHall(cell: string, floor: number): boolean {
    const room = this.storeys.at(floor, cell);
    return isRoom(room) && isWideHall(this.plan, room);
  }

  /** A block's bays: the lines they lie between, both ways. These are the lines that the plan's piers are on. */
  private divide([a0, a1]: readonly [number, number], [b0, b1]: readonly [number, number], countA: number, countB: number) {
    const step = Math.SQRT2 * H;
    const lines = (from: number, to: number, bays: number) => Array.from({ length: bays + 1 }, (_, i) => from + Math.round((i * (to - from)) / step / bays) * step);
    const [linesA, linesB] = [lines(a0, a1, countA), lines(b0, b1, countB)];
    const bays = linesA.slice(1).flatMap((a, i) => linesB.slice(1).map((b, j) => ({
      a: [linesA[i], a] as const, b: [linesB[j], b] as const, isEnd: [i === 0, i === linesA.length - 2, j === 0, j === linesB.length - 2] as const,
    })));
    const widest = Math.max(...bays.map(({ a, b }) => Math.max(a[1] - a[0], b[1] - b[0]))) / 2 - HALF_BAND;
    return { linesA, linesB, bays, widest };
  }

  /** How many bays some length is divided into: by magic, one. */
  private baysIn = ([from, to]: readonly [number, number], isMagic: boolean) => (isMagic ? 1 : Math.ceil((to - from) / (Math.SQRT2 * H) / LONGEST_BAY - 1e-6));

  /** The same for the vault of a wide hall, which its walls carry, and piers where it is wide both ways. */
  private shapeOfHall({ id, cells, floor, floorsHigh }: Room) {
    const { rows, as, bs } = this.rowsOf(cells);
    const isMagic = this.plan.recipe.magic > 0;
    const { linesA, linesB, bays, widest } = this.divide(as, bs, this.baysIn(as, isMagic), this.baysIn(bs, isMagic));
    const top = (floor + floorsHigh - 1) * FLOOR - 0.1;
    const own = new Set(cells);
    const step = Math.SQRT2 * H;
    const at = (a: number, b: number): Point => [rows.a[0] * a + rows.b[0] * b, rows.a[1] * a + rows.b[1] * b];
    const piers = linesA.slice(1, -1).flatMap((a) => linesB.slice(1, -1).flatMap((b): Point[] => (
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].every(([s, t]) => own.has(this.storeys.cellAt(...at(a + (s * step) / 2, b + (t * step) / 2)) ?? '')) ? [at(a, b)] : [])));
    // Over a gallery in its top storey it springs higher, to leave space for heads close to the walls.
    const hasGallery = this.plan.walkways.some((one) => one.kind === 'gallery' && one.over === id && one.floor === floor + floorsHigh - 1);
    return { rows, bays, widest, top, springing: top - Math.min(hasGallery ? 0.8 : 1.25, widest * 1.1), piers };
  }

  /** How a great arch's vaults are divided into bays, where they stand and how high they spring. */
  private shapeOf({ cells, floor, length, bays: count, isMagic }: GreatArch) {
    const { storeys } = this;
    const { rows, as, bs } = this.rowsOf(cells);
    const step = Math.SQRT2 * H;
    // It runs from one built end to the other.
    const isAlongA = Math.round((as[1] - as[0]) / step) === length && [as[0] - step / 2, as[1] + step / 2].every((s) => {
      const t = bs[0] + step / 2;
      return isBuilt(storeys.at(floor - 1, storeys.cellAt(rows.a[0] * s + rows.b[0] * t, rows.a[1] * s + rows.b[1] * t)));
    });
    const { linesA, linesB, bays, widest } = this.divide(as, bs, isAlongA ? count : this.baysIn(as, isMagic), isAlongA ? this.baysIn(bs, isMagic) : count);
    // The lowest storey that is open under all of it.
    let low = floor - 1;
    while (low > 1 && cells.every((id) => !isBuilt(storeys.at(low - 1, id)))) low--;
    const [ground, top] = [(low - 1) * FLOOR, (floor - 1) * FLOOR - 0.24];
    return { rows, bays, widest, linesA, linesB, isAlongA, top, springing: Math.max(ground + 1.2, top - widest * 1.1) };
  }

  private readonly knownCorners = new Map<readonly Facet[], ReturnType<Dresser['cornersOf']>>();

  /**
   * How much further a face over the edge of a vault goes at a corner, for each unit it stands out from the edge, so that
   * it meets the next one. In a corner that goes in it is below 0. The edge runs with the vault on its left; `end` is 1 for the end of a side.
   */
  private cornersOf(facets: readonly Facet[], floor: number): (corner: string, from: Point, to: Point, end: 1 | -1) => number {
    const known = this.knownCorners.get(facets);
    if (known) return known;
    const [starts, ends] = [new Map<string, number>(), new Map<string, number>()];
    for (const { id, sides } of this.storeys.cells.values()) {
      if (this.undersides.get(`${floor} ${id}`) !== facets) continue;
      for (const { from, to, beyond } of sides) {
        // Where a wall stands beside the vault there is no face, and the last one ends at it.
        if (this.undersides.get(`${floor} ${beyond}`) === facets || isBuilt(this.storeys.at(floor, beyond))) continue;
        const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
        starts.set(pointKey(from), angle);
        ends.set(pointKey(to), angle);
      }
    }
    const found = (corner: string, from: Point, to: Point, end: 1 | -1) => {
      const other = (end > 0 ? starts : ends).get(corner);
      if (other === undefined) return 0;
      const own = Math.atan2(to[1] - from[1], to[0] - from[0]);
      const turn = Math.atan2(Math.sin((other - own) * end), Math.cos((other - own) * end));
      return Math.abs(turn) < 2.5 ? Math.tan(turn / 2) : 0;
    };
    this.knownCorners.set(facets, found);
    return found;
  }

  /** A cell's share of a vault or a corbel over it, and the face over its open sides. */
  private buildUnderside({ id, centre, cell, sides }: PlanCell, floor: number, facets: readonly Facet[]) {
    const { storeys } = this;
    const maker = this.outsideMaker(centre);
    undersideOf(maker, facets, centre, cell.outline);
    const corners = this.cornersOf(facets, floor);
    for (const { from, to, beyond } of sides) {
      // Nothing hangs on the walls beside it, from where its arches spring.
      this.onWalls.push({ from, to, low: Math.min(heightOver(facets, from), heightOver(facets, to)), high: floor * FLOOR });
      if (this.undersides.get(`${floor} ${beyond}`) === facets) continue;
      // Under the outer half of the wall over it. A walk or a room that goes on beside it has an underside of its own.
      const over = storeys.at(floor + 1, beyond);
      const out = isBuilt(storeys.at(floor + 1, id)) && over !== 'solid' && !(isRoom(over) && over.floor === floor + 1) ? HALF_WALL : 0;
      // Over a gorge this is under the ground floor.
      for (let on = floor; on >= Math.min(1, floor) && !isBuilt(storeys.at(on, id)); on--) {
        // Under the ground floor, the banks are earth.
        if (isBuilt(storeys.at(on, beyond)) || on < 1 && !storeys.isOverChannel(beyond) && storeys.isInside(beyond)) continue;
        faceOver(maker, facets, from, to, on <= 1 ? -Infinity : (on - 1) * FLOOR, on * FLOOR, out, [corners(pointKey(from), from, to, -1), corners(pointKey(to), from, to, 1)].map((share) => share * out) as [number, number]);
      }
    }
  }

  /** The piers a great arch stands on, and the half piers at its ends. */
  private buildPiersOfArches() {
    for (const arch of this.plan.arches) {
      if (arch.over === 'hall') continue;
      const { rows, linesA, linesB, isAlongA, springing } = this.shapeOf(arch);
      for (const { at, from } of arch.piers) {
        const isAgainstWall = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4)
          .some((turn) => isBuilt(this.storeys.at(from, this.storeys.cellAt(at[0] + Math.cos(turn) * 0.1, at[1] + Math.sin(turn) * 0.1))));
        if (isAgainstWall) this.halfPier(at, arch, springing);
        else this.greatPier(at, (from - 1) * FLOOR, springing, HALF_BAND);
      }
      const [ends, across] = isAlongA ? [linesA, linesB] : [linesB, linesA];
      for (const s of [ends[0], ends.at(-1)!]) {
        for (const t of across) {
          const [a, b] = isAlongA ? [s, t] : [t, s];
          this.halfPier([rows.a[0] * a + rows.b[0] * b, rows.a[1] * a + rows.b[1] * b], arch, springing);
        }
      }
    }
    for (const room of this.plan.rooms) {
      if (!isWideHall(this.plan, room)) continue;
      const { piers, springing } = this.shapeOfHall(room);
      const [foot, top] = [(room.floor - 1) * FLOOR, springing + 0.02];
      for (const at of piers) pier(this.roomMaker(room.id), 'Carved stone', { at, from: 0, to: 2 * Math.PI }, foot, shaft(HALF_BAND - 0.02, 0, top - foot));
    }
  }

  /** A pier against a wall, at an arch's end or beside it, down to whatever is the first to carry it. */
  private halfPier(at: Point, { cells, floor }: GreatArch, springing: number) {
    const { storeys } = this;
    const open = (on: number) => Array.from({ length: 12 }, (_, i) => ((i + 0.5) / 6) * Math.PI)
      .some((turn) => { const beside = storeys.cellAt(at[0] + Math.cos(turn) * PIER, at[1] + Math.sin(turn) * PIER); return beside !== undefined && cells.includes(beside) && !isBuilt(storeys.at(on, beside)); });
    let low = floor - 1;
    while (low > 1 && open(low - 1)) low--;
    // No thicker than the walls' own piers, foot and all, to leave the ways beside it clear.
    this.greatPier(at, (low - 1) * FLOOR, springing, PIER, false);
    // No banner hangs over it.
    for (const id of cells) {
      for (const { from, to } of storeys.cells.get(id)!.sides) {
        const isStart = pointKey(from) === pointKey(at);
        if (!isStart && pointKey(to) !== pointKey(at)) continue;
        const { at: along, length } = frameOf(from, to, 0);
        const [[fx, fy], [tx, ty]] = isStart ? [along(0, 0, 0), along(0.35, 0, 0)] : [along(length - 0.35, 0, 0), along(length, 0, 0)];
        this.onWalls.push({ from: [fx, fy], to: [tx, ty], low: (low - 1) * FLOOR, high: springing });
      }
    }
  }

  /** A great pier, but for the parts of it that would stand inside a room beside it. */
  private greatPier(at: Point, foot: number, top: number, radius: number, hasBase = true) {
    const { storeys } = this;
    if (foot === 0) this.standing.push(at);
    // In a river it goes down to the bed.
    const depth = foot === 0 ? this.footAt(at) : 0;
    const own = shaft(radius, 0, top - foot + 0.02);
    const [below, above] = hasBase ? [radius + 0.05, own] : [radius, [[radius, 0] as [number, number], ...own.slice(3)]];
    const profile = [...(foot === 0 ? [[below, -depth] as const] : []), ...above].map(([r, z]) => [r, z + foot] as const);
    const WEDGES = 12;
    if (depth > FOOTING) pier(this.outsideMaker(at), 'Carved stone', { at, from: 0, to: 2 * Math.PI }, 0, between(profile, -depth, 0));
    for (let floor = Math.floor(foot / FLOOR + 0.01) + 1; (floor - 1) * FLOOR < top; floor++) {
      const part = between(profile, floor > 1 ? (floor - 1) * FLOOR : depth > FOOTING ? 0 : -FOOTING, floor * FLOOR);
      for (let i = 0; i < WEDGES; i++) {
        const [from, to] = [(i / WEDGES) * 2 * Math.PI, ((i + 1) / WEDGES) * 2 * Math.PI];
        const beside = storeys.cellAt(at[0] + Math.cos((from + to) / 2) * radius, at[1] + Math.sin((from + to) / 2) * radius);
        if (!isBuilt(storeys.at(floor, beside))) pier(this.outsideMaker(at), 'Carved stone', { at, from, to }, 0, part);
      }
    }
  }

  // A river or a gorge.

  /** Piers standing in the channel, the vaults of a gorge, and the walls of the banks. */
  private buildInChannel() {
    const { plan, storeys, spans } = this;
    const { channel } = plan;
    if (!channel) return;
    const { water, bed } = depthsOf(channel.kind);
    const done = new Set<string>();
    for (const { cells, facets, piers, springing } of spans) {
      if (channel.lowest === 1) for (const id of cells) this.buildUnderside(storeys.cells.get(id)!, 0, facets);
      for (const at of piers) {
        if (done.has(pointKey(at))) continue;
        done.add(pointKey(at));
        // On a broad foot that stands out of the water.
        const foot = channel.kind === 'river' ? 0.3 - water : 1.4 - bed;
        const profile = [[HALF_BAND + 0.18, -bed - BED_FOOTING], [HALF_BAND + 0.18, foot - 0.12], [HALF_BAND, foot], ...shaft(HALF_BAND, foot, springing + 0.02).slice(3)] as [number, number][];
        pier(this.outsideMaker(at), 'Carved stone', { at, from: 0, to: 2 * Math.PI }, 0, profile);
      }
    }
    for (const id of channel.cells) {
      for (const { from, to, beyond, length } of storeys.cells.get(id)!.sides) {
        if (storeys.isOverChannel(beyond) || !storeys.isInside(beyond)) continue;
        const isWalled = !isBuilt(storeys.at(1, id)) && isBuilt(storeys.at(1, beyond));
        panel(this.outsideMaker(from), 'Ashlar wall', frameOf(from, to, 0), 0, length, isWalled ? HALF_WALL : 0, -BANK_WALL, isWalled ? -FOOTING : 0);
      }
    }
  }

  /** How far down what stands on the ground goes at a place: to the bed, in a channel. */
  private footAt(at: Point): number {
    const { channel } = this.plan;
    return channel && this.storeys.isOverChannel(this.storeys.cellAt(at[0], at[1])) ? depthsOf(channel.kind).bed + BED_FOOTING : FOOTING;
  }

  /** The same for a wall's piers, which over a gorge end where the vault under them begins. */
  private wallFootAt([x, y]: Point): number {
    const { channel } = this.plan;
    if (channel?.lowest !== 1) return FOOTING;
    const over = [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([s, t]) => this.storeys.isOverChannel(this.storeys.cellAt(x + s * 0.1, y + t * 0.1)));
    return over ? 0 : FOOTING;
  }

  /** Piers from under each bridge down to the first thing that can carry them, at the corners of its cells. */
  private buildPiersUnderBridges() {
    const { storeys, plan } = this;
    const cellsAt = new Map<string, string[]>();
    for (const { id, sides } of storeys.cells.values()) {
      // Its sides are divided at its neighbours' corners, which can be on the middle of its own.
      for (const { from: p } of sides) cellsAt.set(pointKey(p), [...(cellsAt.get(pointKey(p)) ?? []), id]);
    }
    const done = new Set<string>();
    for (const room of plan.rooms.filter(({ floor }) => floor > 1)) {
      for (const id of room.cells) {
        if (isBuilt(storeys.at(room.floor - 1, id)) || this.undersides.has(`${room.floor - 1} ${id}`) || this.isLanding(room.floor, id)) continue;
        for (const at of storeys.cells.get(id)!.cell.outline) {
          for (let floor = room.floor - 1; floor >= 1; floor--) {
            const key = `${floor} ${pointKey(at)}`;
            if (done.has(key) || cellsAt.get(pointKey(at))!.some((beside) => isBuilt(storeys.at(floor, beside)))) break;
            done.add(key);
            if (floor === 1) this.standing.push(at);
            pier(this.outsideMaker(at), 'Carved stone', { at, from: 0, to: 2 * Math.PI }, (floor - 1) * FLOOR, plainPier(PIER, floor === 1 ? -this.footAt(at) : 0, FLOOR, true));
          }
        }
      }
    }
  }

  /** Paving on the way to each gate. */
  private pave({ cell, centre }: PlanCell) {
    if (isPaved(this.storeys, cell.id)) this.outsideMaker(centre).level('Flagstone floor', centre, cell.outline, 0.01);
  }

  // Stairs.

  /** Which room a stairwell's balustrades are in. */
  private wellRoom({ isMagic, cells, from }: Stairwell): string {
    return isMagic ? OUTDOORS : (this.storeys.at(from, cells[4]) as Room).id;
  }

  private wellMaker({ isMagic, cells, from }: Stairwell): MeshMaker {
    const middle = this.storeys.cells.get(cells[4])!.centre;
    return isMagic ? this.outsideMaker(middle) : this.roomMaker((this.storeys.at(from, cells[4]) as Room).id);
  }

  /** Whether a cell is a landing of a stairwell in the open, which stands on nothing. */
  private isLanding(floor: number, cell: string): boolean {
    return this.plan.stairwells.some(({ isMagic, landings, from }) => isMagic && landings[floor - from] === cell);
  }

  /** The landings of the open stairwells, but for the lowest, which is on the floor. Where no flight goes on there is a balustrade. */
  private buildLandings() {
    const { storeys, plan } = this;
    for (const well of plan.stairwells) {
      const maker = this.wellMaker(well);
      well.landings.forEach((id, i) => {
        const floor = well.from + i;
        const { centre, sides } = storeys.cells.get(id)!;
        const height = (floor - 1) * FLOOR;
        const flights = plan.stairs.flatMap(({ kind, bottom, top, over }) => (kind !== 'flight' ? []
          : [...(bottom.floor === floor && bottom.cell === id ? [over![0]] : []), ...(top.floor === floor && top.cell === id ? [over!.at(-1)!] : [])]));
        const inner = sides.filter(({ beyond }) => beyond !== undefined && well.cells.includes(beyond));
        const wayTo = (beyond: string) => direction(centre, storeys.cells.get(beyond)!.centre);
        if (i > 0) slab(maker, centre, wayTo(inner[0].beyond!), height);
        // In the open it has a walk's own battlements instead.
        if (i > 0 && !well.isMagic) for (const { beyond } of inner) if (!flights.includes(beyond!)) guardSide((from, to) => guardBay(this.rails, this.wellRoom(well), from, to), centre, wayTo(beyond!), height);
      });
    }
  }

  private buildStair({ kind, room: roomId, bottom, top, over }: FloorPlan['stairs'][number]) {
    const { storeys, plan } = this;
    const base = (bottom.floor - 1) * FLOOR;
    if (kind === 'flight') {
      const [first, corner, last] = over!.map((id) => storeys.cells.get(id)!.centre);
      const well = plan.stairwells.find(({ cells }) => cells.includes(bottom.cell))!;
      openFlight(this.wellMaker(well), (from, to) => guardBay(this.rails, this.wellRoom(well), from, to), [first, corner, last], storeys.cells.get(well.cells[4])!.centre, base, well.isMagic);
      return;
    }
    const maker = this.roomMaker(roomId);
    const cell = storeys.cells.get(bottom.cell)!;
    if (kind === 'spiral') {
      const { edge: [p, q] } = plan.openings.find((opening) => opening.floor === bottom.floor && opening.between.includes(bottom.cell))!;
      const out: Point = [(p[0] + q[0]) / 2 - cell.centre[0], (p[1] + q[1]) / 2 - cell.centre[1]];
      const size = Math.hypot(...out);
      const landing = cell.cell.outline.findIndex((_, i) => facesTowards(cell.cell.outline, i, [out[0] / size, out[1] / size]));
      spiralFlight(maker, cell.cell.outline, cell.centre, landing, base);
      return;
    }
    const middleOf = (floor: number, id: string): { middle: Point; width: number } => {
      const { edge: [p, q] } = plan.openings.find((opening) => opening.floor === floor && opening.between.includes(id) && opening.kind !== 'open')!;
      return { middle: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], width: Math.hypot(q[0] - p[0], q[1] - p[1]) };
    };
    const lower = plan.rooms.find(({ id }) => id === roomId)!.cells.find((id) => id !== top.cell)!;
    const [foot, head] = [middleOf(bottom.floor, lower), middleOf(top.floor, top.cell)];
    straightFlight(maker, foot.middle, head.middle, head.width, base);
  }

  // Light.

  /** Where the sky's light comes into each room: its windows, and its ways out into the open. */
  private daylight(): Map<string, LightSource[]> {
    const sources = new Map<string, LightSource[]>();
    const add = (room: string, side: Side, foot: number, top: number, width: number, open = 0.85) => {
      const { at } = frameOf(side.from, side.to, 0);
      const [middle, inside] = [at(side.length / 2, 0, (foot + top) / 2), at(side.length / 2, 1, (foot + top) / 2)];
      if (!sources.has(room)) sources.set(room, []);
      sources.get(room)!.push({ at: middle, inward: [inside[0] - middle[0], inside[1] - middle[1]], area: width * (top - foot) * open });
    };
    for (const { room, cell, side, foot, top, width } of this.windows) add(room, this.storeys.cells.get(cell)!.sides[side], foot, top, width);
    for (const { floor, between: [one, other] } of this.plan.openings) {
      for (const [inside, outside] of [[one, other], [other, one]]) {
        const [room, open] = [this.storeys.at(floor, inside), this.storeys.at(floor, outside)];
        if (!isIndoors(room) || isBuilt(open)) continue;
        const side = this.storeys.cells.get(inside)!.sides.find(({ beyond, length }) => beyond === outside && length > 0.99)!;
        const { width, top } = wayThrough('doorway', side.length);
        add(room.id, side, (floor - 1) * FLOOR, (floor - 1) * FLOOR + top, width);
      }
    }
    for (const { floor, between: [one, other], edge, way, kind } of this.storeys.grilles) {
      const room = this.storeys.at(floor, one);
      if (!isIndoors(room) || isBuilt(this.storeys.at(floor, other))) continue;
      const side = this.storeys.cells.get(one)!.sides.find(({ from }) => pointKey(from) === pointKey(edge[0]))!;
      const { width, top } = wayThrough(way, side.length);
      add(room.id, side, (floor - 1) * FLOOR, (floor - 1) * FLOOR + top, width, openShare({ kind }));
    }
    for (const { cell } of this.plan.gates) {
      const gateSide = this.storeys.cells.get(cell)!.sides.find((side) => this.storeys.isGate(1, side))!;
      add((this.storeys.at(1, cell) as Room).id, gateSide, 0, 1.7, 1.24);
    }
    return sources;
  }

  /** The ways from room to room indoors, for light to spill through. */
  private waysBetweenRooms(): LightWay[] {
    const barred = this.storeys.grilles.map(({ way, ...grille }) => ({ ...grille, kind: way, open: openShare(grille) }));
    return [...this.plan.openings.map((opening) => ({ ...opening, open: 0.85 })), ...barred].flatMap(({ floor, kind, open, between: [one, other], edge: [p, q] }): LightWay[] => {
      const [a, b] = [this.storeys.at(floor, one), this.storeys.at(floor, other)];
      if (kind === 'open' || !isIndoors(a) || !isIndoors(b)) return [];
      const [size, base] = [Math.hypot(q[0] - p[0], q[1] - p[1]), (floor - 1) * FLOOR];
      const { width, top } = wayThrough(kind, size);
      const middle: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const [cx, cy] = this.storeys.cells.get(one)!.centre;
      const n: Point = [-(q[1] - p[1]) / size, (q[0] - p[0]) / size];
      const isInto = (cx - middle[0]) * n[0] + (cy - middle[1]) * n[1] > 0;
      return [{ at: [...middle, base + top / 2], inward: isInto ? n : [-n[0], -n[1]], area: width * top * open, rooms: [a.id, b.id] }];
    });
  }
}
