import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { archedWall, doorway } from '../src/architecture/arches';
import { prism } from '../src/architecture/parts';
import { spiralStair } from '../src/architecture/stairs';
import type { Point } from '../src/grid/grid';
import type { Level } from '../src/player/level';
import { GLIDE_FALL } from '../src/player/measures';
import { createMeshLevel, mergeSolids } from '../src/player/meshLevel';
import { look, placePlayer, STAND_STILL, tick, type Player, type Wish } from '../src/player/movement';
import { lookFromSwipe, stickPush, wishFromStick } from '../src/player/sticks';
import { createWalk } from '../src/player/walk';
import { createRng } from '../src/rng';

// Expected numbers are worked out by hand, in grid units (2 m each): the body is 0.25 across and 0.875 tall, a walk is
// 0.7 a second, the faster pace 1.75, the highest step 0.2, and gravity 4.905 a second each second. 60 ticks a second.
const FORWARD: Wish = { right: 0, forward: 1, fast: false };
const RUN: Wish = { right: 0, forward: 1, fast: true };
const EAST = -Math.PI / 2; // the yaw that faces +x; 0 faces -z

/** A box from one corner to the other; y is up. */
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
/** A floor whose top is at 0. */
const floor = box(-20, -0.1, -20, 20, 0, 20);

function walkFor(level: Level, player: Player, seconds: number, wish: Wish): Player {
  for (let i = 0; i < Math.round(seconds * 60); i++) player = tick(level, player, wish);
  return player;
}

describe('a level\'s triangles', () => {
  it('are the same in the same order, with each place of a piece kept only once', () => {
    const pieces = [floor, box(0, 0, 0, 1, 1, 1), box(1, 0, 0, 2, 1, 1), new THREE.PlaneGeometry(3, 2).toNonIndexed()];
    const { positions, index } = mergeSolids(pieces);
    const corner = (from: ArrayLike<number>, i: number) => [from[i * 3], from[i * 3 + 1], from[i * 3 + 2]];
    const drawn = pieces.flatMap((piece) => {
      const at = piece.getAttribute('position');
      return Array.from({ length: (piece.index ?? at).count }, (_, i) => corner(at.array, piece.index ? piece.index.getX(i) : i));
    });
    expect(Array.from(index, (i) => corner(positions, i))).toEqual(drawn);
    // Eight for each box, however many faces meet there, and four for the sheet.
    expect(positions.length / 3).toBe(3 * 8 + 4);
  });
});

describe('walking on the level', () => {
  it('walks 1.4 m a second, and 3.5 m a second at the faster pace', () => {
    const level = createMeshLevel([floor]);
    // A pace p takes p / 7 seconds to reach, so the first p² / 14 of the way is lost.
    expect(-walkFor(level, placePlayer(0, 0, 0), 5, FORWARD).z).toBeCloseTo(3.5 - 0.035, 1);
    expect(-walkFor(level, placePlayer(0, 0, 0), 5, RUN).z).toBeCloseTo(8.75 - 0.219, 1);
  });

  it('goes the way it faces, and sideways to the right of that', () => {
    const level = createMeshLevel([floor]);
    const east = walkFor(level, placePlayer(0, 0, 0, EAST), 2, FORWARD);
    expect(east.x).toBeGreaterThan(1.3);
    expect(east.z).toBeCloseTo(0, 6);
    const south = walkFor(level, placePlayer(0, 0, 0, EAST), 2, { right: 1, forward: 0, fast: false });
    expect(south.z).toBeGreaterThan(1.3);
    expect(south.x).toBeCloseTo(0, 6);
  });

  it('is no faster on two keys than on one', () => {
    const level = createMeshLevel([floor]);
    const { x, z } = walkFor(level, placePlayer(0, 0, 0), 5, { right: 1, forward: 1, fast: false });
    expect(Math.hypot(x, z)).toBeCloseTo(3.465, 1);
  });

  it('stops when told to', () => {
    const level = createMeshLevel([floor]);
    const moving = walkFor(level, placePlayer(0, 0, 0), 1, RUN);
    const stopped = walkFor(level, moving, 0.5, STAND_STILL);
    expect(stopped).toMatchObject({ vx: 0, vz: 0, standing: true });
    expect(walkFor(level, stopped, 1, STAND_STILL)).toEqual(stopped);
  });
});

