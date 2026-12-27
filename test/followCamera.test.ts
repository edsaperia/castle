import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { describe, expect, it } from 'vitest';
import { prism } from '../src/architecture/parts';
import { spiralStair } from '../src/architecture/stairs';
import type { Point } from '../src/grid/grid';
import { createFollowCamera, type FollowView } from '../src/player/followCamera';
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
const pivotOf = (eye: View) => new THREE.Vector3(eye.x, eye.y - 0.8 + 0.775, eye.z);
const placeOf = (seen: View) => new THREE.Vector3(seen.x, seen.y, seen.z);

describe('the camera behind the fox', () => {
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
    let [near, pictures] = [0, 0];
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
      if (seen.isFirstPerson || seen.distance < 1) near++;
      pictures++;
    }
    expect(player.y).toBeGreaterThan(1.9);
    // The line out behind leaves the circle about 1.05 along it when the fox is half way across the stair: 1.0 or less of
    // the 1.432 is clear, less the 0.1 kept from the wall.
    expect(near / pictures).toBeGreaterThan(0.9);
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
