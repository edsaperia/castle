import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { chanceOf } from '../src/castle/chance';
import { purposeOf, RoomFloor, tasteOf, type Purpose } from '../src/castle/chambers';
import { castleSolids, DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { modelKey, type Furnishing, type Model } from '../src/castle/furnish';
import type { Room } from '../src/floorplan/floorPlan';
import { designsOf, FURNITURE_KINDS, hasCandles, isFlat, isFreeStanding, type FurnitureKind } from '../src/furnitureFitting';
import type { Level } from '../src/player/level';
import { BODY_RADIUS } from '../src/player/measures';
import { createMeshLevel } from '../src/player/meshLevel';
import { BED } from '../src/castle/slabs';
import { USUAL_RECIPE } from './helpers/usualRecipe';
import { DUNGEON_KINDS, HOMELY_KINDS, OWN_ROOM_KINDS, WORK_KINDS } from './helpers/workKinds';

interface Stood { kind: FurnitureKind; design: string; model: Model; piece: Furnishing; room: Room }
interface Furnished { castle: DressedCastle; stood: Stood[]; byRoom: Map<string, Stood[]>; /** Its stone alone. */ stone: Level; solid: Level }
let castles: Furnished[];

beforeAll(() => {
  // Two of the usual sort, and one with grand halls and larger rooms.
  castles = [firstPlan(USUAL_RECIPE, 1), firstPlan({ ...USUAL_RECIPE, floors: 4, symmetry: 'mirror' }, 7), firstPlan(DEMO_RECIPE, 2)].map((plan) => {
    const castle = dressCastle(plan);
    const { models, pieces } = castle.furnishings;
    const stood = pieces.flatMap((piece): Stood[] => {
      const model = models[piece.model];
      return model.furniture && !isFlat(model.kind as FurnitureKind) ? [{ kind: model.kind as FurnitureKind, design: model.furniture.design, model, piece, room: plan.rooms.find(({ id }) => id === piece.room)! }] : [];
    });
    const byRoom = new Map<string, Stood[]>();
    for (const one of stood) byRoom.set(one.room.id, [...(byRoom.get(one.room.id) ?? []), one]);
    const stone = createMeshLevel([...castle.rooms.values()].flat().map(({ positions, index }) => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)).setIndex(new THREE.BufferAttribute(index, 1))));
    return { castle, stood, byRoom, stone, solid: createMeshLevel(castleSolids(castle)) };
  });
}, 60_000);

/** A place on a piece in plan: shares of its width from its middle, and of its depth from its back. */
const placeOn = ({ at: [x, y], facing, block }: Furnishing, across: number, out: number) => {
  const [a, b] = [across * block!.width, out * block!.to];
  return [x + Math.cos(facing) * b - Math.sin(facing) * a, y + Math.sin(facing) * b + Math.cos(facing) * a] as const;
};
const baseOf = (room: Room) => (room.floor - 1) * 2;