describe('walls', () => {
  it('do not hold a player who is exactly in line with one, away from its end', () => {
    // A strip of a moulding along a castle's diagonal, half a wall's height up, as in seed 1147, and others that share its part of the tree.
    const [end, low, high] = [0.5187005996704102, 0.5, 0.6000000238418579];
    const strip = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([end, low, -end, -end, low, end, -end, high, end, end, low, -end, -end, high, end, end, high, -end], 3));
    const level = createMeshLevel([floor, strip, box(-4, 0, 2.5, -3.9, 1, 3)]);
    for (let i = 0; i < 400; i++) {
      const at = 0.65 + i * 0.004;
      // On the line, but for the last bit of a number, or a hair to one side of it.
      for (const off of [2 ** -53, 1e-12, 1e-9, 1e-8, 1e-7, -1e-9]) expect(level.nearest(-at, at * (1 - off), 0.2, 0.875, 0.125), `at ${at}, ${off} off`).toBeUndefined();
    }
    // In the strip itself, and through it, it is met.
    expect(level.nearest(-0.3, 0.3, 0.2, 0.875, 0.125)?.distance).toBeCloseTo(0, 9);
    let player = placePlayer(-2.4, 0, 2.4, -Math.PI / 4);
    player = walkFor(level, player, 4, FORWARD);
    expect(Math.hypot(player.x, player.z)).toBeLessThan(end * Math.SQRT2 + 0.14);
  });

  const wall = box(1, 0, -20, 1.12, 2, 20);

  it('stops at a wall, half its own width away', () => {
    const level = createMeshLevel([floor, wall]);
    for (const wish of [FORWARD, RUN]) {
      const { x, z } = walkFor(level, placePlayer(0, 0, 0, EAST), 5, wish);
      expect(x).toBeCloseTo(0.875, 3);
      expect(z).toBeCloseTo(0, 6);
    }
  });

  it('is not let through a wall with no thickness, at the faster pace', () => {
    const sheet = new THREE.PlaneGeometry(40, 4).rotateY(Math.PI / 2).translate(1, 0, 0);
    for (const angle of [0, 0.3, 0.9, 1.4, -0.7]) {
      expect(walkFor(createMeshLevel([floor, sheet]), placePlayer(0, 0, 0, EAST + angle), 6, RUN).x).toBeLessThan(0.8752);
    }
  });

  it('slides along a wall it walks into at 45°, keeping the part of its pace that lies along it', () => {
    const level = createMeshLevel([floor, wall]);
    const { x, z } = walkFor(level, placePlayer(0, 0, 0, EAST + Math.PI / 4), 4, FORWARD);
    expect(x).toBeCloseTo(0.875, 3);
    // 4 s at 0.7, less 0.035 to get up to speed, times cos 45°.
    expect(Math.abs(z + 1.955)).toBeLessThan(0.01);
  });

  it('stays in the corner of two walls, and can walk back out', () => {
    const level = createMeshLevel([floor, wall, box(-20, 0, -1.12, 20, 2, -1)]);
    const cornered = walkFor(level, placePlayer(0, 0, 0, EAST + 0.6), 6, RUN);
    expect(cornered.x).toBeCloseTo(0.875, 2);
    expect(cornered.z).toBeCloseTo(-0.875, 2);
    expect(walkFor(level, cornered, 1, { right: 0, forward: -1, fast: false }).x).toBeLessThan(0.5);
  });

  it.each([55, 70])('is let go by a frame that stands out from its wall, going along the wall at %i degrees (#414)', (slant) => {
    // The wall's face is at z = 0, and the frame, 0.1 wide, stands 0.12 out from it. Beyond it the wall goes on.
    const level = createMeshLevel([floor, box(-6, 0, -0.5, 6, 2, 0), box(0, 0, -0.5, 0.1, 2, 0.12)]);
    const at = (slant * Math.PI) / 180;
    expect(walkFor(level, placePlayer(-0.8, 0, 0.3, Math.atan2(-Math.sin(at), Math.cos(at))), 4, FORWARD).x).toBeGreaterThan(1);
    // Whoever walks square at the wall just before the frame stays there.
    expect(walkFor(level, placePlayer(-0.2, 0, 0.3), 4, FORWARD).x).toBeCloseTo(-0.2, 1);
  });

  it('goes through a doorway, and not through the wall beside it', () => {
    // A wall along x with a doorway 0.6 wide in its middle, 0.12 thick, from z = 0 to -0.12.
    const { geometry } = archedWall([0, 0], [1, 0], { base: 0, height: 2, openings: [doorway(1, 'pointed')] });
    // It goes on past its end, or one would walk round that.
    const level = createMeshLevel([floor, geometry.rotateX(-Math.PI / 2), box(-4, 0, -0.12, 0, 2, 0)]);
    expect(walkFor(level, placePlayer(0.5, 0, 1), 4, FORWARD).z).toBeLessThan(-1);
    // Its side is at x = 0.2. One whose middle is 36 cm past that is drawn in, and one 50 cm past it is not.
    expect(walkFor(level, placePlayer(0.02, 0, 1), 4, FORWARD).z).toBeLessThan(-1);
    expect(walkFor(level, placePlayer(-0.05, 0, 1), 4, FORWARD).z).toBeCloseTo(0.125, 2);
  });

  describe('beside an opening', () => {
    // A long wall along x, 0.25 thick, its near face at z = 0.125, with an opening from x = -0.3 to 0.3.
    const opened = createMeshLevel([floor, box(-6, 0, -0.125, -0.3, 2, 0.125), box(0.3, 0, -0.125, 6, 2, 0.125)]);

    it('goes round the side of it, when it walks square at that, with the stick pushed all the way or half', () => {
      for (const x of [0.2, 0.3, 0.38, -0.2, -0.38]) {
        for (const forward of [1, 0.5]) expect(walkFor(opened, placePlayer(x, 0, 0.6), forward === 1 ? 2.2 : 4.4, { right: 0, forward, fast: false }).z, `${x}`).toBeLessThan(-0.2);
      }
    });

    it('stays where it is, when the wall it walks at is no longer beside it', () => {
      for (const x of [0.7, 1.5, -0.7]) {
        const { x: endX, z } = walkFor(opened, placePlayer(x, 0, 0.6), 3, FORWARD);
        expect([endX, z]).toEqual([expect.closeTo(x, 3), expect.closeTo(0.25, 3)]);
      }
    });

    it('goes on past, when it walks along the wall', () => {
      for (const aslant of [0, 0.03, 0.06]) {
        const { x, z } = walkFor(opened, placePlayer(-1, 0, 0.27, EAST + aslant), 4, FORWARD);
        expect(x).toBeGreaterThan(1);
        expect(z).toBeGreaterThan(0.2);
      }
    });

    it('is never led off an edge', () => {
      // A narrow way with a drop on both sides, and a post in the middle of it.
      const post = createMeshLevel([box(-0.3, -0.1, -3, 0.3, 0, 3), box(-0.15, 0, -0.1, 0.15, 2, 0.1)]);
      const { y, z } = walkFor(post, placePlayer(0, 0, 1), 4, FORWARD);
      expect(y).toBeCloseTo(0, 6);
      expect(z).toBeGreaterThan(0.2);
    });
  });

  it('does not go under a beam lower than its head, and does under a higher one', () => {
    const beam = (bottom: number) => createMeshLevel([floor, box(1, bottom, -2, 1.2, 2, 2)]);
    expect(walkFor(beam(0.86), placePlayer(0, 0, 0, EAST), 4, FORWARD).x).toBeCloseTo(0.875, 3);
    expect(walkFor(beam(0.89), placePlayer(0, 0, 0, EAST), 4, FORWARD).x).toBeGreaterThan(2);
  });

  it('never leaves a closed room of odd angles, whatever it does', () => {
    const outline: Point[] = [[2, -0.7], [1.3, 1.4], [-0.4, 1.9], [-1.8, 0.2], [-0.9, -1.6]];
    const walls = outline.map((p, i) => archedWall(p, outline[(i + 1) % 5], { base: -0.1, height: 2, thickness: 0.02 }).geometry);
    const pillar = prism([[0.3, 0.1], [0.5, 0.2], [0.2, 0.5]], -0.1, 2);
    const level = createMeshLevel([...walls, pillar, prism(outline, -0.1, 0)].map((each) => each.rotateX(-Math.PI / 2)));
    const rng = createRng(7);
    let player = placePlayer(-0.5, 0, 0);
    let steps = 0;
    for (let turn = 0; turn < 300; turn++) {
      player = look(player, (rng() - 0.5) * 6, 0);
      const wish = { right: rng() * 2 - 1, forward: 1, fast: rng() < 0.7 };
      for (let i = 0; i < 40; i++, steps++) {
        const next = tick(level, player, wish);
        const [x, y] = [next.x, -next.z];
        outline.forEach(([ax, ay], j) => {
          const [bx, by] = outline[(j + 1) % 5];
          const inside = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay);
          // The wall is 0.02 thick and the body 0.125 from its middle to its side.
          if (inside < 0.1449) throw new Error(`${inside} from wall ${j} on tick ${steps}`);
        });
        if (next.y !== 0 && Math.abs(next.y) > 1e-6) throw new Error(`feet at ${next.y} on tick ${steps}`);
        player = next;
      }
    }
    expect(steps).toBe(12000);
  });
});

