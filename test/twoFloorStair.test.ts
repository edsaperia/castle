import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { piecesOf, spiralsOf, withPieces } from '../src/castle/pieceLevel';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, STAND_STILL } from '../src/player/movement';
import { createFollowCamera } from '../src/player/followCamera';
import { exitsOf } from '../src/heist/guide';
import { createWalk } from '../src/player/walk';
import { windingOf } from '../src/player/winding';

const TICK = 1 / 60;
const FORWARD = { ...STAND_STILL, forward: 1 };

// The parapet of a stair's top landing stood across the next turn's first step: a stranger spent 40 moves before it.
describe.each([['houndsmoor', 5], ['goosemere', 7], ['bearbridge', 2]] as const)('the spiral stair of %s %i that goes on past a landing', (id, seed) => {
  let [plan, dressed, level] = [] as unknown as [FloorPlan, DressedCastle, Level];
  beforeAll(() => { ({ plan } = planFor(settle(castleNamed(id)!.recipe, seed), seed, true)); });
  beforeAll(() => { dressed = dressCastle(plan); });
  beforeAll(() => { level = withPieces(createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]), piecesOf(dressed)); });

  // Strangers saw a bare wall there, with neither the animal nor the steps: for a third of these three seconds.
  it('has the animal in the picture for nearly all of the way in at its doors', () => {
    let [all, faint] = [0, 0];
    for (const { at: [cx, cz], foot, head } of spiralsOf(dressed).filter((one) => one.head - one.foot > one.floor)) for (const [y, to] of [[foot, head], [head, foot]]) {
      const room = dressed.storeys.plan.rooms.find(({ kind, cells }) => kind === 'stairTower' && cells.some((id) => { const [x, z] = dressed.storeys.cells.get(id)!.centre; return Math.hypot(x - cx, z + cz) < 1e-6; }))!;
      const door = exitsOf(dressed.storeys, room.id, y / 2 + 1)[0];
      const far = Math.hypot(door.x - cx, -door.y - cz);
      const [ux, uz] = [(door.x - cx) / far, (-door.y - cz) / far];
      for (const slant of [-0.25, 0, 0.25]) {
        const walk = createWalk(level, placePlayer(cx + ux * 2, y + 0.02, cz + uz * 2, Math.atan2(ux, uz) + slant));
        const camera = createFollowCamera(level);
        for (let k = 0; k < 3 / TICK; k++) {
          walk.look(windingOf(level, walk.player, FORWARD, TICK, { y: to, door: [cx + 40, cz] }), 0);
          walk.advance(TICK, FORWARD);
          const seen = camera.follow(walk.view(), TICK);
          all++;
          if (seen.isFirstPerson || (seen.body ?? 1) < 0.5) faint++;
        }
      }
    }
    expect(all).toBeGreaterThan(1000);
    expect(faint / all).toBeLessThan(0.25);
  });

  it.each([['up', 1], ['down', -1]] as const)('is gone %s from end to end by pushing forward', (_, way) => {
    const long = spiralsOf(dressed).filter(({ foot, head, floor }) => head - foot > floor);
    expect(long.length).toBeGreaterThan(0);
    for (const { at: [cx, cz], foot, head } of long) {
      const [from, to] = way > 0 ? [foot, head] : [head, foot];
      const near = from + way * 0.5;
      const angle = Array.from({ length: 48 }, (_, k) => (k * Math.PI) / 24).find((one) => Math.abs((level.surfaceBelow(cx + 0.62 * Math.cos(one), cz - 0.62 * Math.sin(one), near + 0.1, near - 0.1) ?? Infinity) - near) < 0.1)!;
      const walk = createWalk(level, placePlayer(cx + 0.62 * Math.cos(angle), near + 0.06, cz - 0.62 * Math.sin(angle), Math.atan2(Math.sin(angle) * way, Math.cos(angle) * way)));
      // The door is nowhere near, so that only the steps lead.
      const offAt = { y: to, door: [cx + 40, cz] as const };
      let last = walk.player.y;
      for (let t = 0; t < 12 * (head - foot) && Math.abs(last - to) > 0.05; t += TICK) {
        walk.look(windingOf(level, walk.player, FORWARD, TICK, offAt), 0);
        walk.advance(TICK, FORWARD);
        last = walk.player.y;
      }
      expect(last, `${foot} to ${head}`).toBeCloseTo(to, 1);
    }
  });
});
