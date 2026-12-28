import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { OUTDOORS } from '../src/castle/doors';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { entrancesOf } from '../src/castle/entrances';
import type { Furnishing } from '../src/castle/furnish';
import { createMeshLevel } from '../src/player/meshLevel';
import { each, facesOf } from './helpers/castleChecks';
import { USUAL_RECIPE } from './helpers/usualRecipe';

// Sizes in grid units of 2 m, worked out by hand in doorFitting.test.ts.
const CASTLES = [
  firstPlan(DEMO_RECIPE, 1), firstPlan({ ...USUAL_RECIPE, floors: 4, symmetry: 'mirror' }, 7), firstPlan({ ...USUAL_RECIPE, floors: 5, symmetry: 'quarterTurn' }, 3),
].map(dressCastle);

const baseOf = (floor: number) => (floor - 1) * 2;
type Spot = readonly [x: number, y: number, z: number];
const doorOf = ({ doors }: DressedCastle, { model }: Furnishing) => doors.models[model].door!;
const leavesOf = (castle: DressedCastle) => castle.doors.pieces.filter((piece) => doorOf(castle, piece).kind !== 'portcullis');
/** Whether a piece is one of the doors in a blind arch. */
const isBlind = ({ doors, storeys }: DressedCastle, { at: [x, y, z] }: Furnishing) => [...doors.blind.values()].some(({ floor, cell, side }) => {
  const { from, to, length } = storeys.cells.get(cell)!.sides[side];
  const [ex, ey] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const [dx, dy] = [x - (from[0] + to[0]) / 2, y - (from[1] + to[1]) / 2];
  // In the recess itself, 0.12 deep on its cell's side: not a leaf that stands open on the wall's other side.
  const into = dy * ex - dx * ey;
  return baseOf(floor) === z && Math.abs(dx * ex + dy * ey) < 0.4 && into > 0 && into < 0.12;
});

/** Whether it is shut, in a blind arch or as a grille in the middle of a wall. `castleGrilles.test.ts` is about grilles. */
const isShut = (castle: DressedCastle, piece: Furnishing) => isBlind(castle, piece) || castle.storeys.grilles.some(({ floor, edge: [p, q] }) =>
  baseOf(floor) === piece.at[2] && Math.hypot((p[0] + q[0]) / 2 - piece.at[0], (p[1] + q[1]) / 2 - piece.at[1]) < 0.35);

/** A place on a leaf: `along` it from its middle, `out` from its back, and `up`. */
const onLeaf = ({ at: [x, y, z], facing }: Furnishing, along: number, out: number, up: number): Spot =>
  [x - Math.sin(facing) * along + Math.cos(facing) * out, y + Math.cos(facing) * along + Math.sin(facing) * out, z + up];

/** Places all over a leaf and its ironwork, from its back at -0.025 to its front at 0.06. */
function* spotsOn(castle: DressedCastle, piece: Furnishing): Generator<Spot> {
  const { width, length } = castle.doors.models[piece.model];
  for (const share of [-0.5, -0.25, 0, 0.25, 0.5]) for (const out of [-0.025, 0.0175, 0.06]) for (const up of [0.1, 0.4, 0.75]) yield onLeaf(piece, share * width, out, Math.min(up, length));
}
const solid = (geometries: readonly THREE.BufferGeometry[]) => createMeshLevel(geometries);
/** The portcullis in a gatehouse's front arch, with its passage of 3 units between it and the gate: 2.4 at the lesser gates. */
const isInFront = ({ plan, doors }: DressedCastle, { at: [x, y], model }: Furnishing) => doors.models[model].door!.kind === 'portcullis' && plan.gates.some(({ edge: [p, q], inward }, i) => {
  const [dx, dy] = [(p[0] + q[0]) / 2 - x, (p[1] + q[1]) / 2 - y];
  const out = (i === 0 ? 3 : 2.4) - 0.38;
  return entrancesOf(plan)[i].kind === 'gatehouse' && Math.hypot(dx - inward[0] * out, dy - inward[1] * out) < 1e-6;
});
const blockOf = ({ at: [x, y, z], facing, block }: Furnishing) => {
  const { width, from, to, height } = block!;
  return new THREE.BoxGeometry(to - from, height, width).translate((from + to) / 2, height / 2, 0).rotateY(facing).translate(x, z, -y);
};

