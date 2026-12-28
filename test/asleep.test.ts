// Whoever is asleep in a castle by day (docs/ASLEEP.md): where, behind what, and how each of the ways of sleeping stirs and wakes.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { buildStone, planFor, type Stone } from '../src/castle/createCastle';
import { ASLEEP } from '../src/castle/sleepers';
import { curtainsInTheSun, SUN_LINE } from '../src/castle/sleepersInTheSun';
import { createSnuffed } from '../src/castle/snuffed';
import { settle } from '../src/castle/wish';
import { readModel } from '../src/crew/storybook/readModel';
import { createGaoler, GAOLER_TAKES, HOW_ASLEEP } from '../src/guards/gaoler';
import type { HeistStop } from '../src/heist/ask';
import { heistRecipe } from '../src/heist/writeAsk';
import { HOUSE_NAMES } from '../src/houses';
import { readRecipe } from '../src/recipe/recipe';
import { brushes, CURTAIN, SLEEPER, stirCurtains } from '../src/heist/lightSleeper';
import { metres } from '../src/scale';

const AT = { x: 1, y: 0, z: 2, yaw: 0.5 };
const wait = (one: ReturnType<typeof createGaoler>, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 30) one.tick(1 / 30); };

describe.each(['hanging', 'lying', 'inBed'] as const)('one who sleeps %s', (how) => {
  it('sways as they stir, wakes if it goes on, and is asleep again after', () => {
    const [own, clips] = [createGaoler({ at: AT, soundness: SLEEPER.soundness, how: HOW_ASLEEP[how] }), HOW_ASLEEP[how]];
    expect(own.body).toMatchObject({ x: 1, z: 2, yaw: 0.5, isUnarmed: true, isByCandle: false, act: { clip: clips.asleep } });
    own.hears(0.7);
    expect(own.state).toBe('stirring');
    const turned = [0.1, 0.1, 0.1, 0.1].map((seconds) => { wait(own, seconds); return Math.abs(own.body.yaw - AT.yaw); });
    expect(Math.max(...turned)).toBeGreaterThan(clips.sways / 3);
    expect(Math.max(...turned)).toBeLessThanOrEqual(clips.sways);
    wait(own, GAOLER_TAKES.stirs);
    expect([own.state, own.body.yaw]).toEqual(['asleep', AT.yaw]);
    own.hears(1);
    own.hears(1);
    expect([own.state, own.body.act]).toEqual(['awake', { clip: clips.wakes }]);
    wait(own, 9.1);
    expect([own.state, own.body.act]).toEqual(['asleep', { clip: clips.nods }]);
  });
  it('has movements for all of it, in every house that sleeps so', () => {
    const houses = how === 'hanging' ? ['dangle'] : how === 'inBed' ? ['scratch'] : HOUSE_NAMES.filter((name) => !['nod', 'fleece'].includes(name));
    for (const house of houses) {
      const file = readFileSync(`src/guards/storybook/${house}.glb`);
      const { clips } = readModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
      for (const key of ['asleep', 'stirs', 'wakes', 'nods'] as const) expect(clips[HOW_ASLEEP[how][key]], `${house} ${key}`).toBeDefined();
    }
  });
});

it('nothing burns where somebody sleeps, not even once all is lit again, but a banked fire', () => {
  const snuffed = createSnuffed([{ room: 'bed', light: [5, 5, 0.3] }], new Set(['bed']));
  for (const _ of [0, 1]) {
    expect([snuffed.shareOf('bed', 1, 1), snuffed.shareOf('hall', 1, 1)]).toEqual([0, 1]);
    expect(snuffed.shareOf('bed', 5, 5)).toBeGreaterThan(0);
    expect(snuffed.shareOf('bed', 5, 5)).toBeLessThan(0.5);
    snuffed.putRoom('hall');
    snuffed.clear();
  }
});

