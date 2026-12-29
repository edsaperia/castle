import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { describe, expect, it } from 'vitest';
import { prism } from '../src/architecture/parts';
import { spiralStair } from '../src/architecture/stairs';
import type { Point } from '../src/grid/grid';
import { standsAt } from '../src/castle/sight';
import { TALL } from '../src/crew/tall';
import { createFollowCamera, FOLLOW, freeShare, hiddenByFigure, type FollowView, type Kept } from '../src/player/followCamera';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, tick, type Player } from '../src/player/movement';
import { createWalk, type View } from '../src/player/walk';
import { createRng } from '../src/rng';

// Expected numbers are worked out by hand, in grid units (2 m each). The camera turns about a point 1.55 m over the feet
// (0.775), and wants to be 2.8 m (1.4) behind it, 0.4 m (0.2) to the right and 0.45 m (0.225) above, so 1.4320 from it,
// looking 0.12 lower than the player. It keeps 0.2 m (0.1) from anything; with less room than 0.7 m (0.35) on the line it
// is at the eye instead, 1.6 m (0.8) over the feet, and it comes back out only with 1 m (0.5).

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const floor = box(-20, -0.1, -20, 20, 0, 20);

/** The eye of a player standing at (x, y, z) and looking along yaw and pitch. */
const eyeOf = (x: number, y: number, z: number, yaw = 0, pitch = 0): View => ({ x, y: y + 0.8, z, yaw, pitch });

/** The camera after `seconds` of following one eye, a picture each 60th of a second. */
function settle(geometries: THREE.BufferGeometry[], eye: View, seconds = 3): FollowView {
  const camera = createFollowCamera(createMeshLevel(geometries));
  let seen = camera.follow(eye, 0);
  for (let i = 0; i < seconds * 60; i++) seen = camera.follow(eye, 1 / 60);
  return seen;
}

