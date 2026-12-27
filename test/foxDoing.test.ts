import { describe, expect, it } from 'vitest';
import type { Abilities } from '../src/play/abilities';
import type { Thing } from '../src/play/carry';
import { doingOf, NOTHING_SEEN } from '../src/play/foxDoing';
import { placePlayer } from '../src/player/movement';

// Only what doingOf reads of the abilities: the grip, the rope, the things and the bow's spanning.
const abilities = (more: Partial<Abilities>): Abilities =>
  ({ grip: undefined, rope: undefined, things: { all: [], held: undefined, next: 0, worn: undefined }, reloading: 0, ...more }) as Abilities;
const player = { ...placePlayer(0, 0, 0), standing: true };
const goblet = (velocity = { x: 0, y: 0, z: 0 }, state: Thing['state'] = 'held'): Thing => ({ id: 1, kind: 'Goblet', at: { x: 0, y: 0, z: 0 }, velocity, yaw: 0, state });

describe('what the paws are doing', () => {
  it('is nothing with the prototypes off', () => {
    expect(doingOf(undefined, player, { yaw: 0, pitch: 0 }, NOTHING_SEEN).doing).toEqual({});
  });

  it('holds a wall, by the way out of it, or a ceiling', () => {
    expect(doingOf(abilities({ grip: { on: 'wall', out: { x: 0, y: 0, z: 1 } } }), player, undefined, NOTHING_SEEN).doing).toEqual({ hold: { on: 'wall', out: [0, 1] } });
    expect(doingOf(abilities({ grip: { on: 'ceiling', height: 3 } }), player, undefined, NOTHING_SEEN).doing).toEqual({ hold: { on: 'ceiling' } });
  });

  it('holds the rope, with the way from the chest (0.65 up) to its hold', () => {
    // The hold 3 above and 4 ahead of the chest: the way is (0, 0.6, -0.8).
    const rope = { hold: { anchor: { x: 0, y: 0.65 + 3, z: -4 }, over: 'overhead' as const }, length: 5, phase: 'hang' as const, velocity: { x: 0, y: 0, z: 0 }, stuck: 0 };
    const { hold } = doingOf(abilities({ rope }), player, undefined, NOTHING_SEEN).doing;
    expect(hold).toEqual({ on: 'rope', up: [0, expect.closeTo(0.6, 9), expect.closeTo(-0.8, 9)], isPulled: false });
  });

  it('aims only on foot with empty paws', () => {
    const aim = { yaw: 1, pitch: 0.2 };
    expect(doingOf(abilities({}), player, aim, NOTHING_SEEN).doing).toEqual({ aim });
    expect(doingOf(abilities({ grip: { on: 'ceiling', height: 3 } }), player, aim, NOTHING_SEEN).doing.aim).toBeUndefined();
    const carrying = doingOf(abilities({ things: { all: [], held: goblet(), next: 0, worn: undefined } }), player, aim, NOTHING_SEEN).doing;
    expect(carrying).toEqual({ isCarrying: true });
  });

  it('tells a shot once, when the bow starts to span', () => {
    const first = doingOf(abilities({ reloading: 1.1 }), player, undefined, NOTHING_SEEN);
    expect(first.doing.shot).toBe(true);
    const next = doingOf(abilities({ reloading: 1.08 }), player, undefined, first.seen);
    expect(next.doing.shot).toBeUndefined();
  });

  it('tells a throw from a thing put down', () => {
    const thrown = goblet();
    const holding = doingOf(abilities({ things: { all: [thrown], held: thrown, next: 0, worn: undefined } }), player, undefined, NOTHING_SEEN);
    // Thrown: the same thing, now moving at 4.5 m/s (2.25) and 1.5 m/s up.
    Object.assign(thrown, { state: 'moving', velocity: { x: 0, y: 0.75, z: -2.25 } });
    expect(doingOf(abilities({ things: { all: [thrown], held: undefined, next: 0, worn: undefined } }), player, undefined, holding.seen).doing.threw).toBe(true);
    const put = goblet();
    const holdingAgain = doingOf(abilities({ things: { all: [put], held: put, next: 0, worn: undefined } }), player, undefined, NOTHING_SEEN);
    Object.assign(put, { state: 'resting' });
    expect(doingOf(abilities({ things: { all: [put], held: undefined, next: 0, worn: undefined } }), player, undefined, holdingAgain.seen).doing.threw).toBeUndefined();
  });
});