describe('a drawn curtain', () => {
  const curtain = () => ({ from: { x: 0, z: 0 }, to: { x: 1, z: 0 }, floor: 2, swings: 0 });
  const by = (z: number, vx: number, x = 0.5, y = 2) => ({ x, y, z, vx, vz: 0 });
  it('is brushed by whoever goes close by it, even creeping, but not by one who stands there, keeps off, or is on another floor', () => {
    expect(brushes(curtain(), by(CURTAIN.near * 0.9, 0.3))).toBe(true);
    expect(brushes(curtain(), by(CURTAIN.near * 0.9, 0))).toBe(false);
    expect(brushes(curtain(), by(CURTAIN.near * 1.1, 3))).toBe(false);
    expect(brushes(curtain(), by(0.1, 3, 1 + CURTAIN.near * 1.1))).toBe(false);
    expect(brushes(curtain(), by(0.1, 3, 0.5, 0))).toBe(false);
  });
  it('swings for a while after, lets the day in for as long, and is told of once each time', () => {
    const all = [curtain(), curtain()];
    expect(stirCurtains(all, by(5, 3), 0.1)).toEqual({ light: 0, isBrushed: false });
    expect(stirCurtains(all, by(0.1, 0.3), 0.1).isBrushed).toBe(true);
    expect(stirCurtains(all, by(0.1, 0.3), 0.1).isBrushed).toBe(false);
    let light = 0;
    for (let t = 0; t < 5; t += 0.1) light += stirCurtains(all, by(5, 0), 0.1).light;
    expect(light).toBeGreaterThan(CURTAIN.light * (CURTAIN.swings - 0.2));
    expect(light).toBeLessThan(CURTAIN.light * (CURTAIN.swings + 0.1));
    expect(all[0].swings).toBe(0);
  });
  it('has who sleeps there stir at one touch, and wake only if it goes on', () => {
    for (const [touches, state] of [[1, 'stirring'], [3, 'awake']] as const) {
      const [own, all] = [createGaoler({ at: AT, soundness: SLEEPER.soundness, how: HOW_ASLEEP.hanging }), [curtain()]];
      let last: string = own.state;
      for (let k = 0; k < touches; k++) for (let t = 0; t < CURTAIN.swings; t += 1 / 30) {
        const { light } = stirCurtains(all, by(t === 0 ? 0.1 : 5, 0.3), 1 / 30);
        if (light) own.hears(light);
        own.tick(1 / 30);
        last = own.state === 'asleep' ? last : own.state;
      }
      expect(last, `${touches} touches`).toBe(state);
    }
  });
});

it('a recipe asks for a house asleep by day or until spring, and for no other time', () => {
  for (const household of ['asleep until spring', 'asleep by day'] as const) expect(readRecipe({ household })).toMatchObject({ ok: true, recipe: { household } });
  expect(readRecipe({ household: 'asleep at noon' as 'asleep by day' })).toMatchObject({ ok: false });
});

describe.each([2, 5, 8])('Belfry Crag %i by day', (seed) => {
  const asked = CASTLES.find(({ id }) => id === 'belfry-crag')!.recipe;
  let day: Stone;
  beforeAll(() => { const recipe = { ...settle(asked, seed), household: 'asleep by day' as const }; day = buildStone(recipe, seed, planFor(recipe, seed, true)); }, 60_000);

  it('has as many asleep as it should, each in a bedchamber of their own, under its ceiling and clear of its walls and what is tall', () => {
    const { sleepers, furnishings, storeys } = day.dressed;
    expect(sleepers.asleep.length).toBeGreaterThanOrEqual(ASLEEP.least);
    expect(sleepers.asleep.length).toBeLessThanOrEqual(ASLEEP.most);
    expect(new Set(sleepers.asleep.map(({ room }) => room)).size).toBe(sleepers.asleep.length);
    // And one of them where a heist is sent for what lies there.
    const bedside = day.dressed.plan.critical!.stops.flatMap((one) => (one.given && 'purpose' in one.asked && one.asked.purpose === 'best bedchamber' ? [one] : []))[0];
    expect(sleepers.asleep.map(({ room }) => room)).toContain(bedside.room);
    expect(bedside.asked).toMatchObject({ round: 2, thing: expect.any(String) });
    for (const { room, at: [x, y] } of sleepers.asleep) {
      const own = furnishings.pieces.filter((piece) => piece.room === room);
      expect(own.some(({ model }) => ['Four-poster bed', 'Canopy bed', 'Single bed'].includes(furnishings.models[model].kind)), room).toBe(true);
      expect(storeys.plan.rooms.find(({ id }) => id === room)!.cells).toContain(storeys.cellAt(x, y));
      for (const { at, block } of own) if (block && block.height > metres(1)) expect(Math.hypot(at[0] - x, at[1] - y)).toBeGreaterThan(metres(0.62));
    }
  });
  it('has curtains drawn over every window of theirs, and of no other room', () => {
    const { sleepers, windows } = day.dressed;
    const rooms = new Set(sleepers.asleep.map(({ room }) => room));
    for (const window of windows) expect(window.isCurtained ?? false, `${window.room} ${window.cell} ${window.side}`).toBe(rooms.has(window.room));
    expect(sleepers.pieces).toHaveLength(windows.filter(({ isCurtained }) => isCurtained).length);
    for (const { model, block } of sleepers.pieces) expect([sleepers.models[model].kind, block]).toEqual(['Drawn curtains', null]);
  });
});

