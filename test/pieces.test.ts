// The movement and the pieces that stand in rooms (#220): up onto something low with a hop, but never onto stone, never
// crouched and never from a stack; and out of the corner behind a door that stands open. Levels drawn by hand, in grid
// units (2 m each): the step is 0.2 and the highest hop 0.275.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { HopBox, OpenLeaf, Pieces } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, tick, type Player, type Wish } from '../src/player/movement';
import { piecesOf, withPieces } from '../src/castle/pieceLevel';
import { propsOf } from '../src/castle/features';
import { HOP_HEIGHT } from '../src/player/measures';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const floor = box(-10, -0.1, -10, 10, 0, 10);
const byHand = (hops: HopBox[], leaves: OpenLeaf[] = []): Pieces => ({ hopsNear: () => hops, leavesNear: () => leaves });
/** A block 0.6 wide and 2 deep whose near face is 0.3 ahead (along -z) of a player at the middle, and its hop box. */
const block = (height: number, base = 0) => ({
  solid: box(-0.3, base, -2.3, 0.3, base + height, -0.3),
  hop: { at: [0, -1.3], along: [1, 0], half: [0.3, 1], base, top: base + height } as HopBox,
});
const walk: Wish = { right: 0, forward: 1, fast: false };

/** Walks for so many seconds, and says whether it was ever off the ground. */
function walkFor(level: ReturnType<typeof createMeshLevel>, seconds: number, wish = walk, start: Player = { ...placePlayer(0, 0, 0, 0), standing: true }) {
  let [player, wasUp] = [start, false];
  for (let i = 0; i < seconds * 60; i++) {
    player = tick(level, player, wish);
    if (!player.standing) wasUp = true;
  }
  return { player, wasUp };
}

describe('a hop up onto something low that stands in a room', () => {
  it('goes up onto a piece 0.5 m high by a hop, off the ground on the way', () => {
    const { solid, hop } = block(0.25);
    const { player, wasUp } = walkFor(withPieces(createMeshLevel([floor, solid]), byHand([hop])), 1.5);
    expect(player.y).toBeCloseTo(0.25, 3);
    expect(player.standing).toBe(true);
    expect(wasUp).toBe(true);
  });

  it('never onto stone of the same height, nor crouched, nor onto a piece 0.6 m high', () => {
    const { solid, hop } = block(0.25);
    expect(walkFor(createMeshLevel([floor, solid]), 1.5).player.y).toBeCloseTo(0, 3);
    expect(walkFor(withPieces(createMeshLevel([floor, solid]), byHand([hop])), 3, { ...walk, crouch: true }).player.y).toBeCloseTo(0, 3);
    const high = block(0.3);
    expect(walkFor(withPieces(createMeshLevel([floor, high.solid]), byHand([high.hop])), 1.5).player.y).toBeCloseTo(0, 3);
  });

  it('never up a stack: onto a crate 0.4 m high by a step, and no further onto a table 0.95 m high beyond it', () => {
    const crate = { solid: box(-0.3, 0, -0.7, 0.3, 0.2, -0.3), hop: { at: [0, -0.5], along: [1, 0], half: [0.3, 0.2], base: 0, top: 0.2 } as HopBox };
    const table = { solid: box(-0.3, 0, -1.1, 0.3, 0.475, -0.7), hop: { at: [0, -0.9], along: [1, 0], half: [0.3, 0.2], base: 0, top: 0.475 } as HopBox };
    const { player } = walkFor(withPieces(createMeshLevel([floor, crate.solid, table.solid]), byHand([crate.hop, table.hop])), 3);
    expect(player.y).toBeCloseTo(0.2, 3);
    expect(player.z).toBeGreaterThan(-0.7);
  });
});

