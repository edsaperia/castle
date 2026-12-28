import { describe, expect, it } from 'vitest';
import { bytesOf, toKeep, type Kept } from '../src/castle/keptPictures';

const kept = (key: string, version: string, used: number, bytes: number): Kept => ({ key, version, used, bytes });

describe('the walls kept on the device', () => {
  it('counts the bytes of all that a house\'s pictures hold, once each', () => {
    const shared = new Uint8Array(8);
    // 4 + 8 + 2, and the facing that is the same array is counted once.
    expect(bytesOf(new Map([['Ashlar wall', { colour: new Uint8Array(4), facing: shared, again: shared, tones: { light: new Uint8Array(2) }, span: 2 }]]))).toBe(14);
  });

  it('makes room for a house by dropping another version\'s, then the least lately used', () => {
    const all = [kept('a', 'v1', 3, 40), kept('b', 'v1', 1, 40), kept('c', 'v0', 5, 10)];
    // 30 of 100 for the new one leaves 70: a (used last) has 40 of it, and b's 40 does not fit in the 30 left. c is of another version.
    expect(toKeep(all, kept('d', 'v1', 9, 30), 100)).toEqual({ gone: ['b', 'c'], isKept: true });
  });

  it('keeps none in place of the rest for a house too large to keep, and a house kept before is put again', () => {
    const all = [kept('a', 'v1', 3, 40), kept('b', 'v1', 1, 40), kept('c', 'v0', 5, 10)];
    expect(toKeep(all, kept('d', 'v1', 9, 120), 100)).toEqual({ gone: ['c'], isKept: false });
    expect(toKeep([...all, kept('d', 'v1', 2, 30)], kept('d', 'v1', 9, 30), 100)).toEqual({ gone: ['b', 'c'], isKept: true });
  });
});
