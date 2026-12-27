import * as THREE from 'three';
import { FLOOR_HEIGHT } from '../architecture/measures';
import { along, direction, distance, leftOf, sidesOf, type CellSides } from '../architecture/plan';
import { spiralSteps } from '../architecture/stairs';
import type { Bridge, Channel, FloorPlan, Opening, Room, RoomKind, Walkway } from '../floorplan/floorPlan';
import { placeOn, stairDeck, WALKWAY_REACH, walkwayDoors } from '../floorplan/walkways';
import type { Focus } from './floorPlanFocus';
import { completeCells, H, type Cell, type Point } from '../grid/grid';

/** Each kind of room's colour, for its floor and its walls. */
export const ROOM_COLOURS: Record<RoomKind | 'solid', number> = {
  gateHall: 0xd08a3e,
  topRoom: 0xb3261e,
  destinationRoom: 0x4a6f9c,
  greatHall: 0x8a6fa3,
  chamber: 0xcdc3ae,
  towerRoom: 0xb0a184,
  corridor: 0xf4efe3,
  bridge: 0xe6cf8f,
  wallWalk: 0xb9bfae,
  stairTower: 0x7a6d5b,
  straightStair: 0x7a6d5b,
  stairwell: 0x5f7f86,
  courtyard: 0x8fae73,
  cloister: 0xd9c7a0,
  crypt: 0x6f7a8c,
  cellar: 0x9a7f63,
  storeRoom: 0xb59b74,
  solid: 0x9b958b,
};

/** Half of a wall between two rooms: each draws the half on its own side. */
const HALF_WALL = 0.07;
const SLAB = 0.12;
/** Walls with nothing over them are cut down to this, so that you can look in. */
const CUT_HEIGHT = 0.75;
const PARAPET = 0.35;
const DOOR_HEIGHT = 1.2;
const ARCH_HEIGHT = 1.6;
const HALF_PIER = 0.17;
/** Great arches: how thick their piers are, and how deep the stone is over the top of an arch. */
const PIER_RADIUS = 0.3;
const ARCH_STONE = 0.3;
const ARCH_COLOUR = 0xd9d2c0;
/** Held by magic. */
const MAGIC_COLOUR = 0x9fd8d2;
const FLIGHT_STEPS = 15;
const SUNKEN_STEPS = 10;
/** How far the bed of a river or a gorge lies under the ground here, as on the land's own sites. */
export const CHANNEL_DEPTH = { river: 2, gorge: 9 } as const;

/** Collects flat-shaded faces with a colour each, as one geometry. */
class Faces {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];

  face(corners: readonly THREE.Vector3[], normal: THREE.Vector3, { r, g, b }: THREE.Color) {
    for (let i = 2; i < corners.length; i++) {
      for (const { x, y, z } of [corners[0], corners[i - 1], corners[i]]) {
        this.positions.push(x, y, z);
        this.normals.push(normal.x, normal.y, normal.z);
        this.colours.push(r, g, b);
      }
    }
  }

  /** An upright block on an anticlockwise outline. Its underside is left out. */
  prism(outline: readonly Point[], from: number, to: number, colour: THREE.Color, isConvex = true) {
    const at = ([x, y]: Point, z: number) => new THREE.Vector3(x, y, z);
    const up = new THREE.Vector3(0, 0, 1);
    if (isConvex) {
      this.face(outline.map((p) => at(p, to)), up, colour);
    } else {
      const flat = outline.map(([x, y]) => new THREE.Vector2(x, y));
      for (const corners of THREE.ShapeUtils.triangulateShape(flat, [])) this.face(corners.map((i) => at(outline[i], to)), up, colour);
    }
    outline.forEach((p, i) => {
      const q = outline[(i + 1) % outline.length];
      const [dx, dy] = direction(p, q);
      this.face([at(p, from), at(q, from), at(q, to), at(p, to)], new THREE.Vector3(dy, -dx, 0), colour);
    });
  }

  geometry(): THREE.BufferGeometry {
    return new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
      .setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3))
      .setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
  }
}

export interface FloorBlocks {
  floor: number;
  /** The floor with others shown above it, and as the highest floor shown, with all its walls cut down. */
  under: THREE.BufferGeometry;
  highest: THREE.BufferGeometry;
}

const near = (one: Cell, other: Cell) => Math.abs(one.u - other.u) <= 2 && Math.abs(one.v - other.v) <= 2;