describe('steps and falls', () => {
  it('climbs a step of 0.2 and is stopped by one of 0.21', () => {
    const step = (height: number) => createMeshLevel([floor, box(1, 0, -2, 5, height, 2)]);
    const climbed = walkFor(step(0.2), placePlayer(0, 0, 0, EAST), 4, FORWARD);
    expect(climbed.y).toBeCloseTo(0.2, 5);
    expect(climbed.x).toBeGreaterThan(2.6); // without stopping for it
    const stopped = walkFor(step(0.21), placePlayer(0, 0, 0, EAST), 4, FORWARD);
    expect(stopped.y).toBeCloseTo(0, 5);
    expect(stopped.x).toBeCloseTo(0.875, 3);
  });

  it('does not climb a step where there is no room for its head', () => {
    const level = createMeshLevel([floor, box(1, 0, -2, 5, 0.15, 2), box(1, 0.95, -2, 5, 1.2, 2)]);
    const { x, y } = walkFor(level, placePlayer(0, 0, 0, EAST), 4, FORWARD);
    expect(y).toBeCloseTo(0, 5);
    expect(x).toBeLessThan(1);
  });

  it('walks down a step without leaving the ground', () => {
    const level = createMeshLevel([floor, box(-5, 0, -2, 0.5, 0.1, 2)]);
    let player = walkFor(level, placePlayer(0, 0.1, 0, EAST), 0.1, STAND_STILL);
    for (let i = 0; i < 120; i++) {
      player = tick(level, player, FORWARD);
      expect(player.standing).toBe(true);
    }
    expect(player.y).toBeCloseTo(0, 5);
  });

  it('walks over a crack narrower than its feet', () => {
    // The feet reach 0.1 each way from the middle.
    const level = createMeshLevel([box(-5, -0.1, -2, 1, 0, 2), box(1.15, -0.1, -2, 5, 0, 2)]);
    let player = walkFor(level, placePlayer(0, 0, 0, EAST), 0.1, STAND_STILL);
    for (let i = 0; i < 180; i++) {
      player = tick(level, player, FORWARD);
      expect(player.y).toBeCloseTo(0, 6);
    }
    expect(player.x).toBeGreaterThan(1.5);
  });

  it('falls under gravity and lands on the floor below', () => {
    const level = createMeshLevel([floor]);
    // Falling 2 from rest at 4.905 a second each second takes √(4 / 4.905) = 0.903 s: 54 ticks.
    let player = placePlayer(0, 2, 0);
    const heights: number[] = [];
    while (!player.standing && heights.length < 200) heights.push((player = tick(level, player, STAND_STILL)).y);
    expect(Math.abs(heights.length - 54)).toBeLessThanOrEqual(1);
    expect(heights[29]).toBeCloseTo(2 - 0.613, 1); // half a second in
    expect(player.y).toBeCloseTo(0, 5);
    expect(player.vy).toBe(0);
  });

  it('walks off a ledge and lands on the floor below it, clear of the wall', () => {
    const level = createMeshLevel([floor, box(-3, 0, -2, 1, 2, 2)]);
    const landed = walkFor(level, placePlayer(0, 2, 0, EAST), 4, FORWARD);
    expect(landed).toMatchObject({ standing: true });
    expect(landed.y).toBeCloseTo(0, 5);
    expect(landed.x).toBeGreaterThan(1.12);
  });

  it('does not fall through a floor with no thickness, however fast it falls', () => {
    const sheet = new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2);
    const landed = walkFor(createMeshLevel([sheet]), placePlayer(0.3, 150, 0.2), 20, STAND_STILL);
    expect(landed).toMatchObject({ standing: true });
    expect(landed.y).toBeCloseTo(0, 5);
  });

  it('climbs a slope of 45° and not one of 70°', () => {
    // A ramp from (1, 0) rising along x.
    const ramp = (rise: number) => createMeshLevel([floor, new THREE.BufferGeometry().setAttribute('position',
      new THREE.Float32BufferAttribute([1, 0, 2, 4, 3 * rise, 2, 4, 3 * rise, -2, 1, 0, 2, 4, 3 * rise, -2, 1, 0, -2], 3))]);
    expect(walkFor(ramp(1), placePlayer(0, 0, 0, EAST), 4, FORWARD).y).toBeGreaterThan(1.5);
    expect(walkFor(ramp(2.75), placePlayer(0, 0, 0, EAST), 4, FORWARD).y).toBeLessThan(0.2);
  });
});

