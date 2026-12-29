// Bearbridge, asleep until spring (docs/ASLEEP.md, *Until spring*): its bears on their own beds behind drawn curtains, the
// castle put up for the winter, and all of them up as the plan is blown.
import { beforeAll, describe, expect, it } from 'vitest';
import { AT_HOME } from '../src/campaign/atHome';
import { castleNamed } from '../src/campaign/castles';
import { buildStone, planFor, type Stone } from '../src/castle/createCastle';
import { ASLEEP, faceOf } from '../src/castle/sleepers';
import { tracesOf, waysOf, waysWithout } from '../src/castle/winterSeen';
import { settle } from '../src/castle/wish';
import { createGaoler, HOW_ASLEEP } from '../src/guards/gaoler';
import { asleepIn, setAsleep, stirAll, wakeAll } from '../src/guards/live';
import { BEAR_SAYS, createLightSleeper, SLEEPER } from '../src/heist/lightSleeper';
import { nameRooms } from '../src/heist/places';
import { shotOfSleeper } from '../src/heist/scenes/lootShots';
import type { Level } from '../src/player/level';
import { POTS_IN_ROW, rowOfPots } from '../src/potsFitting';
import type { Player } from '../src/player/movement';
import { metres } from '../src/scale';
import { firstInHooks } from './helpers/firstCastle';

const { recipe: asked, sky } = castleNamed('bearbridge')!;
const BEDS = ['Four-poster bed', 'Canopy bed', 'Single bed'];
const AT = { x: 1, y: 2, z: 3, yaw: 0.5 };
const inBed = () => createGaoler({ at: AT, soundness: SLEEPER.soundness, how: HOW_ASLEEP.inBed });

it('Bearbridge is in winter, and asleep until spring', () => {
  expect([sky.season, asked.household]).toEqual(['winter', 'asleep until spring']);
});

it('nobody who only stirs is said to do what ends the time', () => {
  expect(AT_HOME.bearbridge.why).toMatch(/turns over/);
  expect(BEAR_SAYS.stirs).not.toMatch(/turns over/);
});

describe('one who sleeps in bed', () => {
  it('sits up as he wakes, his legs under the covers, and lies down again after', () => {
    const own = inBed();
    const wait = (seconds: number) => { for (let t = 0; t < seconds; t += 1 / 30) own.tick(1 / 30); };
    expect(own.body.y).toBe(AT.y);
    own.hears(1);
    own.hears(1);
    expect([own.state, own.body.y]).toEqual(['awake', AT.y]);
    wait(1);
    expect(own.body.y).toBeCloseTo(AT.y - metres(HOW_ASLEEP.inBed.sinks), 5);
    wait(9);
    expect([own.state, own.body.y]).toEqual(['asleep', AT.y]);
  });
  it('is up as the plan is blown, wherever he is, with everybody else of the house', () => {
    const [castle, other] = [{}, {}];
    const all = [inBed(), inBed()].map((own, i) => ({ room: `room-${i}`, own }));
    setAsleep(castle, all);
    wakeAll(other);
    expect(all.map(({ own }) => own.state)).toEqual(['asleep', 'asleep']);
    // It is called in every picture until they are caught.
    for (let k = 0; k < 10; k++) { wakeAll(castle); for (const { own } of asleepIn(castle)) own.tick(1 / 30); }
    expect(all.map(({ own }) => own.state)).toEqual(['awake', 'awake']);
    setAsleep(castle, undefined);
  });
});

it('as the time runs low each of them turns over, and is no nearer to waking for it', () => {
  const [castle, own, up] = [{}, inBed(), inBed()];
  up.hears(1);
  up.hears(1);
  setAsleep(castle, [{ room: 'a', own }, { room: 'b', own: up }]);
  stirAll(castle);
  expect([own.state, own.roused, up.state]).toEqual(['stirring', 0, 'awake']);
  for (let t = 0; t < 3; t += 1 / 30) own.tick(1 / 30);
  expect(own.state).toBe('asleep');
  setAsleep(castle, undefined);
});

it('nothing is said of one who stirs far off', () => {
  const says = (far: number) => {
    const [own, light] = [inBed(), createLightSleeper()];
    const player = { x: AT.x + far, y: AT.y, z: AT.z, vx: 0, vz: 0, standing: true, crouching: true } as Player;
    own.stirs();
    return light.tick(1 / 30, own, player, () => true);
  };
  expect([says(metres(2)), says(SLEEPER.run.heard * 1.5)]).toEqual(['stirs', undefined]);
});

describe('the shot of him asleep', () => {
  const free = { nearest: () => undefined } as unknown as Level;
  const at = { x: 0, y: 0, z: 0 };
  it('is from before his face, looking at it', () => {
    const { x, z, yaw } = shotOfSleeper(free, { at }, 0)!(0.5);
    // Forward is (-sin, -cos) of a yaw: before him is -z.
    expect(z).toBeLessThan(-metres(1.5));
    expect(Math.abs(x)).toBeLessThan(metres(1));
    expect(-Math.cos(yaw) * -z + -Math.sin(yaw) * -x).toBeGreaterThan(0);
  });
  it('is from about as high as one who hangs, and no higher', () => {
    expect(shotOfSleeper(free, { at }, 0, 'hanging')!(0.5).y).toBeLessThan(shotOfSleeper(free, { at }, 0)!(0.5).y - metres(0.5));
  });
  it('holds still once its time is over, for as long as nobody presses', () => {
    const shot = shotOfSleeper(free, { at }, 0)!;
    expect(shot(1)).not.toEqual(shot(0.5));
    expect(shot(6)).toEqual(shot(1));
  });
  it('is not taken from another room, or from inside a wall', () => {
    expect(shotOfSleeper(free, { at, isIn: () => false }, 0)).toBeUndefined();
    expect(shotOfSleeper({ nearest: () => ({}) } as unknown as Level, { at }, 0)).toBeUndefined();
  });
});

