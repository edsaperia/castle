import { describe, expect, it } from 'vitest';
import { DEMO_RECIPE, type Castle } from '../src/castle/createCastle';
import { wayThrough } from '../src/castle/measures';
import { hungAt, mouseDoorAside, ownLeavesAt, takeDown, takenDown, type OwnLeaf } from '../src/castle/ownLeaves';
import { isRoom } from '../src/castle/storeys';
import { castleInHooks } from './helpers/castleInHooks';

type Doors = Parameters<typeof ownLeavesAt>[0];
const DOORWAY = { at: [0, 0, 0], out: [0, 1], half: 0.41, room: 'north', other: 'south' } as const;

describe('the castle’s own leaf at a doorway', () => {
  // A leaf 0.8 wide, north of a doorway in a wall along x: beside its west side, from 0.15 to 0.95 in, and facing east.
  // One that hangs on the left runs north so from its hinge, and one on the right would have its hinge at the far end.
  const leafed = (hand: 'left' | 'right', room = 'north', height = 0) => ({ models: [{ width: 0.8, door: { kind: 'door', hand, isRaised: false, way: { width: 0.82, springing: 0.8, top: 1.5 } } }], pieces: [{ model: 0, room, at: [-0.45, 0.55, height], facing: 0 }] }) as unknown as Doors;

  it('is found by its hinge, with how it is turned', () => {
    const [leaf, ...more] = ownLeavesAt(leafed('left'), DOORWAY);
    expect(more).toEqual([]);
    expect(leaf).toMatchObject({ piece: 0, room: 'north', hand: 'left' });
    expect(leaf.hinge[0]).toBeCloseTo(-0.45, 9);
    expect(leaf.hinge[1]).toBeCloseTo(0.15, 9);
    expect(leaf.turn).toBeCloseTo(Math.PI / 2, 9);
  });

  it('is none that hangs elsewhere, on another floor or in another room', () => {
    expect(ownLeavesAt(leafed('right'), DOORWAY)).toEqual([]);
    expect(ownLeavesAt(leafed('left', 'north', 2), DOORWAY)).toEqual([]);
    expect(ownLeavesAt(leafed('left', 'east'), DOORWAY)).toEqual([]);
  });

  it('is taken down in one castle only, and put back', () => {
    const [one, other] = [{}, {}];
    takeDown('heist', one, [3]);
    takeDown('night', one, [7]);
    expect([[...takenDown(one)], [...takenDown(other)]]).toEqual([[3, 7], []]);
    takeDown('heist', undefined);
    expect([...takenDown(one)]).toEqual([7]);
    takeDown('night', undefined);
    expect(takenDown(one).size).toBe(0);
  });
});

describe('a doorway that the castle’s own leaves shut', () => {
  // As above: barred from the north, 0.86 wide. Whoever is in the north sees the hinge of a left leaf on their left as they face north.
  const doorway = { at: [0, 0, 0], out: [0, 1], half: 0.43, high: 1.56, room: 'north' } as const;
  const leaf = (hand: 'left' | 'right', room = 'north'): OwnLeaf => ({ piece: 0, room, hand, isGrand: false, way: { width: 0.86, springing: 0.82, top: 1.56 }, hinge: [hand === 'left' ? -0.45 : 0.45, 0.15], turn: Math.PI / 2 });

  it('has one leaf across it, hinged where it hangs, near the face of the room that it opens into', () => {
    const [hung, ...more] = hungAt({ ...doorway, leaves: [leaf('left')] });
    expect(more).toEqual([]);
    // From its west side along x, its front to the south: unturned, at 0.8 of half a wall of 0.12.
    expect([hung.shut.x, hung.shut.y, hung.shut.turn].map((n) => Number(n.toFixed(6)))).toEqual([-0.425, 0.096, 0]);
    expect(hung.open).toEqual({ x: -0.45, y: 0.15, turn: Math.PI / 2 });
    // The hole is in its middle, which is the middle of the doorway.
    expect(Math.hypot(...mouseDoorAside({ ...doorway, leaves: [leaf('left')] })!)).toBeLessThan(0.01);
  });

  it('opens towards whoever waits where the leaf stands in the other room', () => {
    const [hung] = hungAt({ ...doorway, leaves: [leaf('left', 'south')] });
    expect([hung.shut.x, hung.shut.y].map((n) => Number(n.toFixed(6)))).toEqual([0.425, -0.096]);
  });

  it('has a pair where a pair stands, with the mouse door in the right one', () => {
    const leaves = [leaf('left'), leaf('right')];
    const hung = hungAt({ ...doorway, leaves });
    expect(hung.map(({ leaves: count, hasMouses, shut }) => [count, hasMouses, Number(shut.x.toFixed(3))])).toEqual([[2, false, -0.425], [2, true, 0.425]]);
    // Each is 0.4225 wide, so the middle of the right one is 0.21375 to the east.
    const aside = mouseDoorAside({ ...doorway, leaves })!;
    expect(aside[0]).toBeCloseTo(0.21375, 5);
    expect(aside[1]).toBeCloseTo(0, 9);
  });

  it('has a plain leaf where the castle has none', () => {
    const [hung] = hungAt(doorway);
    expect(hung.open.turn - hung.shut.turn).toBeCloseTo((95 * Math.PI) / 180, 9);
  });
});

describe('the leaves of a real castle', () => {
  let castle: Castle;
  castleInHooks(DEMO_RECIPE, 7, (made) => { castle = made; });

  it('belong to one doorway each, and never to three at one', () => {
    const { storeys, doors } = castle.dressed;
    const found: OwnLeaf[][] = storeys.plan.openings.filter(({ kind }) => kind === 'doorway').map(({ floor, between, edge: [[ax, ay], [bx, by]] }) => {
      const [room, other] = between.map((cell) => { const here = storeys.at(floor, cell); return isRoom(here) ? here.id : ''; });
      const long = Math.hypot(bx - ax, by - ay);
      return ownLeavesAt(doors, { at: [(ax + bx) / 2, (ay + by) / 2, (floor - 1) * 2], out: [-(by - ay) / long, (bx - ax) / long], half: wayThrough('doorway', long).width / 2, room, other });
    });
    const all = found.flat().map(({ piece }) => piece);
    expect(all.length).toBeGreaterThan(100);
    expect(new Set(all).size).toBe(all.length);
    expect(Math.max(...found.map((some) => some.length))).toBe(2);
  });
});