describe('crouching', () => {
  it('goes at 0.9 m a second, 0.45 in grid units, and says it is crouching', () => {
    const level = createMeshLevel([floor]);
    const crouched = walkFor(level, placePlayer(0, 0, 0), 4, { right: 0, forward: 1, fast: false, crouch: true });
    // A pace of 0.45 takes 0.45 / 7 seconds to reach, so 0.45² / 14 of the way is lost.
    expect(-crouched.z).toBeCloseTo(1.8 - 0.0145, 2);
    expect(crouched.crouching).toBe(true);
    expect(walkFor(level, crouched, 0.1, FORWARD).crouching).toBe(false);
  });

  it('lowers the eye smoothly, by 0.3 m (0.15), and raises it again', () => {
    const walk = createWalk(createMeshLevel([floor]), { ...placePlayer(0, 0, 0), standing: true });
    /** A second, a picture each 60th: one advance never covers more than a quarter of a second. */
    const second = (wish: Wish) => { for (let i = 0; i < 60; i++) walk.advance(1 / 60, wish); };
    second(STAND_STILL);
    const standing = walk.view().y;
    // The view is drawn a tick behind, between the last two: after two ticks it shows the first, 0.15 × (1 - e^-1/6).
    walk.advance(2 / 60, { ...STAND_STILL, crouch: true });
    expect(standing - walk.view().y).toBeCloseTo(0.0231, 3);
    second({ ...STAND_STILL, crouch: true });
    expect(standing - walk.view().y).toBeCloseTo(0.15, 3);
    expect(walk.view().lowered).toBeCloseTo(0.15, 3);
    second(STAND_STILL);
    expect(walk.view().y).toBeCloseTo(standing, 3);
  });
});

