// What is said of a key and of its door only once they are before one's eyes (#429: "We unlock the door" a room too early,
// and "We take the key" with the key behind them, cost two strangers 38 turns).
import { describe, expect, it } from 'vitest';
import type { ShutWay } from '../src/castle/shutWays';
import type { KeyInPlay } from '../src/heist/live';
import { keyLine, type LinksNow } from '../src/heist/linksInPlay';
import { isShutStill } from '../src/heist/shutInPlay';
import type { Level } from '../src/player/level';
import type { Player } from '../src/player/movement';

// A key on the south wall of a room at the origin, at plan (0, -3), and its door in the north wall, at plan (0, 3), for Dog.
const door = { at: [0, 3, 0], out: [0, 1], half: 0.5, high: 1.4, thick: 0.1, room: 'beyond', other: 'here', lock: 'key', by: 0, for: 1 };
const key = { at: { x: 0, y: 1, z: 3 }, facing: [0, 1], room: 'here', hands: [{ who: 'dachshund', beat: 0 }], door: 0 };
/** What the way to look meets, if anything: a pillar before everything. */
const levelWith = (stopsAt?: number) => ({ cast: () => (stopsAt === undefined ? undefined : { distance: stopsAt }) }) as unknown as Level;
const links = (one: Partial<KeyInPlay>, more: object = {}): LinksNow => ({
  plan: { doors: [door] }, castle: { level: levelWith() }, doors: [{ door, share: 0 }], keys: [{ key, handed: 0, ...one }], clock: { beat: 1 }, playing: 'dachshund', spots: new Map(), ...more,
}) as unknown as LinksNow;
/** Yaw 0 looks north, along plan +y, which is world -z. */
const at = (x: number, y: number, yaw = 0, high = 0) => ({ x, y: high, z: -y, yaw }) as Player;

describe('a key on its nail', () => {
  it('is told by where it hangs until it is seen, and then as taken, for as long as they are by it', () => {
    const now = links({}, { clock: { beat: 0 } });
    expect(keyLine(now, at(0, 0), 'here')).toBe('The key hangs on the wall, behind us.');
    expect(keyLine(now, at(0, 0, Math.PI / 2), 'here')).toBe('The key hangs on the wall, on the left.');
    expect(keyLine(now, at(0, 0, Math.PI), 'here')).toBe('We take the key.');
    // Looked away from, it is not told anew.
    expect(keyLine(now, at(0, 0), 'here')).toBe('We take the key.');
  });
  it('is told from where the way is told from, and not as they turn', () => {
    expect(keyLine(links({}, { clock: { beat: 0 } }), at(0, 0, Math.PI / 2), 'here', { x: 0, y: 0, facing: 0 })).toBe('The key hangs on the wall, behind us.');
  });
  it('is not seen behind a pillar', () => {
    expect(keyLine(links({}, { clock: { beat: 0 }, castle: { level: levelWith(1) } }), at(0, 0, Math.PI), 'here')).toBe('The key hangs on the wall, straight ahead.');
  });
  it('is said nothing of from the next room', () => {
    expect(keyLine(links({}, { clock: { beat: 0 } }), at(0, 0, Math.PI), 'beyond')).toBeUndefined();
  });
});

describe('its door', () => {
  const held = () => links({ handed: 1 });
  it('is unlocked in words only by whoever sees it', () => {
    expect(keyLine(held(), at(0, 0), 'here')).toBe('We unlock the door.');
    expect(keyLine(held(), at(0, 0, Math.PI), 'here')).toBeUndefined();
  });
  it('is not from the next room, from the floor above, or from behind a pillar', () => {
    expect(keyLine(held(), at(0, 0), 'the next')).toBeUndefined();
    expect(keyLine(held(), at(0, 0, 0, 2), 'here')).toBeUndefined();
    expect(keyLine({ ...held(), castle: { level: levelWith(1) } } as unknown as LinksNow, at(0, 0), 'here')).toBeUndefined();
  });
  it('is not once it swings open', () => {
    expect(keyLine(links({ handed: 1 }, { doors: [{ door, share: 0.1 }] }), at(0, 0), 'here')).toBeUndefined();
  });
});

it('something shut that opens is no longer said to be', () => {
  const way = door as unknown as ShutWay;
  const castle = (shut: unknown[]) => ({ level: { changing: () => shut } as unknown as Level });
  const doors = (share: number) => [{ door, share }] as unknown as Parameters<typeof isShutStill>[0]['doors'];
  expect(isShutStill({ castle: castle([way]), doors: doors(0) }, way)).toBe(true);
  expect(isShutStill({ castle: castle([way]), doors: doors(0.1) }, way)).toBe(false);
  expect(isShutStill({ castle: castle([]), doors: [] }, way)).toBe(false);
});