describe('out of the corner behind a door that stands open', () => {
  // A wall 0.2 thick along x, its room at +z, with a doorway 0.5 wide from x = 0 to 0.5. The leaf is hinged by the
  // doorway's left side and stands into the room swung 30° past straight in, away from the doorway: it runs from
  // (-0.02, 0.02) along (-0.5, 0.866) for 0.55, and the wall is on its side towards (-0.866, -0.5).
  const run = [-0.5, Math.sqrt(3) / 2] as const;
  const wall = [-Math.sqrt(3) / 2, -0.5] as const;
  const hinge = [-0.02, 0.02] as const;
  const leaf: OpenLeaf = { hinge, run, length: 0.55, wall, shuts: [1, 0], base: 0 };
  const leafSolid = new THREE.BoxGeometry(0.04, 1.5, 0.55).translate(0, 0.75, 0.275).rotateY(Math.atan2(run[0], run[1])).translate(hinge[0] - wall[0] * 0.02, 0, hinge[1] - wall[1] * 0.02);
  const stone = [floor, box(-3, 0, -0.2, 0, 2, 0), box(0.5, 0, -0.2, 3, 2, 0), leafSolid];
  // In the corner: 0.3 along the leaf from its hinge and 0.17 behind it, walking at the wall.
  const start = { ...placePlayer(hinge[0] + run[0] * 0.3 + wall[0] * 0.17, 0, hinge[1] + run[1] * 0.3 + wall[1] * 0.17, 0), standing: true };

  it('is held there for good without the leaf known, and comes out round its end and through the doorway with it', () => {
    expect(walkFor(createMeshLevel(stone), 4, walk, start).player.z).toBeGreaterThan(0.1);
    const { player } = walkFor(withPieces(createMeshLevel(stone), byHand([], [leaf])), 4, walk, start);
    expect(player.z).toBeLessThan(-0.2);
    expect(player.x).toBeGreaterThan(0);
    expect(player.x).toBeLessThan(0.5);
    // Crouched, it goes where it is sent: whoever creeps behind a door to hide stays there.
    expect(walkFor(withPieces(createMeshLevel(stone), byHand([], [leaf])), 4, { ...walk, crouch: true }, start).player.z).toBeGreaterThan(0.1);
  });

  // In Mousehold 39 a walk to the doorway across the room went by the end of a leaf, 40 cm clear of it, and stood there for good.
  it('lets go by whoever passes its end clear of it, at any slant, as if it were not there', () => {
    const [bare, known] = [createMeshLevel(stone), withPieces(createMeshLevel(stone), byHand([], [leaf]))];
    const end = [hinge[0] + run[0] * leaf.length, hinge[1] + run[1] * leaf.length] as const;
    for (const clear of [0.16, 0.2, 0.24]) for (const slant of [-15, 0, 15, 30]) {
      // Over the leaf's own line, so far beyond its end, from the doorway's side to the other: along the back wall and away from it.
      const turn = (slant * Math.PI) / 180;
      const way = [wall[0] * Math.cos(turn) + run[0] * Math.sin(turn), wall[1] * Math.cos(turn) + run[1] * Math.sin(turn)] as const;
      const over = [end[0] + run[0] * clear, end[1] + run[1] * clear] as const;
      const from = { ...placePlayer(over[0] - way[0] * 0.5, 0, over[1] - way[1] * 0.5, Math.atan2(-way[0], -way[1])), standing: true };
      const [a, b] = [bare, known].map((level) => walkFor(level, 1.2, walk, from).player);
      expect(Math.hypot(a.x - b.x, a.z - b.z), `${clear} clear, ${slant} degrees`).toBeLessThan(0.05);
    }
  });
});

describe('the pieces of a castle, as the movement knows them', () => {
  let castle: HeistCastle;
  heistInHooks(104, (made) => { castle = made; });

  it('has leaves that stand open and low pieces to hop onto, and nothing to hop onto where a thing that can fall stands', () => {
    const pieces = piecesOf(castle.dressed);
    const loose = propsOf(castle.dressed).flatMap(({ props }) => props.pieces.filter(({ isLoose }) => isLoose));
    expect(loose.length).toBeGreaterThan(0);
    const hops = new Set<HopBox>();
    const leaves = new Set<OpenLeaf>();
    for (const { at: [x, y] } of [...loose, ...propsOf(castle.dressed).flatMap(({ props }) => props.pieces)]) {
      for (const one of pieces.hopsNear(x, -y)) hops.add(one);
      for (const one of pieces.leavesNear(x, -y)) leaves.add(one);
    }
    expect(hops.size).toBeGreaterThan(10);
    expect(leaves.size).toBeGreaterThan(10);
    for (const one of hops) expect(one.top - one.base).toBeLessThanOrEqual(HOP_HEIGHT + 1e-9);
    for (const { at: [x, y, z] } of loose) {
      for (const { at, along, half, base } of pieces.hopsNear(x, -y)) {
        if (Math.abs(base - z) > 0.05) continue;
        const [rx, rz] = [x - at[0], -y - at[1]];
        const [u, v] = [rx * along[0] + rz * along[1], -rx * along[1] + rz * along[0]];
        expect(Math.abs(u) <= half[0] && Math.abs(v) <= half[1]).toBe(false);
      }
    }
  });
});
