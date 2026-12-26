import { MOTIONS, type Motion } from '../symmetry/symmetry';
import type { RoomKind } from './floorPlan';
import { imagesOf, type Lattice } from './lattice';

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
 * A castle while it is being laid out: who has each cell of each floor.
 *
 * With a symmetry about its middle it is given the symmetry's motions, and then everything done to it is done to all
 * the images too. A plain mirrored castle instead holds one half and the mirror line, and `unfold` writes the other
 * half out at the end.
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
  /** How many floors of a curtain wall's cell are solid, or 0. Its wall-walk is on the floor above those. */
  readonly curtain: Uint8Array;
  /** Cells to keep off: those that are not there, or not the same, on every side of a castle with free wings. */
  readonly blocked: Uint8Array;
  /** The cells that are octagons on every floor, and those that must stay whole tilted squares. */
  octagons = new Set<number>();
  squares = new Set<number>();
  /** Each motion as a table: `images[motion][cell]`. The first is staying put. */
  private images: readonly Int32Array[];
  /** Each motion's names for the places: `placeNames[motion][id]`. */
  private placeNames: readonly Record<string, string>[] = [];

  constructor(readonly lattice: Lattice, readonly floors: number, motions: readonly Motion[] = MOTIONS.none) {
    this.images = motions.map((motion) => imagesOf(lattice, motion));
    this.owner = Array.from({ length: floors + 1 }, () => new Int32Array(lattice.count).fill(FREE));
    this.height = new Uint8Array(lattice.count);
    this.inside = new Uint8Array(lattice.count);
    this.curtain = new Uint8Array(lattice.count);
    this.blocked = new Uint8Array(lattice.count);
  }

  /** Says what each motion calls the topology's places. */
  namePlaces(names: readonly Record<string, string>[]) {
    this.placeNames = names;
  }

  get motionCount(): number {
    return this.images.length;
  }

  /** Where a motion takes a cell. */
  image(motion: number, cell: number): number {
    return this.images[motion][cell];
  }

  /** Each cell with its images, or undefined without any symmetry. */
  get orbits(): readonly (readonly number[])[] | undefined {
    if (this.images.length === 1) return undefined;
    return (this.allOrbits ??= Array.from({ length: this.lattice.count }, (_, cell) => [...new Set(this.images.map((image) => image[cell]))]));
  }

  private allOrbits?: readonly (readonly number[])[];

  /** From here on, what is done is done once only. */
  endSymmetry() {
    this.images = this.images.slice(0, 1);
  }

  /** These cells and all their images. */
  withImages(cells: readonly number[]): number[] {
    return this.images.length === 1 ? cells.slice() : [...new Set(this.images.flatMap((image) => cells.map((cell) => image[cell])))];
  }

  /**
   * The motions that leave these cells, as a group, where they are; or null if some image covers a part of them only,
   * so that no room could stand there.
   */
  keptBy(cells: readonly number[]): number[] | null {
    const group = new Set(cells);
    const kept: number[] = [];
    for (const [motion, image] of this.images.entries()) {
      const shared = cells.reduce((sum, cell) => sum + (group.has(image[cell]) ? 1 : 0), 0);
      if (shared === cells.length) kept.push(motion);
      else if (shared > 0) return null;
    }
    return kept;
  }

  /** Whether none of these cells is the image of another, or of itself. */
  isApart(cells: readonly number[]): boolean {
    return this.images.length === 1 || this.keptBy(cells)?.length === 1;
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
    return cell >= 0 && this.inside[cell] === 1 && this.blocked[cell] === 0 && this.owner[floor][cell] === FREE;
  }

  onSide(cell: number, side: Side): boolean {
    const b = this.lattice.b(cell);
    return side === 'all' || (side === 'line' ? b === 0 : b < 0);
  }

  /** Whether this is the wall-walk's floor of a cell of the curtain wall. */
  isWallWalk(floor: number, cell: number): boolean {
    return this.curtain[cell] > 0 && floor === this.curtain[cell] + 1;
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

  addOctagon(cell: number): void {
    for (const image of this.images) this.octagons.add(image[cell]);
  }

  addSquare(cell: number): void {
    for (const image of this.images) this.squares.add(image[cell]);
  }

  /** Marks a cell as FREE, SOLID or TAKEN. */
  mark(floor: number, cell: number, as: number): void {
    for (const image of this.images) this.owner[floor][image[cell]] = as;
  }

  /** Adds a room, and its images. Cells that lie across a mirror line are one room with their images. */
  addRoom(kind: RoomKind, floor: number, cells: number[], more: Partial<Pick<DraftRoom, 'floorsHigh' | 'place' | 'connection'>> = {}): number {
    const first = this.rooms.length;
    let whole = cells;
    if (this.images.length > 1 && this.keptBy(cells) === null) {
      const group = new Set(cells);
      const across = this.images.filter((image) => cells.some((cell) => group.has(image[cell])));
      whole = [...new Set(across.flatMap((image) => cells.map((cell) => image[cell])))];
      if (this.keptBy(whole) === null) throw new Error('A room lies partly over its own image.');
    }
    this.images.forEach((image, motion) => {
      const moved = motion === 0 ? whole : whole.map((cell) => image[cell]);
      if (motion > 0 && this.owner[floor][moved[0]] >= first) return;
      const room: DraftRoom = { kind, floor, cells: moved, floorsHigh: 1, place: null, connection: null, ...more };
      const index = this.rooms.push(motion === 0 ? room : { ...room, ...this.renamed(room, motion) }) - 1;
      for (let f = floor; f < floor + room.floorsHigh; f++) {
        for (const cell of moved) this.owner[f][cell] = index;
      }
    });
    return first;
  }

  private renamed({ place, connection }: Pick<DraftRoom, 'place' | 'connection'>, motion: number): Pick<DraftRoom, 'place' | 'connection'> {
    const names = this.placeNames[motion];
    return { place: place && names[place], connection: connection && { from: names[connection.from], to: names[connection.to] } };
  }

  /** Says which place or connection a room stands for, and its images with it. */
  nameRoom(index: number, name: Pick<DraftRoom, 'place' | 'connection'>): void {
    const { floor, cells } = this.rooms[index];
    this.images.forEach((image, motion) => {
      Object.assign(this.rooms[this.owner[floor][image[cells[0]]]], motion === 0 ? name : this.renamed(name, motion));
    });
  }

  addStair(stair: DraftStair): void {
    const { floor, cells } = this.rooms[stair.room];
    const done = new Set<number>();
    for (const image of this.images) {
      const room = this.owner[floor][image[cells[0]]];
      if (!done.has(room)) this.stairs.push({ ...stair, room, cell: image[stair.cell] });
      done.add(room);
    }
  }

  /** Builds up to this floor under a room, so that it stands on something. */
  buildUnder(cells: readonly number[], floor: number): void {
    for (const cell of this.withImages(cells)) this.height[cell] = Math.max(this.height[cell], floor);
  }

  open(floor: number, one: number, other: number): void {
    this.images.forEach((image, motion) => {
      const [from, to] = [image[one], image[other]];
      if (this.images.slice(0, motion).some((earlier) => earlier[one] === from && earlier[other] === to)) return;
      this.openings.push({ floor, one: from, other: to });
    });
  }

  /** Opens a room's cells to each other. The room must have been added. */
  openInside(cells: readonly number[], floor: number): void {
    const done = new Set<number>();
    for (const image of this.images) {
      const index = this.owner[floor][image[cells[0]]];
      if (this.images.length > 1 && done.has(index)) continue;
      done.add(index);
      const own = this.images.length > 1 ? this.rooms[index].cells : cells;
      own.forEach((one, i) => {
        for (const other of own.slice(i + 1)) {
          const [da, db] = [Math.abs(this.lattice.a(one) - this.lattice.a(other)), Math.abs(this.lattice.b(one) - this.lattice.b(other))];
          if (da + db === 1 || (da === 1 && db === 1 && this.octagons.has(one) && this.octagons.has(other))) this.openings.push({ floor, one, other });
        }
      });
    }
  }
}

