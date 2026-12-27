// Where a heist has a scene past the guards, nothing that can fall stands on the way past them, where one waits, or where they walk.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { OpenCastle } from '../src/castle/createCastle';
import { keptClear } from '../src/clatter/keptClear';
import { createClatterPlay } from '../src/clatter/play';
import type { HeistPlay } from '../src/heist/play';
import type { Plan } from '../src/heist/plan';
import { withScenes } from '../src/heist/watches';
import { metres } from '../src/scale';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

describe('things that can fall, and a scene past the guards', () => {
  let castle: HeistCastle;
  let plan: Plan;
  heistInHooks(104, (own) => { castle = own; });
  beforeAll(() => {
    vi.stubGlobal('document', { createElement: () => ({ setAttribute() {} }) });
    plan = withScenes(castle.plan, castle.dressed, castle.level, castle.names, castle.graph);
  }, 60_000);
  afterAll(() => vi.unstubAllGlobals());

  it('keeps clear of it, whenever the scene is found', () => {
    const kept = plan.beats.flatMap(({ game }) => game?.watch ?? []).flatMap(keptClear);
    expect(kept.length).toBeGreaterThan(0);
    const clatter = createClatterPlay({ append() {} } as unknown as HTMLElement);
    clatter.open({ dressed: castle.dressed, level: castle.level } as unknown as OpenCastle);
    const heist = { isOn: true, plan: castle.plan, graph: castle.graph, attempt: 0, clock: { state: 'waiting' } };
    const pass = () => clatter.advance(1 / 60, heist as unknown as HeistPlay, 'fox');
    for (const end = Date.now() + 4000; !clatter.clatter && Date.now() < end;) pass();
    const inTheWay = () => clatter.clatter!.things.filter(({ placed: { at } }) => kept.some(({ x, y, z }) => Math.abs(y - at.y) < 1 && Math.hypot(x - at.x, z - at.z) < metres(1.5)));
    const [all, before] = [clatter.clatter!.things.length, inTheWay().length];
    // Or nothing here would be tried.
    expect(before).toBeGreaterThan(0);
    heist.plan = plan;
    pass();
    expect(inTheWay()).toEqual([]);
    expect(clatter.clatter!.things.length).toBe(all - before);
  });
});
