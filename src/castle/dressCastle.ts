// A floor plan dressed as solid architecture (docs/CASTLE.md): walls, floors, ceilings, roofs, stairs, battlements and
// windows, as plain meshes. The inside of each room is kept apart from the outside, so that only what can be seen is drawn.
import { NICHE_BACK } from '../nicheFitting';
import { hearthWall, type FloorPlan, type Room, type RoomPurpose } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { blindKey, chooseBlindWays, type BlindWay } from './doors';
import { openEdges, ribFeetAt, timberCeiling, vault, vaultCorners } from './ceilings';
import { headUnder, overAbacus, type DrawnHead, type Head } from './heads';
import { abacusReach, compoundPier, FREE_PILLAR, hasCompoundPillars, shaftsIn, shaftStyleOf, WALL_PILLAR, WIDE_SHAFTS, type PillarShaft } from './compoundPier';
import { hallPillars, wideHead } from './vaultRibs';
import { cutOut } from './cutOut';
import { isByMill, isMillRoom } from './machines/millPlace';
import { squaresToClear, walkToo } from './askedRooms';
import { crawlsOf } from './crawled';
import { wallKey } from './insideWalls';
import { hasSpit, isBySpit } from './machines/spitPlace';
import { machinesStandOn } from './machines/wheelPlace';
import { chapelRooms } from './chapel';
import { chooseClimbWindow, isUnderIt, roundStops, type ClimbWindow } from './climbWindow';
import { chanceOf } from './chance';
import { isAtLiftHead } from './machines/liftPlace';
import { chooseClockFace, isBehindFace, type ClockFace } from './clockFace';
import { cloisterArches } from './cloisters';
import { chooseLedges, type CastleLedge } from './ledges';
import { addRopeway, chooseRopeway, wallsBy, type Ropeway } from './ropeway';
import { chooseDrawnBridges, isTimber, type DrawnBridge } from './drawnBridges';
import { bakeLight, type LightSource, type LightWay } from './daylight';
import type { Building, Made } from './feature';
import { FEATURES, lightsOf, madeBy, propsOf } from './features';
import { CHAPEL_GLASS, DESIGNS_IN_A_CASTLE, GLASS_TIER, glassFor, MOST_TILES, onSheet, tileKey, VERSIONS, type GlassTile } from './glassTiles';
import { bar, CAPITAL_FLARE, cornerOf, type Corner, frameOf, halfWall, type HalfWall, lowWall, panel, pier, plainPier, shaft } from './halfWall';
import { wellsOf, type WellShape } from './lightWells';
import { litProps } from './litProps';
import { COLUMN, FLOOR, FOOTING, HALF_WALL, INNER_LEDGE, LEDGE, OVER_ROOM, PIER, TIMBER_CEILING, vaultHeights, wayThrough, type Hole } from './measures';
import { dungeonGrilles } from './dungeon';
import { chooseGrilles, openShare } from './grilles';
import { MeshMaker, placed, type MeshData } from './meshData';
import { isPaved } from './paving';
import { railedWalls } from './railings';
import { layOutRoofs, PINNACLE, pinnacle, pitchedRoof, raiseTowers, spire, spireShape, type RoofCell } from './roofs';
import { plantOf } from '../materials/housePlants';
import { shadeOutside } from './skyShade';
import { CELL_REACH, entrancesOf, groundFall, isUnderEntrance, moatDepth, moatOf, outerStone, wallCoveredTo } from './entrances';
import { heightOver, undersideOf, type Facet } from './greatVaults';
import { brokenWall, fallenStone, growTuft, hangIvy } from './ruins';
import { alongWalkways, hasBalustrade } from './walkways';
import { isLanding, withOpenWells } from './wells';
import { isBuilt, isIndoors, isRoom, pointKey, Storeys, type PlanCell, type Side, type Standing } from './storeys';
import { landingOf, stepBefore } from './stairs';
import { spiralSteps } from '../architecture/stairs';
import { ASLEEP } from './sleepers';
import { hasPier, wallsAt, type WallsAt } from './wallEnds';
import { buildUnderside } from './undersides';
import { isWideHall, shapeOfHall } from './vaultBays';
import { chooseWorkRooms, type WorkRooms } from './workRooms';
import { floorOf, type FloorMaterial } from './floorOf';
import { laySlabs } from './slabs';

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
  /** Its casements stand open: one of a heist's crew climbs in by it, or Fox goes out by it, or in, along a ledge. */
  isOpen?: 'climb' | 'ledge';
  /** Its curtains are drawn, for somebody is asleep in the room (sleepers.ts). */
  isCurtained?: true;
  /** It has no glass, and the land is seen through it: a spiral stair's (#213). */
  isClear?: true;
}

/** An opening from a spiral stair into the room beside it: its side of the stair's cell, the floor, and how wide and high it is, over the ground; and the same side as the room beyond has it. Too narrow for anybody (#213). */
export interface Peep { room: string; cell: string; side: number; floor: number; width: number; foot: number; top: number; beyond: { room: string; cell: string; side: number } }

/** A niche in a spiral stair's wall, as deep as its half of the wall: its side, the floor, and how wide and high it is, over the ground (#213). */
export interface Niche { room: string; /** Which turn of its stair it is on: its room and the floor the turn starts from. */ turn: string; cell: string; side: number; floor: number; width: number; foot: number; top: number }

/** What the castle's own walls and roofs tell of themselves, once they stand. */
export interface Shell {
  readonly windows: readonly CastleWindow[];
  /** The openings from a spiral stair down into the room beside it (#213), through a wall that both have. */
  readonly peeps: readonly Peep[];
  /** The niches in a spiral stair's walls (#213), where there is neither a window nor a room beside it. */
  readonly niches: readonly Niche[];
  readonly roofs: ReadonlyMap<string, RoofCell>;
  /** How high the vaults of the widest halls are over the middle of each cell, by `room cell`. */
  readonly wideCeilings: ReadonlyMap<string, number>;
  /** The kitchen, the stable and the store rooms. */
  readonly workRooms: WorkRooms;
  /** Where piers stand on the ground in the open. */
  readonly standing: readonly Point[];
  /** Where slits and ivy are on the outside walls, and whatever else keeps a banner off. */
  readonly onWalls: readonly OnWall[];
  /** The window that a heist's climber comes in by, and the wall under it, if the castle has one that will do. */
  readonly climbTo?: ClimbWindow;
  /** The ledges outside that a heist's way goes by, each from one open window to another. */
  readonly ledges: readonly CastleLedge[];
  /** Where Bat's rope is to go, from one open window to another, for Fox's later way. */
  readonly ropeway?: Ropeway;
  /** The high bridges whose middle is of timber, and can be let down. */
  readonly drawnBridges: readonly DrawnBridge[];
  /** Where its clock tells the hour outside. */
  readonly clockFace?: ClockFace;
}

/** A castle with its walls, its roofs and all that its features have made, each under the feature's name. */
export interface DressedCastle extends Shell, Made {
  plan: FloorPlan;
  storeys: Storeys;
  /** The inside of each room with a ceiling, by its id. */
  rooms: ReadonlyMap<string, readonly MeshData[]>;
  /** Everything seen from outside, and all that is open to the sky, in square patches of the plan. */
  outside: readonly (readonly MeshData[])[];
  /** The heads of the columns under the cells' own vaults and against the walls of wide halls (heads.ts), for tests. */
  heads: readonly DrawnHead[];
  /** The pictures its windows need. */
  glass: readonly GlassTile[];
  /** Each room's number in its corners' light, from 1. */
  roomNumbers: ReadonlyMap<string, number>;
  /** The light of each prop, by the name of its feature, as `MeshData.light` has it. */
  propLight: Readonly<Record<string, Uint8Array>>;
}

/** A stretch of an outside wall, between two places in plan as seen from the open cell on its left, and two heights. */
export interface OnWall { from: Point; to: Point; low: number; high: number }