/**
 * Writes out a castle that was laid out as one half: each thing, then its mirror image. The new building has the
 * mirror's two motions, so that what is added to it is still mirrored.
 */
export function unfold(half: Building, walls: Pick<Building, 'inside' | 'curtain'>, mirror: Record<string, string>): Building {
  const { lattice, floors } = half;
  const whole = new Building(lattice, floors, MOTIONS.mirror);
  whole.namePlaces([Object.fromEntries(Object.keys(mirror).map((id) => [id, id])), mirror]);
  whole.inside.set(walls.inside);
  whole.curtain.set(walls.curtain);
  /** A cell of the half that was laid out: itself, or its image. */
  const inHalf = (cell: number) => (lattice.b(cell) > 0 ? lattice.mirror(cell) : cell);
  const rooms = half.rooms.map(({ cells, place, connection, ...rest }): [number, number] => {
    const add = (moved: number[], name: (id: string) => string) => whole.rooms.push({
      ...rest, cells: moved, place: place && name(place), connection: connection && { from: name(connection.from), to: name(connection.to) },
    }) - 1;
    const images = cells.map(lattice.mirror);
    if (cells.length === 0 || cells.some((cell) => lattice.b(cell) === 0)) {
      const index = add([...new Set(cells.flatMap((cell, i) => [cell, images[i]]))], (id) => id);
      return [index, index];
    }
    return [add(cells, (id) => id), add(images, (id) => mirror[id])];
  });
  for (const { floor, one, other } of half.openings) {
    whole.openings.push({ floor, one, other });
    const [from, to] = [lattice.mirror(one), lattice.mirror(other)];
    if (from !== one || to !== other) whole.openings.push({ floor, one: from, other: to });
  }
  for (const stair of half.stairs) {
    whole.stairs.push({ ...stair, room: rooms[stair.room][0] });
    if (rooms[stair.room][1] !== rooms[stair.room][0]) whole.stairs.push({ ...stair, room: rooms[stair.room][1], cell: lattice.mirror(stair.cell) });
  }
  for (const [from, to] of [[half.octagons, whole.octagons], [half.squares, whole.squares]]) {
    for (const cell of from) to.add(cell).add(lattice.mirror(cell));
  }
  for (let cell = 0; cell < lattice.count; cell++) {
    const from = inHalf(cell);
    // Where the two sides differ, nothing has been laid out yet.
    const isShared = half.blocked[from] === 0;
    whole.blocked[cell] = half.blocked[from];
    if (isShared) {
      whole.height[cell] = half.height[from];
      whole.inside[cell] = half.inside[from];
    }
    for (let floor = 1; floor <= floors; floor++) {
      const owner = half.owner[floor][from];
      whole.owner[floor][cell] = !isShared ? (floor <= walls.curtain[cell] ? SOLID : FREE)
        : owner < 0 ? owner : rooms[owner][cell === from ? 0 : 1];
    }
  }
  return whole;
}
