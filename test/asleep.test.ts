// Whoever is asleep in a castle by day (docs/ASLEEP.md): where, behind what, and how each of the ways of sleeping stirs and wakes.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { buildStone, planFor, type Stone } from '../src/castle/createCastle';
import { ASLEEP } from '../src/castle/sleepers';
import { createSnuffed } from '../src/castle/snuffed';
import { settle } from '../src/castle/wish';
import { readModel } from '../src/crew/storybook/readModel';
import { createGaoler, GAOLER_TAKES, HOW_ASLEEP } from '../src/guards/gaoler';
import { HOUSE_NAMES } from '../src/houses';
import { SLEEPER } from '../src/heist/lightSleeper';
import { readRecipe } from '../src/recipe/recipe';
import { metres } from '../src/scale';

const AT = { x: 1, y: 0, z: 2, yaw: 0.5 };
const wait = (one: ReturnType<typeof createGaoler>, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 30) one.tick(1 / 30); };

describe.each(['hanging', 'lying'] as const)('one who sleeps %s', (how) => {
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
    const houses = how === 'hanging' ? ['dangle'] : HOUSE_NAMES.filter((name) => !['nod', 'fleece'].includes(name));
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

it('a recipe asks for a house asleep by day, or not at all', () => {
  expect(readRecipe({ asleep: 'by day' })).toMatchObject({ ok: true, recipe: { asleep: 'by day' } });
  expect(readRecipe({ asleep: 'at noon' as 'by day' })).toMatchObject({ ok: false, refusals: ['A house is asleep "by day", or not at all. This recipe asks for "at noon".'] });
});

describe.each([1, 5, 8])('Belfry Crag %i by day', (seed) => {
  const asked = CASTLES.find(({ id }) => id === 'belfry-crag')!.recipe;
  let [awake, day] = [] as unknown as [Stone, Stone];
  beforeAll(() => { const recipe = { ...settle(asked, seed), asleep: null }; awake = buildStone(recipe, seed, planFor(recipe, seed, true)); }, 60_000);
  beforeAll(() => { const recipe = { ...settle(asked, seed), asleep: 'by day' as const }; day = buildStone(recipe, seed, planFor(recipe, seed, true)); }, 60_000);

  it('has as many asleep as it should, each in a bedchamber of their own, under its ceiling and clear of its walls and what is tall', () => {
    const { sleepers, furnishings, storeys, windows } = day.dressed;
    expect(sleepers.asleep).toHaveLength(ASLEEP.most);
    expect(new Set(sleepers.asleep.map(({ room }) => room)).size).toBe(ASLEEP.most);
    for (const { room, at: [x, y] } of sleepers.asleep) {
      const own = furnishings.pieces.filter((piece) => piece.room === room);
      expect(own.some(({ model }) => ['Four-poster bed', 'Canopy bed', 'Single bed'].includes(furnishings.models[model].kind)), room).toBe(true);
      expect(storeys.plan.rooms.find(({ id }) => id === room)!.cells).toContain(storeys.cellAt(x, y));
      for (const { at, block } of own) if (block && block.height > metres(1)) expect(Math.hypot(at[0] - x, at[1] - y)).toBeGreaterThan(metres(0.62));
      expect(windows.filter((one) => one.room === room).length).toBeGreaterThan(0);
    }
  });
  it('has curtains drawn over every window of theirs, and of no other room', () => {
    const { sleepers, windows } = day.dressed;
    const rooms = new Set(sleepers.asleep.map(({ room }) => room));
    for (const window of windows) expect(window.isCurtained ?? false, `${window.room} ${window.cell} ${window.side}`).toBe(rooms.has(window.room));
    expect(sleepers.pieces).toHaveLength(windows.filter(({ isCurtained }) => isCurtained).length);
    for (const { model, block } of sleepers.pieces) expect([sleepers.models[model].kind, block]).toEqual(['Drawn curtains', null]);
  });
  it('is the same castle otherwise: its plan, its furniture and its windows', () => {
    expect(day.dressed.furnishings).toEqual(awake.dressed.furnishings);
    expect(day.dressed.storeys.plan.rooms).toEqual(awake.dressed.storeys.plan.rooms);
    expect(day.dressed.windows.map(({ isCurtained: _, ...one }) => one)).toEqual(awake.dressed.windows);
    expect(awake.dressed.sleepers).toEqual({ models: [], pieces: [], asleep: [] });
  });
});
