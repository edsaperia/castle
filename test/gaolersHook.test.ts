// The keys of the jail on the gaoler's own hook (docs/heist/jail.md): where Fox comes alone, as at Mousehold,
// the steady paw is played for them at his table, and they open the cell.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { openDungeon } from '../src/castle/dungeon';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { gaolersHook, isSprungByFox, keysOnHook } from '../src/castle/gaolersHook';
import { settle } from '../src/castle/wish';
import type { NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { gamesIn, letOut } from '../src/heist/friend';
import type { Plan } from '../src/heist/plan';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { OUT } from '../src/minigames/paw/measures';
import { startPaw } from '../src/minigames/paw/paw';
import { placeAt } from '../src/minigames/paw/place';
import { showing } from '../src/minigames/paw/showing';
import { nearestOn, onWire } from '../src/minigames/paw/wire';
import { fits } from '../src/play/body';
import type { Level } from '../src/player/level';
import { pagePlan, standOn, waysIn, type WaysIn } from './helpers/pagePlan';

it('is only where Fox comes alone, in the first castle of the campaign', () => {
  expect(['mousehold', 'belfry-crag', 'houndsmoor', 'foxhall'].map((id) => { const { frees = null, pathsToTopRoom } = settle(castleNamed(id)!.recipe, 1); return isSprungByFox({ frees, pathsToTopRoom: pathsToTopRoom! }); })).toEqual([true, false, false, false]);
});

describe.each([1, 5])('the gaoler of Mousehold %i', (seed) => {
  let [dressed, level, graph, ways, plan] = [] as unknown as [DressedCastle, Level, NavGraph, WaysIn, Plan];
  beforeAll(() => { dressed = dressCastle(planFor(settle(castleNamed('mousehold')!.recipe, seed), seed, true).plan); }, 60_000);
  beforeAll(() => { ({ level, graph } = standOn(dressed)); }, 60_000);
  beforeAll(() => { ways = waysIn(dressed, level, graph); }, 60_000);
  beforeAll(() => { plan = pagePlan(dressed, level, graph, ways); }, 60_000);

  it('has the keys on his hook, with room for Fox behind him', () => {
    const { places } = dressed.dungeon!;
    const hook = gaolersHook(dressed.plan, places)!;
    const { x, y, z } = keysOnHook(hook);
    expect([places.keys.x, places.keys.y, places.keys.z]).toEqual([x, y, z]);
    // On him, and no higher than his belt is.
    expect(Math.hypot(x - places.gaoler.x, z - places.gaoler.z)).toBeLessThan(0.3);
    expect(y - places.gaoler.y).toBeLessThan(0.6);
    expect(fits(level, placeAt(hook, OUT.feet))).toBe(true);
  });

  it('is played for them once in the heist, and there', () => {
    expect(checkPlan(plan, dressed, graph, level)).toEqual([]);
    const beat = plan.beats.find(({ friend }) => friend)!;
    expect([beat.who, beat.friend!.by, beat.friend!.who]).toEqual(['fox', 'paw', 'mouse']);
    expect(plan.beats.flatMap(gamesIn).filter((name) => name === 'paw')).toHaveLength(1);
  });

  it('gives them to nobody who only walks up, and opens the cell with them at a press', () => {
    const dungeon = openDungeon(dressed.dungeon!.places)!;
    const { keys, cells } = dungeon;
    letOut(dungeon, { cell: 0 }, { ...keys, y: cells[0].door.y }, 1, () => true, true);
    expect(keys.isTaken).toBe(false);
    keys.take();
    for (let i = 0; i < 20; i++) letOut(dungeon, { cell: 0 }, cells[0].door, 0.1, () => true);
    expect(cells[0].door.share).toBe(1);
  });
});

it('shows how it is done, from the first dip to the next and no nearer the wire than may be, until Fox takes hold', () => {
  for (let seed = 1; seed < 20; seed++) {
    const run = startPaw(1, seed);
    const shown = [];
    for (let i = 0; i < 60 * 3; i++) {
      run.tick(1 / 60, NOTHING_ASKED);
      shown.push(showing(run)!);
    }
    const held = shown.filter(({ isHeld }) => isHeld);
    // Two seconds and a bit, with the stick to the right for the most of it, up and then down.
    expect(held.length / 60).toBeGreaterThan(1.5);
    expect(held.filter(({ right }) => right > 0.2).length).toBeGreaterThan(held.length / 2);
    expect([Math.max(...held.map(({ up }) => up)) > 0.3, Math.min(...held.map(({ up }) => up)) < -0.3]).toEqual([true, true]);
    const over = onWire(run.wire, run.wire.dips[1]);
    expect(Math.min(...shown.map(({ ring }) => Math.hypot(ring.x - over.x, ring.y - over.y)))).toBeLessThan(run.gap * 1.5);
    expect(nearestOn(run.wire, over, run.wire.dips[1], 0.1).off).toBeLessThan(0.01);
    // Nothing of it is the run's.
    expect([run.dip, run.clinks, run.far]).toEqual([0, 0, run.wire.dips[0]]);
    run.tick(1 / 60, { ...NOTHING_ASKED, isHeld: true });
    expect(showing(run)).toBeUndefined();
  }
});