/** The whole plan as blocks, one pair of geometries for each floor from the lowest, in plan coordinates with z upwards. With a focus, only what is in it. */
export function buildBlocks(plan: FloorPlan, focus: Focus | null = null): FloorBlocks[] {
  const used = new Set([...plan.rooms.flatMap(({ cells }) => cells), ...plan.floors.flatMap(({ solid }) => solid)]);
  // Every floor has the same cuts, so a cell's sides are worked out once.
  const cells = completeCells(plan.floors[0].cuts).filter(({ id }) => used.has(id));
  const byId = new Map(cells.map((cell) => [cell.id, cell]));
  const sides = new Map(cells.map((cell) => [cell.id, sidesOf(cell, cells.filter((other) => near(cell, other)))]));
  const openings = new Map<string, Opening>();
  for (const opening of [...plan.openings, ...walkwayDoors(plan)]) {
    const [one, other] = opening.between;
    openings.set(`${opening.floor} ${one} ${other}`, opening).set(`${opening.floor} ${other} ${one}`, opening);
  }
  const owner = new Map<string, Room | 'solid'>();
  for (const { floor, solid } of plan.floors) for (const cell of solid) owner.set(`${floor} ${cell}`, 'solid');
  for (const room of plan.rooms) {
    for (let i = 0; i < room.floorsHigh; i++) for (const cell of room.cells) owner.set(`${room.floor + i} ${cell}`, room);
  }
  const colours = Object.fromEntries(Object.entries({ ...ROOM_COLOURS, arch: ARCH_COLOUR, magic: MAGIC_COLOUR })
    .map(([kind, colour]) => [kind, new THREE.Color(colour)])) as Record<RoomKind | 'solid' | 'arch' | 'magic', THREE.Color>;
  /** The storeys of open stairwells that have another below them, and those that stand in the open. */
  const wellsAbove = new Set<string>();
  const magicWells = new Set<string>();
  for (const { cells, from, isMagic } of plan.stairwells) {
    for (const room of plan.rooms) {
      if (room.kind !== 'stairwell' || !cells.includes(room.cells[0])) continue;
      if (room.floor > from) wellsAbove.add(room.id);
      if (isMagic) magicWells.add(room.id);
    }
  }

  const isGate = (cell: string, from: Point) => plan.gates.some((gate) => gate.cell === cell && gate.edge.some((end) => distance(end, from) < 1e-6));

  const { lowest = 1, sunkenHalls = [], lightWells = [] } = plan.underground ?? {};
  /** How far under the ground floor a cell of a sunken hall is, and the open cell that its steps go on to, if it has some. */
  const sunken = new Map(sunkenHalls.flatMap(({ room, depth, steps }) => plan.rooms.find(({ id }) => id === room)!.cells
    .map((cell) => [cell, { depth, edge: steps.find((one) => one.cell === cell)?.edge }] as const)));
  const wells = new Map(lightWells.map((well) => [well.cell, well]));
  const all = Array.from({ length: plan.floors.length + 1 - lowest }, (_, i) => lowest + i);

  return all.map((floor) => {
    const base = (floor - 1) * FLOOR_HEIGHT;
    const build = (isHighest: boolean) => {
      const faces = new Faces();
      for (const [key, room] of owner) {
        const [on, id] = key.split(' ');
        if (Number(on) !== floor || (focus && !focus.cells.has(id) && !(room !== 'solid' && room.kind === 'courtyard' && focus.courts.has(id)))) continue;
        // A stairwell by itself is shown without its walls.
        const isBared = focus !== null && room !== 'solid' && room.kind === 'stairwell';
        const cell = byId.get(id)!;
        if (room === 'solid') {
          faces.prism(cell.outline, base, base + FLOOR_HEIGHT - 0.02, colours.solid, false);
          continue;
        }
        const colour = colours[room.kind];
        // Nothing underfoot in a hall's upper storey, or where a stair comes up.
        const isOpenBelow = room.kind === 'stairwell' && wellsAbove.has(room.id);
        const sunk = floor === 1 ? sunken.get(id) : undefined;
        const well = floor === 1 ? wells.get(id) : undefined;
        if (sunk) drawSunkenCell(faces, cell, sunk, base, colour);
        else if (well) drawWellCell(faces, cell, well.half, base, colour);
        else if (floor === room.floor && !isOpenBelow) faces.prism(cell.outline, base - (floor === 1 ? 0 : SLAB), base + 0.01, colour, false);
        if (room.kind === 'courtyard') continue;
        // In the open, a stairwell held by magic has no walls.
        if (room.kind === 'stairwell' && (magicWells.has(room.id) || isBared)) continue;
        const above = owner.get(`${floor + 1} ${id}`);
        const height = room.openToSky ? PARAPET : !isHighest && above ? FLOOR_HEIGHT - SLAB : CUT_HEIGHT;
        if (sunk) drawWalls(faces, sides.get(id)!, base - sunk.depth, sunk.depth, colour, (neighbour, length) => (length >= 0.99 && owner.get(`1 ${neighbour}`) === room ? 'open' : 'wall'));
        drawWalls(faces, sides.get(id)!, base, height, colour, (neighbour, length, from) => {
          if (neighbour === undefined && floor === 1 && isGate(id, from)) return 'arcade';
          const other = neighbour === undefined ? undefined : owner.get(`${floor} ${neighbour}`);
          if (length < 0.99) return 'wall';
          const opening = openings.get(`${floor} ${id} ${neighbour}`);
          if (opening) return opening.kind;
          if (other === room) return 'open';
          // A walk in the open has a parapet, but not against a building.
          return room.openToSky && other && (other === 'solid' || !other.openToSky) ? 'open' : 'wall';
        });
      }
      for (const { room, kind, bottom, top, over } of plan.stairs) {
        if (focus && !focus.cells.has(bottom.cell)) continue;
        if (kind === 'flight') {
          if (bottom.floor === floor) drawFlight(faces, [bottom.cell, ...over!, top.cell].map((id) => middleOf(byId.get(id)!)), base, isHighest, magicWells.has(room) ? colours.magic : colours.stairTower);
        } else if (bottom.floor === floor) drawStair(faces, plan, byId, kind, room, bottom.cell, base, isHighest, colours.stairTower);
      }
      for (const walkway of plan.walkways) if (!focus || focus.cells.has(walkway.sides[0].cell)) drawWalkway(faces, walkway, floor, base, isHighest, colours.bridge);
      for (const arch of plan.arches) if (arch.floor === floor + 1 && !isHighest && (!focus || arch.cells.every((id) => focus.cells.has(id)))) drawArch(faces, plan, byId, arch, base + FLOOR_HEIGHT - SLAB, arch.isMagic ? colours.magic : colours.arch);
      for (const pier of plan.arches.flatMap(({ piers }) => piers)) {
        if (floor < pier.from || floor >= pier.to || (focus && distance(pier.at, focus.middle) > focus.radius)) continue;
        faces.prism(octagonRound(pier.at, PIER_RADIUS), base, base + (isHighest ? CUT_HEIGHT : FLOOR_HEIGHT), colours.arch);
      }
      for (const bridge of floor === 1 && plan.channel ? plan.channel.bridges : []) {
        if (!focus || bridge.cells.some((id) => focus.cells.has(id))) drawBridge(faces, plan.channel!, bridge, isHighest, colours.arch);
      }
      return faces.geometry();
    };
    return { floor, under: build(false), highest: build(true) };
  });
}

