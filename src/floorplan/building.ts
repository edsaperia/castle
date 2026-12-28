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
  kind: 'spiral' | 'straight' | 'flight';
  room: number;
  floor: number;
  /** The cell where the climb leaves the lower floor and arrives on the upper one. */
  cell: number;
  /** For a flight of an open stairwell: the landing it arrives on, and the cells it goes over on the way. */
  arrives?: number;
  over?: number[];
}

/** A block of rooms carried on arches: a rectangle of cells with nothing built right under it. */
export interface DraftArch {
  cells: number[];
  /** The floors its rooms are on. */
  from: number;
  to: number;
  /** The lattice's axis it runs along from one support to the other, and how many cells long and wide it is. */
  along: 'a' | 'b';
  length: number;
  width: number;
  /** How many arches carry it, end to end. By magic there is one, however long it is. */
  bays: number;
  isMagic: boolean;
}

/** A tower of several cells over the rest of the castle. */
export interface DraftTower {
  cells: number[];
  /** Its lowest and its highest floor with rooms. */
  from: number;
  to: number;
  /** The corner cells that rise a storey higher, as solid turrets. */
  turrets: number[];
  /** For a tower that stands on another by magic: the cells of the stem that carries it, on the floor below. */
  stem: number[] | null;
  /** Its own way up: a landing on every floor, and the two cells beside it that its spiral stairs stand in by turns. */
  climb: { landing: number; stairs: readonly [number, number] };
}

/** An open stairwell of three by three cells, with flights round a middle that is air all the way up. */
export interface DraftStairwell {
  cells: number[];
  from: number;
  to: number;
  /** Its landing on each floor, from the lowest. */
  landings: number[];
  /** Its room on each floor: everything but the landing. */
  rooms: number[];
  /** Whether it stands in the open by magic, with no walls to hold it. */
  isMagic: boolean;
}