describe('the castle’s doors', () => {
  it('have a mouse door here and there, and in a house of mice wherever there is space for one', () => {
    const shareOf = ({ doors: { models, pieces } }: { doors: { models: { door?: { kind: string; mouseDoor?: 'shut' } }[]; pieces: { model: number }[] } }) => {
      const wooden = pieces.map(({ model }) => models[model].door!).filter(({ kind }) => kind === 'door');
      return wooden.filter(({ mouseDoor }) => mouseDoor).length / wooden.length;
    };
    each(CASTLES, (castle) => {
      expect(shareOf(castle)).toBeGreaterThan(0);
      expect(shareOf(castle)).toBeLessThan(0.25);
    });
    expect(shareOf(dressCastle(firstPlan({ ...USUAL_RECIPE, floors: 4, symmetry: 'mirror', house: 'crumb' }, 7)))).toBeGreaterThan(0.5);
  });

  it('are of every sort, open and closed, and few enough different ones to be drawn quickly', () => {
    each(CASTLES, (castle) => {
      const kinds = new Set(castle.doors.models.map(({ door }) => `${door!.kind}${door!.isRaised ? ' raised' : ''}${door!.hasWicket ? ' wicket' : ''}`));
      for (const kind of ['door', 'door wicket', 'iron gate', 'portcullis', 'portcullis raised']) expect(kinds).toContain(kind);
      expect(castle.doors.models.length).toBeLessThan(30);
      const open = leavesOf(castle).filter((piece) => !isShut(castle, piece));
      expect(open.length).toBeGreaterThan(100);
      expect(castle.doors.blind.size).toBeGreaterThan(5);
      expect(castle.doors.blind.size).toBeLessThan(open.length / 5);
    });
  });

  it('are grand at the grand ways: great doors and a raised portcullis at each gate, and great doors in each great hall', () => {
    let halls = 0;
    each(CASTLES, (castle) => {
      const { plan, doors, storeys } = castle;
      for (const { edge: [p, q] } of plan.gates) {
        const [x, y] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        const near = doors.pieces.filter((piece) => piece.at[2] === 0 && Math.hypot(piece.at[0] - x, piece.at[1] - y) < 1).map((piece) => doorOf(castle, piece));
        // A palace's porch has none.
        const isPorch = entrancesOf(plan)[0].kind === 'porch';
        expect(near.filter(({ kind, isRaised }) => kind === 'portcullis' && isRaised)).toHaveLength(isPorch ? 0 : 1);
        expect(near.filter(({ kind, isGrand, leaves }) => kind === 'door' && isGrand && leaves === 2)).toHaveLength(2);
        expect(near.filter(({ hasWicket }) => hasWicket)).toHaveLength(1);
      }
      for (const hall of plan.rooms.filter(({ kind }) => kind === 'greatHall')) {
        halls++;
        const own = [...doors.blind.values()].filter(({ floor, cell }) => storeys.at(floor, cell) === hall);
        expect(own.map(({ style }) => [style.isGrand, style.hasWicket, style.leaves]))
          // Over the floor of a sunken hall they would hang in the air.
          .toEqual(storeys.dropOf(hall) > 0 ? [] : [[true, true, 2]]);
      }
      // No plain door leads to the top room.
      const topRoom = plan.rooms.find(({ kind }) => kind === 'topRoom')!.id;
      const top = doors.pieces.filter((piece) => piece.room === topRoom && !isShut(castle, piece));
      expect(top.length).toBeGreaterThan(0);
      for (const piece of top) expect(doorOf(castle, piece).isGrand).toBe(true);
    });
    expect(halls).toBeGreaterThan(1);
  });

  let again: ReturnType<typeof dressCastle>;
  beforeAll(() => { again = dressCastle(firstPlan(DEMO_RECIPE, 1)); });

  it('are the same for the same castle, and others for another', () => {
    expect(again.doors).toEqual(CASTLES[0].doors);
    expect(again.propLight.doors).toEqual(CASTLES[0].propLight.doors);
    expect(CASTLES[1].doors.pieces).not.toEqual(CASTLES[0].doors.pieces);
  });
});