describe('jumping', () => {
  // A jump leaves at 3.13 m/s (1.566 units), which rises 0.5 m (0.25) under 9.81 m/s², and is in the air 0.64 s.
  const JUMP: Wish = { right: 0, forward: 0, fast: false, jump: true };

  it('rises half a metre and comes down again where it began', () => {
    const level = createMeshLevel([floor]);
    let player: Player = { ...placePlayer(0, 0, 0), standing: true };
    let highest = 0;
    player = tick(level, player, JUMP);
    expect(player.standing).toBe(false);
    for (let i = 0; i < 60; i++) {
      player = tick(level, player, STAND_STILL);
      highest = Math.max(highest, player.y);
    }
    expect(highest).toBeCloseTo(0.25, 1);
    expect(player.standing).toBe(true);
    expect(player.y).toBeCloseTo(0, 6);
  });

  it('comes down slowly on wings held open, going no higher, and drops as they close', () => {
    const level = createMeshLevel([floor]);
    const flown = (wings: boolean) => {
      let player = tick(level, { ...placePlayer(0, 0, 0), standing: true }, { ...FORWARD, jump: true, wings });
      let [ticks, top, fastest] = [1, player.y, 0];
      while (!player.standing && ticks < 600) { player = tick(level, player, { ...FORWARD, wings }); ticks++; top = Math.max(top, player.y); fastest = Math.min(fastest, player.vy); }
      return { ticks, top, fastest, far: Math.hypot(player.x, player.z) };
    };
    const [leapt, glided] = [flown(false), flown(true)];
    expect(glided.top).toBeCloseTo(leapt.top, 5);
    expect(glided.fastest).toBeGreaterThanOrEqual(-GLIDE_FALL - 1e-9);
    expect(glided.far).toBeGreaterThan(leapt.far * 1.2);
    let player = { ...placePlayer(0, 0, 0), y: 10 };
    for (let i = 0; i < 60; i++) player = tick(level, player, { ...FORWARD, wings: true });
    const slow = player.vy;
    for (let i = 0; i < 30; i++) player = tick(level, player, FORWARD);
    expect(player.vy).toBeLessThan(slow * 2);
  });

  it('does not jump from the air: a second press on the way up does nothing', () => {
    const level = createMeshLevel([floor]);
    let player = tick(level, { ...placePlayer(0, 0, 0), standing: true }, JUMP);
    const vy = player.vy;
    player = tick(level, player, JUMP);
    expect(player.vy).toBeLessThan(vy);
  });

  it('gets up on to a box 0.6 m high, which is more than a step', () => {
    const level = createMeshLevel([floor, box(0.3, 0, -1, 2, 0.3, 1)]);
    const start = { ...placePlayer(0, 0, 0, EAST), standing: true };
    const walked = walkFor(level, start, 1.5, FORWARD);
    expect(walked.y).toBeCloseTo(0, 3);
    let player = tick(level, start, { ...FORWARD, jump: true });
    player = walkFor(level, player, 1.5, FORWARD);
    expect(player.y).toBeCloseTo(0.3, 3);
    expect(player.standing).toBe(true);
  });

  it('stops rising at a low ceiling, and falls back', () => {
    // A ceiling 1.9 m up (0.95): the head, at 1.75 m, has 0.15 m to rise.
    const level = createMeshLevel([floor, box(-3, 0.95, -3, 3, 1.05, 3)]);
    let player = tick(level, { ...placePlayer(0, 0, 0), standing: true }, JUMP);
    let highest = 0;
    for (let i = 0; i < 60; i++) {
      player = tick(level, player, STAND_STILL);
      highest = Math.max(highest, player.y);
    }
    expect(highest).toBeLessThan(0.08);
    expect(player.standing).toBe(true);
    expect(player.y).toBeCloseTo(0, 6);
  });

  it('is kept by the walk until a tick takes it, however short the picture', () => {
    const walk = createWalk(createMeshLevel([floor]), { ...placePlayer(0, 0, 0), standing: true });
    walk.advance(1 / 240, JUMP);
    walk.advance(1 / 240, STAND_STILL);
    walk.advance(1 / 60, STAND_STILL);
    expect(walk.player.standing).toBe(false);
    expect(walk.player.vy).toBeGreaterThan(0);
  });
});