describe.each([0, 1, 2])('Bearbridge put up for the winter (%i)', (which) => {
  let castle: Stone;
  const seed = which * 7 + 1;
  beforeAll(() => { const recipe = settle(asked, seed); castle = buildStone(recipe, seed, planFor(recipe, seed, true)); }, 60_000);

  it('has as many bears as it should, each in a bed of a room of their own, face over its foot', () => {
    const { sleepers: { asleep }, furnishings: { models, pieces } } = castle.dressed;
    expect(asleep.length).toBeGreaterThanOrEqual(ASLEEP.least);
    expect(asleep.length).toBeLessThanOrEqual(ASLEEP.most);
    expect(new Set(asleep.map(({ room }) => room)).size).toBe(asleep.length);
    for (const one of asleep) {
      expect(one.how).toBe('inBed');
      const beds = pieces.filter(({ room, model }) => room === one.room && BEDS.includes(models[model].kind));
      const on = beds.find(({ model, at: [x, y], facing }) => {
        const [dx, dy] = [one.at[0] - x, one.at[1] - y];
        const [out, aside] = [dx * Math.cos(facing) + dy * Math.sin(facing), -dx * Math.sin(facing) + dy * Math.cos(facing)];
        return out > 0 && out < models[model].furniture!.depth && Math.abs(aside) < models[model].width / 2;
      });
      expect(on, one.room).toBeDefined();
      expect(one.at[2]).toBeGreaterThan(on!.at[2] + metres(0.4));
      // Before the face is the way the bed faces: out into the room.
      const { yaw } = faceOf(one);
      expect(-Math.sin(yaw) * Math.cos(on!.facing) + Math.cos(yaw) * Math.sin(on!.facing)).toBeCloseTo(1, 5);
    }
  });
  it('has their curtains drawn, and an empty pot by each bed', () => {
    const { sleepers: { asleep, models, pieces }, windows } = castle.dressed;
    const rooms = new Set(asleep.map(({ room }) => room));
    for (const { room, isCurtained } of windows) expect(isCurtained ?? false, room).toBe(rooms.has(room));
    const pots = pieces.filter(({ model }) => models[model].isEmpty);
    expect(pots.map(({ room }) => room).sort()).toEqual([...rooms].sort());
  });
  it('says so on every way of the heist’s: with honey, or something under a sheet, before whoever goes in', () => {
    const { storeys, furnishings, plan } = castle.dressed;
    expect(waysOf(plan).length).toBeGreaterThan(0);
    expect(waysWithout(storeys, tracesOf(furnishings))).toEqual([]);
    // With nothing of it, none does.
    expect(waysWithout(storeys, [])).toEqual(waysOf(plan));
  });
  it('names no room by what is under a sheet', () => {
    const { dressed } = castle;
    const said = (isPutUp: boolean) => JSON.stringify([...nameRooms({ ...dressed, furnishings: { ...dressed.furnishings, models: dressed.furnishings.models.map((model) => ({ ...model, isPutUp: isPutUp || undefined })) } }).values()]);
    // A cell's plank bed is of the cell, and no furnishing.
    expect(said(false)).toMatch(/four-poster|canopy bed|\ba bed\b/);
    expect(said(true)).not.toMatch(/four-poster|canopy bed|\ba bed\b/);
  });
  it('has every table under a dust sheet', () => {
    const { furnishings: { models, pieces } } = castle.dressed;
    const of = (kind: string) => pieces.filter(({ model }) => models[model].kind === kind);
    expect(of('Trestle table').length).toBeGreaterThan(0);
    for (const { model } of of('Trestle table')) expect(models[model].isPutUp).toBe(true);
  });
});

describe('the honey of Bearbridge', () => {
  type Row = { readonly pots: number; readonly width: number };
  let all: readonly (readonly Row[])[] = [];
  firstInHooks({ what: 'honey in a row where the crew goes by', least: 4, among: 6, has: (seed) => {
    const recipe = settle(asked, seed);
    const { furnishings: { models, pieces }, plan } = buildStone(recipe, seed, planFor(recipe, seed, true)).dressed;
    const passed = new Set(plan.critical!.ways.flatMap((way) => (way.given ? way.rooms : [])));
    const rows = pieces.filter(({ room, model }) => models[model].kind === 'Honey pots' && passed.has(room!)).map(({ model }) => ({ pots: models[model].version!, width: models[model].width }));
    return rows.length ? rows : undefined;
  } }, (_, __, found) => { all = found; });
  it('stands in rows, as wide as their pots are', () => {
    for (const { pots, width } of all.flat()) {
      expect(POTS_IN_ROW).toContain(pots);
      expect(width).toBe(rowOfPots(pots));
    }
  });
});
