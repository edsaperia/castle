// In the dark a guard's cone is much smaller (Ed on #94, docs/GUARDS.md): how light a castle is, by its own lamps, what
// comes of putting them out, and what that is to the guards.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { lightsOf } from '../src/castle/features';
import { firesOf } from '../src/castle/createCastle';
import { createSnuffed } from '../src/castle/snuffed';
import { skyForHeist, skyOver } from '../src/castle/address';
import { howLitIn, setDaylight, setSky } from '../src/guards/howLit';
import { coneOf, lightBefore, type HowLit } from '../src/guards/senses';
import { evading, isDark } from '../src/minigames/evade/onPage';
import { startEvade } from '../src/minigames/evade/evade';
import { tuningOf } from '../src/minigames/evade/measures';
import { watchIn, type Watch } from '../src/minigames/evade/place';
import { isClearIn } from '../src/minigames/evade/sight';
import { createSky } from '../src/sky/sky';
import { createMeshLevel } from '../src/player/meshLevel';
import { IN_THE_DARK, saysNow } from '../src/minigames/evade/words';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

const STILL = { right: 0, up: 0, press: false, isHeld: false };
const TICK = 1 / 60;

describe('how light it is in a castle', () => {
  let castle!: HeistCastle;
  heistInHooks(104, (own) => { castle = own; });
  /** Rooms with one torch and no other light, and no window. */
  const byOneTorch = () => {
    const { lamps, windows } = castle.dressed;
    const all = lightsOf(castle.dressed);
    const lone = lamps.filter(({ kind, room }) => kind === 'Wall torch' && room !== null && all.filter((one) => one.room === room).length === 1 && !windows.some((one) => one.room === room));
    expect(lone.length).toBeGreaterThan(5);
    return lone;
  };
  const under = ([x, y, z]: readonly [number, number, number]) => ({ x, y: z - 1.2, z: -y });

  it('is light by a torch at night, and in full dark at once when that is put out', () => {
    for (const { room, light } of byOneTorch()) {
      const snuffed = createSnuffed();
      const howLit = howLitIn({ dressed: castle.dressed, snuffed });
      const before = howLit(under(light));
      snuffed.put(room!, light[0], light[1], 0.1);
      expect(before, room!).toBeGreaterThan(0.95);
      expect(howLit(under(light)), room!).toBe(0);
      snuffed.clear();
      expect(howLit(under(light))).toBe(before);
    }
  });

  it('is dark in a room put out, tables and all, but for the fire on its hearth', () => {
    const { dressed } = castle;
    const fires = firesOf(dressed);
    const candles = dressed.furnishings.candles;
    expect([candles.length, fires.length].every((count) => count > 0)).toBe(true);
    const snuffed = createSnuffed(fires);
    const rooms = new Set([...candles, ...fires].flatMap(({ room }) => (room ? [room] : [])));
    for (const room of rooms) snuffed.putRoom(room);
    for (const { room, light: [x, y] } of candles) expect(snuffed.has(room, x, y), room!).toBe(true);
    for (const { room, light: [x, y] } of fires) expect(snuffed.has(room, x, y), room!).toBe(false);
    const howLit = howLitIn({ dressed, snuffed });
    const hearths = new Set(fires.map(({ room }) => room));
    for (const { room, light } of candles) if (!hearths.has(room)) expect(howLit({ x: light[0], y: light[2] - 0.3, z: -light[1] }), room!).toBeLessThan(0.1);
  });

  it('grows less away from a torch, smoothly', () => {
    const { dressed } = castle;
    const howLit = howLitIn({ dressed });
    let looked = 0;
    for (const { room, light, facing } of byOneTorch()) {
      const [x, y, z] = light;
      let last = 1;
      for (let out = 0; out < 5; out += 0.1) {
        const at = under([x + Math.cos(facing) * out, y + Math.sin(facing) * out, z]);
        const here = dressed.storeys.under(at.x, at.y, at.z);
        if (typeof here !== 'object' || here.id !== room) break;
        const now = howLit(at);
        expect(now).toBeLessThanOrEqual(last + 1e-9);
        expect(last - now).toBeLessThan(0.2);
        last = now;
        looked++;
      }
    }
    expect(looked).toBeGreaterThan(50);
  });

  // The castle page and the timeline page both say it so, or they plan other scenes past the guards (watches.ts).
  it('is by night for a heist unless the address says when, and then as light as that sky', () => {
    const { dressed } = castle;
    // Out in the open, away from every lamp.
    const place = { x: 500, y: 0, z: 500 };
    const under = (asked: Parameters<typeof skyForHeist>[0]) => {
      const own = { ...dressed };
      setSky(own, createSky(skyOver(dressed.plan.seed, skyForHeist(asked))));
      return howLitIn({ dressed: own })(place);
    };
    expect(under({ season: 'summer', weather: 'clear' })).toBe(under({ season: 'summer', weather: 'clear', time: 'night' }));
    expect(under({ season: 'summer', weather: 'clear' })).toBeLessThan(under({ season: 'summer', weather: 'clear', time: 'noon' }));
    expect(under({ season: 'summer', weather: 'clear', time: 'noon' })).toBe(1);
  });

  it('is as light as day by day, but for a room with no window', () => {
    const { dressed } = castle;
    const [x, y] = dressed.storeys.cells.get(dressed.windows[0].cell)!.centre;
    const place = { x, y: (dressed.windows[0].floor - 1) * 2, z: -y };
    // A castle of its own, so that no other test finds it by day.
    const byDay = { ...dressed };
    setDaylight(byDay, 1);
    expect(howLitIn({ dressed: byDay })(place)).toBe(1);
    const lone = byOneTorch()[0];
    const snuffed = createSnuffed();
    snuffed.put(lone.room!, lone.light[0], lone.light[1], 0.1);
    expect(howLitIn({ dressed: byDay, snuffed })(under(lone.light))).toBeCloseTo(0.35, 9);
  });
});

