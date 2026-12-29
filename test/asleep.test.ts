// Whoever is asleep in a castle by day (docs/ASLEEP.md): where, behind what, and how each of the ways of sleeping stirs and wakes.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { buildStone, planFor, type Stone } from '../src/castle/createCastle';
import { ASLEEP, inTheDark } from '../src/castle/sleepers';
import { airSeenFrom, curtainsInTheSun, lineOfSun, SUN_LINE, sunBetween } from '../src/castle/sleepersInTheSun';
import { createSnuffed } from '../src/castle/snuffed';
import { settle } from '../src/castle/wish';
import { readModel } from '../src/crew/storybook/readModel';
import { createGaoler, GAOLER_TAKES, HOW_ASLEEP } from '../src/guards/gaoler';
import type { HeistStop } from '../src/heist/ask';
import { heistRecipe } from '../src/heist/writeAsk';
import { HOUSE_NAMES } from '../src/houses';
import { readRecipe } from '../src/recipe/recipe';
import { brushes, CURTAIN, isInSun, SLEEPER, stirCurtains, SUNBEAM } from '../src/heist/lightSleeper';
import { SMALL_BED } from '../src/furnitureFitting';
import { WALK_SPEED } from '../src/player/measures';
import { metres } from '../src/scale';
import { createSky } from '../src/sky/sky';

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
    expect(stirCurtains(all, by(5, 3), 0.1)).toEqual({ light: 0, isBrushed: false, isLit: false });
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

describe('the line of sun between two curtains', () => {
  // In at the window at 0, between heights of 3 and 4 over a floor at 2, along x, and down by a half for each unit.
  const sun = { x: 0, z: 0, dx: 1, dz: 0, falls: 0.5, low: 3, high: 4, reach: 5 };
  const at = (x: number, z = 0, y = 2) => ({ x, y, z, vx: 0.3, vz: 0 });
  const curtain = () => ({ from: { x: 0, z: -9 }, to: { x: 0, z: -8 }, floor: 2, swings: 0, sun });
  it('is over the head of whoever is by the window, in their way further in, and in the floor beyond that', () => {
    expect([0.1, 1, 2, 3.9, 4.1, -1].map((x) => isInSun(sun, 2, at(x)))).toEqual([false, true, true, true, false, false]);
    expect([0.9, 1.1, -1.1].map((share) => isInSun(sun, 2, at(2, share * SUNBEAM.near)))).toEqual([true, false, false]);
    expect(isInSun(sun, 2, at(2, 0, 0))).toBe(false);
    expect(isInSun({ ...sun, reach: 1.9 }, 2, at(2))).toBe(false);
  });
  it('is told of as one steps in, and again if they come back', () => {
    const all = [curtain()];
    expect(stirCurtains(all, at(2, 1), 0.1)).toEqual({ light: 0, isBrushed: false, isLit: false });
    expect(stirCurtains(all, at(2), 0.1).isLit).toBe(true);
    expect(stirCurtains(all, at(2), 0.1).isLit).toBe(false);
    stirCurtains(all, at(2, 1), 0.1);
    expect(stirCurtains(all, at(2), 0.1).isLit).toBe(true);
  });
  it('has nobody stir who is gone through once, even creeping; twice has them stir, and standing in it wakes them', () => {
    const creep = WALK_SPEED * 0.4;
    /** How they sleep at their lightest, by where the player is at each moment. */
    const after = (seconds: number, z: (t: number) => number) => {
      const [own, all, states] = [createGaoler({ at: AT, soundness: SLEEPER.soundness, how: HOW_ASLEEP.hanging }), [curtain()], new Set<string>()];
      for (let t = 0; t < seconds; t += 1 / 30) {
        const { light } = stirCurtains(all, at(2, z(t)), 1 / 30);
        if (light) own.hears(light);
        own.tick(1 / 30);
        states.add(own.state);
      }
      return [...states];
    };
    const across = 1 / creep;
    expect(after(across, (t) => t * creep - 0.5)).toEqual(['asleep']);
    expect(after(across * 2, (t) => Math.abs(t - across) * creep - 0.5)).toEqual(['asleep', 'stirring']);
    expect(after(8, () => 0)).toContain('awake');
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
    expect(inTheDark(sleepers.asleep).length).toBeGreaterThanOrEqual(ASLEEP.least);
    expect(inTheDark(sleepers.asleep).length).toBeLessThanOrEqual(ASLEEP.most);
    expect(new Set(inTheDark(sleepers.asleep).map(({ room }) => room)).size).toBe(inTheDark(sleepers.asleep).length);
    // And one of them where a heist is sent for what lies there.
    const bedside = day.dressed.plan.critical!.stops.flatMap((one) => (one.given && 'purpose' in one.asked && one.asked.purpose === 'best bedchamber' ? [one] : []))[0];
    expect(inTheDark(sleepers.asleep).map(({ room }) => room)).toContain(bedside.room);
    expect(bedside.asked).toMatchObject({ round: 2, thing: expect.any(String) });
    for (const { room, at: [x, y] } of inTheDark(sleepers.asleep)) {
      const own = furnishings.pieces.filter((piece) => piece.room === room);
      expect(own.some(({ model }) => ['Four-poster bed', 'Canopy bed', 'Single bed'].includes(furnishings.models[model].kind)), room).toBe(true);
      expect(storeys.plan.rooms.find(({ id }) => id === room)!.cells).toContain(storeys.cellAt(x, y));
      for (const { at, block } of own) if (block && block.height > metres(1)) expect(Math.hypot(at[0] - x, at[1] - y)).toBeGreaterThan(metres(0.62));
    }
  });
  it('has curtains drawn over every window of theirs, and of no other room', () => {
    const { sleepers, windows } = day.dressed;
    const rooms = new Set(inTheDark(sleepers.asleep).map(({ room }) => room));
    for (const window of windows) expect(window.isCurtained ?? false, `${window.room} ${window.cell} ${window.side}`).toBe(rooms.has(window.room));
    expect(sleepers.pieces).toHaveLength(windows.filter(({ isCurtained }) => isCurtained).length);
    for (const { model, block } of sleepers.pieces) expect([sleepers.models[model].kind, block]).toEqual(['Drawn curtains', null]);
  });
});

