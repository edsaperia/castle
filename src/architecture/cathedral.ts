// A small cathedral on the sketch grid: a nave of tilted squares with aisles, transepts, an octagonal crossing tower
// and a three-quarter octagon for an apse. "East" is up and to the right in plan, along the grid's diagonal, because a
// row of tilted squares runs that way.
import { completeCells, H, makeCutMap, type Cell, type Point } from '../grid/grid';
import { arcadeOpening, cellWalls, doorway, lancet, type Opening } from './arches';
import { buttress, flyingButtress } from './buttresses';
import { FLOOR_HEIGHT as FLOOR, LONG_EDGE, WALL_THICKNESS } from './measures';
import { covering, prism, slopedPrism, upright, type Part } from './parts';
import { along, distance, edgesOf, insetOutline, sidesOf } from './plan';
import { broachSpire, octagonalSpire, pinnacles } from './spires';
import { ribVault } from './vaults';

export type Role = 'nave' | 'aisle' | 'transept' | 'choir' | 'crossing' | 'apse' | 'westTower';

/** Steps east and north from the crossing, in cells. */
interface Place { readonly east: number; readonly north: number }

const WEST = -4;
const HIGH: readonly Role[] = ['nave', 'transept', 'choir', 'apse'];
/** The high rooms are two floors to the vault. */
const HIGH_TOP = 2 * FLOOR;
const TOWER_FLOORS = { crossing: 4, westTower: 4 } as const;
const ROOF_RISE = 0.95 * LONG_EDGE;
/** Where the aisle's roof meets the high wall, above the aisle's eaves. */
const AISLE_ROOF_RISE = 0.3 * FLOOR;

function roleAt({ east, north }: Place): Role | undefined {
  const side = Math.abs(north);
  if (east === 0) return side === 0 ? 'crossing' : side <= 2 ? 'transept' : undefined;
  if (side === 1) return east === WEST ? 'westTower' : east > WEST && east <= 1 ? 'aisle' : undefined;
  if (side !== 0) return undefined;
  if (east < 0) return east >= WEST ? 'nave' : undefined;
  return east === 1 ? 'choir' : east === 2 ? 'apse' : undefined;
}

const placeOf = ({ u, v }: Cell): Place => ({ east: (u + v) / 2, north: (v - u) / 2 });
const centreOf = ({ u, v }: Cell): Point => [u * H, v * H];
const EAST: Point = [Math.SQRT1_2, Math.SQRT1_2];
const NORTH: Point = [-Math.SQRT1_2, Math.SQRT1_2];
const toEast = ([x, y]: Point) => x * EAST[0] + y * EAST[1];
const toNorth = ([x, y]: Point) => x * NORTH[0] + y * NORTH[1];

export interface PlannedCell { readonly cell: Cell; readonly role: Role; readonly place: Place }

/** Even cuts everywhere, but octagon cuts on the four grid squares of the crossing and three of the apse's four. */
export function cathedralPlan(): { cells: PlannedCell[]; around: Cell[] } {
  const crossing = (u: number, v: number) => (u === 0 || u === -1) && (v === 0 || v === -1);
  const apse = (u: number, v: number) => (u === 2 && v === 2) || (u === 1 && v === 2) || (u === 2 && v === 1);
  const map = makeCutMap({ u0: -7, v0: -7, columns: 12, rows: 12 }, (u, v) => (crossing(u, v) || apse(u, v) ? 'octagon' : 'even'));
  const around = completeCells(map);
  const cells = around.flatMap((cell) => {
    const place = placeOf(cell);
    const role = roleAt(place);
    return role ? [{ cell, role, place }] : [];
  });
  return { cells, around };
}

/** The cell's outline as a tilted square, for a cell the crossing's octagon bites into. */
const fullSquare = ([x, y]: Point): Point[] => [[x + H, y], [x, y + H], [x - H, y], [x, y - H]];