/** A check that owes nothing to the camera's own: the solid triangles, and whether a line or a point comes near them. */
function solidsOf(geometries: THREE.BufferGeometry[]) {
  const meshes = geometries.map((geometry) => new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
  const trees = geometries.map((geometry) => new MeshBVH(geometry.index ? geometry : geometry.clone().setIndex(Array.from({ length: geometry.getAttribute('position').count }, (_, i) => i))));
  const caster = new THREE.Raycaster();
  return {
    /** Whether the straight line between the two places goes through anything. */
    blocks(from: THREE.Vector3, to: THREE.Vector3) {
      const way = to.clone().sub(from);
      caster.set(from, way.clone().normalize());
      caster.far = way.length();
      return caster.intersectObjects(meshes, false).length > 0;
    },
    /** How far a place is from the nearest solid face. */
    clearance(at: THREE.Vector3) {
      return Math.min(...trees.map((tree) => tree.closestPointToPoint(at)?.distance ?? Infinity));
    },
  };
}
/** How far out the camera can be on its usual line, 1.4 behind, 0.2 to the right and 0.225 above, for a player who looks level. */
const usualRoom = (level: ReturnType<typeof createMeshLevel>, { x, y, z, yaw }: View) =>
  1.432 * freeShare(level, [x, y - 0.8 + 0.775, z], [Math.sin(yaw) * 1.4 + Math.cos(yaw) * 0.2, 0.225, Math.cos(yaw) * 1.4 - Math.sin(yaw) * 0.2]);
const pivotOf = (eye: View) => new THREE.Vector3(eye.x, eye.y - 0.8 + 0.775, eye.z);
const placeOf = (seen: View) => new THREE.Vector3(seen.x, seen.y, seen.z);

describe('the camera behind the fox', () => {
  it('draws the dog whole from 1 m, who takes no more of the picture there than the fox does from 1.4 m', () => {
    // A roof, so that it looks about for a place, and walls close on every side.
    const cell = [floor, box(-0.57, 0, -3, -0.55, 2, 0.57), box(0.55, 0, -3, 0.57, 2, 0.57), box(-0.57, 0, 0.55, 0.57, 2, 0.57), box(-0.7, 1.9, -3, 0.7, 2, 0.7)];
    const bodyOf = (tall?: number) => {
      const camera = createFollowCamera(createMeshLevel(cell));
      camera.tall = tall;
      let seen = camera.follow(eyeOf(0, 0, 0), 0);
      for (let i = 0; i < 120; i++) seen = camera.follow(eyeOf(0, 0, 0), 1 / 60);
      return seen;
    };
    const [dog, fox] = [bodyOf(TALL.dachshund), bodyOf()];
    for (const { distance } of [dog, fox]) expect(distance).toBeLessThan(0.59);
    expect(dog.body).toBeGreaterThan(0.95);
    expect(fox.body).toBeLessThan(dog.body!);
  });

  // A stranger looked up on a ground floor, and the castle was gone but for its flags and furniture, on a lawn under the sky.
  it.each([['fox', undefined], ['dachshund', TALL.dachshund], ['mouse', TALL.mouse]] as const)('is on the floor that the %s stands on, however far they look up, and not on the one below', (_, tall) => {
    const camera = createFollowCamera(createMeshLevel([floor]));
    camera.tall = tall;
    let lowest = Infinity;
    for (let k = 0; k <= 120; k++) {
      const seen = camera.follow(eyeOf(0, 0, 0, 0, (k / 120) * 1.2), 1 / 60);
      lowest = Math.min(lowest, seen.y);
      expect(standsAt(seen)).toBeGreaterThan(-0.05);
    }
    // Lower than an eye is over its feet, by which it was taken to be on the floor below.
    expect(lowest).toBeLessThan(0.4);
  });

  it('peeks past the fox at something close before it, smoothly there and back, and never through a wall', () => {
    const [open, eye] = [createFollowCamera(createMeshLevel([floor])), eyeOf(0, 0, 0)];
    let last = open.follow(eye, 0);
    const usual = last.x;
    for (const isPeeking of [true, false]) {
      for (let i = 0; i < 180; i++) {
        const now = open.follow(eye, 1 / 60, false, isPeeking);
        // No more than 5 cm in a picture.
        expect(Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z)).toBeLessThan(0.025);
        last = now;
      }
      // 45 cm further to the right, and back.
      expect(last.x - usual).toBeCloseTo(isPeeking ? 0.225 : 0, 3);
      expect(last.yaw).toBe(0);
    }
    // A wall 0.35 to the right: it keeps 0.1 from it.
    const walled = createFollowCamera(createMeshLevel([floor, box(0.35, 0, -5, 0.45, 4, 5)]));
    for (let i = 0; i < 180; i++) expect(walled.follow(eye, 1 / 60, false, true).x).toBeLessThan(0.251);
  });

  it('stands behind, over the right shoulder and a little above, in the open', () => {
    const seen = settle([floor], eyeOf(0, 0, 0));
    expect(seen.isFirstPerson).toBe(false);
    expect(seen.x).toBeCloseTo(0.2, 3);
    expect(seen.y).toBeCloseTo(1, 3);
    expect(seen.z).toBeCloseTo(1.4, 3);
    expect(seen.distance).toBeCloseTo(1.432, 3);
    // It looks the way the player does, a little lower.
    expect(seen.yaw).toBe(0);
    expect(seen.pitch).toBeCloseTo(-0.12, 9);
    // The head covers the foot of what is 4 m ahead from here (two of nine points of it), as it always has, and is drawn whole.
    expect(hiddenByFigure([seen.x, seen.y, seen.z], eyeOf(0, 0, 0))).toBeCloseTo(2 / 9, 9);
    expect(seen.body).toBe(1);
  });

  it('turns round the head with the player: facing east, it is to the west', () => {
    const seen = settle([floor], eyeOf(0, 0, 0, -Math.PI / 2));
    // Facing +x, behind is -x and the right hand is +z.
    expect(seen.x).toBeCloseTo(-1.4, 3);
    expect(seen.z).toBeCloseTo(0.2, 3);
  });

  it('rises behind as the player looks down', () => {
    // Looking 30° down, the camera is back along the view: up by sin 30° of the 1.4.
    const seen = settle([floor], eyeOf(0, 0, 0, 0, -Math.PI / 6));
    expect(seen.y).toBeCloseTo(1 + 0.7, 3);
    expect(seen.z).toBeCloseTo(1.4 * Math.cos(Math.PI / 6), 3);
  });

  it('is pulled in by a wall behind, and keeps off it', () => {
    const wall = box(-3, 0, 0.6, 3, 2, 0.8);
    const eye = eyeOf(0, 0, 0);
    const seen = settle([floor, wall], eye);
    expect(seen.isFirstPerson).toBe(false);
    // 0.1 short of the wall's face at 0.6, along the line out to (0.2, 0.225, 1.4): the line is at 0.5 a share 0.3571 of the way.
    expect(seen.z).toBeCloseTo(0.5, 2);
    expect(seen.distance).toBeCloseTo(0.3571 * 1.432, 2);
    const solids = solidsOf([floor, wall]);
    expect(solids.blocks(pivotOf(eye), placeOf(seen))).toBe(false);
    expect(solids.clearance(placeOf(seen))).toBeGreaterThan(0.09);
  });

  it('never sees through a wall it backs towards, in any picture', () => {
    const wall = box(-3, 0, 1, 3, 2, 1.2);
    const level = createMeshLevel([floor, wall]);
    const solids = solidsOf([floor, wall]);
    const walk = createWalk(level, placePlayer(0, 0, -1));
    const camera = createFollowCamera(level);
    for (let i = 0; i < 4 * 60; i++) {
      walk.advance(1 / 60, { right: 0, forward: -1, fast: false });
      const eye = walk.view();
      const seen = camera.follow(eye, 1 / 60);
      expect(seen.z).toBeLessThan(1 - 0.09);
      expect(solids.blocks(pivotOf(eye), placeOf(seen))).toBe(false);
    }
  });

  it('pulls in at once and eases back out', () => {
    const wall = box(-3, 0, 0.6, 3, 2, 0.8);
    const level = createMeshLevel([floor, wall]);
    const camera = createFollowCamera(level);
    for (let i = 0; i < 120; i++) camera.follow(eyeOf(0, 0, -3), 1 / 60);
    expect(camera.follow(eyeOf(0, 0, -3), 1 / 60).distance).toBeCloseTo(1.432, 3);
    // Stepped back to the wall: in the same picture.
    expect(camera.follow(eyeOf(0, 0, 0), 1 / 60).distance).toBeLessThan(0.52);
    // Away again: a little in the next picture, all the way within two seconds.
    const next = camera.follow(eyeOf(0, 0, -3), 1 / 60);
    expect(next.distance).toBeGreaterThan(0.5);
    expect(next.distance).toBeLessThan(0.65);
    let seen = next;
    for (let i = 0; i < 120; i++) seen = camera.follow(eyeOf(0, 0, -3), 1 / 60);
    expect(seen.distance).toBeCloseTo(1.432, 2);
  });

  it('goes to the eye where there is no room: a narrow passage with a door shut behind', () => {
    // A passage 1 m wide (0.5) with its end 0.4 m (0.2) behind the player.
    const walls = [box(-0.45, 0, -5, -0.25, 2, 0.4), box(0.25, 0, -5, 0.45, 2, 0.4), box(-0.45, 0, 0.2, 0.45, 2, 0.4)];
    const eye = eyeOf(0, 0, 0);
    const seen = settle([floor, ...walls], eye);
    expect(seen.isFirstPerson).toBe(true);
    expect(seen).toMatchObject({ x: eye.x, y: eye.y, z: eye.z, yaw: eye.yaw, pitch: eye.pitch });
  });

  it('comes back out of first person only with room to spare, so it does not flicker at the edge', () => {
    // With the end 0.3 behind, 0.2 of the 1.4 back is clear, so 0.205 of the line: under 0.35, the eye. At 0.45 behind, 0.358
    // is clear: over 0.35 but under 0.5, which keeps the eye. With 0.7 behind, 0.614: out again.
    const passage = (end: number) => createMeshLevel([floor, box(-3, 0, end, 3, 2, end + 0.2)]);
    const near = createFollowCamera(passage(0.3));
    for (let i = 0; i < 60; i++) near.follow(eyeOf(0, 0, 0), 1 / 60);
    expect(near.follow(eyeOf(0, 0, 0), 1 / 60).isFirstPerson).toBe(true);
    // The same camera, a step forward: 0.45 from the wall.
    let seen = near.follow(eyeOf(0, 0, -0.15), 1 / 60);
    for (let i = 0; i < 60; i++) seen = near.follow(eyeOf(0, 0, -0.15), 1 / 60);
    expect(seen.isFirstPerson).toBe(true);
    for (let i = 0; i < 60; i++) seen = near.follow(eyeOf(0, 0, -0.4), 1 / 60);
    expect(seen.isFirstPerson).toBe(false);
  });
});

