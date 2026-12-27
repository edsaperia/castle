// What stands on top: which octagons rise into towers, the pitched roofs, and the spires.
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { insetOutline } from '../architecture/plan';
import { FLOOR } from './measures';
import type { MeshMaker, Place } from './meshData';
import { isBuilt, isRoom, type Storeys } from './storeys';

/** How steeply roofs rise, and the highest a pitched roof gets: under the next floor, so that nothing above is touched. */
const PITCH = 0.95;
const HIGHEST = 1.8;

/** The highest floor of a cell with anything on it, or 0. */
function topOf(storeys: Storeys, cell: string): number {
  for (let floor = storeys.highest; floor > 0; floor--) if (storeys.at(floor, cell) !== undefined) return floor;
  return 0;
}

/**
 * Bare solid storeys on top of octagons that stand out from what is beside them, as [floor, cell], so that towers rise
 * clear of the roofs. The top room's middle gets one too, which marks it from afar.
 */
export function raiseTowers(storeys: Storeys, plan: FloorPlan, chance: (name: string) => number): [number, string][] {
  const towers: [number, string][] = [];
  // The tower that a heist's climber goes up stands a storey over the room it is climbed to, and its stair one more.
  const climbed = new Set(plan.climbingTower?.cells);
  const turret = plan.rooms.find(({ id }) => id === plan.climbingTower?.stair)?.cells[0];
  for (const id of climbed) for (let i = 1; i <= (id === turret ? 2 : 1); i++) towers.push([plan.climbingTower!.to + i, id]);
  const isTopRoom = (cell: string) => plan.rooms.some(({ kind, cells }) => kind === 'topRoom' && cells.includes(cell));
  for (const { id, cell, sides } of storeys.cells.values()) {
    const top = topOf(storeys, id);
    if (top === 0 || !isBuilt(storeys.at(top, id)) || climbed.has(id)) continue;
    if (isTopRoom(id)) {
      if (id === plan.crown.cell) towers.push([top + 1, id]);
      continue;
    }
    if (cell.shape !== 'octagon') continue;
    const exposed = sides.filter(({ beyond }) => !isBuilt(storeys.at(top, beyond))).reduce((sum, { length }) => sum + length, 0);
    if (exposed < 3) continue;
    const extra = exposed > 5 && chance(`tower ${id}`) < 0.4 ? 2 : 1;
    for (let i = 1; i <= extra; i++) towers.push([top + i, id]);
  }
  return towers;
}

export interface RoofCell {
  /** The floor the roof is on: it stands in that floor's space, over the floor below. */
  floor: number;
  cell: string;
  /** A `broken` one is a tower that has lost its spire. */
  kind: 'spire' | 'pitched' | 'broken';
  /** The sides at the roof's edge, where a battlement stands. */
  edges: readonly boolean[];
  /** For a pitched roof, its height at the start of each side and at the middle. */
  rim: readonly number[];
  middle: number;
}

