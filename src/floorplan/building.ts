import type { RoomKind } from './floorPlan';
import { type Lattice } from './lattice';

/** Which part of the lattice a thing may use. A mirrored castle is laid out in half: the mirror line, b = 0, and the side b < 0. */
export type Side = 'line' | 'half' | 'all';

export interface DraftRoom {
  kind: RoomKind;
  floor: number;
  floorsHigh: number;
  cells: number[];
  place: string | null;
  connection: { from: string; to: string } | null;
}

export interface DraftOpening {
  floor: number;
  one: number;
  other: number;
}

export interface DraftStair {
  kind: 'spiral' | 'straight';
  room: number;
  floor: number;
  /** The cell where the climb leaves the lower floor and arrives on the upper one. */
  cell: number;
}

export const FREE = -1;
export const SOLID = -2;
/** Taken by a corridor that has been found but not yet divided at its junctions. */
export const TAKEN = -3;

/**
 * A castle while it is being laid out: who has each cell of each floor. With mirror symmetry it holds one half and
 * the mirror line, and the other half is written out at the end.
 */
export class Building {
  readonly rooms: DraftRoom[] = [];
  readonly openings: DraftOpening[] = [];
  readonly stairs: DraftStair[] = [];
  /** `owner[floor][cell]`: the room there, FREE or SOLID. */
  readonly owner: Int32Array[];
  /** How many floors are built up on each cell. A floor built above that is a bridge, or stands on a roof. */
  readonly height: Uint8Array;
  /** The cells inside the outer edge of the curtain wall, and those of the wall itself. */
  readonly inside: Uint8Array;
  readonly curtain: Uint8Array;
  /** The cells that are octagons on every floor, and those that must stay whole tilted squares. */
  octagons = new Set<number>();
  squares = new Set<number>();

  /** The curtain wall is solid up to `wallFloors`, and has its wall-walk on the floor above. */
  constructor(readonly lattice: Lattice, readonly floors: number, readonly wallFloors: number) {
    this.owner = Array.from({ length: floors + 1 }, () => new Int32Array(lattice.count).fill(FREE));
    this.height = new Uint8Array(lattice.count);
    this.inside = new Uint8Array(lattice.count);
    this.curtain = new Uint8Array(lattice.count);
  }

  /** Returns a function that puts everything back as it is now. */
  remember(): () => void {
    const { owner, height, octagons, squares, rooms, openings, stairs } = this;
    const [owners, heights, octagon, square] = [owner.map((cells) => cells.slice()), height.slice(), new Set(octagons), new Set(squares)];
    const [roomCount, openingCount, stairCount] = [rooms.length, openings.length, stairs.length];
    return () => {
      owners.forEach((cells, floor) => owner[floor].set(cells));
      height.set(heights);
      this.octagons = new Set(octagon);
      this.squares = new Set(square);
      rooms.length = roomCount;
      openings.length = openingCount;
      stairs.length = stairCount;
    };
  }

  isFree(floor: number, cell: number): boolean {
    return cell >= 0 && this.inside[cell] === 1 && this.owner[floor][cell] === FREE;
  }

  onSide(cell: number, side: Side): boolean {
    const b = this.lattice.b(cell);
    return side === 'all' || (side === 'line' ? b === 0 : b < 0);
  }

  /** Whether something that can be built on stands on this floor of a cell. Below floor 1 is the ground. */
  isBuilt(floor: number, cell: number): boolean {
    return this.height[cell] >= floor || this.owner[floor][cell] === SOLID;
  }

  /** An octagon takes corners off its neighbours, so none of them can be an octagon or have to stay whole. */
  canBeOctagon(cell: number): boolean {
    if (this.octagons.has(cell)) return true;
    return !this.squares.has(cell) && this.lattice.neighbours[cell].every((n) => !this.octagons.has(n) && !this.squares.has(n));
  }

  canStaySquare(cell: number): boolean {
    return this.squares.has(cell) || (!this.octagons.has(cell) && this.lattice.neighbours[cell].every((n) => !this.octagons.has(n)));
  }

  addRoom(kind: RoomKind, floor: number, cells: number[], more: Partial<Pick<DraftRoom, 'floorsHigh' | 'place' | 'connection'>> = {}): number {
    const room: DraftRoom = { kind, floor, cells, floorsHigh: 1, place: null, connection: null, ...more };
    const index = this.rooms.push(room) - 1;
    for (let f = floor; f < floor + room.floorsHigh; f++) {
      for (const cell of cells) this.owner[f][cell] = index;
    }
    return index;
  }

  /** Builds up to this floor under a room, so that it stands on something. */
  buildUnder(cells: readonly number[], floor: number): void {
    for (const cell of cells) this.height[cell] = Math.max(this.height[cell], floor);
  }

  open(floor: number, one: number, other: number): void {
    this.openings.push({ floor, one, other });
  }

  /** Opens a room's cells to each other. */
  openInside(cells: readonly number[], floor: number): void {
    cells.forEach((one, i) => {
      for (const other of cells.slice(i + 1)) {
        const [da, db] = [Math.abs(this.lattice.a(one) - this.lattice.a(other)), Math.abs(this.lattice.b(one) - this.lattice.b(other))];
        if (da + db === 1 || (da === 1 && db === 1 && this.octagons.has(one) && this.octagons.has(other))) this.open(floor, one, other);
      }
    });
  }
}
