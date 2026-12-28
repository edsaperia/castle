// A floor plan as the dressing reads it: what is at each cell of each floor, and what stands on each of its sides.
// It uses only what `FloorPlan` promises, so that the floor plan's own workings can change.
import { distance } from '../architecture/plan';
import { cellAt, planCellsOf, type PlanCell, type Side } from '../architecture/planCells';
import type { FloorPlan, Opening, Room } from '../floorplan/floorPlan';
import { type CutMap, type Point } from '../grid/grid';
import { FLOOR } from './measures';
import { withOpenWells } from './wells';

export type { PlanCell, Side };

/** What fills a cell on a floor: a room, stone through and through, or nothing. */
export type Filling = Room | 'solid' | undefined;

/**
 * A `narrowArcade` is one beside a sharp corner, which a wider arch would cut behind. A `grille`, as wide as a doorway, and
 * a `greatGrille`, as wide as a gate, are shut with bars: they are seen through, and not walked through. So is a `railing`,
 * nearly as wide as an arcade, and a `railingOnBase`, which has a low wall under it. A `cloisterArch` has the low wall alone.
 */
export type WayKind = 'doorway' | 'arcade' | 'narrowArcade' | 'gate' | 'grille' | 'greatGrille' | 'railing' | 'railingOnBase' | 'cloisterArch';

/** A closed gate, a portcullis or railings in a wall between two real spaces, which is none of the plan's openings. */
export interface Grille {
  floor: number;
  /** Its front faces the first. */
  between: [string, string];
  edge: [Point, Point];
  way: 'grille' | 'greatGrille' | 'railing' | 'railingOnBase' | 'cloisterArch';
  /** An `open arch` has nothing in it, and only a low wall to keep people on either side. The last two are the dungeon's, and can be opened. */
  kind: 'iron gate' | 'portcullis' | 'railings' | 'open arch' | 'cell bars' | 'loose stones';
}

/**
 * What stands on a cell's side, as far as this cell sees it.
 *
 * - `clear`: nothing, the space goes on.
 * - `wall`: this cell's half of a wall, plain or with an `opening` through it.
 * - `battlements` and `parapet`: a low wall at the edge of a walk in the open.
 */
export type Standing =
  | { kind: 'clear' | 'battlements' | 'parapet' }
  | { kind: 'wall'; opening: WayKind | null };

const CLEAR: Standing = { kind: 'clear' };
const WALL: Standing = { kind: 'wall', opening: null };

export const isRoom = (filling: Filling): filling is Room => typeof filling === 'object';
/** A room with a ceiling. */
export const isIndoors = (filling: Filling): filling is Room => isRoom(filling) && !filling.openToSky;
/** Stone, or a room inside stone: what has walls and carries a roof. */
export const isBuilt = (filling: Filling): boolean => filling === 'solid' || isIndoors(filling);

/** A corner of the plan as text, for places that are worked out in more ways than one. */
export const pointKey = ([x, y]: Point) => `${Math.round(x * 1000)},${Math.round(y * 1000)}`;

const samePoint = (p: Point, q: Point) => distance(p, q) < 1e-6;
const isEdge = ([p, q]: readonly [Point, Point], { from, to }: Side) =>
  (samePoint(p, from) && samePoint(q, to)) || (samePoint(p, to) && samePoint(q, from));

/** A cell of a sunken hall. */
export interface SunkenCell {
  /** How far its hall's floor is under the ground floor. */
  readonly depth: number;
  /** The steps in it, if it has some: they go down from a door on one of its sides to its opposite side. */
  readonly steps?: { readonly door: Side; readonly foot: Side };
}

/** A place, and eight round it. */
const ROUND = [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [0, 1], [-1, 0], [0, -1]] as const;

/** The side that steps go down from, and the opposite one. */
function stepsFrom({ sides, centre: [x, y] }: PlanCell, edge: readonly [Point, Point]): { door: Side; foot: Side } {
  const opposite = edge.map(([ex, ey]): Point => [2 * x - ex, 2 * y - ey]) as [Point, Point];
  return { door: sides.find((side) => isEdge(edge, side))!, foot: sides.find((side) => isEdge(opposite, side))! };
}

export class Storeys {
  /** The plan, with each open stairwell made one room. */
  readonly plan: FloorPlan;
  readonly cells: ReadonlyMap<string, PlanCell>;
  /** The highest floor with anything on it. Bare towers and the top room's height can go past the plan's floors. */
  readonly highest: number;
  /** The lowest: 1, or below that in a castle with rooms below ground. */
  readonly lowest: number;
  /** The cells of sunken halls, by id. */
  readonly sunken: ReadonlyMap<string, SunkenCell>;
  /** What fills each cell, by floor and then by cell: asked millions of times for a castle, so it makes no keys. */
  private readonly fillings = new Map<number, Map<string, Filling>>();
  private fill(floor: number, cell: string, filling: Filling): void {
    let onFloor = this.fillings.get(floor);
    if (!onFloor) this.fillings.set(floor, (onFloor = new Map()));
    onFloor.set(cell, filling);
  }
  private readonly openings = new Map<string, Opening>();
  private readonly cuts: CutMap;
  /** The cells over a river or a gorge, inside the walls and out, where there is no ground. */
  private readonly channel: ReadonlySet<string>;
  /** Where a flight in the open leaves or reaches a landing, as `floor landing cell`. */
  private readonly flightEnds = new Set<string>();
  /** What has been found to stand on each side, by floor. */
  private readonly stands = new Map<Side, Standing[]>();