describe.each([1, 8])('Owlscar %i by day', (seed) => {
  const asked = CASTLES.find(({ id }) => id === 'owlscar')!;
  let day: Stone;
  beforeAll(() => { const recipe = settle(asked.recipe, seed); day = buildStone(recipe, seed, planFor(recipe, seed, true)); }, 60_000);

  it('has its owls sitting up in their own beds, on the covers, between the bed’s sides and facing its foot', () => {
    const { sleepers: { asleep }, furnishings: { models, pieces } } = day.dressed;
    expect(asleep.length).toBeGreaterThanOrEqual(ASLEEP.least);
    for (const { room, at: [x, y, z], facing, how } of asleep) {
      expect(how).toBe('lying');
      const bed = pieces.find((one) => one.room === room && /^(Four-poster|Canopy|Single) bed$/.test(models[one.model].kind))!;
      const out = [x - bed.at[0], y - bed.at[1]];
      const [along, aside] = [out[0] * Math.cos(bed.facing) + out[1] * Math.sin(bed.facing), out[1] * Math.cos(bed.facing) - out[0] * Math.sin(bed.facing)];
      expect(along).toBeGreaterThan(metres(0.6));
      expect(along).toBeLessThan(metres(1.1));
      expect(Math.abs(aside)).toBeLessThan(1e-6);
      expect(facing).toBe(bed.facing);
      const floor = (day.dressed.storeys.plan.rooms.find(({ id }) => id === room)!.floor - 1) * 2;
      expect(z - floor).toBeGreaterThan(metres(0.45));
      expect(z - floor).toBeLessThan(metres(0.7));
    }
  });
  it('sends somebody to one of them in the last round, for the hourglass by the bed', () => {
    const { plan, sleepers, windows } = day.dressed;
    const bedside = plan.critical!.stops.flatMap((one) => (one.given && 'purpose' in one.asked && one.asked.purpose === 'best bedchamber' ? [one] : []))[0];
    expect(bedside.asked).toMatchObject({ round: 3, thing: 'Diamond hourglass' });
    expect(sleepers.asleep.map(({ room }) => room)).toContain(bedside.room);
    for (const { room, isCurtained = false } of windows) expect(isCurtained).toBe(sleepers.asleep.some((one) => one.room === room));
  });
  it('has the day in by its curtains, but no line of sun, for it is snowing', () => {
    const { direct } = createSky({ hour: 14.3, season: 'winter', weather: 'snow' });
    expect(direct.source).toBe('sun');
    for (const turn of [0, 1, 2, 3]) {
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const { x, y, z } = direct.direction;
      for (const window of day.dressed.windows) if (window.isCurtained) expect(sunBetween(window, day.dressed.storeys, { ...direct, direction: { x: x * cos - y * sin, y: x * sin + y * cos, z } })).toBeUndefined();
    }
  });
});