/** Every roof there is to build, by `floor cell`. */
export function layOutRoofs(storeys: Storeys, isBroken: (cell: string) => boolean = () => false): Map<string, RoofCell> {
  const roofs = new Map<string, RoofCell>();
  const bare: { floor: number; id: string }[] = [];
  for (const id of storeys.cells.keys()) {
    for (let floor = 1; floor <= storeys.highest; floor++) {
      if (isBuilt(storeys.at(floor, id)) && storeys.at(floor + 1, id) === undefined) bare.push({ floor: floor + 1, id });
    }
  }
  const isBare = new Set(bare.map(({ floor, id }) => `${floor} ${id}`));
  const hasSomethingAbove = (floor: number, id: string) => {
    for (let f = floor + 1; f <= storeys.highest; f++) if (storeys.at(f, id) !== undefined) return true;
    return false;
  };
  const isOctagonTop = (floor: number, id: string) => {
    const { cell, sides } = storeys.cells.get(id)!;
    if (hasSomethingAbove(floor, id) || !(cell.shape === 'octagon' || cell.shape === 'diamond')) return false;
    const clear = sides.filter(({ beyond }) => !isBuilt(storeys.at(floor, beyond)) && !(isBare.has(`${floor} ${beyond}`)));
    return clear.reduce((sum, { length }) => sum + length, 0) > 3;
  };
  const edgesByFloor = new Map<number, [Point, Point][]>();
  const eaves = new Map<string, boolean[]>();
  for (const { floor, id } of bare) {
    const isEaves = storeys.cells.get(id)!.sides.map(({ beyond }) => {
      const there = storeys.at(floor, beyond);
      // Roofs stay low beside the top room, for its windows.
      if (isRoom(there) && there.kind === 'topRoom') return true;
      if (isBuilt(there)) return false;
      if (hasSomethingAbove(floor, id)) return true;
      return isRoom(there) || beyond === undefined || !isBare.has(`${floor} ${beyond}`) || isOctagonTop(floor, beyond) || hasSomethingAbove(floor, beyond);
    });
    eaves.set(`${floor} ${id}`, isEaves);
    if (!edgesByFloor.has(floor)) edgesByFloor.set(floor, []);
    storeys.cells.get(id)!.sides.forEach(({ from, to }, i) => { if (isEaves[i]) edgesByFloor.get(floor)!.push([from, to]); });
  }
  const heightAt = (floor: number, [x, y]: Point) => {
    let nearest = Infinity;
    for (const [[px, py], [qx, qy]] of edgesByFloor.get(floor)!) {
      const [ex, ey] = [qx - px, qy - py];
      const k = Math.min(1, Math.max(0, ((x - px) * ex + (y - py) * ey) / (ex * ex + ey * ey)));
      nearest = Math.min(nearest, Math.hypot(x - px - ex * k, y - py - ey * k));
    }
    return Math.min(HIGHEST, nearest * PITCH);
  };
  for (const { floor, id } of bare) {
    const { sides, centre } = storeys.cells.get(id)!;
    const isLow = hasSomethingAbove(floor, id);
    const spire = isOctagonTop(floor, id);
    roofs.set(`${floor} ${id}`, {
      floor, cell: id, kind: spire ? (isBroken(id) ? 'broken' : 'spire') : 'pitched',
      // No battlement beside a walk, which has its own, or beside another roof on the same level.
      edges: sides.map(({ beyond }) => storeys.at(floor, beyond) === undefined && !isBare.has(`${floor} ${beyond}`)),
      rim: sides.map(({ from }) => (isLow || spire ? 0 : heightAt(floor, from))),
      middle: isLow || spire ? 0 : heightAt(floor, centre),
    });
  }
  return roofs;
}

/** How far the upright end of a step in a roof stands back behind its own face, out of the plane of a wall's: 8 mm. */
const END_BACK = 0.004;

export function pitchedRoof(maker: MeshMaker, storeys: Storeys, { floor, cell, rim, middle }: RoofCell) {
  const { sides, centre } = storeys.cells.get(cell)!;
  const base = (floor - 1) * FLOOR + 0.02;
  const place = ([x, y]: Point, z: number): Place => [x, y, base + z];
  sides.forEach(({ from, to }, i) => {
    const corners = [place(centre, middle), place(from, rim[i]), place(to, rim[(i + 1) % rim.length])];
    // A side in line with the middle makes this share stand upright: the end of a step between the roofs to either side,
    // which may lie in the outer face of the parapet along that side. It stands back a little, behind its own face.
    const [ex, ey] = [to[0] - from[0], to[1] - from[1]];
    const across = ex * (centre[1] - from[1]) - ey * (centre[0] - from[0]);
    if (Math.abs(across) < 1e-6 * Math.hypot(ex, ey)) {
      const [nx, ny] = facing(corners);
      maker.face('Roof slates', corners.map(([x, y, z]): Place => [x - nx * END_BACK, y - ny * END_BACK, z]));
      return;
    }
    maker.face('Roof slates', corners);
  });
}

