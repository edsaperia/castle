import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readModel } from '../src/crew/storybook/readModel';
import type { GuardState } from '../src/guards/brain';
import type { GuardBody } from '../src/guards/guards';
import { createGuardEars } from '../src/guards/sounds';
import type { HouseName } from '../src/houses';
import type { HeardAt } from '../src/sounds/ears';
import { effect, effectsIn, rateOf, VERSIONS } from '../src/sounds/effects';
import { HOUSE_SOUNDS, type HouseSound } from '../src/sounds/houseSounds';
import { EFFECT_LEVELS } from '../src/sounds/worldSizes';

const HERE = { x: 0, y: 0, z: 0 };
const guard = (change: Partial<GuardBody> = {}): GuardBody => ({ x: 4, y: 0, z: 0, yaw: 0, state: 'patrolling', awareness: 0, stride: 0, speed: 0.6, down: 0, hasLantern: true, ...change });
const ears = (seed = 1) => createGuardEars((x) => (x > 6 ? { surface: 'grass' } : { surface: 'wood', room: 'hall', size: 4 }), seed);
const names = (heard: readonly HeardAt[]) => heard.map(({ name }) => name);
const isBoot = (name: string) => name.startsWith('step on');

describe('what is heard of a guard', () => {
  it('is a boot for each stride, on what he walks on, in the room he is in, and louder as he runs', () => {
    const hear = ears();
    hear(0, [guard()], HERE);
    const boots = (from: number, change: Partial<GuardBody> = {}) => Array.from({ length: 60 }, (_, k) => hear(0, [guard({ stride: from + k * 0.1, ...change })], HERE)).flat();
    const walking = boots(0.1);
    // From 0.1 to 6 strides: at 0.5, 1.5 and so on.
    expect(names(walking)).toEqual(Array(6).fill('step on wood'));
    expect(walking[0]).toMatchObject({ room: 'hall', at: { x: 4, y: 0, z: 0 } });
    const [running, outside] = [boots(10, { speed: 1.7 }), boots(20, { x: 7 })];
    expect(Math.min(...running.map(({ loud }) => loud))).toBeGreaterThan(Math.max(...walking.map(({ loud }) => loud)));
    expect(outside[0]).toMatchObject({ name: 'step on grass', room: null });
  });

  it('is what he makes of the player, once each', () => {
    const hear = ears();
    hear(0, [guard()], HERE);
    const come = (state: GuardState) => [...names(hear(0, [guard({ state })], HERE)), ...names(hear(0, [guard({ state })], HERE))];
    expect(come('suspicious')).toEqual(['who is there']);
    // He has asked already, and goes to look.
    expect(come('searching')).toEqual([]);
    expect(come('chasing')).toEqual(['guard shouts']);
    // He has lost them.
    expect(come('searching')).toEqual(['guard grumbles']);
    expect(come('stunned')).toEqual(['guard groans']);
    expect(come('returning')).toEqual(['guard grumbles']);
    expect(come('patrolling')).toEqual([]);
  });

  it('is muttering now and then on his round, shouts through a chase, and nothing when he is down', () => {
    const said = (state: GuardState) => {
      const hear = ears(3);
      hear(0, [guard({ state })], HERE);
      return Array.from({ length: 6000 }, () => names(hear(0.05, [guard({ state })], HERE))).flat();
    };
    // In five minutes: every 9 to 26 s, and every 2.6 to 4.6.
    const [round, chase] = [said('patrolling'), said('chasing')];
    expect(new Set(round)).toEqual(new Set(['guard mutters']));
    expect(round.length).toBeGreaterThan(10);
    expect(round.length).toBeLessThan(35);
    expect(new Set(chase)).toEqual(new Set(['guard shouts']));
    expect(chase.length).toBeGreaterThan(60);
    expect(said('stunned')).toEqual([]);
  });

  it('is a bonk where another of the crew has come up behind him, and then a snore with each breath', () => {
    const hear = ears();
    hear(0, [guard()], HERE);
    const lies = (clip: string) => [guard({ state: 'stunned', down: 1, act: { clip } })];
    expect(names(hear(0, lies('fall'), HERE))).toEqual(['bonk']);
    const night = Array.from({ length: 1200 }, () => names(hear(0.05, lies('asleep'), HERE))).flat();
    expect(new Set(night)).toEqual(new Set(['guard snores']));
    // In a minute.
    expect(night.length).toBeGreaterThan(14);
    expect(night.length).toBeLessThan(21);
  });

  it('is nothing from far off, and nothing all at once as he comes near', () => {
    const hear = ears();
    hear(0, [guard({ x: 30 })], HERE);
    expect(hear(1, [guard({ x: 30, stride: 5, state: 'suspicious' })], HERE)).toEqual([]);
    expect(names(hear(0, [guard({ stride: 5, state: 'suspicious' })], HERE))).toEqual([]);
  });

  it('is his boots as he turns about where he stands, a few steps for half a turn, and none as he only looks round', () => {
    const hear = ears();
    hear(0, [guard({ speed: 0 })], HERE);
    const turning = Array.from({ length: 60 }, (_, k) => names(hear(0, [guard({ speed: 0, yaw: ((k + 1) * Math.PI) / 60 })], HERE))).flat();
    expect(turning.length).toBe(3);
    expect(turning.every(isBoot)).toBe(true);
    expect(Array.from({ length: 60 }, (_, k) => names(hear(0, [guard({ speed: 0, yaw: Math.PI, head: Math.sin(k / 5) })], HERE))).flat()).toEqual([]);
  });

  it('is a “hm?” as he all but notices somebody and it passes, and none where he does notice', () => {
    const heardAs = (sure: readonly number[], then?: GuardState) => {
      const hear = ears();
      hear(0, [guard()], HERE);
      const all = sure.flatMap((awareness) => names(hear(0, [guard({ awareness })], HERE)));
      return then ? [...all, ...names(hear(0, [guard({ awareness: 0.21, state: then })], HERE))] : all;
    };
    expect(heardAs([0.04, 0.09, 0.14, 0.1, 0.05, 0])).toEqual(['guard mutters']);
    expect(heardAs([0.02, 0.05, 0.02, 0])).toEqual([]);
    expect(heardAs([0.04, 0.09, 0.14, 0.19], 'suspicious')).toEqual(['who is there']);
  });

  it('is a voice of his own for each', () => {
    const hear = ears(2);
    const pair = (state: GuardState) => [guard({ state }), guard({ state, x: 5 })];
    hear(0, pair('patrolling'), HERE);
    // He says it a little differently each time, by 3% at the most, but the two are further apart than that.
    const said = Array.from({ length: 20 }, () => {
      const both = hear(0, pair('suspicious'), HERE).filter(({ name }) => !isBoot(name));
      hear(0, pair('patrolling'), HERE);
      return both;
    });
    const [one, other] = [0, 1].map((k) => said.reduce((sum, both) => sum + both[k].pitch, 0) / said.length);
    expect(Math.abs(one - other)).toBeGreaterThan(0.03);
    for (const both of said) expect(Math.abs(both[0].pitch / one - 1)).toBeLessThan(0.05);
  });
});