export const FREE = -1;
export const SOLID = -2;
/** Taken by a corridor that has been found but not yet divided at its junctions. */
export const TAKEN = -3;
/** Open space inside the castle that must stay open, such as under an arch. */
export const AIR = -4;
/** Kept for rooms of the castle's own, so that no route goes through: a great tower. */
export const RESERVED = -5;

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
  readonly arches: DraftArch[] = [];
  readonly towers: DraftTower[] = [];
  readonly stairwells: DraftStairwell[] = [];
  /** Halls that were put down before the routes, and still need a way in. */
  readonly unhung = new Set<number>();
  /** `owner[floor][cell]`: the room there, FREE or SOLID. */
  readonly owner: Int32Array[];
  /** How many floors are built up on each cell. A floor built above that is a bridge, or stands on a roof. */
  readonly height: Uint8Array;
  /** The floors that are built with air beneath them, over what `height` says: from the first to the last, or 0. */
  readonly spanFrom: Uint8Array;
  readonly spanTo: Uint8Array;
  /** How many floors an arch needs to stand here under each of its ends. */
  readonly support: Uint8Array;
  /** The cells inside the outer edge of the curtain wall, and those of the wall itself. */
  readonly inside: Uint8Array;
  /** How many floors of a curtain wall's cell are solid, or 0. Its wall-walk is on the floor above those. */
  readonly curtain: Uint8Array;
  /** Cells to keep off: those that are not there, or not the same, on every side of a castle with free wings. */
  readonly blocked: Uint8Array;
  /** The cells over a river or a gorge, where there is no ground: what is built there stands on piers. */
  readonly channel: Uint8Array;
  /** The cells of a river that nothing is ever built over: a mill's wheel turns there. */
  openWater = new Set<number>();
  /** The lowest floor that may be built over the channel. */
  lowest: 1 | 2 = 1;
  /** The cells that are octagons on every floor, and those that must stay whole tilted squares. */
  octagons = new Set<number>();
  squares = new Set<number>();
  /** Each motion as a table: `images[motion][cell]`. The first is staying put. */
  private images: readonly Int32Array[];
  /** Each motion's names for the places: `placeNames[motion][id]`. */
  private placeNames: readonly Record<string, string>[] = [];

  /** `floors` are the storeys there may be anything on, and `mainFloors` those that the routes use: up to the top room's. */
  constructor(readonly lattice: Lattice, readonly floors: number, readonly mainFloors: number, motions: readonly Motion[] = MOTIONS.none) {
    this.images = motions.map((motion) => imagesOf(lattice, motion));
    this.owner = Array.from({ length: floors + 1 }, () => new Int32Array(lattice.count).fill(FREE));
    this.height = new Uint8Array(lattice.count);
    this.spanFrom = new Uint8Array(lattice.count);
    this.spanTo = new Uint8Array(lattice.count);
    this.support = new Uint8Array(lattice.count);
    this.inside = new Uint8Array(lattice.count);
    this.curtain = new Uint8Array(lattice.count);
    this.blocked = new Uint8Array(lattice.count);
    this.channel = new Uint8Array(lattice.count);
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
    const { owner, height, spanTo, octagons, squares, rooms, openings, stairs, stairwells } = this;
    const [owners, heights, octagon, square] = [owner.map((cells) => cells.slice()), height.slice(), new Set(octagons), new Set(squares)];
    const [spans, isInside, isUnhung, isOpen] = [spanTo.slice(), this.inside.slice(), new Set(this.unhung), new Set(this.openWater)];
    // Filling the castle can give a room more cells.
    const roomCells = rooms.map(({ cells }) => cells);
    const [roomCount, openingCount, stairCount, stairwellCount] = [rooms.length, openings.length, stairs.length, stairwells.length];
    return () => {
      owners.forEach((cells, floor) => owner[floor].set(cells));
      height.set(heights);
      this.octagons = new Set(octagon);
      this.squares = new Set(square);
      rooms.length = roomCount;
      roomCells.forEach((cells, i) => { rooms[i].cells = cells; });
      openings.length = openingCount;
      stairs.length = stairCount;
      stairwells.length = stairwellCount;
      spanTo.set(spans);
      this.inside.set(isInside);
      this.unhung.clear();
      for (const room of isUnhung) this.unhung.add(room);
      this.openWater = new Set(isOpen);
    };
  }

  isFree(floor: number, cell: number): boolean {
    return cell >= 0 && this.inside[cell] === 1 && this.blocked[cell] === 0 && this.owner[floor][cell] === FREE && !this.openWater.has(cell);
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
    return this.isRoomy(floor, cell) || this.owner[floor][cell] === SOLID;
  }

  /** Whether there is to be a room here: the cell is built up this far, or this floor of it is carried over air. */
  isRoomy(floor: number, cell: number): boolean {
    return this.height[cell] >= floor || (this.spanFrom[cell] > 0 && floor >= this.spanFrom[cell] && floor <= this.spanTo[cell]);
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

  /**
   * Gives one room's cells to another beside it on the same floor, and the same to their images. Only before the first
   * has any way in: it opens nothing. Whether it could be done, which it can't where a room would lie partly over its own
   * image; but with `across`, a room on a mirror line joins those on both sides of it into one.
   */
  joinRoom(index: number, into: number, across = false): boolean {
    const [small, large] = [this.rooms[index], this.rooms[into]];
    const both = [...large.cells, ...small.cells];
    if (this.keptBy(both) === null) {
      const group = new Set(both);
      const over = this.images.filter((image) => both.some((cell) => group.has(image[cell])));
      if (!across || this.keptBy([...new Set(over.flatMap((image) => both.map((cell) => image[cell])))]) === null) return false;
    }
    const owners = this.owner[small.floor];
    const pairs = this.images.map((image) => [image[small.cells[0]], image[large.cells[0]]]);
    for (const pair of pairs) {
      // Whatever has been joined already is joined on to.
      const [from, to] = pair.map((cell) => owners[cell]);
      const { cells } = this.rooms[from];
      if (from === to) continue;
      for (const cell of cells) owners[cell] = to;
      this.rooms[to].cells = [...this.rooms[to].cells, ...cells];
      this.rooms[from].cells = [];
    }
    return true;
  }

  /**
   * Takes cells from the rooms of one floor that have them, and any free ones, and makes them a room of their own: and
   * the same for their images. It stands for the one place that was among them, or else for the first cell's connection.
   * The ways that its cells had stay as they are, `isOpen` says which, and every two cells of it side by side are open to
   * each other. Which rooms were made.
   */
  partRoom(floor: number, cells: readonly number[], kind: RoomKind, isOpen: (one: number, other: number) => boolean): number[] {
    const { rooms, lattice } = this;
    const owners = this.owner[floor];
    const made: number[] = [];
    this.forImages(cells, (image) => {
      const own = cells.map(image);
      const from = [...new Set(own.map((cell) => owners[cell]).filter((index) => index >= 0))].map((index) => rooms[index]);
      const { place, connection } = from.find((room) => room.place !== null) ?? from[0];
      const group = new Set(own);
      for (const room of from) room.cells = room.cells.filter((cell) => !group.has(cell));
      const index = rooms.push({ kind, floor, floorsHigh: 1, cells: own, place, connection }) - 1;
      for (const cell of own) owners[cell] = index;
      made.push(index);
    });
    for (const index of made) {
      for (const one of rooms[index].cells) {
        const [a, b] = [lattice.a(one), lattice.b(one)];
        const across = this.octagons.has(one) ? [lattice.at(a + 1, b + 1), lattice.at(a + 1, b - 1)].filter((n) => this.octagons.has(n)) : [];
        for (const other of [lattice.neighbours[one][0], lattice.neighbours[one][1], ...across]) {
          if (other >= 0 && owners[other] === index && !isOpen(one, other)) this.openings.push({ floor, one, other });
        }
      }
    }
    return made;
  }

  addStair(stair: DraftStair): void {
    const { floor, cells } = this.rooms[stair.room];
    const done = new Set<number>();
    for (const image of this.images) {
      const room = this.owner[floor][image[cells[0]]];
      if (!done.has(room)) {
        this.stairs.push({
          ...stair, room, cell: image[stair.cell],
          ...(stair.over && stair.arrives !== undefined ? { arrives: image[stair.arrives], over: stair.over.map((cell) => image[cell]) } : {}),
        });
      }
      done.add(room);
    }
  }

  /** Notes an open stairwell whose rooms have been added. */
  addStairwell(stairwell: DraftStairwell): void {
    this.forImages(stairwell.cells, (image) => {
      const landings = stairwell.landings.map(image);
      const rooms = stairwell.rooms.map((room) => this.owner[this.rooms[room].floor][image(this.rooms[room].cells[0])]);
      this.stairwells.push({ ...stairwell, cells: stairwell.cells.map(image), landings, rooms });
    });
  }

  /** Builds up to this floor under a room, so that it stands on something. */
  buildUnder(cells: readonly number[], floor: number): void {
    for (const cell of this.withImages(cells)) {
      if (this.openWater.has(cell)) continue;
      // What stands on a span stands on its arch, and the air under it stays.
      if (this.spanFrom[cell] > 0 && floor >= this.spanFrom[cell]) {
        this.spanTo[cell] = Math.max(this.spanTo[cell], floor);
        continue;
      }
      this.height[cell] = Math.max(this.height[cell], floor);
      // Over a gorge it stands on its piers from the ground floor up.
      if (this.channel[cell] && this.lowest === 1 && this.owner[1][cell] === AIR) this.owner[1][cell] = FREE;
    }
  }

  /** Whether nothing stands over these cells of a river, nor is carried over them. */
  canStayOpen(cells: readonly number[]): boolean {
    return cells.every((cell) => cell >= 0 && this.channel[cell] === 1 && this.curtain[cell] === 0 && this.spanFrom[cell] === 0 && this.support[cell] === 0 && this.owner.every((owners, floor) => floor < 2 || owners[cell] === FREE));
  }

  /** Keeps cells of a river open to the sky, whatever was to be built up over them. */
  keepOpen(cells: readonly number[]): void {
    for (const cell of cells) {
      this.openWater.add(cell);
      this.height[cell] = 0;
    }
  }

  /** Each different image of a group of cells, themselves first: `make` is given where every one of them goes. */
  forImages(cells: readonly number[], make: (image: (cell: number) => number) => void): void {
    const seen = new Set<string>();
    for (const table of this.images) {
      const key = cells.map((cell) => table[cell]).sort((x, y) => x - y).join();
      if (!seen.has(key)) make((cell) => table[cell]);
      seen.add(key);
    }
  }

  /** Carries a block of rooms over air, and keeps the air under it open. */
  addArch(arch: DraftArch): void {
    this.forImages(arch.cells, (image) => {
      const cells = arch.cells.map(image);
      const [first, second] = [cells[0], cells[1]];
      const along = Math.abs(this.lattice.a(first) - this.lattice.a(second)) === 1 ? 'a' : 'b';
      this.arches.push({ ...arch, cells, along });
      for (const cell of cells) {
        [this.spanFrom[cell], this.spanTo[cell]] = [arch.from, arch.to];
        for (let floor = Math.max(2, this.height[cell] + 1); floor < arch.from; floor++) this.owner[floor][cell] = AIR;
      }
    });
  }

  /** Builds up what an arch ends on, and keeps it from being cut down again. */
  buildSupport(cells: readonly number[], floor: number): void {
    this.buildUnder(cells, floor);
    for (const cell of this.withImages(cells)) this.support[cell] = Math.max(this.support[cell], floor);
  }

  /** Keeps a great tower's cells for rooms of its own, on all its floors. */
  addTower(tower: DraftTower): void {
    this.forImages(tower.cells, (image) => {
      const [cells, turrets, stem] = [tower.cells.map(image), tower.turrets.map(image), tower.stem && tower.stem.map(image)];
      const { landing, stairs: [one, other] } = tower.climb;
      this.towers.push({ ...tower, cells, turrets, stem, climb: { landing: image(landing), stairs: [image(one), image(other)] } });
      for (const cell of cells) {
        const isCarried = stem !== null && !stem.includes(cell);
        if (isCarried) {
          [this.spanFrom[cell], this.spanTo[cell]] = [tower.from, tower.to];
          this.owner[tower.from - 1][cell] = AIR;
        } else {
          this.height[cell] = Math.max(this.height[cell], tower.to);
        }
        for (let floor = stem && !isCarried ? tower.from - 1 : tower.from; floor <= tower.to; floor++) this.owner[floor][cell] = RESERVED;
      }
      for (const cell of turrets) this.owner[tower.to + 1][cell] = SOLID;
    });
  }

  /** Lets the castle's own rooms have what was kept for them. */
  endReserve(): void {
    for (const owners of this.owner) owners.forEach((owner, cell) => { if (owner === RESERVED) owners[cell] = FREE; });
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
  const whole = new Building(lattice, floors, half.mainFloors, MOTIONS.mirror);
  whole.namePlaces([Object.fromEntries(Object.keys(mirror).map((id) => [id, id])), mirror]);
  whole.inside.set(walls.inside);
  whole.curtain.set(walls.curtain);
  whole.channel.set(half.channel);
  whole.lowest = half.lowest;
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
    if (rooms[stair.room][1] !== rooms[stair.room][0]) {
      whole.stairs.push({
        ...stair, room: rooms[stair.room][1], cell: lattice.mirror(stair.cell),
        ...(stair.over && stair.arrives !== undefined ? { arrives: lattice.mirror(stair.arrives), over: stair.over.map(lattice.mirror) } : {}),
      });
    }
  }
  const both = (cells: readonly number[]) => [cells.slice(), cells.map(lattice.mirror)];
  for (const arch of half.arches) for (const cells of both(arch.cells)) whole.arches.push({ ...arch, cells });
  for (const tower of half.towers) {
    const [turrets, stems] = [both(tower.turrets), both(tower.stem ?? [])];
    both(tower.cells).forEach((cells, i) => {
      const own = (cell: number) => (i === 0 ? cell : lattice.mirror(cell));
      const { landing, stairs: [one, other] } = tower.climb;
      whole.towers.push({ ...tower, cells, turrets: turrets[i], stem: tower.stem && stems[i], climb: { landing: own(landing), stairs: [own(one), own(other)] } });
    });
  }
  for (const stairwell of half.stairwells) {
    const landings = both(stairwell.landings);
    both(stairwell.cells).forEach((cells, i) => whole.stairwells.push({ ...stairwell, cells, landings: landings[i], rooms: stairwell.rooms.map((room) => rooms[room][i]) }));
  }
  for (const room of half.unhung) for (const index of rooms[room]) whole.unhung.add(index);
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
      whole.spanFrom[cell] = half.spanFrom[from];
      whole.spanTo[cell] = half.spanTo[from];
      whole.support[cell] = half.support[from];
      whole.inside[cell] = half.inside[from];
    }
    for (let floor = 1; floor <= floors; floor++) {
      const owner = half.owner[floor][from];
      whole.owner[floor][cell] = !isShared ? (floor === 1 && half.owner[1][from] === AIR && half.channel[from] ? AIR : floor <= walls.curtain[cell] ? SOLID : FREE)
        : owner < 0 ? owner : rooms[owner][cell === from ? 0 : 1];
    }
  }
  return whole;
}