/** Which way an upright face looks, in plan, as `MeshMaker.face` turns its corners. */
function facing(corners: readonly Place[]): Point {
  let [nx, ny] = [0, 0];
  corners.forEach((p, i) => {
    const q = corners[(i + 1) % corners.length];
    nx += (p[1] - q[1]) * (p[2] + q[2]);
    ny += (p[2] - q[2]) * (p[0] + q[0]);
  });
  const length = Math.hypot(nx, ny) || 1;
  return [nx / length, ny / length];
}

/** A tower's roof: how high its spire is, how far in from the tower's edge it stands, and whether a pinnacle stands on each corner. */
export interface SpireShape { height: number; inset: number; hasPinnacles: boolean }

/** `isMiddle` is for the one over the top room, which is the tallest. */
export const spireShape = (cell: string, isMiddle: boolean, chance: (name: string) => number): SpireShape => (isMiddle
  ? { height: 4.6, inset: 0.12, hasPinnacles: false }
  : { height: 2.6 + 1.4 * chance(`spire ${cell}`), inset: 0.34, hasPinnacles: chance(`pinnacles ${cell}`) < 0.5 });

/** How far out a spire goes at some heights, as shares of its foot and of its height. */
export const SPIRE_PROFILE = [[1, 0], [0.78, 0.12], [0.4, 0.5], [0.03, 1]] as const;
/** From a spire's height to the point of the gilding on it. */
export const FINIAL_TOP = 0.32;
export const PINNACLE = { size: 0.13, high: 9 } as const;

/** A steep spire that flares at its foot, as the painting's pinnacles do, with a ball and a point at the top. */
export function spire(maker: MeshMaker, outline: readonly Point[], centre: Point, base: number, height: number, inset: number) {
  const foot = insetOutline(outline, inset);
  const ring = (share: number, z: number) => foot.map(([x, y]): Place => [centre[0] + (x - centre[0]) * share, centre[1] + (y - centre[1]) * share, base + z]);
  const rings = SPIRE_PROFILE.map(([share, up]) => ring(share, height * up));
  rings.slice(1).forEach((upper, j) => {
    const lower = rings[j];
    lower.forEach((p, i) => {
      const next = (i + 1) % lower.length;
      maker.face('Roof slates', [p, lower[next], upper[next], upper[i]]);
    });
  });
  finial(maker, [centre[0], centre[1], base + height - 0.04], 0.09);
}

/** A small gilded ball under a point. */
export function finial(maker: MeshMaker, [x, y, z]: Place, size: number) {
  const ring = [0, 1, 2, 3].map((i): Place => [x + size * Math.cos((i * Math.PI) / 2), y + size * Math.sin((i * Math.PI) / 2), z + size]);
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % 4];
    maker.face('Gilding', [p, q, [x, y, z + size * 4]]);
    maker.face('Gilding', [q, p, [x, y, z]]);
  });
}

/** A squat turret on a tower's corner. */
export function pinnacle(maker: MeshMaker, [x, y]: Point, base: number, size: number) {
  const ring = (r: number, z: number) => [0, 1, 2, 3].map((i): Place => [x + r * Math.cos((i + 0.5) * (Math.PI / 2)), y + r * Math.sin((i + 0.5) * (Math.PI / 2)), base + z]);
  const rings = [ring(size, 0), ring(size, size * 4), ring(size * 1.35, size * 4.3), ring(size * 0.75, size * 5.3), ring(0.01, size * PINNACLE.high)];
  rings.slice(1).forEach((upper, j) => rings[j].forEach((p, i) => {
    maker.face(j < 2 ? 'Carved stone' : 'Roof slates', [p, rings[j][(i + 1) % 4], upper[(i + 1) % 4], upper[i]]);
  }));
}