describe('a spiral stair', () => {
  const H = 1.2071067811865475;
  const OCTAGON: Point[] = [[H, -0.5], [H, 0.5], [0.5, H], [-0.5, H], [-H, 0.5], [-H, -0.5], [-0.5, -H], [0.5, -H]];
  const stair = () => createMeshLevel([floor, ...spiralStair(OCTAGON, [0, 0], 6, 0).map(({ geometry }) => geometry.rotateX(-Math.PI / 2))]);

  /** Walks round the newel, always facing along the circle: anticlockwise from above is up. */
  function walkRound(level: Level, from: Player, seconds: number, way: 1 | -1, wish: Wish) {
    const path = [from];
    for (let i = 0; i < seconds * 60; i++) {
      const player = path[path.length - 1];
      const angle = Math.atan2(-player.z, player.x);
      // Facing (-sin, cos) in plan is yaw = angle; the other way round is half a turn more.
      path.push(tick(level, { ...player, yaw: angle + (way === 1 ? 0 : Math.PI) }, wish));
    }
    return path;
  }

  // The landing, side 6, is the one to the south: plan (0, -0.6) is z = 0.6. The stair climbs from there to 2 above it.
  it.each([['near the newel', 0.35], ['in the middle', 0.6], ['near the wall', 0.9]])('climbs from one floor to the next %s', (_, radius) => {
    const path = walkRound(stair(), placePlayer(0, 0, radius), 12, 1, FORWARD);
    const top = path.findIndex(({ y }) => y > 1.99);
    expect(top).toBeGreaterThan(0);
    expect(path[top].y).toBeCloseTo(2, 5);
    for (const [i, { y }] of path.slice(1, top).entries()) {
      expect(y).toBeGreaterThanOrEqual(path[i].y - 1e-6); // never slips back
      expect(y - path[i].y).toBeLessThan(0.2001);
    }
  });

  it('comes down again without falling', () => {
    const path = walkRound(stair(), { ...placePlayer(0, 2, 0.6), standing: true }, 5, -1, FORWARD);
    expect(path[path.length - 1].y).toBeLessThan(0.7);
    expect(path.every(({ standing }) => standing)).toBe(true);
  });
});

