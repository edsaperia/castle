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
