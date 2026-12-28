// What stands in the castle's courts and before its gates, as plain data: which piece, how large and where. Nothing stands
// on a route, near a door, or against a wall, and a player can still get from every door of a court to every other.
import { walksOf } from './askedRooms';
import { BENCH, fitBench, fitFlowerBed, fitHedge, fitPath, fitRound, HEDGE, OF_THE_HOUSE, reachOf, STATUE_FIGURES, TOPIARY_SHAPES, type GardenModel, type RoundKind } from '../gardenFitting';
import type { Room } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { isInStone } from '../houses';
import { BODY_RADIUS } from '../player/measures';
import { OUTDOORS, type Doors } from './doors';
import { entrancesOf, groundFall, isUnderEntrance, moatDepth, moatOf, outerStone, outOfFrame, PATH, type Entrance } from './entrances';
import { HALF_WALL } from './measures';
import type { Railings } from './railings';
import { isIndoors, type PlanCell, type Side, type Storeys, type WayKind } from './storeys';

export interface GardenPiece {
  model: GardenModel;
  /** Its middle in plan, on the ground. */
  at: Point;
  /** A fountain that a machine feeds, which draws its water (docs/MACHINES.md). */
  isFed?: true;
  /** The way its front faces, in radians anticlockwise from the plan's x. A bench, a hedge or a path runs across that. */
  facing: number;
  /** How far its ground lies below the castle's own, as before a porch's steps, or over it, below 0. */
  fall?: number;
  /** How far the stone under it goes into the ground, where that may lean away. */
  footing?: number;
}

/** A stretch of ground that something stands or lies on: all within `radius` of the line between two places. */
export interface Covered { from: Point; to: Point; radius: number }

export interface Garden { pieces: GardenPiece[]; covered: Covered[] }

/** The narrowest fountain that the waterworks have: 1.3 m. */
const SMALLEST_FED = 0.65;

export interface GardenOptions {
  storeys: Storeys;
  chance(name: string): number;
  isPaved(cell: string): boolean;
  doors: Doors;
  railings: Railings;
  /** The middles of the piers that stand on the ground. */
  piers: readonly Point[];
}

/** Between a wall's face, with the piers along it, and the nearest side of a piece: room to walk past. */
const ROUND_WALLS = 0.34;
/** How far a pier stands out past the middle of its wall. */
const PIER_OUT = 0.19;
/** A pier under a great arch or a bridge reaches this far from its middle, at most. */
const PIER_FOOT = 0.35;
/** Clear all round the middle of every way into a court. */
const ROUND_WAYS = 0.95;
/** The same in the garden of a cloister, which is small, and its ways in the middles of its sides: enough to walk round its centrepiece. */
const ROUND_CLOISTER_WAYS = 0.42;
const BETWEEN_PIECES = 0.5;
const ROUTE_CLEAR = 0.45;
/** The grid on which it is checked that a court can still be walked through. */
const STEP = 0.15;
/** A garden path, and the way through a hedge where it goes in. */
const PATH_WIDE = 0.56;
const HEDGE_GAP = 0.86;
/** A court with this many cells of grass has a garden laid out in it. */
const GARDEN_CELLS = 4;
/** Off a channel's bank by this much there may be no level ground. */
const BANK = 2;

/** Ways that are seen through and not walked through. */
const BARRED: readonly WayKind[] = ['grille', 'greatGrille', 'railing', 'railingOnBase', 'cloisterArch'];

/** Beside the start of a road, or a moat's bank, the ground can be a little sunk, and lean. What stands there has a footing this deep. */
const BY_ROAD = 0.3;
/** From the middle of one of the castle's cells to about where its walls stand, as the land counts it (`ground.ts`). */
const STONE_REACH = 1.1;

/** A beast or a bird now and then, among the plainer shapes. */
export const topiaryShape = (roll: number): (typeof TOPIARY_SHAPES)[number] => (roll < 0.3 ? 'Cone' : roll < 0.52 ? 'Ball' : roll < 0.75 ? 'Spiral' : roll < 0.93 ? 'Tiers' : 'Bear');

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const plus = (a: Point, b: Point, by = 1): Point => [a[0] + b[0] * by, a[1] + b[1] * by];
const middleOf = ({ from, to }: { from: Point; to: Point }): Point => [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];