describe('the same inputs', () => {
  const level = createMeshLevel([floor, box(1, 0, -3, 1.12, 2, 3), box(-3, 0, -2, -1, 0.15, 2)]);
  /** Two seconds of changing wishes and turns, `steps` pictures a second. */
  const wander = (perSecond: number) => {
    const walk = createWalk(level, placePlayer(0, 0.5, 0));
    for (let i = 0; i < 8 * perSecond; i++) {
      const quarter = Math.floor((i * 4) / perSecond);
      if ((i * 4) % perSecond === 0) walk.look(quarter * 0.7, 0.1);
      walk.advance(1 / perSecond, { right: quarter % 3 === 0 ? 1 : 0, forward: 1, fast: quarter % 2 === 0 });
    }
    return walk;
  };

  it('always give the same path', () => {
    const first = wander(60).player;
    expect(wander(60).player).toEqual(first);
    expect(Math.hypot(first.x, first.z)).toBeGreaterThan(0.5);
  });

  it('give the same path however many pictures are drawn a second', () => {
    const first = wander(60).player;
    expect(wander(20).player).toEqual(first);
    expect(wander(120).player).toEqual(first);
  });
});

describe('the view', () => {
  it('is from 1.6 m above the feet', () => {
    const walk = createWalk(createMeshLevel([floor]), placePlayer(0, 0, 0));
    walk.advance(0.2, STAND_STILL);
    expect(walk.view().y).toBeCloseTo(0.8, 5);
  });

  it('rises smoothly where the feet jump up a step', () => {
    const walk = createWalk(createMeshLevel([floor, box(0.5, 0, -2, 5, 0.2, 2)]), placePlayer(0, 0, 0, EAST));
    let last = 0.8;
    for (let i = 0; i < 180; i++) {
      walk.advance(1 / 60, FORWARD);
      const { y } = walk.view();
      expect(y - last).toBeLessThan(0.05);
      last = y;
    }
    expect(last).toBeCloseTo(1, 3);
  });

  it('cannot look further than 85° up or down', () => {
    expect(look(placePlayer(0, 0, 0), 0, 9).pitch).toBeCloseTo(1.4835, 3);
    expect(look(placePlayer(0, 0, 0), 0, -9).pitch).toBeCloseTo(-1.4835, 3);
  });
});