describe('without a heist, a castle asleep by day', () => {
  const asked = CASTLES.find(({ id }) => id === 'belfry-crag')!.recipe;
  let [awake, day] = [] as unknown as [Stone, Stone];
  const built = (household: 'asleep by day' | 'any') => { const recipe = { ...settle(asked, 5), household }; return buildStone(recipe, 5, planFor(recipe, 5, false)); };
  beforeAll(() => { awake = built('any'); }, 60_000);
  beforeAll(() => { day = built('asleep by day'); }, 60_000);
  it('is the same castle otherwise: its plan, its furniture and its windows', () => {
    expect(day.dressed.furnishings).toEqual(awake.dressed.furnishings);
    expect(day.dressed.storeys.plan.rooms).toEqual(awake.dressed.storeys.plan.rooms);
    expect(day.dressed.windows.map(({ isCurtained: _, ...one }) => one)).toEqual(awake.dressed.windows);
    expect(awake.dressed.sleepers).toEqual({ models: [], pieces: [], asleep: [] });
  });
  it('is dark where they sleep, and as light as ever everywhere else', () => {
    /** How much of the sky's light a room's stone has, at the mean of its corners. */
    const mean = ({ dressed }: Stone, room: string) => { const [sum, count] = dressed.rooms.get(room)!.reduce(([sum, count], { light }) => { for (let i = 3; i < light.length; i += 4) { sum += light[i]; count++; } return [sum, count]; }, [0, 0]); return sum / count; };
    const asleep = new Set(day.dressed.sleepers.asleep.map(({ room }) => room));
    for (const room of asleep) expect(mean(day, room), room).toBeLessThan(mean(awake, room) * 0.35);
    const others = [...day.dressed.rooms.keys()].filter((room) => !asleep.has(room));
    const [now, before] = [day, awake].map((one) => others.reduce((sum, room) => sum + mean(one, room), 0));
    expect(now).toBeGreaterThan(before * 0.97);
  });
  it('has two cloths before each drawn window for the sun, with a line between them and nothing beyond the window', () => {
    const drawn = day.dressed.windows.filter(({ isCurtained }) => isCurtained);
    const cloths = curtainsInTheSun(day.dressed);
    expect(cloths).toHaveLength(drawn.length * 2);
    drawn.forEach(({ width, foot, top }, k) => {
      const [a, b] = cloths.slice(k * 2, k * 2 + 2).map((one) => { one.computeBoundingBox(); return one.boundingBox!; });
      expect(a.distanceToPoint(b.clampPoint(a.getCenter(new THREE.Vector3()), new THREE.Vector3()))).toBeCloseTo(SUN_LINE, 1);
      expect([a.min.y, a.max.y]).toEqual([expect.closeTo(foot - 0.12, 5), expect.closeTo(top + 0.12, 5)]);
      expect(Math.hypot(a.max.x - a.min.x, a.max.z - a.min.z)).toBeGreaterThan(width / 2 - SUN_LINE);
    });
    expect(curtainsInTheSun(awake.dressed)).toEqual([]);
  });
});

it('the moonstone earrings are what lies by the bedside in Belfry Crag, in every heist that is sent there', () => {
  const { recipe } = CASTLES.find(({ id }) => id === 'belfry-crag')!;
  for (let seed = 1; seed <= 40; seed++) {
    const stops = heistRecipe(settle(recipe, seed), seed).criticalRoute!.stops as readonly HeistStop[];
    const bedside = stops.filter(({ purpose }) => purpose === 'best bedchamber');
    expect(bedside.map(({ thing, round }) => [thing, round]), `seed ${seed}`).toEqual([['Moonstone earrings', 2]]);
    // And nothing twice.
    const things = stops.flatMap(({ thing }) => thing ?? []);
    expect(new Set(things).size).toBe(things.length);
  }
});
