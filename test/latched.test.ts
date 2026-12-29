import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, type OpenCastle } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { withShutWays, type ShutWay } from '../src/castle/shutWays';
import { settle } from '../src/castle/wish';
import { sightlinesOf } from '../src/castle/sight';
import { CASTLES } from '../src/campaign/castles';
import { NOTHING_DONE, type Deed, type Done } from '../src/deeds/deed';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { handleOf, heardAt, isShutYet, LATCHED, latchable, latchedFor, latchedInPlay, tickLatched, type LatchedAsked, type LatchedDone, type LatchedDoor, type LatchedInPlay, type Listener } from '../src/heist/latched';
import { everyLatchedLine, LATCHED_WORDS } from '../src/heist/latchedWords';
import { createLatched } from '../src/heist/play/latched';
import { heistNow, type HeistNow } from '../src/heist/play/now';
import { wholePlanSteps, type WholePlan } from '../src/heist/wholePlan';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';
import { placePlayer, tick } from '../src/player/movement';
import { planInHooks } from './helpers/castleInHooks';
import type { Planned } from '../src/castle/createCastle';

const NOWHERE = { at: [0, 0, 0], out: [0, 1], half: 0.4, high: 1, thick: 0.1, room: 'in', other: 'out', leaves: [], beat: 0 } as unknown as LatchedDoor;
const STEP = 1 / 60;
/** Drawn open by a hand that takes so many seconds over it, to so far. */
function drawn(one: LatchedInPlay, seconds: number, to = 1): string[] {
  const from = one.share;
  const noises: string[] = [];
  for (let t = STEP; t <= seconds + 1e-6; t += STEP) {
    const what = tickLatched(one, { to: from + (to - from) * (t / seconds) }, STEP);
    if (what) noises.push(what);
  }
  return noises;
}
const left = (one: LatchedInPlay, seconds: number, done?: LatchedDone) => { for (let t = 0; t < seconds; t += STEP) tickLatched(one, done, STEP); };

describe('a door that is only shut', () => {
  it('is silent if it is drawn open slowly, and creaks if it is done quickly', () => {
    expect(drawn(latchedInPlay(NOWHERE), 2)).toEqual([]);
    expect(drawn(latchedInPlay(NOWHERE), 0.4)).toEqual(['creaks']);
  });
  it('forgives a slip of the thumb', () => {
    const one = latchedInPlay(NOWHERE);
    expect([...drawn(one, 0.05, 0.1), ...drawn(one, 0.9, 0.5)]).toEqual([]);
  });
  it('stays ajar where it is let go, and is not drawn shut again', () => {
    const one = latchedInPlay(NOWHERE);
    drawn(one, 1, 0.4);
    left(one, 3);
    expect(one.share).toBeCloseTo(0.4);
    expect(isShutYet(one)).toBe(true);
    drawn(one, 1, 0.1);
    expect(one.share).toBeCloseTo(0.4);
  });
  it('swings on by itself, without a sound, once one can go through it', () => {
    const one = latchedInPlay(NOWHERE);
    drawn(one, 1.2, LATCHED.passes + 0.02);
    expect(isShutYet(one)).toBe(false);
    left(one, 1.5);
    expect(one.share).toBe(1);
  });
  it('is open at once at a shove, and bangs once', () => {
    const one = latchedInPlay(NOWHERE);
    expect(tickLatched(one, 'shoved', STEP)).toBe('bangs');
    expect(isShutYet(one)).toBe(false);
    expect(tickLatched(one, undefined, STEP)).toBeUndefined();
    left(one, 0.4);
    expect(one.share).toBe(1);
  });
  it('goes gently by a key that is held', () => {
    const one = latchedInPlay(NOWHERE);
    for (let t = 0; t < 1.5; t += STEP) expect(tickLatched(one, 'gently', STEP)).toBeUndefined();
    expect(isShutYet(one)).toBe(false);
  });
  it('is heard by who is near on that floor, and by a guard through a wall half as far', () => {
    const at = (z: number, is: Listener['is'], room: string, y = 0): Listener => ({ x: 0, y, z, room, is });
    expect(heardAt(NOWHERE, 6, [at(5, 'sleeper', 'elsewhere'), at(5, 'guard', 'in')])).toHaveLength(2);
    expect(heardAt(NOWHERE, 6, [at(5, 'guard', 'elsewhere'), at(7, 'sleeper', 'in'), at(1, 'sleeper', 'in', 2)])).toHaveLength(0);
  });
  it('is told of with nobody named', () => {
    for (const line of everyLatchedLine()) expect(line).not.toMatch(/\b(Mouse|Bat|Dog|Fox)\b/);
  });
});

