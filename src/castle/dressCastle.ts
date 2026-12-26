// A floor plan dressed as solid architecture (docs/CASTLE.md): walls, floors, ceilings, roofs, stairs, battlements and
// windows, as plain meshes. The inside of each room is kept apart from the outside, so that only what can be seen is drawn.
import * as THREE from 'three';
import { facesTowards } from '../architecture/plan';
import type { FloorPlan, Room } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { gardenShapes, type GardenShapes } from '../props/garden';
import { blindKey, chooseBlindWays, clearOfDoors, hangDoors, OUTDOORS, type BlindWay, type Doors } from './doors';
import { timberCeiling, vault } from './ceilings';
import { chanceOf } from './chance';
import { bakeLight, type LightSource, type LightWay } from './daylight';
import { DESIGNS_IN_A_CASTLE, glassFor, MOST_TILES, onSheet, tileKey, VERSIONS, type GlassTile } from './glassTiles';
import { bar, cornerOf, frameOf, halfWall, type HalfWall, lowWall, panel, pier, plainPier, shaft } from './halfWall';
import { COLUMN, FLOOR, HALF_WALL, PIER, TIMBER_CEILING, vaultHeights, wayThrough, type Hole } from './measures';
import { furnish, type Furnishings } from './furnish';
import { layGardens, type Garden, type GardenPiece } from './garden';
import { chooseGrilles, OPEN_BETWEEN_BARS } from './grilles';
import { placeLamps, type Lamp } from './lamps';
import { MeshMaker, type CastleMaterial, type MeshData, type Place } from './meshData';
import { forecourtsOf, narrowsOf, railedWalls, standRailings, type Railings } from './railings';
import { layOutRoofs, PINNACLE, pinnacle, pitchedRoof, raiseTowers, spire, spireShape, type RoofCell } from './roofs';
import { shadeOutside } from './skyShade';
import { entrancesOf, isUnderEntrance, wallCoveredTo } from './entrances';
import { buildEntrance } from './entranceStone';
import { spiralFlight, straightFlight } from './stairs';
import { brokenWall, fallenStone, growIvy, growTuft } from './ruins';
import { isBuilt, isIndoors, isRoom, Storeys, type PlanCell, type Side, type Standing } from './storeys';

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
  /** Where slits and ivy are on the outside walls, so that no banner hangs over them. */
  onWalls: readonly OnWall[];
}

/** A stretch of an outside wall, between two places in plan as seen from the open cell on its left, and two heights. */
export interface OnWall { from: Point; to: Point; low: number; high: number }

/** How far outside walls go into the ground, which is not quite level. */
const FOOTING = 0.6;
const PATCH = 14;
const SLIT: Hole = { width: 0.1, springing: 1.3, top: 1.4, sill: 0.7 };
/** The ledge at the top of an outside wall, and how far it stands out. */
const LEDGE = { proud: 0.05, deep: 0.15 };
/** The shares of towers that have lost their spires, and of wall-tops that are broken. */
const BROKEN_TOWERS = 0.13;
const BROKEN_WALLS = 0.07;
/** The cells of paving before the gate. */
const PAVED_BEFORE_GATE = 4;

const pointKey = ([x, y]: Point) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;

/** Whether a cell in the open has paving on the ground: round the rim of a court, and on the way to each gate. The rest is grass. */
export function isPaved(storeys: Storeys, id: string): boolean {
  const [court, { centre, sides }] = [storeys.at(1, id), storeys.cells.get(id)!];
  if (isRoom(court)) return sides.some(({ beyond }) => storeys.at(1, beyond) !== court);
  return storeys.plan.gates.some(({ edge: [p, q], inward }, i) => {
    // Before a porch the ground is lower, and it has paving of its own.
    if (entrancesOf(storeys.plan)[i].kind === 'porch') return false;
    const [dx, dy] = [centre[0] - (p[0] + q[0]) / 2, centre[1] - (p[1] + q[1]) / 2];
    const out = -(dx * inward[0] + dy * inward[1]);
    return out > 0 && out < PAVED_BEFORE_GATE * 1.707 && Math.abs(dx * inward[1] - dy * inward[0]) < 0.5;
  });
}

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
    const isUpright = kind === 'Tapestry' || kind === 'Bookshelf' || kind === 'Banner' || kind === 'Landscape painting' || kind === 'Portrait painting' || room === OUTDOORS || door !== undefined;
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