describe('what is heard of the guards of a house', () => {
  const HOUSES = ['crumb', 'dangle', 'drool', 'honk', 'scratch', 'hoot', 'swank'] as const;
  /** Everything heard of one who does `clip`, a sixtieth at a time, with when. */
  const during = (house: HouseName, clip: string, seconds: number, change: Partial<GuardBody> = {}) => {
    const hear = createGuardEars(() => ({ surface: 'stone', room: 'hall', size: 4 }), 1, house);
    hear(0, [guard()], HERE);
    return Array.from({ length: Math.round(seconds * 60) }, (_, k) => hear(k === 0 ? 0 : 1 / 60, [guard({ act: { clip }, ...change })], HERE).map((one) => ({ ...one, when: k / 60 }))).flat();
  };

  it.each(HOUSES)('is a snore of House %s for every breath that is seen, and nothing said meanwhile', (house) => {
    const { asleep, 'seated asleep': seated } = readModel(new Uint8Array(readFileSync(`src/guards/storybook/${house}.glb`)).buffer).clips;
    for (const [clip, { seconds }] of [['asleep', asleep], ['seated asleep', seated]] as const) {
      const heard = during(house, clip, 60);
      expect(new Set(heard.map(({ name }) => name))).toEqual(new Set([`${house} snores`]));
      expect(heard.length).toBeGreaterThanOrEqual(Math.floor(60 / seconds) - 1);
      // As his chest is at its lowest, each time.
      for (const { when } of heard) expect(Math.abs(((when / seconds) % 1) - 0.75) * seconds).toBeLessThan(0.05);
      // One breath is over before the next.
      for (let k = 0; k < VERSIONS[`${house} snores`]; k++) expect(effect(`${house} snores`, k).length / rateOf(`${house} snores`)).toBeLessThan(seconds);
    }
  });

  it('is a snore once he is down, whoever knocked him there', () => {
    const bonked = during('drool', 'fall', 12);
    expect(bonked[0]).toMatchObject({ name: 'drool snores' });
    expect(bonked[0].when).toBeCloseTo(1.3 + 2.25, 1);
    const shot = createGuardEars(() => ({ surface: 'stone' }), 1, 'crumb');
    shot(0, [guard()], HERE);
    const after = Array.from({ length: 600 }, () => names(shot(1 / 60, [guard({ state: 'stunned', down: 1 })], HERE))).flat();
    expect(after[0]).toBe('guard groans');
    expect(new Set(after.slice(1))).toEqual(new Set(['crumb snores']));
  });

  it('is his habit, as it is seen', () => {
    const crunches = during('crumb', 'habit begins', 5);
    expect(new Set(names(crunches))).toEqual(new Set(['biscuit crunches']));
    expect(crunches[0].when).toBeGreaterThan(0.7);
    expect(names(during('dangle', 'habit begins', 6))).toEqual(['claws on a bar']);
    expect(during('drool', 'habit', 8.4).length).toBe(5);
    // In bursts of three, as the neck goes out, and a rest of two seconds and more after each.
    const honks = during('honk', 'habit', 8.4).map(({ when }) => when);
    expect(honks.length).toBe(6);
    expect(honks[2]).toBeLessThan(1.6);
    expect(honks[3] - honks[2]).toBeGreaterThan(2);
    // Up and down his pillar twice in 2.4 seconds, and a hum over it that leaves him breath.
    const bliss = during('scratch', 'habit', 9.6);
    expect(bliss.filter(({ name }) => name === 'back rubs').length).toBe(8);
    expect(bliss.filter(({ name }) => name === 'scratch hums').length).toBe(2);
    // Round once in seven seconds, a tooth at a time, slowly at first and at last, and nothing while he stops to look.
    const clicks = during('hoot', 'habit', 7).map(({ when }) => when);
    expect(clicks.length).toBe(23);
    expect(clicks[0]).toBeGreaterThan(1);
    expect(clicks[1] - clicks[0]).toBeGreaterThan(1.5 * (clicks[12] - clicks[11]));
    expect(during('swank', 'habit', 12).length).toBe(2);
  });

  it('has a honk that no wall keeps in, heard from where no other guard is', () => {
    const far = { x: 26 };
    expect(during('honk', 'habit', 1, far).length).toBe(2);
    expect(during('honk', 'habit', 1)[0]).not.toHaveProperty('room');
    expect(during('drool', 'asleep', 9, far)).toEqual([]);
    expect(during('drool', 'asleep', 9)[0]).toHaveProperty('room', 'hall');
    for (const name of Object.keys(HOUSE_SOUNDS) as HouseSound[]) if (name !== 'honk honks') expect(EFFECT_LEVELS['honk honks'], name).toBeGreaterThan(EFFECT_LEVELS[name]);
  });

  it('is made for one house at a time, and is under 1 MB of a phone', () => {
    const all = HOUSES.flatMap((house) => effectsIn(`guards of ${house}`));
    expect([...all].sort()).toEqual(Object.keys(HOUSE_SOUNDS).sort());
    for (const house of HOUSES) {
      const bytes = effectsIn(`guards of ${house}`).reduce((sum, name) => sum + Array.from({ length: VERSIONS[name] }, (_, k) => effect(name, k).length * 4).reduce((a, b) => a + b, 0), 0);
      expect(bytes, house).toBeLessThan(1e6);
    }
    expect(effectsIn('guards of nod')).toEqual([]);
  });
});
