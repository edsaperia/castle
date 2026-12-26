// A floor plan dressed as solid architecture (docs/CASTLE.md): walls, floors, ceilings, roofs, stairs, battlements and
// windows, as plain meshes. The inside of each room is kept apart from the outside, so that only what can be seen is drawn.
import { facesTowards } from '../architecture/plan';
import type { FloorPlan, Room } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { timberCeiling, vault } from './ceilings';
import { chanceOf } from './chance';
import { bakeLight, type LightSource, type LightWay } from './daylight';
import { DESIGNS_IN_A_CASTLE, glassFor, MOST_TILES, onSheet, tileKey, VERSIONS, type GlassTile } from './glassTiles';
import { bar, cornerOf, frameOf, halfWall, type HalfWall, lowWall, panel, pier, plainPier, shaft } from './halfWall';
import { COLUMN, FLOOR, HALF_WALL, PIER, TIMBER_CEILING, vaultHeights, wayThrough, type Hole } from './measures';
import { furnish, type Furnishings } from './furnish';
import { placeLamps, type Lamp } from './lamps';
import { MeshMaker, type CastleMaterial, type MeshData, type Place } from './meshData';
import { layOutRoofs, pinnacle, pitchedRoof, raiseTowers, spire, type RoofCell } from './roofs';
import { spiralFlight, straightFlight } from './stairs';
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
  /** Each room's number in its corners' light, from 1. */
  roomNumbers: ReadonlyMap<string, number>;
  /** The crown's middle, on its floor, in plan coordinates. */
  crown: Place;
  roofs: ReadonlyMap<string, RoofCell>;
}

/** How far outside walls go into the ground, which is not quite level. */
const FOOTING = 0.6;
const PATCH = 14;
/** The ledge at the top of an outside wall, and how far it stands out. */
const LEDGE = { proud: 0.05, deep: 0.15 };
/** The cells of paving before the gate. */
const PAVED_BEFORE_GATE = 4;

const pointKey = ([x, y]: Point) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;

export function dressCastle(plan: FloorPlan): DressedCastle {
  return new Dresser(plan).dress();
}

/**
 * A corner in the middle of each piece's front, or over it if it lies on the floor, for each piece to be lit as one. The
 * light is read back, in the order of the pieces, once they have been lit.
 */
function litPieces({ models, pieces }: Furnishings): { lit: Map<string, MeshData[]>; light(): Uint8Array } {
  const corners = pieces.map(({ at: [x, y, z], facing, model }): MeshData => {
    const { kind, length } = models[model];
    const isUpright = kind === 'Tapestry' || kind === 'Bookshelf' || kind === 'Banner' || kind === 'Landscape painting' || kind === 'Portrait painting';
    const [nx, ny] = [Math.cos(facing), Math.sin(facing)];
    return {
      material: 'Rough timber', index: new Uint32Array(0), uvs: new Float32Array(2), light: new Uint8Array(4),
      positions: Float32Array.of(x + (isUpright ? nx * 0.1 : 0), z + (isUpright ? length / 2 : 0.1), -(y + (isUpright ? ny * 0.1 : 0))),
      normals: isUpright ? Int8Array.of(Math.round(nx * 127), 0, Math.round(-ny * 127), 0) : Int8Array.of(0, 127, 0, 0),
    };
  });
  const lit = new Map<string, MeshData[]>();
  pieces.forEach(({ room }, i) => lit.set(room, [...(lit.get(room) ?? []), corners[i]]));
  return { lit, light: () => Uint8Array.from(corners.flatMap(({ light }) => [...light])) };
}

/** The ways walls leave each corner of a floor, in degrees. */
type WallsAt = Map<string, Set<number>>;

class Dresser {
  private readonly storeys: Storeys;
  private readonly chance: (name: string) => number;
  private readonly roofs: Map<string, RoofCell>;
  private readonly rooms = new Map<string, MeshMaker>();
  private readonly patches = new Map<string, MeshMaker>();
  private readonly windows: CastleWindow[] = [];
  /** The part of each window in one storey, by `floor cell side`, for the wall's two halves. */
  private readonly windowHoles = new Map<string, { hole: Hole; window: CastleWindow }>();
  private readonly glass = new Map<string, { index: number; tile: GlassTile }>();