export function cathedral(): Part[] {
  const { cells } = cathedralPlan();
  const all = cells.map(({ cell }) => cell);
  const roles = new Map(cells.map(({ cell, role }) => [cell.id, role]));
  return cells.flatMap(({ cell, role, place }): Part[] => {
    const { outline, neighbours } = sidesOf(cell, all);
    const across = neighbours.map((id) => (id === undefined ? undefined : roles.get(id)));
    const centre = centreOf(cell);
    const parts: Part[] = [{ tone: 'floor', geometry: prism(cell.outline, -0.06, 0.01) }];
    const walls = (floor: number, floors: number, on: (edge: number, length: number) => readonly Opening[] | null) =>
      parts.push(...cellWalls(outline, floor * FLOOR, floors * FLOOR, on));
    const edges = edgesOf(outline);
    const outward = (edge: number) => {
      const middle = along(edges[edge].from, edges[edge].to, 1 / 2);
      return { east: toEast(middle) - toEast(centre), north: toNorth(middle) - toNorth(centre) };
    };
    const vault = (walled: readonly boolean[], base: number, top: number) =>
      parts.push(...ribVault(insetOutline(outline, walled.map((is) => (is ? WALL_THICKNESS : 0))), centre, { base, top }));
    const window = (length: number, sill: number, top: number) => (length > 0.8 ? [lancet(length > 1.5 ? 0.6 : 0.36, sill, top)] : []);

    if (role === 'crossing') {
      // Its long arches stand on the diagonal edges, to the nave, choir and transepts. The other four edges cross the
      // corners where those rooms meet, and are the crossing's piers.
      const isArch = (edge: number) => Math.abs(edges[edge].to[0] - edges[edge].from[0]) > 1e-9 && Math.abs(edges[edge].to[1] - edges[edge].from[1]) > 1e-9;
      const floors = TOWER_FLOORS.crossing;
      walls(0, 2, (i) => (isArch(i) ? [{ at: 1 / 2, width: 0.76, sill: 0, springing: 1.3 * FLOOR, rise: 0.45 * FLOOR }] : []));
      // The octagon's straight sides are each shared by two rooms, so its upper walls follow the undivided outline.
      parts.push(...cellWalls(cell.outline, 2 * FLOOR, FLOOR, () => []));
      parts.push(...cellWalls(cell.outline, 3 * FLOOR, FLOOR, () => [lancet(0.4, 0.3, 0.85 * FLOOR)]));
      parts.push(...ribVault(insetOutline(cell.outline, WALL_THICKNESS), centre, { base: 2 * FLOOR, top: floors * FLOOR }));
      parts.push(...covering(octagonalSpire(cell.outline, centre, floors * FLOOR, 3 * FLOOR, 0.2)), ...pinnacles(cell.outline, floors * FLOOR, 1.3));
      return parts;
    }

    if (role === 'westTower') {
      walls(0, 1, (i, length) => {
        if (across[i] === 'nave') return null; // the nave's own wall
        if (across[i] === 'aisle') return [arcadeOpening(length, 'pointed')];
        return outward(i).east < -0.5 ? [doorway(length, 'pointed')] : window(length, 0.5, 0.75 * FLOOR);
      });
      vault(across.map(() => true), 0, FLOOR);
      walls(1, 2, () => []);
      walls(3, 1, () => [lancet(0.42, 0.3, 0.85 * FLOOR, 0.3), lancet(0.42, 0.3, 0.85 * FLOOR, 0.7)]);
      parts.push(...covering(broachSpire(cell.outline, centre, TOWER_FLOORS.westTower * FLOOR, 2.3 * FLOOR)));
      parts.push(...pinnacles(cell.outline, TOWER_FLOORS.westTower * FLOOR, 1.1));
      return parts;
    }

    if (role === 'aisle') {
      const walled = across.map((other) => other === undefined);
      walls(0, 1, (i, length) => (walled[i] ? window(length, 0.45, 0.8 * FLOOR) : null));
      vault(walled, 0, FLOOR);
      const inner = (Math.abs(place.north) - 1 / 2) * LONG_EDGE;
      const slope = AISLE_ROOF_RISE / LONG_EDGE;
      parts.push(...covering([{
        tone: 'roof',
        geometry: slopedPrism(cell.outline, FLOOR, (p) => FLOOR + AISLE_ROOF_RISE - (Math.abs(toNorth(p)) - inner) * slope + 0.03),
      }]));
      // One flying buttress on each line between two bays of the aisle, where the nave's ribs come down.
      if (place.east > WEST + 1 && place.east < 0) {
        const side = Math.sign(place.north);
        const [e, n] = [(place.east - 1 / 2) * LONG_EDGE, side * (LONG_EDGE / 2)];
        const foot: Point = [e * EAST[0] + n * NORTH[0], e * EAST[1] + n * NORTH[1]];
        parts.push(...flyingButtress(foot, [side * NORTH[0], side * NORTH[1]], LONG_EDGE, 0, FLOOR, 1.86 * FLOOR));
      }
      return parts;
    }

    // Nave, transepts, choir and apse: two floors high.
    const isHigh = (other: Role | undefined) => other !== undefined && HIGH.includes(other);
    const walled = across.map((other) => !isHigh(other) && other !== 'crossing');
    const isEnd = (i: number) => (role === 'nave' && outward(i).east < -0.5) || (role === 'transept' && Math.abs(outward(i).north) > 0.5);
    walls(0, 1, (i, length) => {
      if (!walled[i]) return null;
      if (across[i]) return [arcadeOpening(length, 'pointed')];
      return isEnd(i) ? [doorway(length, 'pointed')] : window(length, 0.45, 0.85 * FLOOR);
    });
    walls(1, 1, (i, length) => {
      if (!walled[i]) return null;
      if (across[i] === 'westTower') return [];
      return isEnd(i) ? [lancet(0.95, 0.2, 0.82 * FLOOR)] : window(length, across[i] === 'aisle' ? 0.42 * FLOOR : 0.25, 0.82 * FLOOR);
    });
    const besideCrossing = across.includes('crossing');
    if (besideCrossing) {
      // The octagon bites into this square cell, so its vault is a plain square vault cut short on that side.
      const square = fullSquare(centre);
      const facing = square.map((p, i) => {
        const middle = along(p, square[(i + 1) % 4], 1 / 2);
        const opposite: Point = [2 * middle[0] - centre[0], 2 * middle[1] - centre[1]];
        return cells.find((other) => distance(centreOf(other.cell), opposite) < 1e-6)?.role;
      });
      const inset = insetOutline(square, facing.map((other) => (isHigh(other) || other === 'crossing' ? 0 : WALL_THICKNESS)));
      const bite = Math.SQRT1_2 / H;
      parts.push(...ribVault(inset, centre, { base: FLOOR, top: HIGH_TOP, reach: (i) => (facing[i] === 'crossing' ? bite : 1) }));
    } else {
      vault(walled, role === 'nave' || role === 'choir' ? FLOOR : 0, HIGH_TOP);
    }

    // The high roof: one ridge along the room, or eight slopes round the apse.
    const lengthways = role === 'transept' ? NORTH : EAST;
    const offAxis = (p: Point) => Math.abs((p[0] - centre[0]) * lengthways[1] - (p[1] - centre[1]) * lengthways[0]);
    const ridge = HIGH_TOP + ROOF_RISE;
    const slope = (p: Point) => ridge - (offAxis(p) / (LONG_EDGE / 2)) * ROOF_RISE + 0.02;
    const roof = (polygon: Point[], topAt: (p: Point) => number): Part => ({ tone: 'roof', cover: true, geometry: slopedPrism(polygon, HIGH_TOP, topAt) });
    if (role === 'apse') {
      const openEdge = across.findIndex((other) => other === 'choir');
      edges.forEach(({ from, to }, i) => {
        const middle = along(from, to, 1 / 2);
        const isEaves = (p: Point) => Math.hypot(p[0] - centre[0], p[1] - centre[1]) > 1e-6;
        if (i === openEdge) parts.push(roof([centre, from, middle], slope), roof([centre, middle, to], slope));
        else parts.push(roof([centre, from, to], (p) => (isEaves(p) ? HIGH_TOP + 0.02 : ridge + 0.02)));
      });
      cell.outline.forEach((corner) => {
        // A buttress on each outer corner of the octagon, but not on the two corners where it meets the choir.
        const meetsChoir = [edges[openEdge].from, edges[openEdge].to].some((p) => distance(p, corner) < 1e-6);
        if (meetsChoir) return;
        const [dx, dy] = [corner[0] - centre[0], corner[1] - centre[1]];
        const size = Math.hypot(dx, dy);
        parts.push(buttress(corner, [dx / size, dy / size], 0, HIGH_TOP * 0.95));
      });
      return parts;
    }
    // Split the bay along its ridge: each half of the outline is under one slope.
    for (const side of [1, -1]) {
      const signed = (p: Point) => side * ((p[0] - centre[0]) * lengthways[1] - (p[1] - centre[1]) * lengthways[0]);
      // At an outer end the roof stops inside the stone gable.
      const end = edges.findIndex((_, i) => isEnd(i) && !across[i]);
      const fromEnd = (p: Point) => {
        const { from, to, length } = edges[end];
        return ((to[0] - from[0]) * (p[1] - from[1]) - (to[1] - from[1]) * (p[0] - from[0])) / length - WALL_THICKNESS / 2;
      };
      const half = clip(cell.outline, signed);
      parts.push(roof(end < 0 ? half : clip(half, fromEnd), slope));
    }
    edges.forEach(({ from, to, length }, i) => {
      if (!isEnd(i) || across[i]) return;
      const gable: [number, number][] = [[0, HIGH_TOP], [length, HIGH_TOP], [length, HIGH_TOP + 0.12], [length / 2, ridge + 0.14], [0, HIGH_TOP + 0.12]];
      parts.push(...covering([{ tone: 'wall', geometry: upright(from, to, gable, { near: 0, far: WALL_THICKNESS }) }]));
    });
    return parts;
  });
}

/** The part of a polygon where `signed` is not negative. */
function clip(polygon: readonly Point[], signed: (p: Point) => number): Point[] {
  return polygon.flatMap((p, i) => {
    const q = polygon[(i + 1) % polygon.length];
    const [a, b] = [signed(p), signed(q)];
    const kept: Point[] = a >= -1e-9 ? [p] : [];
    if ((a > 1e-9 && b < -1e-9) || (a < -1e-9 && b > 1e-9)) kept.push(along(p, q, a / (a - b)));
    return kept;
  });
}