/** A cell of a sunken hall: its floor under the ground, with its walls going down to it, or the steps to it from a door. */
function drawSunkenCell(faces: Faces, cell: Cell, { depth, edge }: { depth: number; edge?: readonly [Point, Point] }, base: number, colour: THREE.Color) {
  const floor = base - depth;
  faces.prism(cell.outline, floor - SLAB, floor + 0.01, colour, false);
  if (!edge) return;
  const [door, middle] = [along(...edge, 0.5), middleOf(cell)];
  const [way, long] = [direction(door, middle), 2 * distance(door, middle)];
  const [across, half] = [leftOf(way), distance(...edge) / 2 - HALF_WALL];
  const at = (s: number, w: number): Point => [door[0] + way[0] * s + across[0] * w, door[1] + way[1] * s + across[1] * w];
  const pale = colour.clone().lerp(new THREE.Color(0xffffff), 0.35);
  for (let i = 0; i < SUNKEN_STEPS; i++) {
    const [from, to] = [(i * long) / SUNKEN_STEPS, ((i + 1) * long) / SUNKEN_STEPS];
    faces.prism([at(from, -half), at(to, -half), at(to, half), at(from, half)], floor, base - (i * depth) / SUNKEN_STEPS, pale);
  }
}

/** A cell of a court with a light well in its middle, and a low rail round that. */
function drawWellCell(faces: Faces, cell: Cell, half: number, base: number, colour: THREE.Color) {
  const [x, y] = middleOf(cell);
  const hole = cell.outline.map(([px, py]): Point => {
    // Square to the cell, whose corners are all as far from its middle.
    const share = (half * Math.SQRT2) / distance([px, py], [x, y]);
    return [x + (px - x) * share, y + (py - y) * share];
  });
  const iron = new THREE.Color(0x3b3f45);
  cell.outline.forEach((from, i) => {
    const next = (i + 1) % hole.length;
    faces.prism([from, cell.outline[next], hole[next], hole[i]], base - SLAB, base + 0.01, colour);
    const inward = leftOf(direction(hole[i], hole[next]));
    const out = ([px, py]: Point): Point => [px - inward[0] * 0.05, py - inward[1] * 0.05];
    faces.prism([out(hole[i]), out(hole[next]), hole[next], hole[i]], base, base + PARAPET, iron);
  });
}

