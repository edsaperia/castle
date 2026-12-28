import { beforeAll, describe, expect, it } from 'vitest';
import { barge } from '../src/heist/games/barge';
import type { LaidBarge } from '../src/minigames/barge/onPage';
import { solve } from '../src/minigames/barge/rules';
import { roomInPicture, squareAt } from '../src/minigames/push/place';
import { AHEAD } from '../src/minigames/push/puzzle';
import type { Round } from '../src/minigames/frame';
import { heistsInHooks, type HeistCastle } from './helpers/heistCastles';

/** A search played out, with the longest it went without stopping, in ms. */
function played<Found>(search: Generator<void, Found>): { found: Found; longest: number; took: number } {
  let [longest, took] = [0, 0];
  for (;;) {
    const from = performance.now();
    const { done, value } = search.next();
    const step = performance.now() - from;
    [longest, took] = [Math.max(longest, step), took + step];
    if (done) return { found: value, longest, took };
  }
}

const castles = heistsInHooks(5);
/** In how many of them there is one. */
let having = 0;
for (const nth of [0, 1, 2, 3, 4]) {
  describe(`a barge on Dog’s way, in the page’s castle ${nth} after the first`, () => {
    let castle: HeistCastle;
    const places: { room: string; next: string; laid: LaidBarge; par: number }[] = [];
    beforeAll(() => { castle = castles()[nth]; });
    it('has a place in one of the rooms she goes through', () => {
      const said: string[] = [];
      for (const beat of castle.plan.beats.filter(({ who, kind }) => who === 'dachshund' && kind !== 'out')) {
        const way = [...beat.route.through, beat.where.room];
        way.forEach((room, i) => {
          const { found, longest, took } = played(barge.place(castle, { room, round: (beat.round ?? 1) as Round, seed: nth * 31 + i, beat }));
          said.push(`${room} r${beat.round} ${took.toFixed(0)} ms (${longest.toFixed(0)}) ${found ? (({ floor, laid }) => `${floor.width}x${floor.height} ${floor.open.reduce((a, b) => a + b, 0)} tiles  way ${floor.door.way} gap ${floor.door.gap.toFixed(2)} through ${floor.door.through} best ${laid.best.length} jars ${laid.start.jars.length}`)(found.laid as LaidBarge) : '-'}`);
          if (found) places.push({ room, next: way[i + 1], laid: found.laid as LaidBarge, par: found.par });
        });
      }
      if (process.env.STATS) console.log(said.join('\n'));
      if (places.length) having++;
    });

    it('has its barricade in the doorway to the next room, with everything in the picture, and can be done', () => {
      const { storeys } = castle.dressed;
      for (const { room, next, laid: { floor, laid } } of places) {
        const cells = (id: string) => storeys.plan.rooms.find((one) => one.id === id)!.cells;
        const isBetween = storeys.plan.openings.some(({ between, edge: [[px, py], [qx, qy]] }) => between.some((cell) => cells(room).includes(cell)) && between.some((cell) => cells(next).includes(cell))
          && Math.hypot((px + qx) / 2 - floor.door.at.x, -(py + qy) / 2 - floor.door.at.z) < 0.01);
        expect(isBetween, `${room} to ${next}`).toBe(true);
        // Straight on from the last square, she comes to it.
        const { x, z } = squareAt(floor, floor.door.square);
        const [c, r] = AHEAD[floor.door.way];
        const way = { x: floor.right.x * c + floor.away.x * r, z: floor.right.z * c + floor.away.z * r };
        const [dx, dz] = [floor.door.at.x - x, floor.door.at.z - z];
        expect(Math.abs(dx * way.z - dz * way.x)).toBeLessThan(1e-6);
        expect(dx * way.x + dz * way.z).toBeGreaterThan(0);
        expect(roomInPicture(floor.camera, floor.camera.yaw, floor.camera.pitch, [floor.door.at])).toBeGreaterThanOrEqual(0);
        expect(solve(laid.rink, laid.start)).toHaveLength(laid.best.length);
        expect(floor.open[floor.entry]).toBe(1);
      }
    });
  });
}

it('is there in most of them', () => expect(having).toBeGreaterThanOrEqual(3));
