// Where a heist has a scene past the guards, nothing that can fall stands on the way past them, where one waits, or where they walk.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { OpenCastle } from '../src/castle/createCastle';
import { keptClear } from '../src/clatter/keptClear';
import { createClatterPlay } from '../src/clatter/play';
import { latchedInPlay, type LatchedDoor, type LatchedInPlay } from '../src/heist/latched';
import type { HeistPlay } from '../src/heist/play/heistPlay';
import type { Plan } from '../src/heist/plan';
import { withScenes } from '../src/heist/watches';
import { OUT } from '../src/minigames/paw/measures';
import type { Table } from '../src/minigames/paw/place';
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
    const heist = { isOn: true, plan: castle.plan, graph: castle.graph, attempt: 0, clock: { state: 'waiting' }, asOpen: <T>(work: () => T) => work(), latched: [] as LatchedInPlay[] };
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

  it('stands nowhere that a door swings which is found shut', () => {
    const clatter = createClatterPlay({ append() {} } as unknown as HTMLElement);
    clatter.open({ dressed: castle.dressed, level: castle.level } as unknown as OpenCastle);
    const heist = { isOn: true, plan: castle.plan, graph: castle.graph, attempt: 0, clock: { state: 'waiting' }, asOpen: <T>(work: () => T) => work(), latched: [] as LatchedInPlay[] };
    const pass = () => clatter.advance(1 / 60, heist as unknown as HeistPlay, 'fox');
    for (const end = Date.now() + 4000; !clatter.clatter && Date.now() < end;) pass();
    // A door whose leaf would go over the first of them.
    const { at } = clatter.clatter!.things[0].placed;
    const all = clatter.clatter!.things.length;
    heist.latched = [latchedInPlay({ at: [at.x, -at.z - metres(0.8), at.y], out: [0, 1] } as unknown as LatchedDoor)];
    pass();
    expect(clatter.clatter!.things.length).toBeLessThan(all);
    expect(clatter.clatter!.things.some(({ placed }) => placed.at === at)).toBe(false);
  });

  it('stands in nobody who sleeps at a table for the fox to take his keys', () => {
    const clatter = createClatterPlay({ append() {} } as unknown as HTMLElement);
    clatter.open({ dressed: castle.dressed, level: castle.level } as unknown as OpenCastle);
    const heist = { isOn: true, plan: castle.plan, graph: castle.graph, attempt: 0, clock: { state: 'waiting' }, asOpen: <T>(work: () => T) => work(), latched: [] as LatchedInPlay[] };
    const pass = () => clatter.advance(1 / 60, heist as unknown as HeistPlay, 'fox');
    for (const end = Date.now() + 4000; !clatter.clatter && Date.now() < end;) pass();
    const all = clatter.clatter!.things.map(({ placed }) => placed);
    // His table is put where one of them stands, the wall behind it.
    const [{ at }] = all;
    const laid: Table = { round: 1, seed: 1, room: 'a', wall: { ...at, x: at.x - OUT.guard }, out: { x: 1, z: 0 } };
    const [first, ...rest] = castle.plan.beats;
    heist.plan = { ...castle.plan, beats: [{ ...first, game: { name: 'paw', round: 1, seed: 1, room: laid.room, laid } }, ...rest] };
    pass();
    const left = clatter.clatter!.things.map(({ placed }) => placed);
    expect(left).not.toContain(all[0]);
    // And only those by him are gone.
    expect(all.filter((one) => !left.includes(one)).every(({ at: { x, z } }) => Math.hypot(x - at.x, z - at.z) < OUT.feet + metres(1.5))).toBe(true);
    expect(left.length).toBeGreaterThan(0);
  });
});