/** They are small, for the castle hides them one by one: a patch costs no draw of its own (`stoneView.ts`). */
const PATCH = 3.6;
/** The open sky straight over a light well gives this much more than what a window looks out on. */
const DOWN_A_WELL = 1.5;
/** The foot of a sunken hall's windows, which are high over its own floor. */
const JUST_OVER_GROUND = 0.3;
/** The open window that a heist's climber comes in by, or Fox goes along a ledge from, over its room's floor. */
const CLIMBED_TO = { sill: 0.5, top: 1.6 } as const;
const SLIT: Hole = { width: 0.1, springing: 1.3, top: 1.4, sill: 0.7 };
/** The shares of towers that have lost their spires, and of wall-tops that are broken. */
const BROKEN_TOWERS = 0.13;
const BROKEN_WALLS = 0.07;
/** A plan dressed already, by the plan itself and by the features that dressed it: planning a heist's castle may dress it to see its machines (createCastle.ts). */
const dressedAlready = new WeakMap<FloorPlan, { readonly by: readonly unknown[]; readonly dressed: DressedCastle }>();

export function dressCastle(plan: FloorPlan): DressedCastle {
  const had = dressedAlready.get(plan);
  if (had && had.by.length === FEATURES.length && had.by.every((one, i) => one === FEATURES[i])) return had.dressed;
  const dressed = new Dresser(plan).dress();
  dressedAlready.set(plan, { by: [...FEATURES], dressed });
  return dressed;
}

/** The window that a heist's climber would come in by once this plan is dressed, if it has one that will do. */
export const climbWindowOf = (plan: FloorPlan): ClimbWindow | undefined => climbOf(plan).climbTo;
/** The same, and if there is none, whether that is for a bridge's piers alone. */
export const climbOf = (plan: FloorPlan): Pick<Dresser, 'climbTo' | 'isClimbBehindPiers'> => new Dresser(plan);
/** Its storeys as they are before it is dressed, for what is told from the plan alone, such as where its machines can be (createCastle.ts). */
export const storeysOf = (plan: FloorPlan): Storeys => new Dresser(plan).planned;

/** How many walls a room needs without windows, by what a heist's plan asked for it to be. */
const KEPT_WALLS: Partial<Record<RoomPurpose, number>> = { 'portrait gallery': 6, library: 5, 'guard room': 4, stables: 3, study: 4, kitchen: 3, 'best bedchamber': 3 };

class Dresser {
  private readonly storeys: Storeys;
  /** The storeys, before anything is made in them. */
  get planned(): Storeys { return this.storeys; }
  private readonly chance: (name: string) => number;
  private readonly roofs: Map<string, RoofCell>;
  private readonly rooms = new Map<string, MeshMaker>();
  private readonly patches = new Map<string, MeshMaker>();
  private readonly blind: ReadonlyMap<string, BlindWay>;
  private readonly windows: CastleWindow[] = [];
  private readonly onWalls: OnWall[] = [];
  private readonly standing: Point[] = [];
  /** The walls that walkways run along, where nothing else may be. */
  private readonly along: ReturnType<typeof alongWalkways>;
  /** The part of each window in one storey, by `floor cell side`, for the wall's two halves. */
  private readonly windowHoles = new Map<string, { hole: Hole; window: CastleWindow }>();
  private readonly peeps: Peep[] = [];
  /** The holes of the peeps, by `floor cell side`, on both of their sides. */
  private readonly peepHoles = new Map<string, Hole>();
  private readonly niches: Niche[] = [];
  private readonly nicheHoles = new Map<string, Hole>();
  private readonly glass = new Map<string, { index: number; tile: GlassTile }>();
  private readonly plan: FloorPlan;
  readonly climbTo: ClimbWindow | undefined;
  /** It has no window to climb to, and would have one but for the piers of a bridge. */
  readonly isClimbBehindPiers: boolean;
  private readonly ledges: readonly CastleLedge[];
  private readonly ropeway: Ropeway | undefined;
  private readonly drawnBridges: readonly DrawnBridge[];
  /** Where its clock tells the hour outside, if it has one. */
  readonly clockFace: ClockFace | undefined;
  /** The vaults and corbels under what is carried over open space, by `floor cell` of the storey they are in. */
  private readonly undersides = new Map<string, readonly Facet[]>();
  /** The light wells, by the cell they are in. */
  private readonly wells: ReadonlyMap<string, WellShape>;
  /** What the features add to, and read. */
  private readonly castle: Building;

  constructor(private readonly whole: FloorPlan) {
    const plan = this.plan = withOpenWells(whole);
    this.chance = chanceOf(plan.seed);
    // The top room is as high as two floors: nothing stands over it, and it is where the crown is.
    const raised = new Map(plan.rooms.flatMap(({ id, kind, rises = kind === 'topRoom' ? 1 : 0 }) => (rises ? [[id, rises] as const] : [])));
    const towers = raiseTowers(new Storeys(plan, raised), plan, this.chance);
    const bare = new Storeys(plan, raised, towers);
    this.along = alongWalkways(plan);
    this.blind = new Map([...chooseBlindWays({ storeys: bare, chance: this.chance })].filter(([, { floor, cell, side }]) => !this.along.isAlong(bare, floor, cell, side)));
    const railed = railedWalls(bare, this.chance, (floor, cell, side) => this.isBlind(bare, floor, cell, side) || this.along.isBehind(bare, floor, cell, side));
    // A court with railings needs no portcullis besides.
    const railedCourts = new Set(railed.map(({ between }) => bare.at(1, between[1])));
    // The arches of a wide vault come down too low for a grille beside them.
    const isUnderWideVault = (floor: number, cell: string | undefined) => {
      const room = bare.at(floor, cell);
      return isRoom(room) && isWideHall(plan, room) && floor === room.floor + room.floorsHigh - 1;
    };
    // In a sunken hall a gate would hang over the floor.
    const isSunken = (floor: number, cell: string | undefined) => floor === 1 && cell !== undefined && bare.sunken.has(cell);
    // Nor in a wall that somebody crawls along inside.
    const crawls = crawlsOf(bare).walls;
    const isCrawled = (floor: number, cell: string, side: number) => { const { from, to } = bare.cells.get(cell)!.sides[side]; return crawls.has(`${floor} ${wallKey(from, to)}`); };
    const isTaken = (floor: number, cell: string, side: number) => isCrawled(floor, cell, side) || isSunken(floor, cell) || isSunken(floor, bare.cells.get(cell)!.sides[side].beyond) || this.along.isBehind(bare, floor, cell, side) || this.isBlind(bare, floor, cell, side) || isUnderWideVault(floor, cell) || isUnderWideVault(floor, bare.cells.get(cell)!.sides[side].beyond) || railedCourts.has(bare.at(floor, bare.cells.get(cell)!.sides[side].beyond));
    this.storeys = new Storeys(plan, raised, towers, [...railed, ...cloisterArches(bare), ...dungeonGrilles(plan), ...chooseGrilles(bare, this.chance, isTaken)]);
    this.wells = new Map(wellsOf(this.storeys).map((shape) => [shape.well.cell, shape]));
    this.roofs = layOutRoofs(this.storeys, (cell) => cell !== plan.crown.cell && this.chance(`broken tower ${cell}`) < BROKEN_TOWERS);
    for (const { vaults } of FEATURES) {
      for (const { floor, cells, facets } of vaults?.({ plan: whole, storeys: this.storeys }) ?? []) for (const id of cells) this.undersides.set(`${floor} ${id}`, facets);
    }
    this.chapel = chapelRooms(this.plan, this.storeys).candidates[0]?.id;
    const isFree = (room: Room, cell: PlanCell, i: number) => {
      const side = cell.sides[i];
      return !this.isBlind(this.storeys, room.floor, cell.id, i) && !this.hasWay(room.floor, cell.id, side) && !this.along.isAlong(this.storeys, room.floor, cell.id, i)
        && !this.along.isBehindStair(room.floor, side) && this.coveredTo(room.floor, side, cell.id) === 0;
    };
    this.climbTo = chooseClimbWindow(this.storeys, this.roofs, isFree);
    this.drawnBridges = chooseDrawnBridges(this.storeys, (floor, cell) => this.undersides.has(`${floor} ${cell}`));
    this.isClimbBehindPiers = !this.climbTo && chooseClimbWindow(this.storeys, this.roofs, isFree, false) !== undefined;
    this.ledges = chooseLedges(this.storeys, CLIMBED_TO.sill, this.climbTo, (room, cell, i) => isFree(room, this.storeys.cells.get(cell)!, i));
    this.ropeway = chooseRopeway(this.storeys, CLIMBED_TO.sill, this.climbTo, this.ledges, (room, cell, i) => isFree(room, this.storeys.cells.get(cell)!, i));
    if (this.ropeway) for (const own of new Set([whole, this.storeys.plan])) addRopeway(own, this.ropeway);
    // Clear of furniture on both sides of a bridge, and by both windows of a ledge or a rope.
    for (const { floor, near, far, cells } of this.drawnBridges) {
      const [wx, wy] = [far[0] - near[0], far[1] - near[1]].map((d) => d / Math.hypot(far[0] - near[0], far[1] - near[1]));
      // As far back as the picture is seen from as one sets out over it.
      const beyond = ([x, y]: Point, way: 1 | -1) => [0.5, 1.6].flatMap((on) => this.storeys.cellAt(x + wx * on * way, y + wy * on * way) ?? []);
      walkToo(this.storeys.plan, [...beyond(near, -1).reverse(), ...cells, ...beyond(far, 1)].map((cell) => ({ floor, cell })));
    }
    for (const { floor, ends } of [...this.ledges, ...(this.ropeway ? [this.ropeway] : [])]) for (const { cell, side } of ends) walkToo(this.storeys.plan, [{ floor, cell: this.storeys.cells.get(cell)!.sides[side].beyond ?? cell }, { floor, cell }]);
    for (const place of machinesStandOn(this.storeys)) walkToo(this.storeys.plan, place);
    if (this.climbTo) for (const way of plan.climbingTower ? roundStops(this.storeys, this.climbTo.way) : [[...this.climbTo.way]]) walkToo(this.storeys.plan, way);
    this.clockFace = chooseClockFace(this.storeys, this.climbTo);
    this.chooseWindows();
    this.choosePeeps();
    this.castle = this.building();
    // No banner hangs over the wall that is climbed.
    if (this.climbTo) {
      const { from, to, ...own } = this.climbTo.wall;
      this.onWalls.push({ from: to, to: from, ...own });
    }
    if (this.ropeway) this.onWalls.push(...wallsBy(this.ropeway));
  }