  /** `raised` gives a room more floors of height than the plan does, `towers` adds solid storeys, as [floor, cell], and `grilles` ways to see through. */
  constructor(whole: FloorPlan, readonly raised: ReadonlyMap<string, number> = new Map(), readonly towers: readonly (readonly [number, string])[] = [], readonly grilles: readonly Grille[] = []) {
    const plan = this.plan = withOpenWells(whole);
    this.cuts = plan.floors[0].cuts;
    this.cells = planCellsOf(this.cuts);
    const { angle, halfWidth } = plan.channel ?? { angle: 0, halfWidth: 0 };
    this.channel = new Set([...this.cells.values()].filter(({ centre: [x, y] }) => Math.abs(y * Math.cos(angle) - x * Math.sin(angle)) < halfWidth).map(({ id }) => id));
    for (const { floor, solid } of plan.floors) for (const cell of solid) this.fill(floor, cell, 'solid');
    for (const [floor, cell] of towers) this.fill(floor, cell, 'solid');
    let highest = Math.max(plan.floors.length, ...towers.map(([floor]) => floor));
    for (const room of plan.rooms) {
      const floorsHigh = room.floorsHigh + (raised.get(room.id) ?? 0);
      highest = Math.max(highest, room.floor + floorsHigh - 1);
      for (let i = 0; i < floorsHigh; i++) for (const cell of room.cells) this.fill(room.floor + i, cell, room);
    }
    this.highest = highest;
    this.lowest = plan.underground?.lowest ?? 1;
    this.sunken = new Map((plan.underground?.sunkenHalls ?? []).flatMap(({ room, depth, steps }) => plan.rooms.find(({ id }) => id === room)!.cells.map((id) => {
      const edge = steps.find(({ cell }) => cell === id)?.edge;
      return [id, { depth, steps: edge && stepsFrom(this.cells.get(id)!, edge) }] as const;
    })));
    for (const { kind, bottom, top, over } of plan.stairs) {
      if (kind !== 'flight') continue;
      for (const [{ floor, cell }, beside] of [[bottom, over![0]], [top, over!.at(-1)!]] as const) this.flightEnds.add(`${floor} ${cell} ${beside}`);
    }
    for (const opening of plan.openings) {
      const [one, other] = opening.between;
      this.openings.set(`${opening.floor} ${one} ${other}`, opening).set(`${opening.floor} ${other} ${one}`, opening);
    }
  }

  at(floor: number, cell: string | undefined): Filling {
    if (cell === undefined) return undefined;
    // Below ground all else is earth, which is as good as stone, but for a river or a gorge.
    return this.fillings.get(floor)?.get(cell) ?? (floor < 1 && this.lowest < 1 && this.cells.has(cell) && !this.channel.has(cell) ? 'solid' : undefined);
  }

  /** Which floor someone is on, by the height of their feet over the plan's ground. The floor of a sunken hall is the ground floor's. */
  floorAt(feet: number, cell: string | undefined): number {
    const floor = Math.floor(feet / FLOOR + 0.2) + 1;
    return floor === 0 && cell !== undefined && this.sunken.has(cell) ? 1 : floor;
  }

  /** What is round someone whose feet are at a place in the drawing's coordinates. */
  under(x: number, y: number, z: number): Filling {
    const cell = this.cellAt(x, -z);
    return this.at(this.floorAt(y, cell), cell);
  }

  /** How far a room's floor is under the level of its storey. */
  dropOf({ floor, cells }: Pick<Room, 'floor' | 'cells'>): number {
    return floor === 1 ? this.sunken.get(cells[0])?.depth ?? 0 : 0;
  }

  /** The cells of a room's floor that lie level: all of them, but for those with steps down into a sunken hall. */
  levelCells({ floor, cells }: Pick<Room, 'floor' | 'cells'>): readonly string[] {
    return floor === 1 && this.sunken.has(cells[0]) ? cells.filter((id) => !this.sunken.get(id)!.steps) : cells;
  }

  /** What stands on the sides of a level floor: as `standing`, but that the steps down into a sunken hall are a way in at their foot, and a wall along their sides. */
  roundFloor(floor: number, cell: string, side: Side): Standing {
    const steps = floor === 1 && side.beyond !== undefined ? this.sunken.get(side.beyond)?.steps : undefined;
    if (!steps || !this.sunken.has(cell) || this.standing(floor, cell, side).kind !== 'clear') return this.standing(floor, cell, side);
    return isEdge([steps.foot.from, steps.foot.to], side) ? { kind: 'wall', opening: 'arcade' } : WALL;
  }