describe('the touch sticks', () => {
  // A full push is 56 pixels, and the dead zone the first 15% of that: 8.4.
  it('does nothing in the dead zone', () => {
    expect(stickPush(0, 0)).toEqual({ right: 0, up: 0 });
    expect(stickPush(5, -6)).toEqual({ right: 0, up: 0 });
    expect(wishFromStick(stickPush(8, 0))).toEqual({ right: 0, forward: 0, fast: false });
  });

  it('starts gently from the edge of the dead zone', () => {
    expect(stickPush(9.8, 0).right).toBeCloseTo(0.0294, 3); // (0.175 - 0.15) / 0.85
    expect(stickPush(32.2, 0).right).toBeCloseTo(0.5, 5); // half way from 8.4 to 56
  });

  it('pushes the way the thumb went: up the screen is forward', () => {
    expect(wishFromStick(stickPush(0, -32.2))).toEqual({ right: 0, forward: expect.closeTo(0.5, 5), fast: false });
    expect(stickPush(-32.2, 0).right).toBeCloseTo(-0.5, 5);
    const { right, up } = stickPush(-40, 30);
    expect(right / up).toBeCloseTo(4 / 3, 5); // left and back
    expect(right).toBeLessThan(0);
  });

  it('takes the faster pace on a full push, and only then', () => {
    expect(wishFromStick(stickPush(0, -56))).toEqual({ right: 0, forward: 1, fast: true });
    expect(wishFromStick(stickPush(30, -90)).fast).toBe(true); // past the rim
    expect(wishFromStick(stickPush(0, -45)).fast).toBe(false);
  });

  it('needs a shorter or a longer push for the same pace at another reach', () => {
    expect(wishFromStick(stickPush(0, -28, 28))).toEqual({ right: 0, forward: 1, fast: true });
    expect(stickPush(16.1, 0, 28).right).toBeCloseTo(0.5, 5); // half way from 4.2 to 28
    expect(wishFromStick(stickPush(0, -56, 80)).fast).toBe(false);
  });
});

describe('a swipe to look', () => {
  it('turns half way round for 422 px, half the width of a common phone held sideways', () => {
    expect(lookFromSwipe(422, 0).left).toBeCloseTo(-Math.PI, 9);
    expect(lookFromSwipe(-105.5, 0).left).toBeCloseTo(Math.PI / 4, 9);
  });

  it('looks up for a swipe up, by as much for each pixel', () => {
    expect(lookFromSwipe(0, -105.5)).toEqual({ left: expect.closeTo(0, 9), up: expect.closeTo(Math.PI / 4, 9) });
  });

  it('is the same whether it comes in one piece or in many', () => {
    const pieces = [3, 40, -7, 64].map((right) => lookFromSwipe(right, 0).left);
    expect(pieces.reduce((sum, left) => sum + left, 0)).toBeCloseTo(lookFromSwipe(100, 0).left, 9);
  });
});