describe('the furniture of the chambers', () => {
  it('is of every kind between them, and few enough different pieces to be drawn quickly', () => {
    for (const { castle: { furnishings: { models } }, stood } of castles) {
      const kinds = new Set(stood.map(({ kind }) => kind));
      for (const kind of FURNITURE_KINDS) if (kind !== 'Card table' && !WORK_KINDS.has(kind) && !DUNGEON_KINDS.has(kind) && !HOMELY_KINDS.has(kind) && !OWN_ROOM_KINDS.has(kind)) expect(kinds, kind).toContain(kind);
      // A castle keeps to one timber and to two dyes.
      const own = models.filter(({ kind, furniture }) => furniture && !WORK_KINDS.has(kind));
      expect(new Set(own.map(({ furniture }) => furniture!.timber)).size).toBe(1);
      expect(new Set(own.map(({ furniture }) => furniture!.design).filter((design) => designsOf('Single bed').includes(design))).size).toBe(2);
      expect(own.length).toBeLessThanOrEqual(45);
    }
    // The largest thing for the middle of a floor is not in every castle.
    expect(castles.some(({ stood }) => stood.some(({ kind }) => kind === 'Card table'))).toBe(true);
  });

  it('stands in about half of the chambers, and leaves the great hall and the guard rooms as they were', () => {
    for (const { castle: { plan, furnishings: { models, pieces }, workRooms }, byRoom } of castles) {
      // Libraries and work rooms are looked at in workRooms.test.ts.
      const isOther = (id: string) => workRooms.has(id) || byRoom.get(id)?.some(({ kind }) => kind === 'Tall bookcase');
      const chambers = plan.rooms.filter(({ kind, id }) => (kind === 'chamber' || kind === 'towerRoom') && !isOther(id));
      const share = chambers.filter(({ id }) => byRoom.has(id)).length / chambers.length;
      expect(share).toBeGreaterThan(0.45);
      expect(share).toBeLessThan(0.75);
      for (const { room } of [...byRoom.values()].flat()) expect(['chamber', 'towerRoom', 'destinationRoom', 'cellar', 'storeRoom']).toContain(room.kind);
      const guarded = new Set(pieces.filter(({ model }) => models[model].kind === 'Weapon rack').map(({ room }) => room));
      for (const id of guarded) expect(byRoom.has(id)).toBe(false);
    }
  });

  it('stands on its room’s floor, clear of its stone from side to side', () => {
    for (const { castle: { storeys }, stood, stone } of castles) {
      for (const { kind, piece, room } of stood) {
        for (const across of [-0.47, 0, 0.47]) for (const out of [0.06, 0.5, 0.97]) {
          const [x, y] = placeOn(piece, across, out);
          expect(storeys.at(room.floor, storeys.cellAt(x, y)), `${kind} in ${room.id}`).toBe(room);
          // Over a joint between slabs, the floor is their bed.
          const down = piece.at[2] - (stone.surfaceBelow(x, -y, baseOf(room) + 0.05, baseOf(room) - 0.05) ?? NaN);
          expect(down, `${kind} in ${room.id}`).toBeGreaterThan(-0.0005);
          expect(down, `${kind} in ${room.id}`).toBeLessThan(BED + 0.0005);
          expect(stone.nearest(x, -y, baseOf(room) + 0.05, baseOf(room) + piece.block!.height * 0.98, 0.01), `${kind} in ${room.id} at ${across}, ${out}`).toBeUndefined();
        }
      }
    }
  });

  it('is never one piece in another, nor in a lamp or an open door', () => {
    const cornersOf = (piece: Furnishing) => [-0.5, 0.5].flatMap((across) => {
      const { from, to } = piece.block!;
      return [placeOn(piece, across, from / to), placeOn(piece, across, 1)];
    });
    /** Whether a line along a side of either has the two on its two sides. */
    const areApart = (one: Furnishing, other: Furnishing) => [one, other].some(({ facing }) => [facing, facing + Math.PI / 2].some((way) => {
      const [a, b] = [one, other].map((piece) => cornersOf(piece).map(([x, y]) => x * Math.cos(way) + y * Math.sin(way)));
      return Math.max(...a) <= Math.min(...b) + 1e-6 || Math.max(...b) <= Math.min(...a) + 1e-6;
    }));
    for (const { castle: { lamps, doors, furnishings }, byRoom } of castles) {
      let count = 0;
      for (const [id, own] of byRoom) {
        const others = [...furnishings.pieces.filter((piece) => piece.room === id && piece.block), ...doors.pieces.filter((piece) => piece.room === id && piece.block)];
        for (const { kind, piece } of own) {
          for (const other of others) {
            if (other === piece) continue;
            count++;
            expect(areApart(piece, other), `${kind} in ${id}`).toBe(true);
          }
          for (const lamp of lamps) {
            if (lamp.room !== id || lamp.kind !== 'Floor candelabrum') continue;
            const post: Furnishing = { ...piece, at: lamp.at, facing: 0, block: { width: 0.2, from: -0.1, to: 0.1, height: 1 } };
            const box = [[-0.1, -0.1], [0.1, -0.1], [0.1, 0.1], [-0.1, 0.1]].map(([a, b]) => [post.at[0] + a, post.at[1] + b]);
            const [dx, dy] = [Math.cos(piece.facing), Math.sin(piece.facing)];
            const isIn = box.some(([x, y]) => {
              const [out, across] = [(x - piece.at[0]) * dx + (y - piece.at[1]) * dy, -(x - piece.at[0]) * dy + (y - piece.at[1]) * dx];
              return out > 0 && out < piece.block!.to && Math.abs(across) < piece.block!.width / 2;
            });
            expect(isIn, `${kind} at a candelabrum in ${id}`).toBe(false);
          }
        }
      }
      expect(count).toBeGreaterThan(200);
    }
  });

  // It is the slowest thing here, so each castle's rooms are done in three shares.
  it.each([0, 1, 2].flatMap((which) => [[which, 0], [which, 1], [which, 2]]))('leaves every way into its room open to every other, and floor before each piece to stand on, in castle %i, share %i', (which, share) => {
    // Walked over the solid castle itself, a step at a time, as wide as the player.
    const step = 0.05;
    let [rooms, reachedPieces] = [0, 0];
    for (const { castle: { plan, storeys }, byRoom, solid } of [castles[which]]) {
      for (const [id, own] of [...byRoom].filter((_, i) => i % 3 === share)) {
        const { floor, cells } = own[0].room;
        const ways = plan.openings.filter((opening) => opening.floor === floor && opening.kind !== 'open' && opening.between.filter((cell) => cells.includes(cell)).length === 1);
        const base = baseOf(own[0].room);
        const known = new Map<string, boolean>();
        const isFree = (c: number, r: number) => {
          const key = `${c},${r}`;
          if (!known.has(key)) known.set(key, cells.includes(storeys.cellAt(c * step, r * step)!) && !solid.nearest(c * step, -r * step, base + 0.2, base + 0.85, BODY_RADIUS));
          return known.get(key)!;
        };
        /** The free place nearest to a point, no further off than a little. */
        const near = (x: number, y: number, most: number) => {
          const [c, r] = [Math.round(x / step), Math.round(y / step)];
          const around = Array.from({ length: 169 }, (_, k) => [(k % 13) - 6, Math.floor(k / 13) - 6]).map(([a, b]) => [c + a, r + b] as const);
          return around.map(([a, b]) => ({ a, b, far: Math.hypot(a * step - x, b * step - y) })).filter(({ a, b, far }) => far < most && isFree(a, b)).sort((p, q) => p.far - q.far)[0];
        };
        const starts = ways.flatMap(({ between, edge: [p, q] }) => {
          const cell = storeys.cells.get(between.find((one) => cells.includes(one))!)!;
          const [mx, my] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
          const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
          const [nx, ny] = [-(q[1] - p[1]) / length, (q[0] - p[0]) / length];
          const way = Math.sign((cell.centre[0] - mx) * nx + (cell.centre[1] - my) * ny);
          return near(mx + nx * way * 0.35, my + ny * way * 0.35, 0.3) ?? [];
        });
        if (!starts.length) continue;
        rooms++;
        const seen = new Set([`${starts[0].a},${starts[0].b}`]);
        for (const key of seen) {
          const [c, r] = key.split(',').map(Number);
          for (const [a, b] of [[c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]]) if (isFree(a, b)) seen.add(`${a},${b}`);
        }
        for (const { a, b } of starts) expect(seen.has(`${a},${b}`), `a way into ${id}`).toBe(true);
        for (const { kind, piece } of own) {
          const at = [-0.35, 0, 0.35].map((across) => placeOn(piece, across, 1 + 0.18 / piece.block!.to)).map(([x, y]) => near(x, y, 0.12)).find((one) => one && seen.has(`${one.a},${one.b}`));
          // What stands out on the floor may be come to from any side.
          if (isFreeStanding(kind)) continue;
          expect(at, `${kind} in ${id}`).toBeDefined();
          reachedPieces++;
        }
      }
    }
    expect(rooms).toBeGreaterThan(25);
    expect(reachedPieces).toBeGreaterThan(50);
  });

  it('gives each bedchamber its bed, with floor at its side, and each bath room its bath', () => {
    for (const { byRoom } of castles) {
      const beds = [...byRoom.values()].filter((own) => own.some(({ kind }) => / bed$/.test(kind) && kind !== 'Day bed'));
      expect(beds.length).toBeGreaterThan(20);
      const sorts = new Set(beds.flat().map(({ kind }) => kind));
      for (const kind of ['Four-poster bed', 'Canopy bed', 'Single bed', 'Truckle bed'] as const) expect(sorts).toContain(kind);
      // One great bed to a room.
      for (const own of beds) expect(own.filter(({ kind }) => kind === 'Four-poster bed' || kind === 'Canopy bed').length).toBeLessThanOrEqual(1);
      expect([...byRoom.values()].filter((own) => own.some(({ kind }) => kind === 'Bath')).length).toBeGreaterThan(1);
    }
  });

  // Ed, 2026-12-26: "No bedrooms below the first floor." Floor 1 of a plan is the ground, so the first floor is its floor 2.
  it('has nothing of a bedchamber, a dressing room or a bath room on the ground floor', () => {
    const PRIVATE = new Set<FurnitureKind>(['Four-poster bed', 'Canopy bed', 'Single bed', 'Truckle bed', 'Bath', 'Washstand', 'Vanity', 'Wardrobe', 'Folding screen']);
    for (const { castle: { plan }, stood, byRoom } of castles) {
      expect(stood.filter(({ kind, room }) => room.floor < 2 && PRIVATE.has(kind)).map(({ kind, room }) => `${kind} in ${room.id}`)).toEqual([]);
      // Its rooms are furnished all the same, and there are bedchambers over them.
      expect(plan.rooms.filter(({ id, floor }) => floor === 1 && byRoom.has(id)).length).toBeGreaterThan(8);
      expect(new Set(stood.filter(({ kind }) => / bed$/.test(kind) && kind !== 'Day bed').map(({ room }) => room.floor)).size).toBeGreaterThan(1);
    }
  });

  it('lights a room by the candles on its tables, and only such a room', () => {
    for (const { castle: { furnishings: { candles: all }, niches }, byRoom } of castles) {
      // The candles in a spiral stair's niches are not on tables (test/spiralStairs.test.ts).
      const stairs = new Set(niches.map(({ room }) => room));
      const candles = all.filter(({ room }) => !stairs.has(room!));
      const lit = [...byRoom].filter(([, own]) => own.some(({ kind, design }) => hasCandles(kind, design))).map(([id]) => id);
      expect([...new Set(candles.map(({ room }) => room))].sort()).toEqual(lit.sort());
      // Three to a room at most, for a room has six lights in all.
      for (const id of lit) expect(candles.filter(({ room }) => room === id).length).toBeLessThanOrEqual(3);
      expect(lit.length).toBeGreaterThan(20);
      for (const { room, light: [x, y, z] } of candles) {
        const near = byRoom.get(room!)!.some(({ piece, kind, design }) => hasCandles(kind, design) && Math.hypot(piece.at[0] - x, piece.at[1] - y) < piece.block!.to && z > piece.at[2] + piece.block!.height);
        expect(near, room!).toBe(true);
      }
    }
  });

  let again: ReturnType<typeof dressCastle>['furnishings'];
  beforeAll(() => { again = dressCastle(firstPlan(USUAL_RECIPE, 1)).furnishings; });

  it('is the same for the same castle', () => {
    const [{ castle }] = castles;
    expect(again.models.map(modelKey)).toEqual(castle.furnishings.models.map(modelKey));
    expect(again.pieces).toEqual(castle.furnishings.pieces);
  });
});