describe('open doors', () => {
  it('stand in one room, not in a wall, a pier, a rib or a vault', () => {
    each(CASTLES, (castle) => {
      const { tree } = facesOf(castle);
      const ray = new THREE.Ray();
      const wrong: string[] = [];
      let checked = 0;
      for (const piece of leavesOf(castle)) {
        if (isShut(castle, piece)) continue;
        const { way, leaves, hand } = doorOf(castle, piece);
        const { width } = castle.doors.models[piece.model];
        // The gates' own stand outside, and those across a court in the court.
        const own = castle.plan.rooms.find(({ id }) => id === piece.room);
        for (const [x, y] of spotsOn(castle, piece)) {
          const there = castle.storeys.at(piece.at[2] / 2 + 1, castle.storeys.cellAt(x, y));
          if (own || there === undefined) expect(there).toBe(own);
          else expect(there).toMatchObject({ kind: 'courtyard' });
        }
        // Along the whole leaf at several heights, as far as it reaches there, at its back, middle and front.
        for (const share of [0.03, 0.2, 0.4, 0.47, 0.6, 0.8, 0.95]) {
          const up = share * way.top;
          // How far from the hinges the arch is this high: from the equal arcs of the castle's pointed ways, worked out here afresh.
          const [half, rise] = [way.width / 2, way.top - way.springing];
          const radius = (half ** 2 + rise ** 2) / (2 * half);
          const start = up <= way.springing ? 0 : radius - Math.sqrt(radius ** 2 - (up - way.springing) ** 2);
          const [near, far] = [start + 0.01, leaves === 1 ? width - start - 0.01 : width - 0.01];
          if (far - near < 0.03) continue;
          const side = hand === 'left' ? 1 : -1;
          for (const out of [-0.02, 0.0175, 0.05]) {
            const [a, b] = [onLeaf(piece, side * (near - width / 2), out, up), onLeaf(piece, side * (far - width / 2), out, up)].map(([x, y, z]) => new THREE.Vector3(x, z, -y));
            checked++;
            ray.origin.copy(a);
            ray.direction.copy(b).sub(a).normalize();
            const hit = tree.raycastFirst(ray, THREE.DoubleSide, 0, a.distanceTo(b));
            if (hit) wrong.push(`${piece.room} at ${piece.at.map((v) => v.toFixed(2))}, ${up.toFixed(2)} up, ${out} out, ${hit.distance.toFixed(2)} of ${a.distanceTo(b).toFixed(2)} along`);
          }
        }
      }
      expect(checked).toBeGreaterThan(2000);
      expect(wrong).toEqual([]);
    });
  });

  it('leave the whole width of every way free, and the whole height where people walk', () => {
    let ways = 0;
    each(CASTLES, (castle) => {
      const doors = solid(castle.doors.pieces.filter(({ block }) => block).map(blockOf));
      const { plan } = castle;
      // The open sides within a room are in castle.test.ts.
      for (const { floor, kind, edge: [p, q] } of [...plan.openings.filter((opening) => opening.kind !== 'open'), ...plan.gates.map(({ floor, edge }) => ({ floor, edge, kind: 'gate' as const }))]) {
        const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const [ex, ey] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
        // Half the castle's ways: gates 1.24 wide, doorways 0.86 or 0.56, and arcades of at least 0.32.
        const half = kind === 'gate' ? 0.62 : kind === 'doorway' ? (length < 1.5 ? 0.28 : 0.43) : (length - 0.68) / 2;
        ways++;
        for (let k = -4; k <= 4; k++) {
          for (const across of [-0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8]) {
            // Straight through the way itself; beyond it, a leaf in the next wall may show, but never within the player's reach of the middle.
            const along = Math.abs(across) <= 0.4 ? (k / 4) * (half - 0.005) : (k / 4) * 0.12;
            const [x, y] = [(p[0] + q[0]) / 2 + ex * along - ey * across, (p[1] + q[1]) / 2 + ey * along + ex * across];
            expect(doors.nearest(x, -y, baseOf(floor) + 0.02, baseOf(floor) + 0.9, 0.002), `${kind} on floor ${floor} at ${x.toFixed(2)}, ${y.toFixed(2)}`).toBeUndefined();
          }
        }
      }
    });
    expect(ways).toBeGreaterThan(500);
  });

  it('are met as solid, and touch no furnishing, no lamp and no other door', () => {
    each(CASTLES, (castle) => {
      const { furnishings: { models, pieces }, lamps } = castle;
      const leaves = leavesOf(castle);
      const boxes = leaves.map((piece) => solid([blockOf(piece)]));
      const all = solid(castleSolids(castle));
      let near = 0;
      leaves.forEach((piece, i) => {
        const [x, y, z] = onLeaf(piece, 0, 0.0175, 0);
        expect(all.nearest(x, -y, z + 0.25, z + 0.7, 0.05)).toBeDefined();
        const reach = 1.5;
        leaves.forEach((other, j) => {
          if (i === j || other.at[2] !== z || Math.hypot(other.at[0] - x, other.at[1] - y) > reach) return;
          near++;
          // The two of a closed pair stand 1 cm apart.
          for (const [ox, oy] of spotsOn(castle, other)) expect(boxes[i].nearest(ox, -oy, z + 0.2, z + 0.5, 0.0005), `two doors in ${piece.room}`).toBeUndefined();
        });
        for (const furnishing of pieces) {
          const { kind, width, length } = models[furnishing.model];
          const [fx, fy, fz] = furnishing.at;
          if (kind === 'Large rug' || kind === 'Runner' || furnishing.room !== piece.room || Math.hypot(fx - x, fy - y) > reach + length / 2) continue;
          const isTable = kind === 'Trestle table';
          const isStanding = isTable || kind === 'Lectern' || kind === 'High-backed chair';
          if (!isStanding && (fz > z + castle.doors.models[piece.model].length || fz + length < z)) continue;
          for (const s of [-0.5, -0.3, -0.1, 0.1, 0.3, 0.5]) {
            for (const t of [-0.5, 0, 0.5]) {
              // A table runs along its facing, benches and all 0.78 wide; what hangs on a wall is up to 0.15 deep.
              const [out, side] = isTable ? [s * length, t * 0.78] : isStanding ? [t * length, s * width] : [(t + 0.5) * 0.15, s * width];
              const [px, py] = [fx + Math.cos(furnishing.facing) * out - Math.sin(furnishing.facing) * side, fy + Math.sin(furnishing.facing) * out + Math.cos(furnishing.facing) * side];
              expect(boxes[i].nearest(px, -py, z + 0.05, z + 0.3, 0.001), `a ${kind} and a door in ${piece.room}`).toBeUndefined();
            }
          }
        }
        for (const { kind, room, at: [lx, ly, lz] } of lamps) {
          if ((room ?? OUTDOORS) !== piece.room || Math.abs(lz - z) > 2 || kind === 'Chandelier' && lz - z > 2.4) continue;
          expect(boxes[i].nearest(lx, -ly, z + 0.05, z + 0.5, 0.06), `a ${kind} and a door in ${piece.room}`).toBeUndefined();
        }
      });
      expect(near).toBeGreaterThan(50);
    });
  });

  it('are never between parts of one room, and a raised portcullis is only at a gate, a gatehouse’s front arch or an arcade, over the player’s head', () => {
    each(CASTLES, (castle) => {
      const { plan, storeys, doors } = castle;
      for (const piece of doors.pieces.filter((one) => doorOf(castle, one).isRaised)) {
        const [x, y, z] = piece.at;
        const { width, top } = doorOf(castle, piece).way;
        const isAt = ([p, q]: readonly [readonly [number, number], readonly [number, number]]) => Math.hypot((p[0] + q[0]) / 2 - x, (p[1] + q[1]) / 2 - y) < 1e-6;
        const arcade = plan.openings.find(({ floor, edge }) => baseOf(floor) === z && isAt(edge));
        if (arcade) {
          expect(arcade.kind).toBe('arcade');
          expect(storeys.at(arcade.floor, arcade.between[0])).not.toBe(storeys.at(arcade.floor, arcade.between[1]));
        } else expect(isInFront(castle, piece) || plan.gates.some(({ edge }) => z === 0 && isAt(edge))).toBe(true);
        // Its points hang at 0.6 of the arch's height, or 1.95 m if that is more.
        expect(Math.max(0.975, top * 0.6)).toBeGreaterThan(0.875);
        expect(width).toBeGreaterThan(1);
        expect(piece.block).toBeNull();
      }
    });
  });
});