export function fromLine(at: Point, { from, to }: { from: Point; to: Point }): number {
  // Asked hundreds of thousands of times for a court, so it makes no lists.
  const x = at[0];
  const y = at[1];
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const long = dx * dx + dy * dy;
  const share = long > 0 ? Math.min(1, Math.max(0, ((x - from[0]) * dx + (y - from[1]) * dy) / long)) : 0;
  return Math.hypot(x - from[0] - dx * share, y - from[1] - dy * share);
}

/** The ground a piece stands on. */
export function groundOf({ model, at, facing }: GardenPiece): Covered {
  const { kind, width, height } = model;
  const isLaid = kind === 'Garden path' || kind === 'Flower bed' || kind === 'Knot garden';
  if (!isLaid && kind !== 'Hedge' && kind !== 'Stone bench') return { from: at, to: at, radius: reachOf(model) };
  const deep = (isLaid ? height : HEDGE.depth) / 2;
  const half = Math.max(0, width / 2 - (kind === 'Garden path' ? 0 : deep));
  const along: Point = [-Math.sin(facing), Math.cos(facing)];
  return { from: plus(at, along, -half), to: plus(at, along, half), radius: deep };
}

const isSolid = ({ model }: GardenPiece) => model.kind !== 'Garden path';

export function layGardens({ storeys, chance, isPaved, doors, railings, piers }: GardenOptions): Garden {
  const { plan } = storeys;
  const pieces: GardenPiece[] = [];
  /** The routes' straight lines from cell to cell on the ground. */
  const routes = walksOf(plan).flatMap((route) => route.slice(1).flatMap((spot, i): { from: Point; to: Point }[] =>
    (spot.floor === 1 && route[i].floor === 1 ? [{ from: storeys.cells.get(route[i].cell)!.centre, to: storeys.cells.get(spot.cell)!.centre }] : [])));
  /** Door leaves that stand open outside. */
  const leaves = doors.pieces.filter(({ room, at: [, , z] }) => room === OUTDOORS && z < 0.5).map(({ at: [x, y], block }): Covered => ({ from: [x, y], to: [x, y], radius: (block?.width ?? 0.9) / 2 }));
  /** Railings, their posts and stone, the gates of forecourts, which stand open, and the piers that carry what is overhead. */
  const rails = [...piers.map((at): Covered => ({ from: at, to: at, radius: PIER_FOOT })), ...railings.pieces.map(({ at: [x, y], facing, block }): Covered => {
    const half = (block?.width ?? 0) / 2;
    const along: Point = [-Math.sin(facing), Math.cos(facing)];
    return { from: plus([x, y], along, -half), to: plus([x, y], along, half), radius: (block?.to ?? 0) };
  })];
  const isOffRails = (at: Point, reach: number) => rails.every((rail) => fromLine(at, rail) > rail.radius + reach + ROUND_WALLS);
  const pick = <T>(name: string, items: readonly T[]): T => items[Math.floor(chance(name) * items.length)];

  const isOnBank = ([x, y]: Point) => {
    const { channel } = plan;
    return channel !== undefined && Math.abs(x * Math.sin(channel.angle) - y * Math.cos(channel.angle)) < channel.halfWidth + BANK;
  };
  const overlaps = (at: Point, reach: number, others: readonly GardenPiece[], apart: number) =>
    others.some((other) => isSolid(other) && fromLine(at, groundOf(other)) < groundOf(other).radius + reach + apart);
  const isOffRoutes = (at: Point, reach: number) => routes.every((line) => fromLine(at, line) > reach + ROUTE_CLEAR);

  /** Statues, in order of the figures so that no two alike stand in one place; some have lost a part. */
  const statueOf = (name: string, k: number, space: number, isGarth = false): GardenModel | undefined => {
    const model = fitRound('Statue', { width: space, height: 2.2 });
    // A house has its own animal, but in the garden of a cloister.
    if (model && isInStone(plan.recipe.house) && !isGarth) return { ...model, design: OF_THE_HOUSE };
    const first = Math.floor(chance(`figure ${name}`) * STATUE_FIGURES.length);
    return model && { ...model, design: STATUE_FIGURES[(first + k) % STATUE_FIGURES.length], isWorn: chance(`worn ${name} ${k}`) < 0.35 };
  };

  function layCourt(room: Room) {
    const isGarth = plan.cloisters.some(({ garth }) => garth === room.id);
    /** The waterworks have a fountain in the first cloister's garden. */
    const isFed = (room.id === plan.cloisters[0]?.garth && ['waterworks', 'all'].includes(plan.recipe.machine)) || undefined;
    const own = new Set(room.cells);
    const cells = room.cells.map((id) => storeys.cells.get(id)!);
    const sides = cells.flatMap(({ id, sides: all }) => all.filter(({ beyond }) => beyond === undefined || !own.has(beyond)).map((side) => ({ ...side, cell: id })));
    const ways = sides.filter(({ cell, beyond, ...side }) => { const stand = storeys.standing(1, cell, { beyond, ...side }); return stand.kind === 'clear' || (stand.kind === 'wall' && stand.opening !== null && !BARRED.includes(stand.opening)); }).map(middleOf);
    /** Where tall gates stand open across it. */
    const gatesAcross = doors.crossed.filter(({ cell }) => own.has(cell)).map(({ side }) => middleOf(side));
    /** Closed gates, portcullises and railings are looked through, so nothing stands before them either. */
    const shutGates = sides.filter(({ cell, beyond, ...side }) => { const stand = storeys.standing(1, cell, { beyond, ...side }); return stand.kind === 'wall' && stand.opening !== null && BARRED.includes(stand.opening); }).map(middleOf);
    // Under a bridge there are piers, and no sky.
    const bridged = cells.filter(({ id }) => Array.from({ length: storeys.highest - 1 }, (_, i) => i + 2).some((floor) => storeys.at(floor, id) !== undefined));
    // Asked of every place on a fine grid over the court, so it makes no lists.
    const fromWalls = (at: Point) => {
      let least = Infinity;
      for (const side of sides) least = Math.min(least, fromLine(at, side));
      return least - HALF_WALL;
    };
    /**
     * Whether a place is further than `clear` from every wall, as `fromWalls(at) > clear` says: a wall whose box is further
     * off than that by a hair need not be measured.
     */
    const boxes = sides.map(({ from, to }) => [Math.min(from[0], to[0]), Math.max(from[0], to[0]), Math.min(from[1], to[1]), Math.max(from[1], to[1])] as const);
    const isClearOfWalls = (at: Point, clear: number) => {
      const reach = clear + HALF_WALL + 1e-6;
      for (let k = 0; k < sides.length; k++) {
        const [left, right, low, high] = boxes[k];
        const [dx, dy] = [Math.max(left - at[0], 0, at[0] - right), Math.max(low - at[1], 0, at[1] - high)];
        if (dx * dx + dy * dy > reach * reach) continue;
        if (!(fromLine(at, sides[k]) - HALF_WALL > clear)) return false;
      }
      return true;
    };
    const isUnderSky = (at: Point, reach: number) => bridged.every(({ centre }) => Math.hypot(at[0] - centre[0], at[1] - centre[1]) > 1.25 + reach);
    const inCourt = ([x, y]: Point) => own.has(storeys.cellAt(x, y) ?? '');
    const court: GardenPiece[] = [];

    /** Keeps all the ways in joined up, for a body as wide as the player's. */
    const takeGround = (() => {
      const [left, low] = [0, 1].map((axis) => Math.min(...cells.map(({ centre }) => centre[axis])) - 1.5);
      const [across, up] = [0, 1].map((axis) => Math.ceil((Math.max(...cells.map(({ centre }) => centre[axis])) + 1.5 - [left, low][axis]) / STEP));
      const at = (i: number): Point => [left + (i % across) * STEP, low + Math.floor(i / across) * STEP];
      const free = Array.from({ length: across * up }, (_, i) => inCourt(at(i)) && isClearOfWalls(at(i), BODY_RADIUS + PIER_OUT - HALF_WALL) && rails.every((rail) => fromLine(at(i), rail) > rail.radius + BODY_RADIUS));
      const open = Uint8Array.from(free, Number);
      /** Which stretch of free ground each way leads to; a number below 0 for a way that leads nowhere. */
      const parts = () => {
        const part = new Int32Array(open.length).fill(-1);
        return ways.map((way, number) => {
          let [start, away] = [-1, 0.9];
          const [column, row] = [Math.round((way[0] - left) / STEP), Math.round((way[1] - low) / STEP)];
          for (let r = row - 6; r <= row + 6; r++) {
            for (let c = column - 6; c <= column + 6; c++) {
              if (r < 0 || c < 0 || r >= up || c >= across || !open[r * across + c]) continue;
              const off = Math.hypot(...minus(at(r * across + c), way));
              if (off < away) [start, away] = [r * across + c, off];
            }
          }
          if (start < 0) return -1 - number;
          if (part[start] < 0) {
            const next = [start];
            part[start] = number;
            for (let i = next.pop(); i !== undefined; i = next.pop()) {
              for (const j of [i - 1, i + 1, i - across, i + across]) if (open[j] && part[j] < 0) { part[j] = number; next.push(j); }
            }
          }
          return part[start];
        });
      };
      const before = parts();
      /** Takes the ground from under a piece, if that cuts no way off from another. */
      return (piece: GardenPiece): boolean => {
        const ground = groundOf(piece);
        const reach = ground.radius + BODY_RADIUS + 0.03;
        const taken: number[] = [];
        const [rows, columns] = [1, 0].map((axis) => [Math.min(ground.from[axis], ground.to[axis]) - reach, Math.max(ground.from[axis], ground.to[axis]) + reach].map((v) => Math.round((v - [left, low][axis]) / STEP)));
        for (let r = Math.max(0, rows[0]); r <= Math.min(up - 1, rows[1]); r++) {
          for (let c = Math.max(0, columns[0]); c <= Math.min(across - 1, columns[1]); c++) {
            const i = r * across + c;
            if (open[i] && fromLine(at(i), ground) < reach) { open[i] = 0; taken.push(i); }
          }
        }
        const after = parts();
        const isFine = before.every((part, i) => part < 0 || (after[i] >= 0 && after[i] === after[part]));
        if (!isFine) for (const i of taken) open[i] = 1;
        return isFine;
      };
    })();

    /** Stands a piece there if there is room for it. */
    const stand = (model: GardenModel | undefined, at: Point, facing: number, apart = BETWEEN_PIECES): boolean => {
      if (!model) return false;
      const reach = reachOf(model);
      const piece = { model, at, facing };
      if (fromWalls(at) < reach + ROUND_WALLS || !isOffRails(at, reach) || !inCourt(at) || !isUnderSky(at, reach) || isOnBank(at) || !isOffRoutes(at, reach)
        || [...ways, ...gatesAcross, ...shutGates].some((way) => Math.hypot(at[0] - way[0], at[1] - way[1]) < reach + (isGarth ? ROUND_CLOISTER_WAYS : ROUND_WAYS))
        || leaves.some((leaf) => fromLine(at, leaf) < leaf.radius + reach + 0.4) || overlaps(at, reach, court, apart) || !takeGround(piece)) return false;
      court.push(piece);
      return true;
    };

    const inner = cells.filter(({ id }) => !isPaved(id));
    const centroid = cells.reduce<Point>((sum, { centre }) => plus(sum, centre, 1 / cells.length), [0, 0]);
    const nearest = (all: readonly Point[], to: Point) => [...all].sort((a, b) => Math.hypot(...minus(a, to)) - Math.hypot(...minus(b, to)));
    /** The middles of cells, and the places between two or four of them. */
    const places = [...new Map(cells.flatMap(({ centre, sides: all }) => [centre, ...all.flatMap(({ from, to, beyond }) => (beyond && own.has(beyond) ? [middleOf({ from, to }), from] : []))]).map((at) => [at.map((v) => v.toFixed(2)).join(), at] as const)).values()];
    const facingFor = ([x, y]: Point): number => {
      // Towards the nearest way in, by quarter turns of the castle's own diagonals.
      const [way] = nearest(ways, [x, y]);
      return way ? Math.round((Math.atan2(way[1] - y, way[0] - x) - Math.PI / 4) / (Math.PI / 2)) * (Math.PI / 2) + Math.PI / 4 : Math.PI / 4;
    };

    /** The large piece in the middle: as grand as there is room for. */
    const standCentre = (candidates: readonly Point[]): Point | undefined => {
      for (const at of candidates) {
        const space = 2 * (fromWalls(at) - ROUND_WALLS);
        const grand: GardenModel | undefined = !isFed && space > 2.1 && chance(`grand ${room.id}`) < (pieces.some(({ model }) => model.kind === 'Tiered fountain') ? 0.3 : 0.8) ? fitRound('Tiered fountain', { width: Math.min(space, 2.5), height: 9 }) : undefined;
        const others = (['Basin fountain', 'Well', 'Statue', 'Basin fountain'] as const);
        const first = isFed ? 0 : Math.floor(chance(`centre ${room.id}`) * others.length);
        const smaller = others.map((_, k) => others[(first + k) % others.length]).map((kind) => (kind === 'Statue' ? statueOf(`centre ${room.id}`, 0, 0.72, isGarth)
          : fitRound(kind, { width: Math.min(space, kind === 'Well' ? 0.95 : 1.5), height: 9 })));
        // One that a machine feeds is had in a smaller garden, too.
const [wide, tall] = [Math.min(space, 1.5) * 0.92, 0.45];
        const small: GardenModel | undefined = isFed && wide >= SMALLEST_FED ? { kind: 'Basin fountain', width: wide, height: wide * tall } : undefined;
        for (const model of [grand, small, ...smaller]) if (stand(model, at, facingFor(at))) return at;
      }
      return undefined;
    };

    /** A bench that faces the middle, as long as there is room for. */
    const standBench = (at: Point, heart: Point | undefined, apart: number) => {
      const facing = heart ? Math.atan2(heart[1] - at[1], heart[0] - at[0]) : facingFor(at);
      return [0.85, BENCH.least].some((long) => stand(fitBench(long), at, facing, apart));
    };

    /** A bed of flowers, as large as there is room for. */
    const standBed = (at: Point, name: string, apart: number) => {
      const version = Math.floor(chance(`planting ${name}`) * 4);
      const edging = pick(`edging ${room.id}`, ['Box', 'Stone'] as const);
      return [[1.3, 0.8], [0.9, 0.6], [0.6, 0.6]].some(([width, depth]) => { const model = fitFlowerBed({ width, depth }, edging); return stand(model && { ...model, version }, at, facingFor(at), apart); });
    };

    // A court whose grass is mostly under a great arch is no garden, but there can be room beside that.
    if (inner.filter(({ centre }) => isUnderSky(centre, 0)).length >= GARDEN_CELLS) layGarden();
    if (court.length === 0) {
      const byRoom = [...places].filter((at) => fromWalls(at) > (isGarth ? 0.7 : 0.8)).sort((a, b) => fromWalls(b) - fromWalls(a) || Math.hypot(...minus(a, centroid)) - Math.hypot(...minus(b, centroid)));
      const heart = standCentre(byRoom.slice(0, 6));
      // The garden of a small cloister has space for a small one only, in its very middle.
      if (isGarth && !heart) {
        const kinds = ['Bird bath', 'Sundial', 'Urn'] as const;
        const first = Math.floor(chance(`garth ${room.id}`) * kinds.length);
        const middles = [...byRoom].sort((a, b) => Math.hypot(...minus(a, centroid)) - Math.hypot(...minus(b, centroid)));
        middles.some((at) => kinds.some((_, k) => stand(smallPiece(kinds[(first + k) % kinds.length], room.id), at, facingFor(at))));
      }
      // A few smaller things about the rest of it.
      const most = Math.floor(cells.length / 5);
      let stood = 0;
      const small = ['Stone bench', 'Flower bed', 'Bird bath', 'Rose bush', 'Urn', 'Topiary', 'Planter', 'Rose bush', 'Sundial', 'Flower bed', 'Pillar'] as const;
      for (const at of [...places].sort((a, b) => chance(`place ${room.id} ${a}`) - chance(`place ${room.id} ${b}`))) {
        if (stood >= most) break;
        const kind = pick(`small ${room.id} ${stood}`, small);
        if (kind === 'Stone bench' ? standBench(at, heart, 0.7) : kind === 'Flower bed' ? standBed(at, `${room.id} ${stood}`, 0.6) : stand(smallPiece(kind, `${room.id} ${stood}`), at, facingFor(at), 1.1)) stood++;
      }
    }
    pieces.push(...court.map((piece) => (isFed && piece.model.kind === 'Basin fountain' ? { ...piece, isFed } : piece)));

    /** Paths from a piece in the middle out to the paving, a low hedge round the grass, and something in each bed. */
    function layGarden() {
      const grass = new Map(inner.map((cell) => [cell.id, cell]));
      const open = inner.filter(({ centre }) => isUnderSky(centre, 0.9));
      // The cell with the most grass round it.
      const depth = ({ centre }: PlanCell) => Math.min(...cells.filter(({ id }) => !grass.has(id)).map((cell) => Math.hypot(...minus(cell.centre, centre))));
      const middle = open.map(({ centre }) => ({ centre, deep: depth(storeys.cells.get(storeys.cellAt(...centre)!)!) }))
        .sort((a, b) => b.deep - a.deep || Math.hypot(...minus(a.centre, centroid)) - Math.hypot(...minus(b.centre, centroid))).map(({ centre }) => centre);
      const heart = standCentre(middle.slice(0, 5));
      const onPath = new Set<string>();
      /** The sides of the grass that a path goes through. */
      const crossed = new Set<string>();
      const sideKey = ({ from, to }: Side) => [from, to].map((p) => p.map((v) => v.toFixed(2)).join()).sort().join(' ');
      if (heart) {
        const design = chance(`path ${room.id}`) < 0.6 ? 'Gravel' as const : 'Flags' as const;
        const start = storeys.cells.get(storeys.cellAt(...heart)!)!;
        onPath.add(start.id);
        const core = groundOf(court[court.length - 1]).radius;
        for (let quarter = 0; quarter < 4; quarter++) {
          const way = Math.PI / 4 + (quarter * Math.PI) / 2;
          const along: Point = [Math.cos(way), Math.sin(way)];
          let [cell, end] = [start, start.centre];
          const walked: string[] = [];
          for (;;) {
            const side = cell.sides.find((one) => { const [dx, dy] = minus(middleOf(one), cell.centre); return one.length > 1.5 && Math.cos(Math.atan2(dy, dx) - way) > 0.999; });
            if (!side?.beyond || !own.has(side.beyond)) { end = cell.centre; walked.length = 0; break; }
            end = middleOf(side);
            if (!grass.has(side.beyond)) { crossed.add(sideKey(side)); break; }
            cell = grass.get(side.beyond)!;
            walked.push(cell.id);
          }
          walked.forEach((id) => onPath.add(id));
          const length = Math.hypot(...minus(end, heart)) - core * 0.92;
          if (length < 0.3 || end === start.centre) continue;
          const model = fitPath({ width: design === 'Flags' ? 0.6 : PATH_WIDE, length }, design);
          if (model) court.push({ model, at: plus(heart, along, core * 0.92 + length / 2), facing: way + Math.PI / 2 });
        }
      }

      // The hedge, a little inside the edge of the grass, with a gap for each path.
      const inset = HEDGE.depth / 2 + 0.1;
      for (const cell of open) {
        for (const side of cell.sides) {
          if (side.beyond && grass.has(side.beyond) || side.length < 0.9) continue;
          const [ux, uy] = [(side.to[0] - side.from[0]) / side.length, (side.to[1] - side.from[1]) / side.length];
          const inwards: Point = [-uy, ux];
          const isGap = crossed.has(sideKey(side));
          const usable = side.length - 2 * (inset + 0.12);
          const run = isGap ? (usable - HEDGE_GAP) / 2 : usable;
          for (const shift of isGap ? [-1, 1] : [0]) {
            const at = plus(plus(middleOf(side), inwards, inset), [ux, uy], shift * (HEDGE_GAP + run) / 2);
            const model = fitHedge(run);
            if (model) stand({ ...model, version: Math.floor(chance(`hedge ${at}`) * 5) }, at, Math.atan2(inwards[1], inwards[0]), -0.05);
          }
          // A clipped bush in a tub, or an urn, at every other corner of it.
          if (chance(`corner ${room.id} ${side.from}`) < 0.4) stand(smallPiece('Planter', `${room.id} corner`), plus(plus(side.from, inwards, inset + 0.04), [ux, uy], inset + 0.04), Math.atan2(inwards[1], inwards[0]), 0.02);
        }
      }

      const kinds = ['Flower bed', 'Stone bench', 'Topiary', 'Bird bath', 'Rose bush', 'Statue', 'Flower bed', 'Sundial', 'Topiary', 'Urn', 'Rose bush', 'Pillar', 'Planter'] as const;
      const turn = Math.floor(chance(`beds ${room.id}`) * kinds.length);
      const used = new Map<string, number>();
      let k = 0;
      for (const { id, centre } of nearest(open.map((cell) => cell.centre), heart ?? centroid).map((at) => storeys.cells.get(storeys.cellAt(...at)!)!)) {
        if (onPath.has(id) || chance(`bed ${id}`) < 0.3) continue;
        const facing = heart ? Math.atan2(heart[1] - centre[1], heart[0] - centre[0]) : facingFor(centre);
        // The next kind in turn that there is room for, and no more than two of a kind.
        const next = kinds.findIndex((_, i) => {
          const kind = kinds[(turn + k + i) % kinds.length];
          const many = used.get(kind) ?? 0;
          if (many >= 2 || !(kind === 'Stone bench' ? standBench(centre, heart, 0.3) : kind === 'Flower bed' ? standBed(centre, id, 0.25)
            : stand(kind === 'Statue' ? statueOf(`bed ${room.id}`, k + i, 0.62, isGarth) : smallPiece(kind, id), centre, facing, 0.3))) return false;
          used.set(kind, many + 1);
          return true;
        });
        if (next >= 0) k += next + 1;
      }
    }
  }

  function smallPiece(kind: Exclude<RoundKind, 'Statue' | 'Well' | 'Tiered fountain' | 'Basin fountain' | 'Rose arbour'>, name: string): GardenModel | undefined {
    const version = Math.floor(chance(`version ${name}`) * 3);
    const [width, height] = { 'Bird bath': [0.42, 0.5], Sundial: [0.5, 0.58], Urn: [0.36, 0.64], Planter: [0.4, 0.7], Pillar: [0.4, 1.5 + 0.35 * version], 'Rose bush': [0.46, 0.46], Topiary: [0.5, 1] }[kind];
    const model = fitRound(kind, { width, height });
    return model && { ...model, version, ...(kind === 'Pillar' && { design: pick(`pillar ${name}`, ['Whole', 'Broken', 'Broken', 'Stump']) }),
      ...(kind === 'Rose bush' && { design: pick(`rose ${name}`, ['Pink', 'White']) }), ...(kind === 'Topiary' && { design: topiaryShape(chance(`topiary ${name}`)) }) };
  }

  // Before the gates.

  const isBridgedOver = (id: string) => Array.from({ length: storeys.highest - 1 }, (_, i) => i + 2).some((floor) => storeys.at(floor, id) !== undefined);
  const moat = moatOf(plan);
  const stone = moat ? [...storeys.cells.values()].filter(({ id }) => storeys.isInside(id)).map(({ centre }): [Point, number] => [centre, STONE_REACH]).concat(outerStone(plan)) : [];
  /** Whether it is in the moat, or so near that the ground there may lean towards it. */
  const isByMoat = (at: Point, reach: number) => {
    if (!moat) return false;
    const away = Math.min(...stone.map(([[x, y], radius]) => Math.hypot(at[0] - x, at[1] - y) - radius));
    return moatDepth(plan, moat, away - reach, ...at) > 0;
  };
  /** Whether a place outside is open level ground, clear of the castle. */
  const isForecourt = (at: Point, reach: number) => {
    for (let k = 0; k < 8; k++) {
      const spot = plus(at, [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)], reach + 0.55);
      const id = storeys.cellAt(...spot);
      if (id !== undefined && (storeys.isInside(id) || isBridgedOver(id))) return false;
      if (Math.abs(groundFall(plan, ...spot) - groundFall(plan, ...at)) > 0.01) return false;
    }
    return !isUnderEntrance(plan, ...at, reach + 0.3) && !isByMoat(at, reach) && !isOnBank(at) && isOffRoutes(at, reach) && isOffRails(at, reach) && leaves.every((leaf) => fromLine(at, leaf) > leaf.radius + reach + 0.4) && !overlaps(at, reach, pieces, 0.3);
  };

  /**
   * The pairs that stand before a gate, each as two places in its entrance's frame, and how far along the wall what is left
   * of an older building stands. They keep near the start of the road, where it is still level and hardly bends: only the
   * land knows which way it goes on.
   */
  function placesBefore({ kind, bridge, barbican }: Entrance, isRailed: boolean): { pairs: { places: [Point, Point]; footing?: number }[]; row: number[] } {
    const across = (out: number, aside: number, footing = 0): { places: [Point, Point]; footing: number } => ({ places: [[-aside, out], [aside, out]], footing });
    if (barbican) {
      // Before its own gate, which is in its side, and in its court, facing whoever comes in by that.
      const { side, halfWidth, gateOut } = barbican;
      // On a crag or by a gorge it stands near the edge of the rock, and the ground falls away before that gate.
      const isByEdge = plan.recipe.siteKind === 'crag' || plan.recipe.siteKind === 'gorge';
      return { row: [], pairs: [
        ...(isByEdge ? [] : [{ places: [[side * (halfWidth + 1.85), gateOut - 2.15], [side * (halfWidth + 1.85), gateOut + 2.15]] as [Point, Point], footing: BY_ROAD }]),
        { places: [[-side * 2.2, gateOut - 1.4], [-side * 2.2, gateOut + 1.1]], footing: BY_ROAD },
      ] };
    }
    // On the moat's far bank, beside the end of the bridge.
    if (bridge) return { pairs: [across(bridge.to + 1.1, 2.1, BY_ROAD)], row: [] };
    // At the foot of a porch's steps, beside its path.
    if (kind === 'porch') return { pairs: [across(7.4, PATH.halfWidth + 0.9), across(9.1, PATH.halfWidth + 0.9)], row: [4.6, 6.1, 7.6, 9.1] };
    // Clear of a gatehouse's towers. Between those and the rails there is no room.
    if (kind === 'gatehouse') return { pairs: isRailed ? [across(6.2, 1.6)] : [across(4.7, 1.6), across(6.4, 1.6)], row: isRailed ? [5.4, 6.9, 8.4] : [4.9, 6.4, 7.9, 9.4] };
    // Where a plain gate's land is railed in, two pairs stand inside and one before its gates.
    return { pairs: (isRailed ? [1.9, 3.5, 6.2] : [2.1, 3.9, 5.7]).map((out) => across(out, 1.28)), row: isRailed ? [2.9, 5.3, 6.8, 8.3] : [3.4, 4.9, 6.4, 7.9] };
  }

  function layForecourt(name: string, entrance: Entrance, isRailed: boolean) {
    const { pairs, row } = placesBefore(entrance, isRailed);
    // Pairs that match, to either side of the way in. They face each other across it.
    const kind = pick(`avenue ${name}`, entrance.kind === 'porch' ? ['Statue', 'Topiary', 'Urn', 'Topiary'] as const : ['Statue', 'Pillar', 'Planter', 'Urn', 'Statue'] as const);
    pairs.forEach(({ places, footing = 0 }, k) => {
      const model = kind === 'Statue' ? statueOf(`avenue ${name}`, k, 0.6) : smallPiece(k === 2 && kind === 'Pillar' ? 'Urn' : kind, `avenue ${name}`);
      if (!model) return;
      const [one, other] = places.map((place) => outOfFrame(entrance, ...place));
      const pair = ([[one, other], [other, one]] as const).map(([at, facing], i): GardenPiece => ({
        at, facing: Math.atan2(facing[1] - at[1], facing[0] - at[0]), fall: groundFall(plan, ...at), footing,
        // Time has not been even-handed: one of a pair of pillars may have come down.
        model: kind === 'Pillar' && model.kind === 'Pillar' ? { ...model, design: chance(`fallen ${name} ${k} ${i}`) < 0.35 ? 'Broken' : 'Whole', version: (model.version! + k) % 3 } : model,
      }));
      if (pair.every(({ at, model: own }) => isForecourt(at, reachOf(own)))) pieces.push(...pair);
    });
    // On one side, or both, the last pillars of some older building, in a row before the wall.
    for (const side of [-1, 1]) {
      if (chance(`old row ${name} ${side}`) > 0.55) continue;
      for (const [k, along] of row.entries()) {
        const roll = chance(`old pillar ${name} ${side} ${k}`);
        const model = fitRound('Pillar', { width: 0.46, height: 2.1 })!;
        const own = { ...model, design: roll < 0.2 ? 'Whole' : roll < 0.65 ? 'Broken' : 'Stump', version: Math.floor(roll * 30) % 3 };
        const at = outOfFrame(entrance, side * along, 1.55);
        if (roll < 0.92 && isForecourt(at, reachOf(own) + 0.25)) pieces.push({ model: own, at, facing: Math.atan2(entrance.out[1], entrance.out[0]) });
      }
    }
  }

  // Not where stairs held up by magic stand in the open, which counts as a court.
  const underStairs = new Set(plan.stairwells.map(({ id }) => id));
  for (const room of plan.rooms) if (!underStairs.has(room.id) && room.kind === 'courtyard' && room.floor === 1 && !isIndoors(room)) layCourt(room);
  plan.gates.forEach((gate, i) => { if (gate.floor === 1) layForecourt(String(i), entrancesOf(plan)[i], railings.forecourts.some((one) => one.gate === i)); });
  return { pieces, covered: pieces.map(groundOf) };
}

