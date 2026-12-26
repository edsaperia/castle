import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cathedral } from '../src/architecture/cathedral';
import type { Part } from '../src/architecture/parts';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, tick, type Player } from '../src/player/movement';
import { barriers, stairTowers } from '../src/walk/practiceGround';

// Places are in plan coordinates, as docs/ARCHITECTURE.md gives them: x and y on the ground, and the drawing's z is -y.
const floor = () => new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2);
const levelOf = (parts: Part[]) => createMeshLevel([floor(), ...parts.map(({ geometry }) => geometry.rotateX(-Math.PI / 2))]);

/** Walks straight to each place in turn, and fails if one is not reached in 20 seconds. */
function follow(level: Level, player: Player, places: readonly (readonly [x: number, y: number])[]): Player {
  for (const [x, y] of places) {
    let ticks = 0;
    while (Math.hypot(x - player.x, y + player.z) > 0.05) {
      if (++ticks > 1200) throw new Error(`stuck at ${player.x}, ${-player.z}, ${player.y} up, on the way to ${x}, ${y}`);
      const yaw = Math.atan2(player.x - x, y + player.z);
      player = tick(level, { ...player, yaw }, { right: 0, forward: 1, fast: false });
    }
  }
  return player;
}
/** Places round a centre, `radius` out, an eighth of a turn apart. */
const round = (cx: number, from: number, eighths: number, radius = 0.65) => Array.from({ length: Math.abs(eighths) + 1 }, (_, i) => {
  const angle = from + (Math.sign(eighths) * i * Math.PI) / 4;
  return [cx + radius * Math.cos(angle), radius * Math.sin(angle)] as const;
});

describe('the stair towers', () => {
  it('can be walked: in at one door, up two floors, over the bridge, down the other stair and out', () => {
    const level = levelOf(stairTowers());
    const far = 6 * 1.2071067811865475; // the second tower's middle
    const up = follow(level, placePlayer(2.2, 0, 0), [[0.7, 0], ...round(0, 0, 16)]);
    expect(up.y).toBeCloseTo(4, 4); // two floors of 2
    const across = follow(level, up, [[far - 0.7, 0]]);
    expect(across.y).toBeCloseTo(4, 4);
    const down = follow(level, across, [...round(far, Math.PI, -16), [far - 2.2, 0]]);
    expect(down.y).toBeCloseTo(0, 4);
  });
});

describe('the cathedral', () => {
  it('can be walked from the west door to the apse, through the crossing, and into an aisle', () => {
    const level = levelOf(cathedral());
    // East is the diagonal (1, 1); a bay is 1.707. The crossing's middle is (0, 0) and the apse's is two bays east.
    const at = (east: number, north: number) => [(east - north) * Math.SQRT1_2, (east + north) * Math.SQRT1_2] as const;
    const [x, y] = at(-9.5, 0);
    const apse = follow(level, placePlayer(x, 0, -y), [at(0, 0), at(3.4, 0)]);
    expect(apse.y).toBeCloseTo(0.01, 4); // on its floor
    follow(level, apse, [at(0, 0), at(-3.414, 0), at(-3.414, 1.707)]);
  });
});

describe('the barriers', () => {
  // 7 × 7 points, 1 apart, level but for a lake over the middle point: x and y run from -3 to 3.
  const field = { size: 7, spacing: 1, heights: new Float32Array(49) };
  const middle = 24;
  const ground = (depth: number) => {
    const heights = field.heights.slice();
    heights[middle] = -depth;
    return {
      field: { ...field, heights }, lakes: [{ level: 0, points: 1 }],
      lakeOf: new Int32Array(49).fill(-1).fill(0, middle, middle + 1), riverDepth: new Float32Array(49),
    };
  };
  const walkEast = (depth: number) => {
    const level = createMeshLevel([floor(), barriers(ground(depth))]);
    let player = placePlayer(-1.5, 0, 0, -Math.PI / 2);
    for (let i = 0; i < 600; i++) player = tick(level, player, { right: 0, forward: 1, fast: false });
    return player.x;
  };

  it('keep the player out of deep water, but not out of shallows', () => {
    expect(walkEast(0.6)).toBeCloseTo(-1.125, 3); // the squares round the deep point start at -1
    expect(walkEast(0.4)).toBeGreaterThan(1);
  });

  it('keep the player on the map', () => {
    expect(walkEast(0)).toBeCloseTo(1.875, 3); // one square in from the edge
  });
});