  dress(): DressedCastle {
    const { storeys } = this;
    let wallsBefore: WallsAt = new Map();
    for (let floor = storeys.lowest; floor <= storeys.highest + 1; floor++) {
      const walls = wallsAt(this.storeys, floor);
      this.wallsBelow = wallsBefore;
      wallsBefore = walls;
      for (const cell of storeys.cells.values()) {
        if (storeys.at(floor, cell.id) !== 'solid') this.dressCell(floor, cell, walls);
      }
    }
    for (const { name, make } of FEATURES) {
      const made = make?.(this.castle);
      if (made !== undefined) Object.assign(this.made, { [name]: made });
    }
    const rooms = new Map([...this.rooms].map(([id, maker]) => [id, maker.finish()] as const));
    // The land over a room below the ground is a hair lower than the floors round it, and no wall is to come out of it.
    for (const { id, kind, floor } of storeys.plan.rooms) {
      if (floor === 0 && kind !== 'straightStair') for (const { positions } of rooms.get(id) ?? []) for (let i = 1; i < positions.length; i += 3) positions[i] = Math.min(positions[i], -OVER_ROOM);
    }
    const roomNumbers = new Map([...rooms.keys()].map((id, i) => [id, i + 1] as const));
    const outside = [...this.patches.values()].map((maker) => placed(maker.finish()));
    const props = propsOf(this.made).map(({ name, props: own }) => ({ name, ...litProps(own) }));
    shadeOutside([...outside, ...props.map(({ open }) => open), ...FEATURES.map((one) => one.meshes?.(madeBy(this.made, one)) ?? [])], storeys);
    const within = [rooms, ...props.map(({ lit }) => lit)];
    bakeLight(new Map(within.flatMap((all) => [...all.keys()]).map((id) => [id, within.flatMap((all) => all.get(id) ?? [])])), (room) => roomNumbers.get(room)!, this.daylight(), this.waysBetweenRooms(), lightsOf(this.made), new Map(this.made.sleepers.asleep.map(({ room }) => [room, ASLEEP.dark])));
    const { windows, peeps, niches, roofs, workRooms, wideCeilings, standing, onWalls, climbTo, ledges, ropeway, drawnBridges, clockFace } = this.castle;
    return {
      ...this.made, windows, peeps, niches, roofs, workRooms, wideCeilings, standing, onWalls, climbTo, ledges, ropeway, drawnBridges, clockFace,
      plan: this.whole, storeys, rooms, roomNumbers, outside,
      glass: [...this.glass.values()].map(({ tile }) => tile),
      heads: this.heads,
      propLight: Object.fromEntries(props.map(({ name, light }) => [name, light()])),
    };
  }

  /** What the features have made so far, by name. */
  private readonly made = {} as Made;