/** The ways walls leave each corner of a floor, in degrees. */
type WallsAt = Map<string, Set<number>>;

class Dresser {
  private readonly storeys: Storeys;
  private readonly chance: (name: string) => number;
  private readonly roofs: Map<string, RoofCell>;
  private readonly rooms = new Map<string, MeshMaker>();
  private readonly patches = new Map<string, MeshMaker>();
  private readonly blind: ReadonlyMap<string, BlindWay>;
  private readonly windows: CastleWindow[] = [];
  private readonly onWalls: OnWall[] = [];
  /** The part of each window in one storey, by `floor cell side`, for the wall's two halves. */
  private readonly windowHoles = new Map<string, { hole: Hole; window: CastleWindow }>();
  private readonly glass = new Map<string, { index: number; tile: GlassTile }>();

  constructor(private readonly plan: FloorPlan) {
    this.chance = chanceOf(plan.seed);
    // The top room is as high as two floors: nothing stands over it, and it is where the crown is.
    const raised = new Map(plan.rooms.filter(({ kind }) => kind === 'topRoom').map(({ id }) => [id, 1]));
    const towers = raiseTowers(new Storeys(plan, raised), plan, this.chance);
    const bare = new Storeys(plan, raised, towers);
    this.blind = chooseBlindWays({ storeys: bare, chance: this.chance });
    const railed = railedWalls(bare, this.chance, (floor, cell, side) => this.isBlind(bare, floor, cell, side));
    // A court with railings needs no portcullis besides.
    const railedCourts = new Set(railed.map(({ between }) => bare.at(1, between[1])));
    const isTaken = (floor: number, cell: string, side: number) => this.isBlind(bare, floor, cell, side) || railedCourts.has(bare.at(floor, bare.cells.get(cell)!.sides[side].beyond));
    this.storeys = new Storeys(plan, raised, towers, [...railed, ...chooseGrilles(bare, this.chance, isTaken)]);
    this.roofs = layOutRoofs(this.storeys, (cell) => cell !== plan.crown.cell && this.chance(`broken tower ${cell}`) < BROKEN_TOWERS);
  }