type Side = Opening['kind'] | 'wall';

/** A cell's own half of the wall on each of its sides, with a gap where there is a way through. */
function drawWalls(faces: Faces, { outline, neighbours }: CellSides, base: number, height: number, colour: THREE.Color, sideAt: (neighbour: string | undefined, length: number, from: Point) => Side) {
  outline.forEach((from, i) => {
    const to = outline[(i + 1) % outline.length];
    const length = distance(from, to);
    const side = sideAt(neighbours[i], length, from);
    if (side === 'open') return;
    const inward = leftOf(direction(from, to));
    const block = (start: number, end: number, low: number, high: number) => {
      if (high <= low) return;
      const [p, q] = [along(from, to, start / length), along(from, to, end / length)];
      const inset = ([x, y]: Point): Point => [x + inward[0] * HALF_WALL, y + inward[1] * HALF_WALL];
      faces.prism([p, q, inset(q), inset(p)], base + low, base + high, colour);
    };
    if (side === 'wall') {
      block(0, length, 0, height);
      return;
    }
    const gap = side === 'arcade' ? length - 2 * HALF_PIER : length * 0.6;
    const pier = (length - gap) / 2;
    block(0, pier, 0, height);
    block(length - pier, length, 0, height);
    block(pier, length - pier, side === 'arcade' ? ARCH_HEIGHT : DOOR_HEIGHT, height);
  });
}

function drawStair(faces: Faces, plan: FloorPlan, cells: Map<string, Cell>, kind: 'spiral' | 'straight', roomId: string, cellId: string, base: number, isHighest: boolean, colour: THREE.Color) {
  // Cut down with the walls, so that the highest floor shown stays open to look into.
  const limit = isHighest ? CUT_HEIGHT : FLOOR_HEIGHT;
  const pale = colour.clone().lerp(new THREE.Color(0xffffff), 0.35);
  if (kind === 'spiral') {
    const cell = cells.get(cellId)!;
    const { steps, landing } = spiralSteps(cell.outline, middleOf(cell), landingSide(plan, cell, Math.round(base / FLOOR_HEIGHT) + 1));
    for (const { top, outline } of [...steps, landing]) if (top <= limit) faces.prism(outline, base + Math.max(0, top - 0.2), base + top, pale);
    return;
  }
  const { cells: both } = plan.rooms.find(({ id }) => id === roomId)!;
  const top = middleOf(cells.get(cellId)!);
  const foot = middleOf(cells.get(both.find((id) => id !== cellId)!)!);
  const [d, step] = [direction(foot, top), distance(foot, top)];
  const across = leftOf(d);
  const count = 20;
  for (let i = 0; i < count; i++) {
    const high = ((i + 1) * FLOOR_HEIGHT) / count;
    if (high > limit) break;
    const at = (s: number, w: number): Point => [foot[0] + d[0] * (s - step / 2) + across[0] * w, foot[1] + d[1] * (s - step / 2) + across[1] * w];
    const [from, to] = [(i * 2 * step) / count, ((i + 1) * 2 * step) / count];
    faces.prism([at(from, -0.55), at(to, -0.55), at(to, 0.55), at(from, 0.55)], base, base + high, pale);
  }
}