describe('a corner', () => {
  // The camera buried in a wall (#161): 30 cm from the wall ahead with a pier at one's back and a wall to one side, the picture was nothing but stone.
  it('has whoever faces its wall in the picture, from the side that has the room, and not their eye with the wall before it', () => {
    const stone = [box(-5, 0, -0.5, 5, 3, -0.35), box(-0.3, 0, 0.3, 5, 3, 0.6), box(0.2, 0, -1, 0.5, 3, 1), box(-8, 3, -8, 8, 3.1, 8)];
    // Turned to the wall from either side: with the turn, or else against it.
    for (const from of [1.2, -1.2]) {
      const camera = createFollowCamera(createMeshLevel([floor, ...stone]));
      let seen = camera.follow(eyeOf(-0.1, 0, 0, from), 0);
      for (let i = 0; i < 180; i++) seen = camera.follow(eyeOf(-0.1, 0, 0, from * Math.max(0, 1 - i / 30)), 1 / 60);
      expect(seen.isFirstPerson, `turned from ${from}`).toBe(false);
      expect(seen.body, `turned from ${from}`).toBeGreaterThan(0.5);
    }
  });
});

describe('aiming down the sights', () => {
  // Aiming, it wants to be 1.2 m (0.6) behind, 0.5 m (0.25) to the right and 0.2 m (0.1) above, so 0.6576 from the
  // pivot, and it looks exactly where the player does, so that the crosshair is true.
  it('closes in over the right shoulder, and looks where the player does', () => {
    const camera = createFollowCamera(createMeshLevel([floor]));
    let seen = camera.follow(eyeOf(0, 0, 0), 0, true);
    for (let i = 0; i < 120; i++) seen = camera.follow(eyeOf(0, 0, 0), 1 / 60, true);
    expect(seen.x).toBeCloseTo(0.25, 3);
    expect(seen.y).toBeCloseTo(0.875, 3);
    expect(seen.z).toBeCloseTo(0.6, 3);
    expect(seen.distance).toBeCloseTo(0.6576, 3);
    expect(seen.pitch).toBeCloseTo(0, 5);
  });

  it('goes there smoothly, and back out when the aim is let go', () => {
    const camera = createFollowCamera(createMeshLevel([floor]));
    for (let i = 0; i < 60; i++) camera.follow(eyeOf(0, 0, 0), 1 / 60);
    const first = camera.follow(eyeOf(0, 0, 0), 1 / 60, true);
    expect(first.distance).toBeLessThan(1.432);
    expect(first.distance).toBeGreaterThan(1.3);
    let seen = first;
    for (let i = 0; i < 120; i++) seen = camera.follow(eyeOf(0, 0, 0), 1 / 60, false);
    expect(seen.distance).toBeCloseTo(1.432, 2);
  });
});

