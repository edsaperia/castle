import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { ROUNDS } from '../src/minigames/frame';
import { puzzleOn } from '../src/minigames/push/onPage';
import { pushFloorIn, squareAt, type PushFloor } from '../src/minigames/push/place';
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

  it('is level and clear on every square, and every square is in sight of the camera', () => {
    for (const { name, level, floors } of castles) {
      for (const floor of floors) {
        const { camera } = floor;
        for (let square = 0; square < floor.open.length; square++) {
          if (!floor.open[square]) continue;
          const { x, y, z } = squareAt(floor, square);
          expect(Math.abs(level.surfaceBelow(x, z, y + 0.25, y - 0.25)! - y), `${name}: square ${square} level`).toBeLessThan(0.03);
          expect(level.nearest(x, z, y + 0.05, y + 0.6, 0.2), `${name}: square ${square} clear`).toBeUndefined();
          // A line from the camera to the middle of a crate standing there meets nothing first.
          const [dx, dy, dz] = [x - camera.x, y + 0.2 - camera.y, z - camera.z];
          const far = Math.hypot(dx, dy, dz);
          const hit = level.cast!(camera.x, camera.y, camera.z, dx / far, dy / far, dz / far, far);
          expect(hit === undefined || hit.distance > far - 0.15, `${name}: square ${square} seen`).toBe(true);
        }
        // The camera is in the open air of the room.
        expect(level.nearest(camera.x, camera.z, camera.y - 0.1, camera.y + 0.1, 0.15)).toBeUndefined();
      }
    }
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
