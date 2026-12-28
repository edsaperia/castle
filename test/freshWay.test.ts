// A later scene goes round by rooms that nobody has walked, where that is about as good (src/heist/freshWay.ts, #414).
import { describe, expect, it } from 'vitest';
import type { NavGraph } from '../src/guards/navigation';
import { FRESH, freshWay, oldBefore, oldOf, roomsWalked } from '../src/heist/freshWay';
import type { Beat } from '../src/heist/plan';
import { routeTo } from '../src/heist/route';

/** A hall that is walked straight through, 0 to 4, `step` at a time, and a gallery round one side of it, `out` to that side. */
function castle(out: number, step = 5): NavGraph {
  const x = [0, 1, 2, 3, 4, 1, 2, 3].map((i) => i * step);
  const y = [0, 0, 0, 0, 0, out, out, out];
  const room = ['foot', 'hall', 'hall', 'hall', 'head', 'gallery', 'gallery', 'gallery'];
  const next = [[1, 5], [0, 2], [1, 3], [2, 4], [3, 7], [0, 6], [5, 7], [6, 4]];
  return { x, y, height: x.map(() => 0), floor: x.map(() => 1), kind: x.map(() => 'cell'), cell: room, room, roomKind: x.map(() => 'chamber'), next } as NavGraph;
}
const wayFrom = (graph: NavGraph, rooms: string[]) => freshWay(graph, 0, [4], undefined, new Set(rooms), routeTo(graph, 0, [4]))!;

describe('a way that would go back through a hall', () => {
  it('goes by the gallery', () => expect(wayFrom(castle(2), ['hall']).through).toEqual(['gallery']));
  it('goes straight through where nobody has been', () => expect(wayFrom(castle(2), []).through).toContain('hall'));
  it('goes straight through where both have been walked', () => expect(wayFrom(castle(2), ['hall', 'gallery']).through).toContain('hall'));
  it('goes straight through where the way round is far longer', () => {
    const [near, far] = [castle(14, 10), castle(18, 10)];
    expect(wayFrom(near, ['hall']).through).toEqual(['gallery']);
    expect(wayFrom(far, ['hall']).through).toContain('hall');
    expect(2 * Math.hypot(10, 18) + 20).toBeGreaterThan(40 * (1 + FRESH.longer) + FRESH.besides);
  });
  it('is told its true length, however its steps are weighed', () => expect(wayFrom(castle(2), ['hall']).length).toBeCloseTo(10 + 2 * Math.hypot(5, 2), 5));
});

it('measures what of a way is through some rooms', () => {
  expect(oldOf(castle(2), [0, 1, 2, 3, 4], new Set(['hall']))).toBe(15);
  expect(oldOf(castle(2), [0, 5, 6, 7, 4], new Set(['hall']))).toBe(0);
});

it('takes a room for walked from the second round on, and not one that is as good as new', () => {
  const beats = [{ round: 1, route: { path: [0, 1] } }, { round: 1, route: { path: [1, 2] } }, { round: 2, route: { path: [2, 3] } }] as unknown as Beat[];
  expect([...oldBefore(castle(2), beats, 1)]).toEqual([]);
  expect([...oldBefore(castle(2), beats, 2)].sort()).toEqual(['foot', 'hall']);
  expect([...roomsWalked(castle(2), [0, 1], new Set(['hall']))]).toEqual(['foot']);
});