describe('the camera on a spiral stair', () => {
  const H = 1.2071067811865475;
  const OCTAGON: Point[] = [[H, -0.5], [H, 0.5], [0.5, H], [-0.5, H], [-H, 0.5], [-H, -0.5], [-0.5, -H], [0.5, -H]];
  // The stair in a tower whose wall is 0.2 thick outside the octagon, as the castle's are, with a vault over it.
  const outside = OCTAGON.map(([x, y]): Point => [x * 1.2, y * 1.2]);
  const tower = [
    floor,
    ...spiralStair(OCTAGON, [0, 0], 6, 0).map(({ geometry }) => geometry.rotateX(-Math.PI / 2)),
    prism(outside, 0, 4, [OCTAGON]).rotateX(-Math.PI / 2),
    prism(outside, 4, 4.2).rotateX(-Math.PI / 2),
  ];

  it('stays inside the tower all the way up, held in by its wall', () => {
    const level = createMeshLevel(tower);
    const solids = solidsOf(tower);
    const camera = createFollowCamera(level);
    let player: Player = placePlayer(0, 0, 0.6);
    let [further, pictures] = [0, 0];
    for (let i = 0; i < 12 * 60; i++) {
      const angle = Math.atan2(-player.z, player.x);
      player = tick(level, { ...player, yaw: angle }, { right: 0, forward: 1, fast: false });
      const eye = eyeOf(player.x, player.y, player.z, player.yaw, 0);
      const seen = camera.follow(eye, 1 / 60);
      const at = placeOf(seen);
      // Inside the octagon's wall, clear of the steps and the newel, and seen from the head along a clear line.
      expect(Math.hypot(at.x, at.z)).toBeLessThan(H * 1.0824);
      expect(solids.clearance(at)).toBeGreaterThan(0.06);
      if (!seen.isFirstPerson) expect(solids.blocks(pivotOf(eye), at)).toBe(false);
      // How far out it is by the usual line alone, over the right shoulder.
      const usual = usualRoom(level, eye);
      expect(seen.distance).toBeGreaterThan(Math.min(usual, 0.35) - 0.02);
      if (seen.distance > usual + 0.05) further++;
      pictures++;
    }
    expect(player.y).toBeGreaterThan(1.9);
    // The usual line leaves the circle about 1.05 along it when the fox is half way across the stair, and less by the wall:
    // for much of the way there is a better place than on it.
    expect(further / pictures).toBeGreaterThan(0.4);
  });
});

