import { describe, expect, it } from 'vitest';
import { DEMO_RECIPE, type Castle } from '../src/castle/createCastle';
import { wayThrough } from '../src/castle/measures';
import { ownLeavesAt, takeDown, takenDown, type OwnLeaf } from '../src/castle/ownLeaves';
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
    takeDown(one, [3]);
    expect([[...takenDown(one)], [...takenDown(other)]]).toEqual([[3], []]);
    takeDown(undefined);
    expect(takenDown(one).size).toBe(0);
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
