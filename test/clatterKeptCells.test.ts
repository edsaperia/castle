import { describe, expect, it } from 'vitest';
import { FALLS } from '../src/clatter/kinds';
import { allPlaced, suitsOf } from '../src/clatter/place';
import { keptCellsOf } from '../src/clatter/play';
import type { Plan } from '../src/heist/plan';
import { placedIn, waysOf } from './helpers/clatterCastles';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

// Nothing that can fall stands on the cells of a place the heist asked for, nor on Dog's board (#94, #234): fresh players
// took candlesticks there for Dog's sacks.
describe('the things that can fall, kept off cells', () => {
  it('are kept off every cell of an asked place, and of Dog’s board', () => {
    const storeys = { plan: { rooms: [{ id: 'crossing-1', floor: 2, cells: ['main:0,0', 'gap:1,1'] }, { id: 'other', floor: 1, cells: ['main:2,2'] }] } };
    const plan = {
      places: [{ id: 'p1', is: 'crossing', room: 'crossing-1', floor: 2, by: [], offers: [] }],
      beats: [{ game: { work: { board: { cells: [{ id: 'main:4,4', x: 0, y: 0, z: 0 }] } } } }, {}],
    } as unknown as Plan;
    // Floor 2 stands 2 units up.
    expect(keptCellsOf(plan, storeys as never)).toEqual([{ cell: 'main:0,0', height: 2 }, { cell: 'gap:1,1', height: 2 }, { cell: 'main:4,4', height: 0 }]);
    expect(keptCellsOf({ beats: [] } as unknown as Plan, storeys as never)).toEqual([]);
  });

  let castle: HeistCastle;
  heistInHooks(3, (made) => { castle = made; });
  // The castle's own suits of armour stand where they always did, as its furniture does: only what is put down is kept off.
  it('puts nothing down on the cells it is kept off: those where it stood before', () => {
    const before = placedIn(castle);
    expect(before.length).toBeGreaterThan(0);
    const { storeys } = castle.dressed;
    const kept = before.map(({ at }) => ({ cell: storeys.cellAt(at.x, -at.z)!, height: at.y }));
    const after = allPlaced(castle.graph, storeys, castle.level, {
      ways: waysOf(castle), suits: suitsOf(castle.dressed), seed: castle.plan.seed, keepOffCells: kept,
      keepOff: [...castle.plan.beats.flatMap(({ item }) => (item ? [item.at] : []))], signs: (castle.plan.signs ?? []).map(({ at }) => at), starts: (castle.plan.starts ?? []).map(({ at }) => at),
    });
    const suits = suitsOf(castle.dressed);
    const isSuit = ({ kind, at }: (typeof after)[number]) => kind === 'armour' && suits.some(({ at: [x, y] }) => Math.hypot(at.x - x, -at.z - y) < 0.5);
    const putDown = after.filter((one) => !isSuit(one));
    expect(putDown.length).toBeGreaterThan(0);
    for (const { at, kind } of putDown) {
      const r = FALLS[kind].radius;
      for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) {
        const cell = storeys.cellAt(at.x + dx, -(at.z + dz));
        expect(kept.some((one) => one.cell === cell && Math.abs(one.height - at.y) < 1), `${kind} at ${cell}`).toBe(false);
      }
    }
  }, 60_000);
});