describe('the camera under a roof', () => {
  const roof = box(-20, 3, -20, 20, 3.1, 20);
  /** Its place about the pivot: how far behind it, to its right and above, for a player who faces north (-z). */
  const asideOf = (eye: View, seen: FollowView) => ({ behind: seen.z - eye.z, right: seen.x - eye.x, above: seen.y - (eye.y - 0.8 + 0.775) });
  // A pillar close behind the right shoulder: 0.45 back, from just right of the player's middle to 0.6.
  const pillar = box(0.08, 0, 0.45, 0.6, 3, 0.75);

  it('is where it always is in the open sky, however short that is, and with space enough under a roof', () => {
    const eye = eyeOf(0, 0, 0);
    // With no roof the pillar only pulls it in: still on the line out to (0.2, 0.225, 1.4).
    const outside = asideOf(eye, settle([floor, pillar], eye));
    expect(outside.right / outside.behind).toBeCloseTo(0.2 / 1.4, 3);
    expect(outside.above / outside.behind).toBeCloseTo(0.225 / 1.4, 3);
    const roomy = settle([floor, roof], eye);
    expect(asideOf(eye, roomy)).toMatchObject({ behind: expect.closeTo(1.4, 3), right: expect.closeTo(0.2, 3), above: expect.closeTo(0.225, 3) });
    expect(roomy.pitch).toBeCloseTo(-0.12, 9);
    expect(roomy.body).toBe(1);
  });

  it('goes over the other shoulder from a pillar behind the right one, under a ceiling too low to be over the head', () => {
    const eye = eyeOf(0, 0, 0);
    const low = box(-20, 1.4, -20, 20, 1.5, 20);
    const level = createMeshLevel([floor, low, pillar]);
    expect(usualRoom(level, eye)).toBeLessThan(0.4);
    const seen = settle([floor, low, pillar], eye);
    expect(seen.isFirstPerson).toBe(false);
    expect(seen.distance).toBeGreaterThan(1);
    expect(asideOf(eye, seen).right).toBeLessThan(0);
  });

  it('goes over the head with a wall close behind, not to the eye, and looks ahead, not down (#201)', () => {
    // 0.33 behind: 0.23 of the usual line is clear, 0.235 long.
    const wall = box(-3, 0, 0.33, 3, 3, 0.5);
    const eye = eyeOf(0, 0, 0);
    expect(settle([floor, wall], eye).isFirstPerson).toBe(true);
    const seen = settle([floor, roof, wall], eye);
    expect(seen.isFirstPerson).toBe(false);
    // Over the head, 0.95 m (0.475) up, with the animal thinned out of the way; no more than 25° down.
    expect(asideOf(eye, seen).above).toBeGreaterThan(0.4);
    expect(seen.pitch).toBeGreaterThanOrEqual(-(25 * Math.PI) / 180 - 1e-9);
    expect(seen.body).toBeLessThan(1);
  });

  it('glides from place to place, never through anything, and does not flit between them', () => {
    // Past a row of pillars behind the right shoulder, 1.2 apart, at a walk (0.7 a second).
    const row = Array.from({ length: 6 }, (_, i) => box(i * 1.2 - 3, 0, 0.45, i * 1.2 - 2.4, 3, 0.75));
    const level = createMeshLevel([floor, roof, ...row]);
    const solids = solidsOf([floor, roof, ...row]);
    const camera = createFollowCamera(level);
    let before: { aside: ReturnType<typeof asideOf>; seen: FollowView } | undefined;
    let [turns, way] = [0, 0];
    for (let i = 0; i < 6 * 60; i++) {
      const eye = eyeOf(-3 + (i / 60) * 0.7, 0, 0);
      const seen = camera.follow(eye, 1 / 60);
      const aside = asideOf(eye, seen);
      if (!seen.isFirstPerson) {
        expect(solids.blocks(pivotOf(eye), placeOf(seen))).toBe(false);
        expect(solids.clearance(placeOf(seen))).toBeGreaterThan(0.06);
      }
      if (before && !seen.isFirstPerson && !before.seen.isFirstPerson) {
        // Out it eases as it always has: at 3 times what is left of 1.432 a second, so 4.3 a second at the most. In is at once.
        expect(aside.behind - before.aside.behind).toBeLessThan(4.3 / 60);
        expect(Math.abs(seen.pitch - before.seen.pitch)).toBeLessThan(3 / 60);
        const now = Math.sign(Math.round((aside.right / aside.behind - before.aside.right / before.aside.behind) * 1000));
        if (now && way && now !== way) turns++;
        if (now) way = now;
      }
      before = { aside, seen };
    }
    // Six pillars passed: no more than over and back again for each.
    expect(turns).toBeLessThanOrEqual(12);
  });

  it('keeps even the shortest of the crew in the picture from every place it is drawn whole from, with room to stand in it', () => {
    // From the places closer than 1.5 m the animal is thinned out (#201), and may be left out of the picture.
    for (const { behind, above, tilt } of [FOLLOW, ...FOLLOW.others].filter((place) => Math.hypot(place.behind, place.right, place.above) >= FOLLOW.whole)) {
      // The mouse is 1.36 m tall, so the middle of its head is about 1.15 m (0.575) up, 0.2 under the point turned about.
      const down = Math.atan2(above + 0.2, behind);
      // The picture shows 30 degrees over and under where it looks.
      expect(down - tilt, `${behind} behind and ${above} above`).toBeLessThan(Math.PI / 6);
      expect(down - tilt).toBeGreaterThan(-Math.PI / 6);
    }
  });

  it('aims from where it always does', () => {
    const eye = eyeOf(0, 0, 0);
    const camera = createFollowCamera(createMeshLevel([floor, roof, box(-3, 0, 0.9, 3, 3, 1.1)]));
    for (let i = 0; i < 60; i++) camera.follow(eye, 1 / 60);
    let seen = camera.follow(eye, 1 / 60, true);
    for (let i = 0; i < 150; i++) seen = camera.follow(eye, 1 / 60, true);
    expect(asideOf(eye, seen)).toMatchObject({ behind: expect.closeTo(0.6, 2), right: expect.closeTo(0.25, 2), above: expect.closeTo(0.1, 2) });
    expect(seen.pitch).toBeCloseTo(0, 4);
  });
});