describe('a castle’s taste in furniture', () => {
  it('changes from castle to castle: every timber, and every pair of dyes', () => {
    const tastes = Array.from({ length: 30 }, (_, seed) => tasteOf(chanceOf(seed)));
    expect(new Set(tastes.map(({ timber }) => timber))).toEqual(new Set(['oak', 'walnut']));
    expect(new Set(tastes.map(({ dyes }) => [...dyes].sort().join()))).toEqual(new Set(['Blue,Green', 'Blue,Red', 'Green,Red']));
  });
});

describe('what a chamber is for', () => {
  const room = (kind: Room['kind'], floor = 2) => ({ kind, floor }) as Room;
  const all = (of: Room, area: number, neighbours: Purpose[] = []) => new Set(Array.from({ length: 200 }, (_, k) => purposeOf(of, area, new Set(neighbours), k / 200)));

  it('goes by its floor’s size, its place, and what is beside it', () => {
    // Not two metres each way inside its walls.
    expect(all(room('chamber'), 1.4)).toEqual(new Set(['store room']));
    expect(all(room('chamber', 1), 2.9)).toContain('store room');
    expect(all(room('chamber', 2), 2.9)).not.toContain('store room');
    // On the ground floor, nor under it, never a room to sleep, dress or wash in, whatever its size and its neighbours.
    for (const floor of [1, 0]) {
      expect(all(room('chamber', floor), 2.9)).toEqual(new Set(['store room', 'study', 'games room']));
      expect(all(room('chamber', floor), 6)).toEqual(new Set(['study', 'games room', 'parlour', 'store room']));
      expect(all(room('towerRoom', floor), 4.8)).toEqual(new Set(['study', 'games room', 'store room']));
      expect(all(room('chamber', floor), 6, ['bedchamber'])).toEqual(new Set(['study', 'games room', 'parlour', 'store room']));
    }
    expect(all(room('chamber'), 6)).toEqual(new Set(['bedchamber', 'study', 'games room', 'parlour', 'bath room', 'dressing room']));
    // Beside a bedchamber, mostly what goes with one.
    const beside = Array.from({ length: 200 }, (_, k) => purposeOf(room('chamber'), 3, new Set(['bedchamber']), k / 200));
    expect(beside.filter((purpose) => purpose === 'dressing room' || purpose === 'bath room').length).toBeGreaterThan(120);
    expect(beside).not.toContain('bedchamber');
  });

  it('is chosen from the floor as it measures', () => {
    const [{ castle: { plan, storeys } }] = castles;
    const areas = new Map<string, number>();
    for (const own of plan.rooms) {
      if (own.kind !== 'chamber' && own.kind !== 'towerRoom') continue;
      const shapes = own.cells.map((id) => storeys.cells.get(id)!.cell.shape).sort().join();
      if (!areas.has(shapes)) areas.set(shapes, new RoomFloor({ storeys, room: own, hasWindow: () => false, lamps: [], leaves: [] }).area);
    }
    // A tilted square's side is 1 + √½, so its floor is 1.5 + √2; an octagon's of side 1 is 2 + 2√2; a diamond's is 1.
    expect(areas.get('tiltedSquare')).toBeCloseTo(2.9142, 3);
    expect(areas.get('tiltedSquare,tiltedSquare')).toBeCloseTo(5.8284, 3);
    expect(areas.get('octagon')).toBeCloseTo(4.8284, 3);
    expect(areas.get('diamond')).toBeCloseTo(1, 3);
  });
});