/** A walkway's deck with a low wall at its edge; or the steps of a stair up a court's wall, as far as they are in this storey. */
function drawWalkway(faces: Faces, walkway: Walkway, floor: number, base: number, isHighest: boolean, colour: THREE.Color) {
  const { kind, sides } = walkway;
  const strip = (side: number, from: number, to: number, near: number, far: number) =>
    [placeOn(walkway, side, from, near), placeOn(walkway, side, to, near), placeOn(walkway, side, to, far), placeOn(walkway, side, from, far)];
  if (kind !== 'outsideStair') {
    if (walkway.floor !== floor) return;
    sides.forEach(({ edge }, side) => {
      faces.prism(strip(side, 0, distance(...edge), 0, WALKWAY_REACH), base - SLAB, base + 0.01, colour);
      faces.prism(strip(side, 0, distance(...edge), WALKWAY_REACH - 0.08, WALKWAY_REACH), base, base + PARAPET, colour);
    });
    return;
  }
  const limit = base + (isHighest ? CUT_HEIGHT : FLOOR_HEIGHT);
  for (const { side, from, to, low, high } of stairDeck(walkway).pieces) {
    const steps = Math.max(1, Math.round(Math.abs(high - low) / 0.13));
    for (let i = 0; i < steps; i++) {
      const [a, b] = [from + ((to - from) * i) / steps, from + ((to - from) * (i + 1)) / steps];
      const top = low + ((high - low) * (high > low ? i + 1 : i)) / steps;
      if (top > base + 0.01 && (!isHighest || top <= limit)) faces.prism(strip(side, a, b, 0, WALKWAY_REACH), base, Math.min(top, limit), colour);
    }
  }
}

const octagonRound = ([x, y]: Point, radius: number): Point[] =>
  Array.from({ length: 8 }, (_, i) => [x + radius * Math.cos(((i + 0.5) * Math.PI) / 4), y + radius * Math.sin(((i + 0.5) * Math.PI) / 4)] as const);

/** One storey of an open stairwell: broad steps from landing to landing, over the cells between. */
function drawFlight(faces: Faces, middles: readonly Point[], base: number, isHighest: boolean, colour: THREE.Color) {
  const pale = colour.clone().lerp(new THREE.Color(0xffffff), 0.35);
  // From the near edge of the first landing's cell to the near edge of the last one's.
  const total = middles.slice(1).reduce((sum, to, i) => sum + distance(middles[i], to), 0) - distance(middles[0], middles[1]);
  const placeAt = (s: number): { at: Point; way: Point } => {
    let left = s + distance(middles[0], middles[1]) / 2;
    for (let i = 1; ; i++) {
      const step = distance(middles[i - 1], middles[i]);
      if (left <= step || i === middles.length - 1) return { at: along(middles[i - 1], middles[i], left / step), way: direction(middles[i - 1], middles[i]) };
      left -= step;
    }
  };
  for (let i = 0; i < FLIGHT_STEPS; i++) {
    const top = ((i + 1) * FLOOR_HEIGHT) / FLIGHT_STEPS;
    if (isHighest && top > CUT_HEIGHT) return;
    const { at: [x, y], way } = placeAt(((i + 0.5) * total) / FLIGHT_STEPS);
    const [half, across] = [total / FLIGHT_STEPS / 2 + 0.02, leftOf(way)];
    const corner = (s: number, w: number): Point => [x + way[0] * s + across[0] * w, y + way[1] * s + across[1] * w];
    faces.prism([corner(-half, -0.72), corner(half, -0.72), corner(half, 0.72), corner(-half, 0.72)], base + Math.max(0, top - 0.3), base + top, pale);
  }
}

/** The arches under a block of rooms, on each of its long sides: stone down to a round or pointed curve between the piers. */
function drawArch(faces: Faces, plan: FloorPlan, cells: Map<string, Cell>, arch: FloorPlan['arches'][number], top: number, colour: THREE.Color) {
  if (arch.over === 'hall') return;
  const group = new Set(arch.cells);
  const ends = arch.cells.map((id) => cells.get(id)!);
  const [as, bs] = [ends.map(({ u, v }) => (u + v) / 2), ends.map(({ u, v }) => (v - u) / 2)];
  const [a0, a1, b0, b1] = [Math.min(...as), Math.max(...as), Math.min(...bs), Math.max(...bs)];
  const isAlongA = a1 - a0 + 1 === arch.length && (arch.length !== b1 - b0 + 1 || plan.arches.length > 0 && isOpenAt(plan, group, a0, b0 - 1, arch.floor));
  const point = (a: number, b: number): Point => [(a - b) * H, (a + b) * H];
  const [from, to] = isAlongA ? [a0 - 0.5, a1 + 0.5] : [b0 - 0.5, b1 + 0.5];
  const bay = (to - from) / arch.bays;
  const rise = Math.min(FLOOR_HEIGHT * (arch.floor - 1) - 0.6, (bay * 1.707) / 2 + 0.2);
  for (const side of isAlongA ? [b0 - 0.5, b1 + 0.5] : [a0 - 0.5, a1 + 0.5]) {
    const inward = side < (isAlongA ? b0 : a0) ? 0.12 : -0.12;
    for (let i = 0; i < arch.bays; i++) {
      const pieces = 24;
      for (let k = 0; k < pieces; k++) {
        const height = (s: number) => top - ARCH_STONE - rise * (1 - Math.sqrt(Math.max(0, 1 - (2 * s - 1) ** 2)));
        const [s, t] = [k / pieces, (k + 1) / pieces];
        const [p, q] = [from + (i + s) * bay, from + (i + t) * bay];
        const outline = isAlongA ? [point(p, side), point(q, side), point(q, side + inward), point(p, side + inward)]
          : [point(side, p), point(side, q), point(side + inward, q), point(side + inward, p)];
        faces.prism(outline, Math.min(height((s + t) / 2), top - 0.05), top, colour);
      }
    }
  }
}