describe('the camera anywhere in a cluttered place', () => {
  // Pillars, low walls and a roof, at random from a seed: the camera must never be inside them or see through them.
  const rng = createRng(74);
  const clutter = [floor, box(-6, 1.9, -6, 6, 2.1, 6)];
  for (let i = 0; i < 40; i++) {
    const [x, z] = [rng() * 10 - 5, rng() * 10 - 5];
    const [w, d, h] = [0.1 + rng() * 0.8, 0.1 + rng() * 0.8, 0.2 + rng() * 1.7];
    clutter.push(box(x, 0, z, x + w, h, z + d));
  }

  it('never sees through anything as the player walks and turns about there', () => {
    const level = createMeshLevel(clutter);
    const solids = solidsOf(clutter);
    const walk = createWalk(level, placePlayer(0, 0.3, 0));
    const camera = createFollowCamera(level);
    const turns = createRng(7);
    let turning = 0;
    for (let i = 0; i < 20 * 60; i++) {
      if (i % 40 === 0) turning = (turns() - 0.5) * 0.12;
      walk.look(turning, 0);
      walk.advance(1 / 60, { right: 0, forward: 1, fast: false });
      const eye = walk.view();
      const seen = camera.follow(eye, 1 / 60);
      if (seen.isFirstPerson) continue;
      expect(solids.blocks(pivotOf(eye), placeOf(seen))).toBe(false);
      expect(solids.clearance(placeOf(seen))).toBeGreaterThan(0.06);
    }
  });

  it('stays half a second at least with each place it goes to', () => {
    const level = createMeshLevel(clutter);
    const walk = createWalk(level, placePlayer(0, 0.3, 0));
    const camera = createFollowCamera(level);
    const rng = createRng(7);
    let turning = 0;
    // The camera says which place it goes to; each one it goes to it keeps half a second at least.
    let [place, since] = [-1, Infinity];
    let changes = 0;
    for (let i = 0; i < 40 * 60; i++) {
      if (i % 40 === 0) turning = (rng() - 0.5) * 0.12;
      walk.look(turning, 0);
      walk.advance(1 / 60, { right: 0, forward: 1, fast: false });
      const seen = camera.follow(walk.view(), 1 / 60);
      since += 1 / 60;
      if (seen.place !== place) {
        if (place >= 0) {
          expect(since).toBeGreaterThan(0.49);
          changes++;
        }
        [place, since] = [seen.place!, 0];
      }
    }
    expect(changes).toBeGreaterThan(3);
  });

  it('keeps 0.06 from every face, and a clear line to the head, from 300 places and ways of looking', () => {
    const level = createMeshLevel(clutter);
    const solids = solidsOf(clutter);
    let tried = 0;
    for (let i = 0; i < 2000 && tried < 300; i++) {
      const [x, z] = [rng() * 10 - 5, rng() * 10 - 5];
      // Only where a player could stand: let one drop there and see that it has its feet on the floor, free.
      let player = placePlayer(x, 0.3, z);
      for (let t = 0; t < 30; t++) player = tick(level, player, { right: 0, forward: 0, fast: false });
      if (!player.standing || Math.hypot(player.x - x, player.z - z) > 1e-6 || player.y > 0.01) continue;
      const eye = eyeOf(player.x, player.y, player.z, rng() * Math.PI * 2, (rng() - 0.5) * 2.4);
      const camera = createFollowCamera(level);
      const seen = camera.follow(eye, 0);
      const at = placeOf(seen);
      if (!seen.isFirstPerson) {
        expect(solids.clearance(at)).toBeGreaterThan(0.06);
        expect(solids.blocks(pivotOf(eye), at)).toBe(false);
      }
      tried++;
    }
    expect(tried).toBe(300);
  });
});