describe('Mousehold by night', () => {
  const { recipe: asked, sky } = CASTLES.find(({ id }) => id === 'mousehold')!;
  const made = new Map<number, Stone>();
  const SEEDS = [1, 2, 3, 5, 8];
  for (const seed of SEEDS) beforeAll(() => { const recipe = settle(asked, seed); made.set(seed, buildStone(recipe, seed, planFor(recipe, seed, true))); }, 60_000);
  const isBed = (kind: string) => /^(Four-poster|Canopy|Single|Truckle|Straw) bed$/.test(kind);

  it('is asleep, all of it, with somebody in two or three beds', () => {
    expect([asked.household, sky.time]).toEqual(['asleep by night', 'night']);
    for (const seed of SEEDS) {
      const { asleep } = made.get(seed)!.dressed.sleepers;
      expect(asleep.length, `seed ${seed}`).toBeGreaterThanOrEqual(ASLEEP.least);
      expect(asleep.length).toBeLessThanOrEqual(ASLEEP.most);
      expect(asleep.every(({ how }) => how === 'onBack')).toBe(true);
    }
  });
  it('has no bed but very small ones, and he who lies in one is longer than it is', () => {
    for (const seed of SEEDS) {
      const { furnishings: { models, pieces }, sleepers: { asleep } } = made.get(seed)!.dressed;
      const beds = pieces.filter(({ model }) => isBed(models[model].kind));
      expect(beds.length).toBeGreaterThan(0);
      for (const { model, block } of beds) {
        const { isSmall, furniture } = models[model];
        expect([isSmall, furniture!.depth < metres(2.21 * SMALL_BED)]).toEqual([true, true]);
        if (block) expect(block.to).toBeLessThanOrEqual(furniture!.depth + 1e-6);
      }
      for (const { room, at: [x, y], facing } of asleep) {
        const bed = beds.filter((one) => one.room === room).map((one) => ({ one, far: Math.hypot(one.at[0] - x, one.at[1] - y) })).sort((a, b) => a.far - b.far)[0];
        // On its middle line, his head to its head: his hips are near its foot, and his feet beyond it.
        expect(Math.cos(facing - bed.one.facing)).toBeCloseTo(-1, 6);
        expect(bed.far).toBeGreaterThan(models[bed.one.model].furniture!.depth * 0.75);
        expect(bed.far).toBeLessThan(models[bed.one.model].furniture!.depth * 1.1);
      }
    }
  });
  it('has a light by each of them that burns, and nothing else does there', () => {
    const { sleepers: { asleep, models, pieces } } = made.get(5)!.dressed;
    const lights = pieces.filter(({ model }) => models[model].kind === 'Night light');
    expect(lights.map(({ room }) => room)).toEqual(asleep.map(({ room }) => room));
    const [{ room, nightLight }] = asleep;
    const snuffed = createSnuffed([{ room, light: nightLight!, isNightLight: true }], new Set([room]));
    expect([snuffed.shareOf(room, nightLight![0], nightLight![1]), snuffed.shareOf(room, nightLight![0] + 2, nightLight![1])]).toEqual([1, 0]);
    // It burns on as a fire does, though the room is put out.
    snuffed.putRoom(room);
    expect(snuffed.shareOf(room, nightLight![0], nightLight![1])).toBe(1);
  });
  it('has nobody wake, whatever is done', () => {
    const own = createGaoler({ at: AT, soundness: 1, how: HOW_ASLEEP.onBack });
    for (let k = 0; k < 40; k++) { own.hears(1); own.tick(0.1); expect(own.state).not.toBe('awake'); }
    expect(own.canWake).toBe(false);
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
    const asleep = new Set(inTheDark(day.dressed.sleepers.asleep).map(({ room }) => room));
    for (const room of asleep) expect(mean(day, room), room).toBeLessThan(mean(awake, room) * 0.35);
    const others = [...day.dressed.rooms.keys()].filter((room) => !asleep.has(room));
    const [now, before] = [day, awake].map((one) => others.reduce((sum, room) => sum + mean(one, room), 0));
    expect(now).toBeGreaterThan(before * 0.97);
  });
  it('has two cloths before each drawn window for the sun, and the line between them is where the sun comes in to the middle of the room’s curtains', () => {
    const { direct } = createSky({ hour: 14.3, season: 'autumn', weather: 'hazy' });
    const drawn = day.dressed.windows.filter(({ isCurtained }) => isCurtained);
    // On four sides of the castle, so that some have the sun.
    for (const turn of [0, 1, 2, 3]) {
      const { x, y, z } = direct.direction;
      const direction = [{ x, y, z }, { x: -y, y: x, z }, { x: -x, y: -y, z }, { x: y, y: -x, z }][turn];
      const cloths = curtainsInTheSun(day.dressed, direction).map((one) => new THREE.Mesh(one, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
      expect(cloths).toHaveLength(drawn.length * 2);
      drawn.forEach((window, k) => {
        const line = sunBetween(window, day.dressed.storeys, { ...direct, direction });
        if (!line) return;
        const isLit = (aside: number) => {
          const from = new THREE.Vector3(line.x - line.dz * aside, (line.low + line.high) / 2, line.z + line.dx * aside);
          return new THREE.Raycaster(from, new THREE.Vector3(direction.x, direction.z, -direction.y)).intersectObjects(cloths.slice(k * 2, k * 2 + 2)).length === 0;
        };
        expect([0, 0.4, -0.4, 1.2, -1.2].map((share) => isLit(share * SUN_LINE)), `${window.cell} ${window.side}`).toEqual([true, true, true, false, false]);
      });
    }
    expect([0, 1, 2, 3].map((k) => (Math.PI / 2) * k).filter((turn) => {
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const { x, y, z } = direct.direction;
      return drawn.some((window) => sunBetween(window, day.dressed.storeys, { ...direct, direction: { x: x * cos - y * sin, y: x * sin + y * cos, z } }));
    }).length).toBeGreaterThan(1);
    expect(curtainsInTheSun(awake.dressed, direct.direction)).toEqual([]);
  });
});

it('the sun is between the curtains only on its own side of the castle, by day, and falls into the room to its floor', () => {
  const asked = CASTLES.find(({ id }) => id === 'belfry-crag')!;
  const recipe = settle(asked.recipe, 5);
  const { dressed } = buildStone(recipe, 5, planFor(recipe, 5, false));
  const lines = (hour: number) => dressed.windows.filter(({ isCurtained }) => isCurtained).map((one) => ({ one, line: sunBetween(one, dressed.storeys, createSky({ hour, season: 'autumn', weather: 'hazy' }).direct) }));
  const lit = lines(15).filter(({ line }) => line);
  expect(lit.length).toBeGreaterThan(0);
  expect(lit.length).toBeLessThan(lines(15).length);
  for (const { one, line } of lit) {
    const [cx, cy] = dressed.storeys.cells.get(one.cell)!.centre;
    expect((cx - line!.x) * line!.dx + (-cy - line!.z) * line!.dz).toBeGreaterThan(0);
    expect(line!.falls).toBeGreaterThan(0.1);
    // As far as it goes it is in their room; and it is drawn where it counts, and nowhere else.
    const [room, floor] = [dressed.storeys.plan.rooms.find(({ id }) => id === one.room)!, (one.floor - 1) * 2];
    expect(room.cells).toContain(dressed.storeys.cellAt(line!.x + line!.dx * (line!.reach - 0.05), -(line!.z + line!.dz * (line!.reach - 0.05))));
    const { air, stripe } = lineOfSun(line!, floor);
    for (const one of [air, stripe]) one.computeBoundingBox();
    expect(Math.min(air.boundingBox!.min.y, stripe.boundingBox!.min.y)).toBeGreaterThanOrEqual(floor - 1e-4);
    expect(air.boundingBox!.max.y).toBeCloseTo(line!.high, 5);
    // The lit air is not to cut a picture in two that is taken from close by it.
    const beside = (aside: number) => airSeenFrom(line!, { x: line!.x + line!.dx - line!.dz * aside, z: line!.z + line!.dz + line!.dx * aside });
    expect([beside(0), beside(-3), beside(3)]).toEqual([expect.closeTo(0, 6), 1, 1]);
    expect(beside(0.2)).toBeLessThan(0.3);
    const places = air.getAttribute('position');
    const furthest = Math.max(...Array.from({ length: places.count }, (_, k) => (places.getX(k) - line!.x) * line!.dx + (places.getZ(k) - line!.z) * line!.dz));
    expect(furthest).toBeGreaterThan(line!.reach * 0.98);
    expect(furthest).toBeLessThanOrEqual(line!.reach + 1e-4);
    expect([line!.low, line!.high < one.top]).toEqual([one.foot, true]);
  }
  expect(lines(0).every(({ line }) => !line)).toBe(true);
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