  dress(): DressedCastle {
    const { storeys, plan } = this;
    this.chooseWindows();
    for (let floor = 1; floor <= storeys.highest + 1; floor++) {
      const walls = this.wallsAt(floor);
      for (const cell of storeys.cells.values()) {
        if (storeys.at(floor, cell.id) !== 'solid') this.dressCell(floor, cell, walls);
      }
    }
    for (const stair of plan.stairs) this.buildStair(stair);
    this.buildPiersUnderBridges();
    for (const entrance of entrancesOf(plan)) buildEntrance(this.outsideMaker(entrance.at), entrance);
    const rooms = new Map([...this.rooms].map(([id, maker]) => [id, maker.finish()] as const));
    const roomNumbers = new Map([...rooms.keys()].map((id, i) => [id, i + 1] as const));
    const about = {
      storeys, chance: this.chance, hasVault: (room: Room) => this.hasVault(room),
      hasWindow: (floor: number, cell: string, side: number) => this.windowHoles.has(`${floor} ${cell} ${side}`) || this.blind.has(blindKey(floor, cell, side)),
    };
    const lamps = placeLamps(about);
    const doors = hangDoors({ storeys, chance: this.chance, hasVault: about.hasVault, hasWindow: about.hasWindow, lamps, blind: this.blind, narrows: narrowsOf(storeys, this.chance) });
    const railings = standRailings(storeys, forecourtsOf(storeys, this.chance), doors.crossed);
    // Nothing is to hang where the tall gates across a court stand open, against its walls to either side.
    for (const { cell, side } of doors.crossed) {
      for (const id of [cell, side.beyond!]) {
        const { sides } = storeys.cells.get(id)!;
        const i = sides.findIndex(({ beyond }) => beyond === (id === cell ? side.beyond : cell));
        for (const { from, to } of [sides[(i + 1) % sides.length], sides[(i + sides.length - 1) % sides.length]]) this.onWalls.push({ from, to, low: 0, high: 1.9 });
      }
    }
    const furnishings = clearOfDoors(furnish({ ...about, lamps }), doors);
    const [{ lit, light: furnishingLight }, { lit: litDoors, open: openDoors, light: doorLight }, { open: openRailings, light: railingLight }] = [litPieces(furnishings), litPieces(doors), litPieces(railings)];
    const garden = layGardens({ storeys, chance: this.chance, isPaved: (cell) => isPaved(storeys, cell), doors, railings });
    this.buildGarden(garden.pieces);
    const outside = [...this.patches.values()].map((maker) => maker.finish());
    shadeOutside([...outside, openDoors, openRailings], storeys);
    bakeLight(new Map([...rooms, ...lit, ...litDoors].map(([id]) => [id, [rooms, lit, litDoors].flatMap((all) => all.get(id) ?? [])])), (room) => roomNumbers.get(room)!, this.daylight(), this.waysBetweenRooms(), lamps);
    return {
      plan, storeys, rooms, roomNumbers, garden, lamps, furnishings, furnishingLight: furnishingLight(), doors, doorLight: doorLight(), railings, railingLight: railingLight(), roofs: this.roofs, windows: this.windows, onWalls: this.onWalls,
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
    for (const { model, at, facing, fall = 0 } of pieces) {
      const key = JSON.stringify(model);
      if (!known.has(key)) known.set(key, gardenShapes(model));
      const matrix = new THREE.Matrix4().makeRotationAxis(up, facing + Math.PI / 2).setPosition(at[0], -fall, -at[1]);
      for (const [material, geometry] of known.get(key)!) {
        const isStone = material === 'Carved stone' || material === 'Flagstone floor';
        (isStone ? this.outsideMaker(at) : others).shape(material, geometry, matrix, material === 'Water');
      }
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
      if (room.openToSky) continue;
      const share = room.kind === 'topRoom' ? 1 : room.kind === 'corridor' ? 0.55 : room.kind === 'stairTower' || room.kind === 'straightStair' ? 0.35 : 0.9;
      const isStair = room.kind === 'stairTower' || room.kind === 'straightStair';
      for (const id of room.cells) {
        const top = storeys.topFloorOf(room, id);
        storeys.cells.get(id)!.sides.forEach((side, i) => {
          if (side.length < 0.99 || this.isBlind(storeys, room.floor, id, i) || this.chance(`window ${room.id} ${id} ${i}`) > share) return;
          const covered = (floor: number) => (this.hasWay(floor, id, side) ? Infinity : this.coveredTo(floor, side, id));
          const wide = side.length > 1.5 && !isStair;
          const width = isStair ? 0.26 : wide ? 0.84 : 0.5;
          const add = (floor: number, count: number, foot: number, point: number) => {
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
            if (!isStair && floor < top && covered(floor + 1) === 0) {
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
    const { storeys } = this;
    const { id, sides, centre } = cell;
    const here = storeys.at(floor, id);
    const indoors = isIndoors(here);
    const roof = this.roofs.get(`${floor} ${id}`);
    const base = (floor - 1) * FLOOR;
    const maker = indoors ? this.roomMaker(here.id) : this.outsideMaker(centre);
    const stands: Standing[] = sides.map((side, i) => (roof
      ? (roof.edges[i] ? { kind: 'battlements' } : storeys.standing(floor, id, side))
      : storeys.standing(floor, id, side)));
    if (!here && !roof && stands.every(({ kind }) => kind === 'clear') && storeys.at(floor + 1, id) === undefined) {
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
        if (roof?.kind === 'broken') {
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
      const foot = !indoors && floor === 1 && !hole ? -FOOTING : 0;
      halfWall(maker, frame, { material: 'Ashlar wall', mitres, hole, foot, bands: indoors ? undefined : this.lightBands(floor, id, side), glass: window && !stand.opening ? this.glassIn(window.window, side.length, base, indoors) : undefined, surround: stand.opening === null || !['arcade', 'narrowArcade', 'railing', 'railingOnBase'].includes(stand.opening) });
      if (indoors && stand.opening && hole && floor > here.floor) {
        // The way's own floor, over the wall below it, running a little under the floors on both sides. Up in a hall there is no floor below a grille on this side, and it stops at the wall.
        const [near, far] = [(side.length - hole.width) / 2, (side.length + hole.width) / 2];
        const [out, into, sunk] = [-0.02, HALF_WALL + (stand.opening === 'grille' ? 0 : 0.02), -0.002];
        maker.face('Carved stone', [frame.at(near, out, sunk), frame.at(far, out, sunk), frame.at(far, into, sunk), frame.at(near, into, sunk)]);
      }
      if (!indoors && foot === 0 && floor === 1) panel(maker, 'Ashlar wall', frame, 0, side.length, HALF_WALL, -FOOTING, 0);
      if (!indoors) {
        // No banner hangs behind what stands before a gate.
        const hidden = storeys.isInside(id) ? 0 : wallCoveredTo(this.plan, side.from, side.to, true);
        if (hidden > base) this.takeWall(frame, side.length, base, hidden);
        this.ledge(maker, frame, floor, side, mitres);
        this.plantsOnWall(maker, frame, floor, cell, i, hole !== undefined, stand.opening !== null);
      }
      // A ledge at the foot of a hall's upper storey, broken by its tall windows.
      if (indoors && floor === here.floor && floor < top && here.kind !== 'stairTower' && here.kind !== 'straightStair' && !window?.hole.opensAbove && !stand.opening) {
        bar(maker, 'Carved stone', frame, [mitres[0] * HALF_WALL, side.length - mitres[1] * HALF_WALL], [HALF_WALL, HALF_WALL + 0.06], [FLOOR - 0.1, FLOOR], { under: true });
      }
    });

    this.piers(maker, cell, floor, stands, walls, { indoors, isVaulted, isTopStorey: floor === top, floorsHigh: isRoom(here) ? floor - here.floor + 1 : 1, isStair: isRoom(here) && (here.kind === 'stairTower' || here.kind === 'straightStair') });

    if (isRoom(here)) this.floorAndCeiling(maker, cell, floor, here, isVaulted, floor === top);
    if (roof) this.buildRoof(maker, cell, roof);
    const above = storeys.at(floor + 1, id);
    if (isRoom(above) && above.floor === floor + 1 && !isBuilt(here)) this.underBridge(maker, cell, floor);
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
    if (length < 0.99 || !this.storeys.isInside(id) && wallCoveredTo(this.plan, from, to) > (floor - 1) * FLOOR) return;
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
    if (floor > 1 || isRoom(this.storeys.at(1, id)) && this.storeys.isInside(id) && roll('court') > 0.35) return;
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
      const isStraight = ways.length === 2 && Math.abs(Math.abs(ways[0] - ways[1]) - 180) < 2;
      const bothWalled = last === 'wall' && next === 'wall';
      const coversEnds = ways.length > 0 && !isStraight && (bothWalled ? angle > Math.PI + 0.1 : true);
      if (indoors) {
        if (isVaulted && !isStair && (isTrueCorner(at) || !bothWalled)) {
          pier(maker, 'Carved stone', corner, base, this.shaftProfile(ways.length === 0 ? COLUMN : PIER, isTopStorey, floorsHigh));
        } else if (coversEnds) pier(maker, 'Carved stone', corner, base, plainPier(PIER, 0, FLOOR));
        return;
      }
      if (coversEnds) {
        const isTop = !(this.wallsGoOn(floor + 1, at));
        pier(maker, 'Carved stone', corner, base, plainPier(PIER, floor === 1 ? -FOOTING : 0, FLOOR, isTop));
      } else if (last !== 'wall' && next !== 'wall' && (last !== 'clear' || next !== 'clear') && (last === 'clear' || next === 'clear' || angle > Math.PI + 0.1)) {
        // Where low walls end or turn: a post.
        pier(maker, 'Carved stone', corner, base, plainPier(0.15, 0, 0.7, true));
      }
    });
  }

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
    if (isVaulted) {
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

  // Bridges.

  /** Under a walk, or a room, with nothing built below it: round arches along its sides, and the underside of its deck. */
  private underBridge(maker: MeshMaker, { cell, sides, centre }: PlanCell, floor: number) {
    const { storeys } = this;
    const base = (floor - 1) * FLOOR;
    maker.level('Carved stone', centre, cell.outline, base + FLOOR - 0.12, true);
    for (const side of sides) {
      if (isBuilt(storeys.at(floor, side.beyond))) continue;
      const width = side.length - 2 * PIER;
      const hole: Hole | undefined = side.length < 0.9 ? undefined : { width, springing: FLOOR - 0.22 - width / 2, top: FLOOR - 0.22, sill: 0 };
      const over = storeys.at(floor + 1, side.beyond);
      const isShared = isRoom(over) && over.floor === floor + 1;
      this.spandrel(maker, frameOf(side.from, side.to, base), hole, HALF_WALL);
      if (!isShared) this.spandrel(maker, frameOf(side.to, side.from, base), hole, 0);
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
        if (isBuilt(storeys.at(room.floor - 1, id))) continue;
        for (const at of storeys.cells.get(id)!.cell.outline) {
          for (let floor = room.floor - 1; floor >= 1; floor--) {
            const key = `${floor} ${pointKey(at)}`;
            if (done.has(key) || cellsAt.get(pointKey(at))!.some((beside) => isBuilt(storeys.at(floor, beside)))) break;
            done.add(key);
            pier(this.outsideMaker(at), 'Carved stone', { at, from: 0, to: 2 * Math.PI }, (floor - 1) * FLOOR, plainPier(PIER, floor === 1 ? -FOOTING : 0, FLOOR, true));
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

  private buildStair({ kind, room: roomId, bottom, top }: FloorPlan['stairs'][number]) {
    const { storeys, plan } = this;
    const maker = this.roomMaker(roomId);
    const base = (bottom.floor - 1) * FLOOR;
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
    for (const { floor, between: [one, other], edge, way } of this.storeys.grilles) {
      const room = this.storeys.at(floor, one);
      if (!isIndoors(room) || isBuilt(this.storeys.at(floor, other))) continue;
      const side = this.storeys.cells.get(one)!.sides.find(({ from }) => pointKey(from) === pointKey(edge[0]))!;
      const { width, top } = wayThrough(way, side.length);
      add(room.id, side, (floor - 1) * FLOOR, (floor - 1) * FLOOR + top, width, OPEN_BETWEEN_BARS);
    }
    for (const { cell } of this.plan.gates) {
      const gateSide = this.storeys.cells.get(cell)!.sides.find((side) => this.storeys.isGate(1, side))!;
      add((this.storeys.at(1, cell) as Room).id, gateSide, 0, 1.7, 1.24);
    }
    return sources;
  }

  /** The ways from room to room indoors, for light to spill through. */
  private waysBetweenRooms(): LightWay[] {
    const barred = this.storeys.grilles.map(({ way: kind, ...grille }) => ({ ...grille, kind, open: OPEN_BETWEEN_BARS }));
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