/** How many steps the whole plan is made in, and one more (`wholePlanSteps`). */
const PLAN_STEPS = 9;
describe.each(CASTLES.map(({ id }) => id))('the doors that are only shut in %s', (id) => {
  let [planned, dressed, level, graph, whole] = [] as unknown as [Planned, DressedCastle, Level, NavGraph, WholePlan];
  let asked: LatchedAsked;
  let listeners: Listener[];
  const made: LatchedDoor[] = [];
  planInHooks(settle(CASTLES.find((one) => one.id === id)!.recipe, 5), 5, true, (own) => { planned = own; });
  beforeAll(() => { dressed = planned.dressed ?? dressCastle(planned.plan); });
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); });
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); });
  let steps: Generator<void, WholePlan | undefined> | undefined;
  for (let i = 0; i < PLAN_STEPS; i++) beforeAll(() => {
    if (whole) return;
    const next = (steps ??= wholePlanSteps(dressed, level, graph)).next();
    if (next.done) whole = next.value!;
  });
  beforeAll(() => {
    asked = { plan: whole.plan, graph, floorPlan: dressed.storeys.plan, doors: dressed.doors, level, names: whole.names };
    listeners = dressed.sleepers.asleep.map(({ room, at: [x, y, z] }): Listener => ({ x, y: z, z: -y, room, is: 'sleeper' }));
    whole.plan.beats.forEach((_, i) => {
      const next = latchedFor(asked, i, made, listeners);
      if (next) made.push(next);
    });
  });

  it('are two to five where the walks have them, one to a walk at the most, and not on every walk', () => {
    // Never on two walks running, unless somebody would hear: so many there can be.
    const has = whole.plan.beats.map((_, i) => latchable(asked, i).length > 0);
    const most = has.reduce(({ many, last }, is, i) => (is && i > last + 1 ? { many: many + 1, last: i } : { many, last }), { many: 0, last: -2 }).many;
    expect(made.length).toBeGreaterThanOrEqual(Math.min(LATCHED.least, most));
    expect(made.length).toBeGreaterThanOrEqual(1);
    expect(made.length).toBeLessThanOrEqual(LATCHED.most);
    expect(new Set(made.map(({ beat }) => beat)).size).toBe(made.length);
    expect(made.length).toBeLessThan(whole.plan.beats.length);
  });
  it('are the castle’s own, open away from whoever comes, and nobody has been through them before', () => {
    for (const { leaves, room, at: [x, y], beat } of made) {
      expect(leaves.length).toBeGreaterThan(0);
      for (const leaf of leaves) expect(leaf.room).toBe(room);
      const isBy = (k: number) => graph.kind[k] === 'way' && Math.hypot(graph.x[k] - x, graph.y[k] - y) < 0.01;
      expect(whole.plan.beats[beat].route.path.some(isBy)).toBe(true);
      const { at } = made.find((one) => one.beat === beat)!;
      expect(whole.plan.beats.slice(0, beat).some(({ route }) => route.path.some((k) => isBy(k) && Math.abs(graph.height[k] - at[2]) < 0.1))).toBe(false);
    }
  });
  it('are none of the links’, whose doors want somebody else', () => {
    for (const { at } of made) expect((whole.plan.doors ?? []).some((door) => Math.hypot(door.at[0] - at[0], door.at[1] - at[1], door.at[2] - at[2]) < 0.1)).toBe(false);
  });
  it('hide what is behind them, and nothing once they are ajar', () => {
    const sightlines = sightlinesOf(dressed);
    for (const door of made) {
      const eye = [door.at[0] - door.out[0] * 0.8, door.at[1] - door.out[1] * 0.8, door.at[2]] as const;
      const open = sightlines.from(...eye).rooms;
      expect(open.has(door.room)).toBe(true);
      expect(sightlines.shut([door])).toBe(true);
      expect(sightlines.from(...eye).rooms.size).toBeLessThanOrEqual(open.size);
      expect(sightlines.shut([door])).toBe(false);
      sightlines.shut([]);
      expect([...sightlines.from(...eye).rooms]).toEqual([...open]);
    }
  });

  describe('in play', () => {
    let heist: HeistNow;
    let latched: ReturnType<typeof createLatched>;
    let offered: Deed[];
    let does: Partial<Done>;
    let noises: number;
    const shut = new Set<ShutWay>();
    const before = (off: number, door = latched.all.at(-1)!.door) => placePlayer(door.at[0] - door.out[0] * off, door.at[2] + 0.01, -(door.at[1] - door.out[1] * off), Math.atan2(-door.out[0], door.out[1]));
    beforeAll(() => {
      heist = heistNow();
      const deeds = { offer: (deed: Deed) => { offered.push(deed); return { ...NOTHING_DONE, isShown: true, ...does }; } };
      Object.assign(heist, { deeds, plan: whole.plan, graph, names: whole.names, castle: { dressed, level: withShutWays(level, shut), shut } as unknown as OpenCastle, playing: 'fox', clock: { ...heist.clock, state: 'running', beat: latchedBeat() } });
      [offered, does, noises] = [[], {}, 0];
      latched = createLatched(heist, { noise: () => { noises++; }, show: () => {} });
      latched.again();
      latched.swing(placePlayer(999, 0, 999), STEP);
    });
    /** The first beat with a door that nobody need hear, for nobody sleeps in this one's castle. */
    const latchedBeat = () => whole.plan.beats.findIndex((_, i) => latchable(asked, i).length > 0 && latchedFor(asked, i, [], []) !== undefined);

    it('is found shut as its beat comes, and is met; its button is at the handle, once they are by it', () => {
      expect(latched.all).toHaveLength(1);
      expect(shut.size).toBe(1);
      let player = before(1.2);
      for (let i = 0; i < 180; i++) player = tick(heist.castle!.level, player, { right: 0, forward: 1, fast: false });
      const { door } = latched.all[0];
      expect((player.x - door.at[0]) * door.out[0] + (-player.z - door.at[1]) * door.out[1]).toBeLessThan(0);
      offered = [];
      latched.swing(before(0.6), STEP);
      expect(offered.map(({ word, at }) => [word, at])).toEqual([['Open', handleOf(latched.all[0], 0)]]);
      expect(latched.says(before(0.6))).toBe(LATCHED_WORDS.nobody);
    });
    it('holds back the guards of its room for whoever has it on their way, and for nobody who comes in by another', () => {
      const { room, other, beat } = latched.all[0].door;
      expect([latched.isBefore(room, other), latched.isBefore(room, room)]).toEqual([true, false]);
      // In Mousehold 760328 one left shut on our mouse's walk kept the guard from ever being met on Fox's.
      const { plan } = heist;
      const beats = plan!.beats.map((one, i) => (i === beat ? { ...one, route: { ...one.route, path: [] } } : one));
      Object.assign(heist, { plan: { ...plan, beats } });
      expect(latched.isBefore(room, other)).toBe(false);
      Object.assign(heist, { plan });
    });
    it('has its button under the thumb where the handle is not to be seen, for nobody is to be shut in', () => {
      does = { isShown: false };
      for (let t = 0; t < 1.2; t += STEP) latched.swing(before(0.4), STEP);
      expect(offered.at(-1)!.at).toBe('right thumb');
      expect(['left', 'right']).toContain((offered.at(-1)!.gesture as { to: string }).to);
      latched.swing(placePlayer(999, 0, 999), STEP);
      does = {};
      latched.swing(before(0.6), STEP);
    });
    it('is nobody’s to be stopped by in a scene, nor in what is looked for in the castle', () => {
      expect(latched.asOpen(() => shut.size)).toBe(0);
      expect(shut.size).toBe(1);
      heist.game = { beat: heist.clock.beat, isOver: false };
      latched.swing(placePlayer(999, 0, 999), STEP);
      expect(shut.size).toBe(0);
      expect(latched.all[0].share).toBe(0);
      heist.game = undefined;
      latched.swing(placePlayer(999, 0, 999), STEP);
      expect(shut.size).toBe(1);
    });
    it('is out of the way at once at a shove, which costs nothing with nobody to hear', () => {
      does = { isPressed: true, isLetGo: true, isTap: true };
      latched.swing(before(0.6), STEP);
      expect([shut.size, noises]).toEqual([0, 0]);
      expect(latched.heard().length).toBeGreaterThan(0);
      does = {};
      latched.swing(placePlayer(999, 0, 999), 0.5);
      expect(latched.all[0].share).toBe(1);
    });
  });
});