describe('past the guards in the dark', () => {
  let castle!: HeistCastle;
  let watch!: Watch;
  heistInHooks(104, (own) => { castle = own; });
  beforeAll(() => { watch = watchIn(castle.dressed.storeys, castle.level, 1, 104)!; }, 60_000);
  const storeys = () => castle.dressed.storeys;
  it('is told by its room on the whole: not dark for one dark corner, but for that room put out, whatever burns next door', () => {
    expect(isDark(watch, () => 0, storeys())).toBe(true);
    const [first] = watch.places;
    expect(isDark(watch, (at) => (Math.hypot(at.x - first.x, at.z - first.z) < 1 ? 0 : 1), storeys())).toBe(false);
    const snuffed = createSnuffed();
    const howLit = howLitIn({ dressed: castle.dressed, snuffed });
    expect(isDark(watch, howLit, storeys())).toBe(false);
    snuffed.putRoom(watch.room);
    expect(isDark(watch, howLit, storeys())).toBe(true);
  });

  it('is what Fox says as it begins in a room put out, and once in a castle', () => {
    const open = (dressed: object) => {
      const snuffed = createSnuffed();
      snuffed.putRoom(watch.room);
      return { ...castle, dressed, snuffed, plan: castle.dressed.plan, onLand: {} } as unknown as Parameters<typeof evading>[0];
    };
    const [lit, dark] = [{ ...open({ ...castle.dressed }), snuffed: createSnuffed() }, open({ ...castle.dressed })];
    const told = (one: typeof lit) => {
      const playing = evading(one, watch);
      const said = playing.told;
      while (playing.run.isLooking) playing.tick(TICK, STILL);
      const { now } = playing.says;
      playing.dispose();
      return [said, now === IN_THE_DARK];
    };
    expect(told(lit)).toEqual([undefined, false]);
    expect(told(dark)).toEqual([IN_THE_DARK, true]);
    expect(told(dark)).toEqual([undefined, false]);
  });

  it('leaves the rule about his light as long to be read as in a lit room', () => {
    const readFor = (isLit: boolean) => {
      const snuffed = createSnuffed();
      if (!isLit) snuffed.putRoom(watch.room);
      const playing = evading({ ...castle, dressed: { ...castle.dressed }, snuffed, plan: castle.dressed.plan, onLand: {} } as unknown as Parameters<typeof evading>[0], watch);
      let seconds = 0;
      while (playing.run.time < 15) {
        playing.tick(TICK, STILL);
        if (playing.says.now?.startsWith('He sees as far as his light falls')) seconds += TICK;
      }
      playing.dispose();
      return seconds;
    };
    const lit = readFor(true);
    expect(lit).toBeGreaterThan(4);
    expect(readFor(false)).toBeGreaterThan(lit - 0.1);
  });

  it('a guard’s cone is what the light where he looks makes it, at every moment', () => {
    // Light on one side of him only.
    const [post] = watch.guards[0].posts;
    const howLit: HowLit = ({ x }) => Math.min(1, Math.max(0, x - post.x));
    const run = startEvade(watch, castle.level, undefined, howLit);
    const [tuning, isClear] = [tuningOf(1), isClearIn(castle.level)];
    const seen = new Set<number>();
    for (let t = 0; t < watch.period; t += TICK) {
      run.tick(TICK, STILL);
      const [body] = run.guards;
      const light = lightBefore({ x: body.x, y: body.y, z: body.z, yaw: body.yaw + (body.head ?? 0) }, howLit, isClear, tuning);
      // It is looked at 15 times a second.
      expect(Math.abs(run.cones[0].reach - coneOf(light, tuning).reach)).toBeLessThan(0.5);
      seen.add(Math.round(run.cones[0].reach * 4));
    }
    expect(seen.size).toBeGreaterThan(3);
  });
});

