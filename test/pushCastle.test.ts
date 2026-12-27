import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { ROUNDS } from '../src/minigames/frame';
import { puzzleOn } from '../src/minigames/push/onPage';
import { cornersOf, pushFloorIn, roomInPicture, shallowest, squareAt, type PushFloor } from '../src/minigames/push/place';
import { solve } from '../src/minigames/push/puzzle';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';

// Grid units are 2 m: a square is 0.5, a crate's middle 0.2 over the floor.
const castles: { name: string; dressed: DressedCastle; level: Level; floors: PushFloor[] }[] = [];

describe('a floor to push on in a real castle', () => {
  beforeAll(() => {
    for (const [name, recipe, seed] of [['the demo’s castle 2', DEMO_RECIPE, 2], ['the page’s own castle 1, which is small', settle({}, 1), 1]] as const) {
      const dressed = dressCastle(firstPlan(recipe, seed));
      const level = createMeshLevel(castleSolids(dressed));
      castles.push({ name, dressed, level, floors: ROUNDS.map((round) => pushFloorIn(dressed.storeys, dressed.workRooms, level, round, 1)!) });
    }
  }, 120_000);

  it('is found for every round, indoors, with the dog coming in on its near row', () => {
    for (const { name, dressed, floors } of castles) {
      floors.forEach((floor, i) => {
        expect(floor, `${name}, round ${i + 1}`).toBeDefined();
        const room = dressed.storeys.plan.rooms.find(({ id }) => id === floor.room)!;
        expect(room.openToSky).toBe(false);
        expect(floor.entry).toBeLessThan(floor.width);
        expect(floor.open[floor.entry]).toBe(1);
      });
    }
  });

  it('is level and clear on every square', () => {
    for (const { name, level, floors } of castles) {
      for (const floor of floors) {
        for (let square = 0; square < floor.open.length; square++) {
          if (!floor.open[square]) continue;
          const { x, y, z } = squareAt(floor, square);
          expect(Math.abs(level.surfaceBelow(x, z, y + 0.25, y - 0.25)! - y), `${name}: square ${square} level`).toBeLessThan(0.03);
          expect(level.nearest(x, z, y + 0.05, y + 0.6, 0.2), `${name}: square ${square} clear`).toBeUndefined();
        }
      }
    }
  });

  // The lid is off (castle/lid.ts): the camera is not in the room, and nothing in the room is in its way.
  it('is seen whole from high above, straight on and 55° to 60° down, every square at least 44 px deep on a phone', () => {
    const depths: string[] = [];
    let least = Infinity;
    for (const { name, floors } of castles) {
      floors.forEach((floor, i) => {
        const { camera } = floor;
        expect(camera.yaw, `${name}, round ${i + 1}: straight on`).toBeCloseTo(Math.atan2(-floor.away.x, -floor.away.z), 9);
        expect(-camera.pitch).toBeGreaterThanOrEqual((55 * Math.PI) / 180 - 1e-9);
        expect(-camera.pitch).toBeLessThanOrEqual((60 * Math.PI) / 180 + 1e-9);
        // Every corner of every square, and the far row's crates, clear of the words and the thumbs.
        expect(roomInPicture(camera, camera.yaw, camera.pitch, cornersOf(floor)), `${name}, round ${i + 1}: all in the picture`).toBeGreaterThanOrEqual(0);
        // A phone held sideways is some 390 px high.
        const px = shallowest(camera, floor) * 390;
        depths.push(`${name}, round ${i + 1}: ${px.toFixed(1)}`);
        least = Math.min(least, px);
      });
    }
    expect(least, `shallowest squares, px: ${depths.join('; ')}`).toBeGreaterThanOrEqual(44);
  });

  it('works out what is in sight from inside the room, and comes in low behind the dog, in the open air', () => {
    for (const { name, dressed, level, floors } of castles) {
      for (const floor of floors) {
        const room = dressed.storeys.plan.rooms.find(({ id }) => id === floor.room)!;
        const { sightFrom } = floor.camera;
        expect(room.cells, `${name}: in the room`).toContain(dressed.storeys.cellAt(sightFrom!.x, -sightFrom!.z));
        const { close } = floor;
        expect(level.nearest(close.x, close.z, close.y - 0.1, close.y + 0.1, 0.1), `${name}: close in the open`).toBeUndefined();
        // The board lies inside the room's own plan.
        const half = 0.25;
        expect(floor.extent.left).toBeLessThan(-half);
        expect(floor.extent.right).toBeGreaterThan((floor.width - 1) * 0.5 + half);
        expect(floor.extent.near).toBeLessThan(-half);
        expect(floor.extent.far).toBeGreaterThan((floor.height - 1) * 0.5 + half);
      }
    }
  });

  it('takes another room for rounds 1, 3 and 5, so that they are not one place', () => {
    for (const { name, floors } of castles) expect(new Set([floors[0].room, floors[2].room, floors[4].room]).size, name).toBe(3);
  });

  it('has a grille in a doorway of the room, on its floor, seen as it goes up; or in the doorway asked for', () => {
    for (const { name, dressed, level, floors } of castles) {
      for (const floor of floors) {
        const room = dressed.storeys.plan.rooms.find(({ id }) => id === floor.room)!;
        const { grille } = floor;
        if (!grille) continue;
        const opening = dressed.storeys.plan.openings.find(({ floor: at, between }) => at === grille.doorway.floor && between.every((cell) => grille.doorway.between.includes(cell)))!;
        expect(opening.kind, name).toBe('doorway');
        expect(opening.floor).toBe(room.floor);
        expect(opening.between.filter((cell) => room.cells.includes(cell)).length, `${name}: one side in the room`).toBe(1);
        expect(grille.at.y).toBe(floor.origin.y);
        // The camera it comes down to, in the room's open air, has its foot and its middle in the picture, and nothing
        // in the way of its middle. (A grille is 1.5 grid units high; its middle is 0.4 over the floor here, its foot 0.)
        const { seen } = grille;
        expect(seen, name).toBeDefined();
        expect(level.nearest(seen!.x, seen!.z, seen!.y - 0.1, seen!.y + 0.1, 0.1), `${name}: in the open`).toBeUndefined();
        expect(roomInPicture(seen!, seen!.yaw, seen!.pitch, [grille.at, { ...grille.at, y: grille.at.y + 0.4 }]), `${name}: ${floor.room}'s grille in the picture`).toBeGreaterThanOrEqual(0);
        const middle = { x: grille.at.x - seen!.x, y: grille.at.y + 0.4 - seen!.y, z: grille.at.z - seen!.z };
        const far = Math.hypot(middle.x, middle.y, middle.z);
        const hit = level.cast!(seen!.x, seen!.y, seen!.z, middle.x / far, middle.y / far, middle.z / far, far);
        expect(hit === undefined || hit.distance > far - 0.3, `${name}: ${floor.room}'s grille in sight: hit at ${hit?.distance.toFixed(2)} of ${far.toFixed(2)}`).toBe(true);
      }
      // Over the dog's shoulder, from wherever it ends where that is offered, the grille is in the picture too.
      for (const { grille } of floors) {
        for (const view of grille?.over ?? []) {
          if (view) expect(roomInPicture(view, view.yaw, view.pitch, [grille!.at, { ...grille!.at, y: grille!.at.y + 0.4 }]), name).toBeGreaterThanOrEqual(0);
        }
        expect(grille === undefined || (grille.over ?? []).some((view) => view), name).toBe(true);
      }
      // Most of the rooms taken have a doorway that is open and can be seen from the floor.
      expect(floors.filter(({ grille }) => grille).length, name).toBeGreaterThanOrEqual(3);
      // Asked for another doorway of the first room, the grille is there.
      const first = floors.find(({ grille }) => grille)!;
      const room = dressed.storeys.plan.rooms.find(({ id }) => id === first.room)!;
      const other = dressed.storeys.plan.openings.find(({ floor, between }) => floor === room.floor && between.some((cell) => room.cells.includes(cell)) && between.join() !== first.grille!.doorway.between.join())!;
      const asked = pushFloorIn(dressed.storeys, dressed.workRooms, level, 1, 1, room.id, { floor: other.floor, between: other.between });
      expect(asked?.grille?.doorway.between).toEqual(other.between);
    }
  });

  // A test for each round of each castle, for together they took over 5 s on a slow machine.
  it.each([0, 1].flatMap((castle) => ROUNDS.map((round, i) => [castle, round, i] as const)))('has a puzzle on it, solved in as few moves as it says: castle %i, round %i', (castle, round, i) => {
    const puzzle = puzzleOn(castles[castle].floors[i], round, 1);
    expect(puzzle).toBeDefined();
    expect(solve(puzzle!.board, puzzle!.start)?.length).toBe(puzzle!.best);
    // At least the round before's least, where the floor is smaller than asked.
    expect(puzzle!.best).toBeGreaterThanOrEqual([5, 5, 8, 11, 14][i]);
  });

  it('has been looked at in both castles', () => expect(castles).toHaveLength(2));
});