  constructor(private readonly plan: FloorPlan) {
    this.chance = chanceOf(plan.seed);
    // The top room is as high as two floors: nothing stands over it, and it is where the crown is.
    const raised = new Map(plan.rooms.filter(({ kind }) => kind === 'topRoom').map(({ id }) => [id, 1]));
    this.storeys = new Storeys(plan, raised, raiseTowers(new Storeys(plan, raised), plan, this.chance));
    this.roofs = layOutRoofs(this.storeys);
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
    const rooms = new Map([...this.rooms].map(([id, maker]) => [id, maker.finish()] as const));
    const roomNumbers = new Map([...rooms.keys()].map((id, i) => [id, i + 1] as const));
    const about = {
      storeys, chance: this.chance, hasVault: (room: Room) => this.hasVault(room),
      hasWindow: (floor: number, cell: string, side: number) => this.windowHoles.has(`${floor} ${cell} ${side}`),
    };
    const lamps = placeLamps(about);
    const furnishings = furnish({ ...about, lamps });
    const { lit, light: furnishingLight } = litPieces(furnishings);
    bakeLight(new Map([...rooms, ...lit].map(([id]) => [id, [...(rooms.get(id) ?? []), ...(lit.get(id) ?? [])]])), (room) => roomNumbers.get(room)!, this.daylight(), this.waysBetweenRooms(), lamps);
    return {
      plan, storeys, rooms, roomNumbers, lamps, furnishings, furnishingLight: furnishingLight(), roofs: this.roofs, windows: this.windows,
      glass: [...this.glass.values()].map(({ tile }) => tile),
      outside: [...this.patches.values()].map((maker) => maker.finish()),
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
  private coveredTo(floor: number, { beyond }: Side, from: string): number {
    if (beyond === undefined || isBuilt(this.storeys.at(floor, beyond))) return Infinity;
    const roof = this.roofs.get(`${floor} ${beyond}`);
    if (!roof) return 0;
    if (roof.kind === 'spire') return Infinity;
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
          if (side.length < 0.99 || this.chance(`window ${room.id} ${id} ${i}`) > share) return;
          const covered = (floor: number) => (storeys.opening(floor, id, side.beyond) || storeys.isGate(floor, side) ? Infinity : this.coveredTo(floor, side, id));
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
        lowWall(maker, frame, stand.kind);
        return;
      }
      const window = indoors ? this.windowHoles.get(`${floor} ${id} ${i}`) : this.windowFromOutside(floor, id, side);
      const hole = stand.opening ? wayThrough(stand.opening, side.length) : window?.hole;
      const mitre = (k: number, isWalled: boolean) => {
        if (!isWalled) return 0;
        const { from, to } = cornerOf(sides[(k + n - 1) % n].from, sides[k % n].from, sides[k % n].to);
        return 1 / Math.tan((to - from) / 2);
      };
      const mitres = [mitre(i, stands[(i + n - 1) % n].kind === 'wall'), mitre(i + 1, stands[(i + 1) % n].kind === 'wall')] as const;
      const foot = !indoors && floor === 1 && !hole ? -FOOTING : 0;
      halfWall(maker, frame, { material: 'Ashlar wall', mitres, hole, foot, glass: window && !stand.opening ? this.glassIn(window.window, side.length, base, indoors) : undefined, surround: stand.opening !== 'arcade' && stand.opening !== 'narrowArcade' });
      if (indoors && stand.opening && hole && floor > here.floor) {
        // The way's own floor, over the wall below it, running a little under the floors on both sides.
        const [near, far] = [(side.length - hole.width) / 2, (side.length + hole.width) / 2];
        const [out, into, sunk] = [-0.02, HALF_WALL + 0.02, -0.002];
        maker.face('Carved stone', [frame.at(near, out, sunk), frame.at(far, out, sunk), frame.at(far, into, sunk), frame.at(near, into, sunk)]);
      }
      if (!indoors && foot === 0 && floor === 1) panel(maker, 'Ashlar wall', frame, 0, side.length, HALF_WALL, -FOOTING, 0);
      if (!indoors) this.ledge(maker, frame, floor, side, mitres);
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

  private windowFromOutside(floor: number, id: string, { from, beyond }: Side): { hole: Hole; window: CastleWindow } | undefined {
    if (beyond === undefined) return undefined;
    const sides = this.storeys.cells.get(beyond)!.sides;
    const i = sides.findIndex((side) => side.beyond === id && pointKey(side.to) === pointKey(from));
    return this.windowHoles.get(`${floor} ${beyond} ${i}`);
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
        // Grass in the middle of a wide court, and paving round it.
        const isRim = sides.some(({ beyond }) => this.storeys.at(floor, beyond) !== room);
        if (isRim) maker.level('Flagstone floor', centre, cell.outline, base + 0.01);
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
    const isMiddle = cell.id === this.plan.crown.cell;
    spire(maker, cell.outline, centre, base, isMiddle ? 4.6 : 2.6 + 1.4 * this.chance(`spire ${cell.id}`), isMiddle ? 0.12 : 0.34);
    if (this.chance(`pinnacles ${cell.id}`) < 0.5 && !isMiddle) {
      cell.outline.forEach((at) => pinnacle(maker, at, base, 0.13));
    }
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
    const isPaved = this.plan.gates.some(({ edge: [p, q], inward }) => {
      const [dx, dy] = [centre[0] - (p[0] + q[0]) / 2, centre[1] - (p[1] + q[1]) / 2];
      const out = -(dx * inward[0] + dy * inward[1]);
      return out > 0 && out < PAVED_BEFORE_GATE * 1.707 && Math.abs(dx * inward[1] - dy * inward[0]) < 0.5;
    });
    if (isPaved) this.outsideMaker(centre).level('Flagstone floor', centre, cell.outline, 0.01);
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
    const add = (room: string, side: Side, foot: number, top: number, width: number) => {
      const { at } = frameOf(side.from, side.to, 0);
      const [middle, inside] = [at(side.length / 2, 0, (foot + top) / 2), at(side.length / 2, 1, (foot + top) / 2)];
      if (!sources.has(room)) sources.set(room, []);
      sources.get(room)!.push({ at: middle, inward: [inside[0] - middle[0], inside[1] - middle[1]], area: width * (top - foot) * 0.85 });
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
    for (const { cell } of this.plan.gates) {
      const gateSide = this.storeys.cells.get(cell)!.sides.find((side) => this.storeys.isGate(1, side))!;
      add((this.storeys.at(1, cell) as Room).id, gateSide, 0, 1.7, 1.24);
    }
    return sources;
  }

  /** The ways from room to room indoors, for light to spill through. */
  private waysBetweenRooms(): LightWay[] {
    return this.plan.openings.flatMap(({ floor, kind, between: [one, other], edge: [p, q] }): LightWay[] => {
      const [a, b] = [this.storeys.at(floor, one), this.storeys.at(floor, other)];
      if (kind === 'open' || !isIndoors(a) || !isIndoors(b)) return [];
      const [size, base] = [Math.hypot(q[0] - p[0], q[1] - p[1]), (floor - 1) * FLOOR];
      const { width, top } = wayThrough(kind, size);
      const middle: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const [cx, cy] = this.storeys.cells.get(one)!.centre;
      const n: Point = [-(q[1] - p[1]) / size, (q[0] - p[0]) / size];
      const isInto = (cx - middle[0]) * n[0] + (cy - middle[1]) * n[1] > 0;
      return [{ at: [...middle, base + top / 2], inward: isInto ? n : [-n[0], -n[1]], area: width * top * 0.85, rooms: [a.id, b.id] }];
    });
  }
}