/** What a part of the castle over a river or a gorge stands on: its piers, and arches between them and to the banks. */
function drawBridge(faces: Faces, { kind, lowest }: Channel, { cells, piers }: Bridge, isHighest: boolean, colour: THREE.Color) {
  const top = (lowest - 1) * FLOOR_HEIGHT - SLAB;
  const limit = lowest > 1 && isHighest ? CUT_HEIGHT : top;
  for (const pier of piers) faces.prism(octagonRound(pier, PIER_RADIUS * 1.4), -CHANNEL_DEPTH[kind], limit, colour);
  if (limit < top) return;
  const carried = new Set(cells);
  const at = (a: number, b: number): Point => [(a - b) * H, (a + b) * H];
  /** Whether a row of cells is carried on either side of a line across the channel. */
  const isCarried = (a: number, line: number) => [Math.floor(line), Math.ceil(line)].some((b) => carried.has(`${(a - b) % 2 === 0 ? 'main' : 'gap'}:${a - b},${a + b}`));
  const lines = new Map<string, number[]>();
  for (const [x, y] of piers) {
    const [a, b] = [(x + y) / 2 / H, (y - x) / 2 / H];
    lines.set(b.toFixed(3), [...(lines.get(b.toFixed(3)) ?? []), a]);
  }
  for (const [text, along] of lines) {
    const b = Number(text);
    const stops = [...along, ...[-2, 2].flatMap((a) => (isCarried(a, b) ? [a * 1.25] : []))].sort((one, other) => one - other);
    for (const [i, to] of stops.slice(1).entries()) {
      const from = stops[i];
      if (!isCarried(Math.round((from + to) / 2), b)) continue;
      const rise = Math.min(1.7, ((to - from) * 1.707) / 2);
      const pieces = 16;
      for (let k = 0; k < pieces; k++) {
        const [s, t] = [k / pieces, (k + 1) / pieces];
        const low = top - ARCH_STONE - rise * (1 - Math.sqrt(1 - (s + t - 1) ** 2));
        const [p, q] = [from + s * (to - from), from + t * (to - from)];
        faces.prism([at(p, b - 0.07), at(q, b - 0.07), at(q, b + 0.07), at(p, b + 0.07)], low, top, colour);
      }
    }
  }
}

/** Whether a cell beside a block on arches is open space too, or outside it altogether. */
function isOpenAt(plan: FloorPlan, group: ReadonlySet<string>, a: number, b: number, floor: number): boolean {
  const [u, v] = [a - b, a + b];
  const id = `${u % 2 === 0 ? 'main' : 'gap'}:${u},${v}`;
  return !group.has(id) && !plan.rooms.some((room) => room.floor === floor && room.cells.includes(id));
}

/** A cell's centre: where its corner numbers put it, not the middle of its outline. */
export const middleOf = ({ u, v }: Cell): Point => [u * H, v * H];

/** The side of an octagon that its stair's doors are on. */
export function landingSide(plan: FloorPlan, cell: Cell, floor: number): number {
  const { edge: [p, q] } = plan.openings.find((opening) => opening.floor === floor && opening.between.includes(cell.id))!;
  const isAt = (one: Point, other: Point) => distance(one, other) < 1e-6;
  return cell.outline.findIndex((from, i) => {
    const to = cell.outline[(i + 1) % cell.outline.length];
    return (isAt(from, p) && isAt(to, q)) || (isAt(from, q) && isAt(to, p));
  });
}
