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

  it('has a puzzle on it, solved in as few moves as it says', () => {
    for (const { name, floors } of castles) {
      floors.forEach((floor, i) => {
        const puzzle = puzzleOn(floor, ROUNDS[i], 1);
        expect(puzzle, `${name}, round ${i + 1}`).toBeDefined();
        expect(solve(puzzle!.board, puzzle!.start)?.length).toBe(puzzle!.best);
        // At least the round before's least, where the floor is smaller than asked.
        expect(puzzle!.best).toBeGreaterThanOrEqual([5, 5, 8, 11, 14][i]);
      });
    }
  });
});