describe('what the camera keeps in view, and what it goes through', () => {
  const run = (level: Level, eyes: (k: number) => View, pictures: number, kept: readonly Kept[] = []) => {
    const camera = createFollowCamera(level);
    return Array.from({ length: pictures }, (_, k) => camera.follow(eyes(k), k ? 1 / 60 : 0, false, false, kept));
  };

  it('stands behind a door leaf as if there were none, but never behind a wall', () => {
    // 1 m behind the player, right across the line.
    const leaf = box(-1, 0, 0.5, 1, 1.2, 0.55);
    const [open, whole] = [createMeshLevel([floor]), createMeshLevel([floor, leaf])];
    const eye = () => eyeOf(0, 0, 0);
    expect(run({ ...whole, pastLeaves: open }, eye, 60).at(-1)).toEqual(run(open, eye, 60).at(-1));
    expect(run(whole, eye, 60).at(-1)!.distance).toBeLessThan(0.6);
  });

  it('goes to where a guard can be seen that the player sees past a corner, and back once he can be seen from behind them', () => {
    // A wall to the right of the player, whose corner is just before them: he stands beyond it, to the right.
    const wall = box(0.17, 0, -0.6, 3, 2.5, -0.4);
    const level = createMeshLevel([floor, wall]);
    const guard: Kept = { x: 0.35, y: 0, z: -4, counts: 1 };
    const sees = (seen: View) => FOLLOW.keptAt.some(([aside, over]) => {
      const way = new THREE.Vector3(guard.x + aside, over, guard.z).sub(placeOf(seen));
      const far = way.length();
      way.normalize();
      return level.cast!(seen.x, seen.y, seen.z, way.x, way.y, way.z, far) === undefined;
    });
    const eye = () => eyeOf(0, 0, 0);
    expect(sees(run(level, eye, 120).at(-1)!)).toBe(false);
    const kept = run(level, eye, 120, [guard]);
    expect(sees(kept.at(-1)!)).toBe(true);
    // Never in one bound.
    const seen = createFollowCamera(level);
    let before = seen.follow(eye(), 0, false, false, []);
    for (let k = 0; k < 120; k++) {
      const now = seen.follow(eye(), 1 / 60, false, false, [guard]);
      expect(placeOf(now).distanceTo(placeOf(before))).toBeLessThan(0.085);
      before = now;
    }
    // With nobody to see any more, it is where it always is.
    for (let k = 0; k < 300; k++) before = seen.follow(eye(), 1 / 60, false, false, []);
    expect(before.place).toBe(0);
  });

  it('comes in before a post that a turn sweeps through its line, and does not jump at it', () => {
    // Behind the player and to the left: as they turn right, their line goes over it and past it.
    const post = box(-0.75, 0, 0.85, -0.6, 2, 1);
    const level = createMeshLevel([floor, post]);
    const turning = run(level, (k) => eyeOf(0, 0, 0, -Math.max(0, k - 10) / 60 * 3), 90);
    const nearest = Math.min(...turning.map(({ distance }) => distance));
    expect(nearest).toBeLessThan(1.25);
    turning.forEach((seen, k) => {
      expect(level.nearest(seen.x, seen.z, seen.y - 0.05, seen.y + 0.05, 0.09)).toBeUndefined();
      if (k) expect(turning[k - 1].distance - seen.distance, `picture ${k}`).toBeLessThan(0.085);
    });
  });
});