  private building(): Building {
    const { storeys, plan } = this;
    const ceilingOver: Building['ceilingOver'] = (room, floor, cell) => {
      const over = this.vaultOver(room, floor, cell);
      return over && heightOver(over, storeys.cells.get(cell)!.centre) - 0.02;
    };
    const hasWindow: Building['hasWindow'] = (floor, cell, side) => this.windowHoles.has(`${floor} ${cell} ${side}`) || this.peepHoles.has(`${floor} ${cell} ${side}`) || this.nicheHoles.has(`${floor} ${cell} ${side}`) || this.blind.has(blindKey(floor, cell, side)) || this.isUnderLowVault(floor, cell, side) || this.along.isAlong(storeys, floor, cell, side) || isBySpit(storeys, floor, cell, side) || isByMill(storeys, floor, cell, side);
    return {
      plan: this.whole, storeys, chance: this.chance, made: this.made, ceilingOver, hasWindow, workRooms: chooseWorkRooms({ storeys, hasWindow }),
      hasVault: (room) => this.hasVault(room),
      undersideAt: (floor, cell) => this.undersides.get(`${floor} ${cell}`),
      outsideAt: (at) => this.outsideMaker(at),
      inRoom: (room) => this.roomMaker(room),
      addOutside: (name, maker) => { this.patches.set(name, maker); },
      takeWall: (stretch) => { this.onWalls.push(stretch); },
      standOnGround: (at) => { this.standing.push(at); },
      windows: this.windows, peeps: this.peeps, niches: this.niches, roofs: this.roofs, blind: this.blind, climbTo: this.climbTo, ledges: this.ledges, ropeway: this.ropeway, drawnBridges: this.drawnBridges, clockFace: this.clockFace, standing: this.standing, onWalls: this.onWalls,
      wideCeilings: new Map(plan.rooms.filter((room) => isWideHall(plan, room)).flatMap((room) => room.cells.map((id) => [`${room.id} ${id}`, ceilingOver(room, room.floor + room.floorsHigh - 1, id)! - 0.04] as const))),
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
    // A four-poster bed is too high to stand under one.
    // Nor is there one over a bell tower, whose floor is to be open right up to the bells: a vault would need its piers.
    // And a mill's frame stands where they would.
    if (room.purpose === 'best bedchamber' || room.rises || isMillRoom(this.storeys, room.id) || room.purpose === 'kitchen' && hasSpit(this.storeys)) return false;
    return room.kind !== 'chamber' || this.chance(`ceiling ${room.id}`) < 0.4;
  }

  private floorOf(room: Room): FloorMaterial {
    return floorOf(room, this.castle.workRooms, this.chance, this.plan);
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

  /**
   * The glass for a window, in one of its versions: the castle's richest design in its halls and top room, its middle one
   * in chambers and gate halls, and its plainest in passages and stairs (`designsFor`). The room first in line to be the
   * chapel has the chapel's own.
   */
  private glassOf(room: Room, name: string, width: number, height: number): number {
    const design = room.id === this.chapel ? CHAPEL_GLASS : Math.min(DESIGNS_IN_A_CASTLE - 1, GLASS_TIER[room.kind] ?? 2);
    const tile = glassFor(width, height, design, Math.floor(this.chance(`glass ${name}`) * VERSIONS));
    const key = tileKey(tile);
    if (!this.glass.has(key)) {
      if (this.glass.size >= MOST_TILES) return 0;
      this.glass.set(key, { index: this.glass.size, tile });
    }
    return this.glass.get(key)!.index;
  }

  /** The widest walls of a room that a heist's plan asked for, which its shelves, racks or pictures are to stand or hang against: they have no window. */
  private wallsToKeep({ id: room, purpose, cells, floor }: Room): ReadonlySet<string> {
    const { storeys } = this;
    const wayIn = (this.plan.critical?.stops ?? []).flatMap((stop) => (stop.given && stop.room === room && stop.entry ? [stop.entry] : []))[0];
    const most = purpose ? KEPT_WALLS[purpose] ?? 2 : 0;
    if (most === 0) return new Set();
    // Of a room whose middle is to be clear, those of the end that is furnished come first.
    const kept = squaresToClear(storeys.plan).get(room);
    const clear = kept && new Set(kept);
    const plain = cells.flatMap((id) => storeys.cells.get(id)!.sides.flatMap((side, i) => {
      const stand = storeys.standing(floor, id, side);
      return stand.kind === 'wall' && !stand.opening && side.length >= 0.99 && !(wayIn?.cell === id && wayIn.beyond === side.beyond) && !this.isBlind(storeys, floor, id, i) ? [{ name: `${id} ${i}`, length: side.length, isFurnished: clear !== undefined && !clear.has(id) }] : [];
    }));
    return new Set(plain.sort((a, b) => Number(b.isFurnished) - Number(a.isFurnished) || b.length - a.length || (a.name < b.name ? -1 : 1)).slice(0, most).map(({ name }) => name));
  }

  private chooseWindows() {
    const { storeys, plan } = this;
    // Who comes in from above has a window to come in by.
    const entries = new Map((plan.critical?.stops ?? []).flatMap((stop) => (stop.given && stop.entry ? [[stop.room, stop.entry] as const] : [])));
    const hearth = hearthWall(plan);
    // A grand castle's corridors on a heist's ways have windows all down whatever side of them is outside (#213).
    const lit = new Set(plan.recipe.roomSizes === 'grand' ? (plan.critical?.ways ?? []).flatMap((way) => (way.given ? way.rooms : [])) : []);
    for (const room of plan.rooms) {
      // Nor has a strongroom any: its door is the one way in.
      if (room.openToSky || room.kind === 'cloister' || room.purpose === 'strongroom') continue;
      const share = room.kind === 'topRoom' ? 1 : room.kind === 'corridor' ? (lit.has(room.id) ? 1 : 0.55) : room.kind === 'stairTower' || room.kind === 'straightStair' ? 0.35 : 0.9;
      const isStair = room.kind === 'stairTower' || room.kind === 'straightStair';
      const isSpiral = room.kind === 'stairTower';
      const kept = new Set(this.wallsToKeep(room));
      // All of it: the wall between two cells can be in three pieces.
      if (hearth?.wall && hearth.rooms.includes(room.id)) storeys.cells.get(hearth.wall.cell)!.sides.forEach(({ beyond }, i) => { if (beyond === hearth.wall!.beyond) kept.add(`${hearth.wall!.cell} ${i}`); });
      const wayIn = entries.get(room.id);
      const isWell = room.kind === 'stairwell';
      const isSunken = storeys.dropOf(room) > 0;
      // Where steps go up along a wall there is no window.
      const steps = new Set(isWell ? plan.stairs.flatMap(({ bottom, over }) => (over ?? []).map((cell) => `${bottom.floor} ${cell}`)) : []);
      for (const id of room.cells) {
        const top = storeys.topFloorOf(room, id);
        storeys.cells.get(id)!.sides.forEach((side, i) => {
          const isClimbedTo = this.climbTo?.room === room.id && this.climbTo.cell === id && this.climbTo.side === i;
          const isOpen: CastleWindow['isOpen'] = isClimbedTo ? 'climb' : [...this.ledges, ...(this.ropeway ? [this.ropeway] : [])].some(({ ends }) => ends.some((end) => end.room === room.id && end.cell === id && end.side === i)) ? 'ledge' : undefined;
          // A spiral stair's windows are chosen for each turn, so that none is like the last (#213).
          if (side.length < 0.99 || [0, 1].some((up) => isBySpit(storeys, room.floor + up, id, i)) || !isOpen && (kept.has(`${id} ${i}`) || this.isBlind(storeys, room.floor, id, i) || (!isSpiral && !(wayIn?.cell === id && wayIn.beyond === side.beyond) && this.chance(`window ${room.id} ${id} ${i}`) > share))) return;
          const covered = (floor: number) => (this.climbTo && isUnderIt(storeys, this.climbTo, floor, side) || this.clockFace && isBehindFace(this.clockFace, floor, id, i) || isAtLiftHead(storeys.plan, floor, id) || steps.has(`${floor} ${id}`) || this.hasWay(floor, id, side) || this.along.isBehindStair(floor, side) ? Infinity : this.coveredTo(floor, side, id));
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
            const window = { room: room.id, cell: id, side: i, floor, storeys: count, width, foot: low, top: high, tile: this.glassOf(room, `${id} ${i} ${floor}`, width, high - low), ...(isOpen && { isOpen }), ...(isSpiral && !isOpen && { isClear: true as const }) };
            this.windows.push(window);
            const springing = point - (width * Math.sqrt(3)) / 2;
            const holes: Hole[] = count === 1 ? [{ width, springing, top: point, sill: foot }] : [
              { width, springing: FLOOR, top: FLOOR, sill: foot, opensAbove: true }, { width, springing, top: point, sill: 0, opensBelow: true },
            ];
            holes.forEach((hole, k) => this.windowHoles.set(`${floor + k} ${id} ${i}`, { hole, window }));
          };
          if (isOpen) {
            add(room.floor, 1, CLIMBED_TO.sill, CLIMBED_TO.top);
            return;
          }
          for (let floor = room.floor; floor <= top; floor++) {
            // A window stands clear of any roof below it, if that leaves it enough height.
            const low = covered(floor) > 0 ? covered(floor) + 0.12 : 0;
            if (low > 0.95) continue;
            // Low in a hall's lower storey there is a ledge first, as in the painting's bays.
            if (!isStair && !isWell && floor < top && covered(floor + 1) === 0 && !this.along.isAlong(storeys, floor + 1, id, i)) {
              add(floor, 2, isSunken ? JUST_OVER_GROUND : 1, 1.62);
              floor++;
            } else if (isSpiral) {
              // Narrow windows climbing with the steps, each a little over the step before it, on some of a turn's walls.
              if (this.chance(`window ${room.id} ${id} ${i} ${floor}`) > SPIRAL_WINDOWS.share) continue;
              const step = stepBefore(plan, storeys.cells.get(id)!, floor, side);
              const foot = Math.min(SPIRAL_WINDOWS.highestFoot, Math.max(low, SPIRAL_WINDOWS.lowestFoot, (step ?? 0.45) + SPIRAL_WINDOWS.over));
              add(floor, 1, foot, Math.min(SPIRAL_WINDOWS.top, foot + SPIRAL_WINDOWS.tall));
            } else if (isStair) add(floor, 1, 0.95, 1.6);
            else add(floor, 1, Math.max(low, floor > room.floor ? 0.25 : isSunken ? JUST_OVER_GROUND : 0.55), 1.6);
          }
        });
      }
    }
  }

  /**
   * Something on every wall of each turn of a spiral stair but its landing's (#213): where there is no window, an opening
   * down into the room beside it, so that one sees where one has been and is going, or else a niche; over the step before
   * the wall. Which is chosen for each turn, as its windows are, so that no turn is like the last.
   */
  private choosePeeps() {
    const { storeys, plan } = this;
    /** One wall of a turn: where it is, what it can have, and what it has. */
    interface Wall { side: number; floor: number; over: number; window: boolean; peep?: () => void; niche?: () => void; isPeep: boolean; /** Its windows in this turn's floor and the next. */ windows: string }
    const chosen: { room: string; choose: (choice: number) => Wall[]; patternOf: (walls: readonly Wall[]) => string }[] = [];
    for (const { kind, room, bottom: { floor: from, cell: id } } of plan.stairs) {
      if (kind !== 'spiral') continue;
      const cell = storeys.cells.get(id)!;
      const walls: Wall[] = [];
      // Round the turn from its landing, as the steps before them climb.
      const round = cell.sides.map((side, i) => ({ side, i, step: stepBefore(plan, cell, from, side) })).filter(({ step }) => step !== undefined).sort((a, b) => a.step! - b.step!);
      for (const { side, i, step: before } of round) {
        const step = before!;
        if (side.beyond === undefined) continue;
        // Where there is not the height under the floor above, in that floor's wall, if the stair goes on up.
        const isUpper = step + NICHES.over + NICHES.tall > FLOOR - NICHES.under;
        const floor = isUpper ? from + 1 : from;
        const over = isUpper ? step - FLOOR : step;
        const own = storeys.at(floor, id);
        if (!isRoom(own) || own.id !== room) continue;
        const stand = storeys.standing(floor, id, side);
        if (stand.kind !== 'wall' || stand.opening || this.blind.has(blindKey(floor, id, i))) continue;
        const windows = [from, from + 1].map((one) => (this.windowHoles.has(`${one} ${id} ${i}`) ? 'w' : '-')).join('');
        if (this.windowHoles.has(`${floor} ${id} ${i}`)) {
          walls.push({ side: i, floor, over, window: true, isPeep: false, windows });
          continue;
        }
        const niche = this.nicheAt(room, cell, floor, i, over, `${room} ${from}`);
        const there = storeys.at(floor, side.beyond);
        const peep = isIndoors(there) && there.kind !== 'stairTower' && there.kind !== 'straightStair' && there.kind !== 'stairwell' && storeys.dropOf(there) === 0 ? this.peepAt(room, cell, floor, i, over, there.id) : undefined;
        if (!niche && !peep) continue;
        walls.push({ side: i, floor, over, window: false, windows, ...(peep && { peep }), ...(niche && { niche }), isPeep: false });
      }
      // About half the walls have something: every window, and of the rest as few as leave something in sight from every
      // step, on the wall before it or the next one up (`SEEN`). Of those, an opening where there can be one and the last
      // was not one, else a niche; and a niche in every turn, for its light.
      const { centre } = cell;
      const angleOf = ([x, y]: Point) => Math.atan2(y - centre[1], x - centre[0]);
      const steps = spiralSteps(cell.cell.outline, centre, landingOf(plan, from, cell)).steps.map(({ outline: [, middle] }) => angleOf(middle));
      const sense = Math.sign(Math.sin(steps[1] - steps[0])) || 1;
      /** How far round the turn an angle is from its first step, the way it climbs. */
      const roundOf = (angle: number) => ((((angle - steps[0]) * sense) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      const at = new Map(walls.map((wall) => [wall, roundOf(angleOf(middleOf(cell.sides[wall.side])))]));
      const last = roundOf(steps.at(-1)!);
      /** The walls kept, as `choice` has it: each of its bits, from the lowest, a choice of the nearer wall where it can be. */
      const choose = (choice: number): Wall[] => {
        const kept = new Set(walls.filter(({ window }) => window));
        // The first step not yet in sight; each wall is seen from the steps before it, and a little past it.
        let [open, bit] = [0, 0];
        const seenTo = (wall: Wall) => at.get(wall)! + SEEN.behind;
        while (open <= last) {
          const seeing = walls.filter((wall) => at.get(wall)! - SEEN.ahead <= open && seenTo(wall) > open).sort((a, b) => at.get(b)! - at.get(a)!);
          const window = seeing.find((wall) => kept.has(wall));
          const next = window ?? (seeing.length > 1 && (choice >> bit++) & 1 ? seeing[1] : seeing[0]);
          if (!next) {
            // Nothing can be seen from here: on to the next step that something can be.
            const ahead = steps.map(roundOf).filter((one) => one > open).sort((a, b) => a - b)[0];
            if (ahead === undefined) break;
            open = ahead;
            continue;
          }
          kept.add(next);
          open = seenTo(next);
        }
        let lastPeep = false;
        for (const wall of walls) {
          wall.isPeep = false;
          if (!kept.has(wall) || wall.window) continue;
          wall.isPeep = wall.peep !== undefined && (!wall.niche || !lastPeep);
          lastPeep = wall.isPeep;
        }
        if (![...kept].some(({ window, isPeep }) => !window && !isPeep)) {
          const into = [...kept].find(({ window, niche }) => !window && niche) ?? walls.find((wall) => !kept.has(wall) && wall.niche);
          if (into) {
            into.isPeep = false;
            kept.add(into);
          }
        }
        return walls.filter((wall) => kept.has(wall));
      };
      // What its walls have from the landing round, in this turn's floor and the next: as one sees it going up.
      const patternOf = (kept: readonly Wall[]) => round.map(({ i }) => [from, from + 1].map((one) => {
        if (this.windowHoles.has(`${one} ${id} ${i}`)) return 'w';
        const wall = kept.find(({ side, floor }) => side === i && floor === one && !this.windowHoles.has(`${floor} ${id} ${side}`));
        return wall ? (wall.isPeep ? 'o' : 'n') : '-';
      }).join('/')).join(' ');
      chosen.push({ room, choose, patternOf });
    }
    // No two turns alike, so that one knows which stair one is on: where one would be like another, an opening becomes a
    // niche, or a niche an opening, wall by wall round it; and if it is like another still, the walls are chosen again,
    // nearer ones in places, until it is not.
    const seen = new Set<string>();
    for (const { choose, patternOf } of chosen) {
      let walls = choose(0);
      for (let choice = 0; choice < CHOICES && seen.has(patternOf(walls)); choice++) {
        walls = choose(choice);
        for (const wall of walls) {
          if (!seen.has(patternOf(walls))) break;
          if (wall.window || !wall.peep || !wall.niche) continue;
          wall.isPeep = !wall.isPeep;
          // Never at the cost of the turn's only niche.
          if (seen.has(patternOf(walls)) || !walls.some(({ window, isPeep }) => !window && !isPeep)) wall.isPeep = !wall.isPeep;
        }
      }
      seen.add(patternOf(walls));
      for (const wall of walls) (wall.isPeep ? wall.peep : wall.niche)?.();
    }
  }

  /** What would make an opening over the step before a wall of a spiral stair into the room beside it, if one can be there. */
  private peepAt(room: string, cell: PlanCell, floor: number, i: number, over: number, beyondRoom: string): (() => void) | undefined {
    const { storeys } = this;
    const side = cell.sides[i];
    // Lower over its step where there is not the height, but never below it.
    const sill = Math.max(PEEPS.lowest, Math.min(over + PEEPS.over, FLOOR - PEEPS.under - PEEPS.tall));
    const point = sill + PEEPS.tall;
    if (sill < over || side.beyond === undefined) return undefined;
    const beyond = side.beyond;
    const back = storeys.cells.get(beyond)!.sides.findIndex((one) => one.beyond === cell.id && pointKey(one.to) === pointKey(side.from));
    if (back < 0 || this.windowHoles.has(`${floor} ${beyond} ${back}`) || this.blind.has(blindKey(floor, beyond, back))) return undefined;
    return () => {
      const hole: Hole = { width: PEEPS.width, springing: point - (PEEPS.width * Math.sqrt(3)) / 2, top: point, sill };
      this.peepHoles.set(`${floor} ${cell.id} ${i}`, hole);
      this.peepHoles.set(`${floor} ${beyond} ${back}`, hole);
      const base = (floor - 1) * FLOOR;
      this.peeps.push({ room, cell: cell.id, side: i, floor, width: PEEPS.width, foot: base + sill, top: base + point, beyond: { room: beyondRoom, cell: beyond, side: back } });
    };
  }

  /** What would make a niche over the step before a wall of a spiral stair, if one can be there: `over` is the step's height over this floor. */
  private nicheAt(room: string, cell: PlanCell, floor: number, i: number, over: number, turn: string): (() => void) | undefined {
    const sill = Math.max(NICHES.lowest, Math.min(over + NICHES.over, FLOOR - NICHES.under - NICHES.tall));
    const point = sill + NICHES.tall;
    if (sill < over) return undefined;
    return () => {
      this.nicheHoles.set(`${floor} ${cell.id} ${i}`, { width: NICHES.width, springing: point - (NICHES.width * Math.sqrt(3)) / 2, top: point, sill });
      const base = (floor - 1) * FLOOR;
      this.niches.push({ room, turn, cell: cell.id, side: i, floor, width: NICHES.width, foot: base + sill, top: base + point });
    };
  }

  // Walls.

  private dressCell(floor: number, cell: PlanCell, walls: WallsAt) {
    const { storeys, plan } = this;
    const { id, sides, centre } = cell;
    // Of timber, and the machines' own.
    if (isTimber(this.drawnBridges, floor, id)) return;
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
    // The walls of a sunken hall go down to its floor.
    const drop = isRoom(here) && floor === here.floor ? storeys.dropOf(here) : 0;

    sides.forEach((side, i) => {
      const stand = stands[i];
      if (stand.kind === 'clear') return;
      const frame = frameOf(side.from, side.to, base);
      if (stand.kind !== 'wall') {
        // The walkways' feature puts one up in its place.
        if (hasBalustrade(plan, this.chance, here)) return;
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
      const peep = stand.opening ? undefined : this.peepHoles.get(`${floor} ${id} ${i}`);
      const niche = stand.opening || !indoors ? undefined : this.nicheHoles.get(`${floor} ${id} ${i}`);
      const hole = stand.opening ? wayThrough(stand.opening, side.length) : blind?.hole ?? window?.hole ?? peep ?? niche ?? (isSlit ? SLIT : undefined);
      // A niche's back is the other half of the wall.
      if (niche) panel(maker, 'Carved stone', frame, (side.length - niche.width) / 2 - 0.01, (side.length + niche.width) / 2 + 0.01, NICHE_BACK, niche.sill, niche.top + 0.01);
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
      const footing = floor > 1 || storeys.isOverChannel(id) && storeys.isOverChannel(side.beyond) && plan.channel!.lowest === 1 ? 0 : storeys.isOverRoom(centre) ? -OVER_ROOM : -FOOTING;
      const foot = indoors ? -drop : !hole ? footing : 0;
      halfWall(maker, frame, { material: 'Ashlar wall', mitres, hole, foot, bands: indoors ? undefined : this.lightBands(floor, id, side), glass: window && !stand.opening && !window.window.isOpen && !window.window.isClear ? this.glassIn(window.window, side.length, base, indoors) : undefined, surround: stand.opening === null || !['arcade', 'narrowArcade', 'railing', 'railingOnBase', 'cloisterArch'].includes(stand.opening) });
      if (indoors && stand.opening && hole && (floor > here.floor || drop > 0)) {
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
        bar(maker, 'Carved stone', frame, [mitres[0] * HALF_WALL, side.length - mitres[1] * HALF_WALL], [HALF_WALL, HALF_WALL + INNER_LEDGE.proud], [FLOOR - INNER_LEDGE.deep, FLOOR], { under: true });
      }
    });

    this.piers(maker, cell, floor, stands, walls, { indoors, isVaulted, isTopStorey: floor === top, floorsHigh: isRoom(here) ? floor - here.floor + 1 : 1, isStair: isRoom(here) && (here.kind === 'stairTower' || here.kind === 'straightStair'), grand: isRoom(here) && hasCompoundPillars(here) ? here : undefined, drop });

    if (isRoom(here)) this.floorAndCeiling(maker, cell, floor, here, isVaulted, floor === top);
    if (roof) this.buildRoof(maker, cell, roof);
    const above = storeys.at(floor + 1, id);
    const underside = this.undersides.get(`${floor} ${id}`);
    if (underside && !here) buildUnderside(this.castle, cell, floor, underside);
    else if (isRoom(above) && above.floor === floor + 1 && !isBuilt(here) && !isLanding(plan, floor + 1, id) && !isTimber(this.drawnBridges, floor + 1, id)) this.underBridge(maker, cell, floor);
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
    if (length < 0.99 || this.along.isTaken(floor, from, to) || this.along.isTaken(floor + 1, from, to) || !this.storeys.isInside(id) && wallCoveredTo(this.plan, from, to) > (floor - 1) * FLOOR) return;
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
        // A house's castle has its own plant on its walls, and no other.
        if (!plantOf(this.plan.recipe.house)) hangIvy(maker, frame, length / 2, HALF_WALL + LEDGE.proud + 0.015, FLOOR + 0.02, wide, high, roll('hanging'));
        this.takeWall(frame, wide, floor * FLOOR - high, floor * FLOOR);
      }
    }
    if (floor > 1 || this.storeys.isOverChannel(id) || isRoom(this.storeys.at(1, id)) && this.storeys.isInside(id) && roll('court') > 0.35) return;
    if (!hasHole && length > 1.5 && roll('climbing') < 0.14) {
      const high = 1.5 + 1.1 * roll('climbing high');
      // Its ivy, if any, is grown later (`wallPlants.ts`), as roses are. This keeps banners off some walls.
      this.takeWall(frame, 1.5, 0, high);
    } else if (!hasHole && length > 1.5 && roll('roses') < (entrancesOf(this.plan)[0].kind === 'porch' ? 0.3 : 0.12)) {
      const high = 1 + 0.7 * roll('roses high');
      this.takeWall(frame, 1.5, 0, high);
    }
    for (let k = 0; k < 3; k++) {
      if (roll(`foot ${k}`) > 0.42 || isWay || hasHole && k === 1) continue;
      growTuft(maker, roll(`foot plant ${k}`) < 0.86 ? 'grass' : 'flowers', frame.at(length * (0.2 + 0.3 * k), HALF_WALL + 0.05, -0.03), 0.2 + 0.3 * roll(`foot size ${k}`), roll(`foot turn ${k}`));
    }
  }

  /** How far the ground outside is below the castle's own level at a place, for a porch's steps or in a moat. */
  private fallAt([x, y]: Point): number {
    const moat = moatOf(this.plan);
    if (!moat) return groundFall(this.plan, x, y);
    const cells = [...this.storeys.cells.values()].filter(({ id }) => this.storeys.isInside(id)).map(({ centre }): [Point, number] => [centre, CELL_REACH]);
    const away = Math.min(...[...cells, ...outerStone(this.plan)].map(([[sx, sy], radius]) => Math.hypot(x - sx, y - sy) - radius));
    return Math.max(groundFall(this.plan, x, y), moatDepth(this.plan, moat, away, x, y));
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
        // Nor would it lie on ground that is not there: before a porch, and in a moat or a ditch.
        if (this.fallAt([fx, fy]) > 0.02) continue;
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
  private piers(maker: MeshMaker, { cell, sides, centre }: PlanCell, floor: number, stands: readonly Standing[], walls: WallsAt, { indoors, isVaulted, isTopStorey, floorsHigh, isStair, grand, drop }: { drop: number; indoors: boolean; isVaulted: boolean; isTopStorey: boolean; floorsHigh: number; isStair: boolean; grand?: Room }) {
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
          if (!isWide) {
            const room = this.storeys.at(floor, cell.id) as Room;
            const reach = grand ? abacusReach(ways.length === 0 ? FREE_PILLAR : WALL_PILLAR) : (ways.length === 0 ? COLUMN : PIER) + CAPITAL_FLARE;
            const head = isTopStorey ? this.headAt(room, floor, at, floorsHigh) : undefined;
            if (grand) this.compoundPillar(maker, corner, { cell, sides, centre }, floor, grand, { isFree: ways.length === 0, isTopStorey, floorsHigh, i, before, last, next, drop, head });
            else pier(maker, 'Carved stone', corner, base, this.shaftProfile(ways.length === 0 ? COLUMN : PIER, isTopStorey, floorsHigh, drop, head));
            if (head) this.heads.push({ room: room.id, floor, at, reach, abacus: base + head.abacus, springer: base + head.springer, ...(head.stilt !== undefined && { stilt: base + head.stilt }), vaultReach: this.reachAt(room, floor, at) });
            // In the middle of an octagon's side the vault is at its highest, and no web covers the end of a wall that stops there.
            const { springing, crown } = vaultHeights(floorsHigh);
            // On a free column there, a stub as thick as the column fills the space between the ribs, from its springer up: no thin neck (#303).
            // So it does below the ground, where nothing but earth is behind a chink over a pier, and in a sunken hall, from whose floor one looks up at them.
            if (isTopStorey && (!isTrueCorner(at) || (floor < 1 || drop > 0) && ways.length > 0)) pier(maker, 'Carved stone', corner, base, ways.length > 0 ? [[HALF_WALL, springing], [HALF_WALL, crown]] : [[COLUMN, head?.springer ?? springing], [COLUMN, springing + 0.3]]);
          }
          // Under a wide vault only the walls have shafts, right up into it.
          else if (ways.length > 0 && grand && this.wideResponds(grand).wall.has(pointKey(at))) {
            // Where its arches and creases come down to the wall, a compound pillar against it.
            const { springing } = this.wideResponds(grand);
            // Under the feet of the wide vault's ribs, which start on its shafts at the springing.
            const own = wideHead(springing - base);
            const head = isTopStorey ? own.abacus : undefined;
            compoundPier(maker, corner, WALL_PILLAR, { base, hasFoot: floor === grand.floor, head, springer: isTopStorey ? own.springer : undefined, drop }, shaftsIn(corner, WIDE_SHAFTS, own.abacus), shaftStyleOf(grand, this.chance));
            if (isTopStorey) this.heads.push({ room: grand.id, floor, at, reach: abacusReach(WALL_PILLAR), abacus: base + own.abacus, springer: base + own.springer });
          } else if (ways.length > 0) pier(maker, 'Carved stone', corner, base, plainPier(PIER, -drop, FLOOR));
        } else if (coversEnds) pier(maker, 'Carved stone', corner, base, plainPier(PIER, -drop, FLOOR));
        return;
      }
      if (coversEnds) {
        // Under a room its cap would come up through the floor.
        const isTop = !(this.wallsGoOn(floor + 1, at)) && !isBuilt(this.storeys.at(floor + 1, cell.id));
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
    if (this.nextWalls?.floor !== floor) this.nextWalls = { floor, walls: wallsAt(this.storeys, floor) };
    return this.nextWalls.walls.has(pointKey(at));
  }

  /**
   * One storey of a compound pillar at a corner of a grand room's cell: a shaft under the rib from the corner to the
   * cell's middle, and half a shaft under each arch over an open edge, whose other half the cell beyond draws.
   */
  private compoundPillar(maker: MeshMaker, corner: Corner, { cell, sides, centre }: Pick<PlanCell, 'cell' | 'sides' | 'centre'>, floor: number, room: Room, { isFree, isTopStorey, floorsHigh, i, before, last, next, drop, head }: { drop: number; isFree: boolean; isTopStorey: boolean; floorsHigh: number; i: number; before: number; last: Standing['kind']; next: Standing['kind']; head?: Head }) {
    const { at, from, to } = corner;
    const { springing } = vaultHeights(floorsHigh);
    // Each shaft's capital, and the abacus over them all, under the feet of the ribs.
    const top = head?.abacus ?? springing;
    const shafts: PillarShaft[] = [];
    const { foot } = vaultCorners(cell.outline, centre, floorsHigh).find((one) => pointKey(one.at) === pointKey(at)) ?? { foot: Infinity };
    let rib = Math.atan2(centre[1] - at[1], centre[0] - at[0]);
    while (rib < from) rib += 2 * Math.PI;
    // Under the rib from a true corner, which springs there.
    if (Math.abs(foot - springing) < 1e-6 && rib > from + 0.05 && rib < to - 0.05) shafts.push({ angle: rib, top, part: 'whole' });
    if (next === 'clear' && this.storeys.at(floor, sides[i].beyond) === room) shafts.push({ angle: from, top, part: 'after' });
    if (last === 'clear' && this.storeys.at(floor, sides[before].beyond) === room) shafts.push({ angle: to, top, part: 'before' });
    const storey = { base: (floor - 1) * FLOOR, hasFoot: floor === room.floor, head: isTopStorey ? top : undefined, springer: isTopStorey ? head?.springer : undefined, stilt: isTopStorey ? head?.stilt : undefined, drop };
    compoundPier(maker, corner, isFree ? FREE_PILLAR : WALL_PILLAR, storey, shafts, shaftStyleOf(room, this.chance));
  }

  /** The room first in line to be the chapel (`chapel.ts`), for its glass. */
  private chapel?: string;

  private readonly responds = new Map<string, { wall: Set<string>; springing: number }>();

  /** Where a wide hall's compound pillars stand against its walls, and how high their capitals are. */
  private wideResponds(room: Room): { wall: Set<string>; springing: number } {
    let known = this.responds.get(room.id);
    if (!known) {
      known = { wall: new Set(hallPillars(this.plan, this.storeys, room).wall.map(pointKey)), springing: shapeOfHall(this.plan, this.storeys, room).springing };
      this.responds.set(room.id, known);
    }
    return known;
  }

  /** One storey of a shaft that runs from the room's floor to where the ribs spring in its top storey. */
  private shaftProfile(radius: number, isTopStorey: boolean, floorsHigh: number, drop: number, head?: Head): (readonly [number, number])[] {
    const top = head?.abacus ?? vaultHeights(floorsHigh).springing;
    const whole = shaft(radius, 0, isTopStorey ? top : FLOOR);
    const [foot, capital] = [whole.slice(0, 3), whole.slice(3, -1)];
    // On the abacus, the springer, a little inside its edge, up to where the ribs have come out of it.
    const springer = head ? overAbacus(head, radius + CAPITAL_FLARE - 0.01, radius) : [];
    return [...(floorsHigh === 1 ? foot.map(([r, z]) => [r, z - drop] as const) : [[radius, 0] as const]), ...(isTopStorey ? [...capital, ...springer] : [[radius, FLOOR] as const])];
  }

  private readonly reaches = new Map<string, number>();

  /**
   * How far a column's abacus reaches at a corner of a room's cells, for its vault to start at the rim (#303): as far
   * as the column drawn there reaches (`piers`), or 0 where none is, or where the corner is beside an octagon, whose
   * vaults meet as #82 has them, or on a light well, whose shaft is cut through its vault where that vault always was,
   * or against a wall under a vault only a storey high, or in a room with a stair, where what is up by the vault is the stair's and the clock's.
   */
  private reachAt(room: Room, floor: number, at: Point): number {
    const key = `${room.id} ${floor} ${pointKey(at)}`;
    let reach = this.reaches.get(key);
    if (reach === undefined) {
      reach = 0;
      const round = room.cells.map((id) => this.storeys.cells.get(id)!).filter(({ sides }) => sides.some(({ from }) => pointKey(from) === pointKey(at)));
      const isPlain = round.every(({ cell, centre }) => {
        if (cell.shape === 'octagon') return false;
        const i = cell.outline.findIndex((p) => pointKey(p) === pointKey(at));
        if (i < 0) return false;
        const n = cell.outline.length;
        // Not pushed in beside an octagon, nor at the outer end of such a side.
        return [cell.outline[(i + n - 1) % n], cell.outline[(i + 1) % n]].every((other) => Math.abs((other[0] - at[0]) * (centre[1] - at[1]) - (other[1] - at[1]) * (centre[0] - at[0])) > 1e-6);
      });
      const isOnWell = floor === 0 && round.some(({ id }) => this.wells.has(id));
      if (isPlain && !isOnWell && round.length > 0 && !this.isWideHall(round[0].id, floor) && room.kind !== 'stairTower' && room.kind !== 'straightStair' && room.kind !== 'stairwell') {
        if (this.reachWalls?.floor !== floor) this.reachWalls = { floor, walls: wallsAt(this.storeys, floor) };
        const isFree = (this.reachWalls.walls.get(pointKey(at)) ?? new Set()).size === 0;
        // Against a wall under a storey's own vault, what stands by the wall needs the room under the vault that it had,
        // and the vault there still starts in the column's middle.
        const isLow = floor - room.floor + 1 === 1;
        if (isFree || !isLow) reach = hasCompoundPillars(room) ? abacusReach(isFree ? FREE_PILLAR : WALL_PILLAR) : (isFree ? COLUMN : PIER) + CAPITAL_FLARE;
      }
      this.reaches.set(key, reach);
    }
    return reach;
  }
  private reachWalls?: { floor: number; walls: WallsAt };

  /** The heads of the columns drawn so far, for tests. */
  readonly heads: DrawnHead[] = [];
  private readonly headsAt = new Map<string, Head>();

  /** The head of a column at a corner of a room's cells, under the feet of all the ribs over it from all of them (heads.ts). */
  private headAt(room: Room, floor: number, at: Point, floorsHigh: number): Head {
    const key = `${room.id} ${floor} ${pointKey(at)}`;
    let head = this.headsAt.get(key);
    if (!head) {
      const feet = room.cells.flatMap((id) => {
        const { cell, sides, centre } = this.storeys.cells.get(id)!;
        if (!sides.some(({ from }) => pointKey(from) === pointKey(at))) return [];
        const isOpen = openEdges(cell.outline, sides, (beyond) => this.storeys.at(floor, beyond) === room);
        return ribFeetAt(cell.outline, centre, floorsHigh, isOpen, at);
      });
      head = headUnder(feet, vaultHeights(floorsHigh).springing);
      this.headsAt.set(key, head);
    }
    return head;
  }

  private floorAndCeiling(maker: MeshMaker, { id, cell, sides, centre }: PlanCell, floor: number, room: Room, isVaulted: boolean, isTopStorey: boolean) {
    const base = (floor - 1) * FLOOR;
    if (floor === room.floor) {
      if (room.kind === 'courtyard') {
        if (!isPaved(this.storeys, id)) return;
        const well = this.wells.get(id);
        if (!well) maker.level('Flagstone floor', centre, cell.outline, base + 0.01);
        // Paving goes in under the kerb.
        else for (const piece of cutOut(cell.outline, [well.cut])) maker.face('Flagstone floor', piece.map(([x, y]) => [x, y, base + 0.01]));
        return;
      }
      const sunk = room.floor === 1 ? this.storeys.sunken.get(id) : undefined;
      // Steps into a sunken hall are the stairs' feature's.
      if (!sunk?.steps) {
        const [made, height] = [this.floorOf(room), base + (room.openToSky ? 0.01 : 0) - (sunk?.depth ?? 0)];
        if (made === 'Slab floor') laySlabs(maker, centre, cell.outline, height);
        else maker.level(made, centre, cell.outline, height);
      }
    }
    if (room.openToSky || !isTopStorey) return;
    const over = this.vaultOver(room, floor, cell.id);
    if (over) undersideOf(maker, over, centre, cell.outline);
    else if (isVaulted) {
      const floorsHigh = floor - room.floor + 1;
      const isOpen = openEdges(cell.outline, sides, (beyond) => this.storeys.at(floor, beyond) === room);
      const well = floor === 0 ? this.wells.get(id) : undefined;
      const into = well ? new MeshMaker() : maker;
      const isStair = room.kind === 'stairTower' || room.kind === 'straightStair';
      vault(into, cell.outline, centre, base, isStair ? 1 : floorsHigh, isOpen, isStair ? undefined : (at) => this.reachAt(room, floor, at));
      if (well) maker.addOutside(into.finish(), [well.cut]);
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
      // Beside a great arch, the arch's own face ends it.
      if (isBuilt(storeys.at(floor, side.beyond)) || this.undersides.has(`${floor} ${side.beyond}`)) continue;
      const width = side.length - 2 * PIER;
      const hole: Hole | undefined = side.length < 0.9 ? undefined : { width, springing: FLOOR - 0.22 - width / 2, top: FLOOR - 0.22, sill: 0 };
      const over = storeys.at(floor + 1, side.beyond);
      // A landing in the open is a plain slab, and leaves this side to be seen.
      const isShared = isRoom(over) && over.floor === floor + 1 && !isLanding(this.plan, floor + 1, side.beyond!) && !isTimber(this.drawnBridges, floor + 1, side.beyond);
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

  /** The same for a wall's piers, which over a gorge end where the vault under them begins. */
  private wallFootAt([x, y]: Point): number {
    const { channel } = this.plan;
    if (this.storeys.isOverRoom([x, y])) return OVER_ROOM;
    if (channel?.lowest !== 1) return FOOTING;
    const over = [[1, 1], [1, -1], [-1, 1], [-1, -1]].every(([s, t]) => this.storeys.isOverChannel(this.storeys.cellAt(x + s * 0.1, y + t * 0.1)));
    return over ? 0 : FOOTING;
  }

  /** Paving on the way to each gate. */
  private pave({ cell, centre }: PlanCell) {
    if (isPaved(this.storeys, cell.id)) this.outsideMaker(centre).level('Flagstone floor', centre, cell.outline, 0.01);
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
    for (const { room, cell, side, foot, top, width, isCurtained, isClear } of this.windows) add(room, this.storeys.cells.get(cell)!.sides[side], foot, top, width, isCurtained ? ASLEEP.letsIn : isClear ? SPIRAL_WINDOWS.letsIn : undefined);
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
    for (const { well: { room, at, half }, foot } of this.wells.values()) {
      if (!sources.has(room)) sources.set(room, []);
      sources.get(room)!.push({ at: [...at, foot], inward: [0, 0], isOverhead: true, area: 4 * half * half * DOWN_A_WELL });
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

/** A spiral stair's openings into the room beside it (#213): on so many of a turn's walls, so far over the step, as tall, no nearer the floor above, and too narrow for anybody (`BODY_RADIUS`). */
const middleOf = ({ from, to }: { from: Point; to: Point }): Point => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];

/** Each wall of a spiral stair is in sight from the steps up to so far before it round the turn, and so far past it. */
/** How many ways of choosing a turn's walls are tried, to make it unlike the others. */
const CHOICES = 32;
const SEEN = { ahead: (3 * Math.PI) / 8 - 0.02, behind: Math.PI / 8 - 0.01 } as const;
const PEEPS = { over: 0.55, tall: 0.55, under: 0.12, width: 0.2, lowest: 0.1 } as const;

/** A spiral stair's niches (#213): on every wall of a turn that has no window or opening, so far over the step, as tall, no nearer the floor above, and as wide. */
const NICHES = { over: 0.4, tall: 0.75, under: 0.12, width: 0.46, lowest: 0.1 } as const;

/** A spiral stair's windows (#213): how much more of the sky they let in than glass would, having none (with what their splay throws down on the steps); on so many of a turn's floors, so far over the step before the wall, as tall, and within these. */
const SPIRAL_WINDOWS = { letsIn: 1.8, share: 0.5, over: 0.5, tall: 0.72, lowestFoot: 0.3, highestFoot: 1.18, top: 1.92 } as const;
