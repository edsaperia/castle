import * as THREE from 'three';
import { FLOOR_HEIGHT } from '../architecture/measures';
import { along, direction, distance, leftOf, sidesOf, type CellSides } from '../architecture/plan';
import { spiralSteps } from '../architecture/stairs';
import type { FloorPlan, Opening, Room, RoomKind } from '../floorplan/floorPlan';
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
  courtyard: 0x8fae73,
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
  /** The floor with others shown above it, and as the highest floor shown, with all its walls cut down. */
  under: THREE.BufferGeometry;
  highest: THREE.BufferGeometry;
}

const near = (one: Cell, other: Cell) => Math.abs(one.u - other.u) <= 2 && Math.abs(one.v - other.v) <= 2;

/** The whole plan as blocks, one pair of geometries for each floor, in plan coordinates with z upwards. */
export function buildBlocks(plan: FloorPlan): FloorBlocks[] {
  const used = new Set([...plan.rooms.flatMap(({ cells }) => cells), ...plan.floors.flatMap(({ solid }) => solid)]);
  // Every floor has the same cuts, so a cell's sides are worked out once.
  const cells = completeCells(plan.floors[0].cuts).filter(({ id }) => used.has(id));
  const byId = new Map(cells.map((cell) => [cell.id, cell]));
  const sides = new Map(cells.map((cell) => [cell.id, sidesOf(cell, cells.filter((other) => near(cell, other)))]));
  const openings = new Map<string, Opening>();
  for (const opening of plan.openings) {
    const [one, other] = opening.between;
    openings.set(`${opening.floor} ${one} ${other}`, opening).set(`${opening.floor} ${other} ${one}`, opening);
  }
  const owner = new Map<string, Room | 'solid'>();
  for (const { floor, solid } of plan.floors) for (const cell of solid) owner.set(`${floor} ${cell}`, 'solid');
  for (const room of plan.rooms) {
    for (let i = 0; i < room.floorsHigh; i++) for (const cell of room.cells) owner.set(`${room.floor + i} ${cell}`, room);
  }
  const colours = Object.fromEntries(Object.entries(ROOM_COLOURS).map(([kind, colour]) => [kind, new THREE.Color(colour)])) as Record<RoomKind | 'solid', THREE.Color>;

  const isGate = (cell: string, from: Point) => plan.gates.some((gate) => gate.cell === cell && gate.edge.some((end) => distance(end, from) < 1e-6));

  return plan.floors.map(({ floor }) => {
    const base = (floor - 1) * FLOOR_HEIGHT;
    const build = (isHighest: boolean) => {
      const faces = new Faces();
      for (const [key, room] of owner) {
        const [on, id] = key.split(' ');
        if (Number(on) !== floor) continue;
        const cell = byId.get(id)!;
        if (room === 'solid') {
          faces.prism(cell.outline, base, base + FLOOR_HEIGHT - 0.02, colours.solid, false);
          continue;
        }
        const colour = colours[room.kind];
        // Nothing underfoot in a hall's upper storey, or where a stair comes up.
        if (floor === room.floor) faces.prism(cell.outline, base - (floor === 1 ? 0 : SLAB), base + 0.01, colour, false);
        if (room.kind === 'courtyard') continue;
        const above = owner.get(`${floor + 1} ${id}`);
        const height = room.openToSky ? PARAPET : !isHighest && above ? FLOOR_HEIGHT - SLAB : CUT_HEIGHT;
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
      for (const { room, kind, bottom } of plan.stairs) {
        if (bottom.floor === floor) drawStair(faces, plan, byId, kind, room, bottom.cell, base, isHighest, colours.stairTower);
      }
      return faces.geometry();
    };
    return { under: build(false), highest: build(true) };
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
