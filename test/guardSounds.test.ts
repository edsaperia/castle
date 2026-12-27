import { describe, expect, it } from 'vitest';
import type { GuardState } from '../src/guards/brain';
import type { GuardBody } from '../src/guards/guards';
import { createGuardEars } from '../src/guards/sounds';
import type { HeardAt } from '../src/sounds/ears';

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