  /** Whether there is a room right under the ground at a place, or within a little of it. */
  isOverRoom([x, y]: Point, near = 0.1): boolean {
    return this.lowest < 1 && ROUND.some(([dx, dy]) => this.fillings.get(0)?.has(`${this.cellAt(x + dx * near, y + dy * near)}`) === true);
  }

  /** The highest floor a room rises to here. */
  topFloorOf(room: Room, cell: string): number {
    let floor = room.floor;
    while (this.at(floor + 1, cell) === room) floor++;
    return floor;
  }

  private grille(floor: number, one: string, side: Side): Grille | undefined {
    return this.grilles.find((grille) => grille.floor === floor && grille.between.includes(one) && isEdge(grille.edge, side));
  }

  opening(floor: number, one: string, other: string | undefined): Opening | undefined {
    return this.openings.get(`${floor} ${one} ${other}`);
  }

  isGate(floor: number, side: Side): boolean {
    return this.plan.gates.some((gate) => floor === gate.floor && isEdge(gate.edge, side));
  }

  /** What stands on one of a cell's own sides. */
  standing(floor: number, cell: string, side: Side): Standing {
    let known = this.stands.get(side);
    if (!known) this.stands.set(side, known = []);
    return known[floor] ??= this.findStanding(floor, cell, side);
  }

  private findStanding(floor: number, cell: string, side: Side): Standing {
    const [here, there] = [this.at(floor, cell), this.at(floor, side.beyond)];
    if (here === there || here === 'solid') return CLEAR;
    if (this.isGate(floor, side)) return { kind: 'wall', opening: 'gate' };
    const opening = this.opening(floor, cell, side.beyond);
    // The plan's openings are all the ways there are; an edge can be shared along only part of its length.
    const isWay = opening !== undefined && isEdge(opening.edge, side);
    if (this.isWayUnder(floor, cell, side)) return { kind: 'wall', opening: 'doorway' };
    if (isBuilt(here) || isBuilt(there)) {
      if (!isWay) {
        const grille = this.grille(floor, cell, side);
        return grille ? { kind: 'wall', opening: grille.way } : WALL;
      }
      if (opening.kind !== 'arcade') return { kind: 'wall', opening: 'doorway' };
      return { kind: 'wall', opening: [cell, side.beyond!].some((id) => this.hasSharpEnd(id, side)) ? 'narrowArcade' : 'arcade' };
    }
    // The ground ends at the edge of a river or a gorge.
    if (floor === 1 && isRoom(here) && there === undefined && this.isOverChannel(side.beyond)) return { kind: 'parapet' };
    if (!isRoom(here) || here.kind === 'courtyard' || isWay || this.flightEnds.has(`${floor} ${cell} ${side.beyond}`)) return CLEAR;
    // Now a wall-walk or a bridge, beside open air or another walk.
    if (isRoom(there) || here.kind === 'wallWalk' && this.isInside(side.beyond)) return { kind: 'parapet' };
    return { kind: 'battlements' };
  }

  /** Whether the secret passage leaves by one of a cell's own sides. */
  isWayUnder(floor: number, cell: string, side: Side): boolean {
    const way = this.plan.underground?.wayUnder;
    return !!way && floor === 0 && way.cell === cell && isEdge(way.edge, side);
  }

  isOverChannel(cell: string | undefined): boolean {
    return cell !== undefined && this.channel.has(cell);
  }

  /** Whether a cell has a corner sharper than a right angle at either end of one of its sides, as beside an octagon. */
  hasSharpEnd(id: string, side: Side): boolean {
    const { sides } = this.cells.get(id)!;
    return sides.some(({ from: at, to }, i) => {
      const { from } = sides[(i + sides.length - 1) % sides.length];
      const isEnd = samePoint(at, side.from) || samePoint(at, side.to);
      const [ax, ay, bx, by] = [from[0] - at[0], from[1] - at[1], to[0] - at[0], to[1] - at[1]];
      // The angle inside the cell, which lies to the left of its sides.
      const angle = Math.atan2(bx * ay - by * ax, ax * bx + ay * by);
      return isEnd && angle > 0 && angle < 1.2;
    });
  }

  /** Whether a cell is within the curtain wall: something of the castle is there on some floor. */
  isInside(cell: string | undefined): boolean {
    for (let floor = 1; floor <= this.plan.floors.length; floor++) if (this.at(floor, cell) !== undefined) return true;
    return false;
  }

  /** The cell over a place in plan, if the grid reaches that far. */
  cellAt(x: number, y: number): string | undefined {
    return cellAt(this.cuts, this.cells, x, y);
  }
}
