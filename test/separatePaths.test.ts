import { describe, expect, it } from 'vitest';
import { countSeparatePaths, reachable } from './helpers/separatePaths';

// The instrument the topology tests rely on, checked on graphs counted by hand.
describe('counting separate paths', () => {
  it('counts one path along a line, and none where there is a gap', () => {
    expect(countSeparatePaths([['E', 'a'], ['a', 'T']], 'E', 'T')).toBe(1);
    expect(countSeparatePaths([['E', 'a'], ['b', 'T']], 'E', 'T')).toBe(0);
  });

  it('counts a direct connection as a path', () => {
    expect(countSeparatePaths([['E', 'T'], ['E', 'a'], ['a', 'T']], 'E', 'T')).toBe(2);
  });

  it('counts paths that share a junction as one', () => {
    expect(countSeparatePaths([['E', 'a'], ['E', 'b'], ['a', 'x'], ['b', 'x'], ['x', 'c'], ['x', 'd'], ['c', 'T'], ['d', 'T']], 'E', 'T')).toBe(1);
  });

  it('takes back a wrong turn: the short way E-a-d-T blocks both long ways unless it is undone', () => {
    expect(countSeparatePaths([['E', 'a'], ['a', 'd'], ['d', 'T'], ['a', 'b'], ['b', 'c'], ['c', 'T'], ['E', 'e'], ['e', 'f'], ['f', 'd']], 'E', 'T')).toBe(2);
  });

  it('stops at closed places', () => {
    expect([...reachable([['E', 'a'], ['a', 'b'], ['b', 'T']], 'E', new Set(['b']))].sort()).toEqual(['E', 'a']);
  });
});