describe('whoever stands before a guard', () => {
  const level = createMeshLevel([new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2)]);
  const { sightRange } = tuningOf(1);
  /** He stands at the middle of an open floor, facing along -z, and turns his head to both sides. */
  const standsBefore = (howLit: HowLit, far: number, own = level, angle = 0, looksAway = false) => {
    const post = { x: 0, y: 0, z: 0, yaw: 0, stands: 60 };
    const start = { x: far * Math.sin(angle), y: 0, z: -far * Math.cos(angle) };
    const watch: Watch = {
      round: 1, seed: 1, room: '', guards: [{ posts: [post, { ...post, z: 5 }], pace: 0.4 }], period: 145, start, exit: { x: 15, y: 0, z: 15 }, out: { x: 1, z: 0 },
      hides: [start], begins: 0, glance: { ...start, yaw: 0 }, places: [start], way: [{ ...start, at: 0 }], straight: [start], takes: 0, walk: 0,
    };
    const run = startEvade(watch, own, undefined, howLit);
    // Half round at once, as soon as the opening look lets them.
    const began = run.player.yaw;
    while (looksAway && run.player.yaw === began && run.time < 14) run.tick(TICK, { ...STILL, turnLeft: Math.PI });
    while (run.time < 14 && run.timesCaught === 0) run.tick(TICK, STILL);
    return run;
  };

  it('is caught in the light, and not noticed at all in the dark from the same place', () => {
    expect(standsBefore(() => 1, sightRange * 0.6).timesCaught).toBe(1);
    const dark = standsBefore(() => 0, sightRange * 0.6);
    expect(dark.happenings).toEqual([]);
    expect(dark.cones[0].reach).toBeCloseTo(0.4 * sightRange, 9);
  });

  it('is told of a near thing behind a post that hides their middle, with his light on nose and tail, and is not noticed', () => {
    // To one side, so that his light goes over them and on as he turns his head.
    const angle = 0.6;
    const post = (half: number) => createMeshLevel([new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.CylinderGeometry(half, half, 2, 16).translate(Math.sin(angle), 1, -Math.cos(angle))]);
    const kinds = (half: number) => new Set(standsBefore(() => 1, sightRange * 0.6, post(half), angle).happenings.map(({ kind }) => kind));
    expect(kinds(0.06)).toEqual(new Set(['nearly']));
    // With their back to him they would not know what it was about.
    expect(standsBefore(() => 1, sightRange * 0.6, post(0.06), angle, true).happenings).toEqual([]);
    // Behind a broad one there is nothing to tell.
    expect(kinds(0.3)).toEqual(new Set());
  });

  it('is caught in the dark too, from close by', () => {
    expect(standsBefore(() => 0, sightRange * 0.2).timesCaught).toBe(1);
  });

  it('is not seen any more once the light goes out', () => {
    let light = 1;
    const run = startEvadeWith(() => light);
    expect(run.guards[0].awareness).toBeGreaterThan(0.1);
    light = 0;
    for (let k = 0; k < 120; k++) run.tick(TICK, STILL);
    expect([run.timesCaught, run.guards[0].awareness]).toEqual([0, 0]);
    // Told of once it has passed, and never as noticed.
    expect(run.happenings.map(({ kind }) => kind)).toEqual(['nearly']);
    expect(saysNow(run)).toBe('By a whisker.');
    function startEvadeWith(howLit: HowLit) {
      const own = standsBefore(() => 0, sightRange * 0.6);
      const again = startEvade(own.watch, level, undefined, howLit);
      while (again.guards[0].awareness <= 0.1) again.tick(TICK, STILL);
      return again;
    }
  });
});