describe('closed doors of wood', () => {
  it('stand only in walls with no way through them, on the floor of a room or on the ground', () => {
    let count = 0;
    each(CASTLES, ({ plan, storeys, doors, windows }) => {
      for (const { floor, cell, side, hole } of doors.blind.values()) {
        count++;
        const { from, to, beyond, length } = storeys.cells.get(cell)!.sides[side];
        const middle = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
        for (const way of [...plan.openings, ...plan.gates]) {
          if (way.floor !== floor) continue;
          const [p, q] = way.edge;
          expect(Math.hypot((p[0] + q[0]) / 2 - middle[0], (p[1] + q[1]) / 2 - middle[1])).toBeGreaterThan(0.5);
        }
        expect(plan.routes.some((route) => route.some((spot, i) => spot.floor === floor && spot.cell === cell && route[i + 1]?.floor === floor && route[i + 1].cell === beyond))).toBe(false);
        expect(windows.some((window) => window.floor === floor && [cell, beyond].includes(window.cell) && storeys.cells.get(window.cell)!.sides[window.side].beyond === (window.cell === cell ? beyond : cell))).toBe(false);
        expect(hole.width).toBeLessThan(length);
        const here = storeys.at(floor, cell);
        if (typeof here === 'object') expect(here.floor).toBe(floor);
        else expect(floor).toBe(1);
      }
    });
    expect(count).toBeGreaterThan(20);
  });

  it('stand in a recess of their own, with nothing before them but air, and their fronts showing', () => {
    each(CASTLES, (castle) => {
      const { tree } = facesOf(castle);
      const ray = new THREE.Ray();
      for (const piece of castle.doors.pieces.filter((one) => !doorOf(castle, one).isRaised && isBlind(castle, one))) {
        const { width, door } = castle.doors.models[piece.model];
        const deep = 0.035;
        for (const along of [-0.4, 0, 0.4]) {
          const [x, y, z] = onLeaf(piece, along * width, 0.5, 0.5);
          ray.origin.set(x, z, -y);
          ray.direction.set(-Math.cos(piece.facing), 0, Math.sin(piece.facing));
          // Back from half a unit before it to the face behind it, 0.004 from the middle of the wall.
          const hit = tree.raycastFirst(ray, THREE.DoubleSide, 0, 1);
          expect(hit?.distance, `${door!.kind} in ${piece.room || 'the open'}`).toBeCloseTo(0.5 + deep - 0.004, 2);
        }
      }
    });
  });

  it('and open ones are off every banner, and are shaded as the stone is when they are outside', () => {
    each(CASTLES, (castle) => {
      const { doors, propLight: { doors: doorLight }, onWalls } = castle;
      const outside = doors.pieces.flatMap((piece, i) => (piece.room === OUTDOORS ? [{ piece, i }] : []));
      expect(outside.length).toBeGreaterThan(0);
      for (const { piece, i } of outside) {
        const [x, y] = piece.at;
        // No room's lamps, and of the sky no less than 0.14, the darkest corner's, and no more than about 0.87, all there is so low down.
        const [low, high, lamp, sky] = doorLight.slice(i * 4, i * 4 + 4);
        expect([low, high, lamp]).toEqual([0, 0, 0]);
        expect(sky / 255).toBeGreaterThanOrEqual(0.139);
        expect(sky / 255).toBeLessThan(0.89);
        // A grille is a way like any other, which `castleCloths.test.ts` keeps banners off, and a gatehouse's front arch is no wall of the castle's.
        if (!isShut(castle, piece) && !isInFront(castle, piece)) expect(onWalls.some(({ from, to, low, high }) => low === 0 && high > 1.7 && Math.hypot((from[0] + to[0]) / 2 - x, (from[1] + to[1]) / 2 - y) < 1)).toBe(true);
      }
    });
  });
});
