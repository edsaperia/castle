import { describe, expect, it, vi } from 'vitest';
import { isDarkTile, TILE, tileMiddle, tileOver } from '../src/grid/chequer';
import { H } from '../src/grid/grid';
import type { NavGraph } from '../src/guards/navigation';
import { isUsedBefore } from '../src/heist/games';
import type { Beat } from '../src/heist/plan';
import { hallStanding, isWalkable, type OnTile } from '../src/minigames/barge/hall';
import type { BargeFloor } from '../src/minigames/barge/place';

describe('a hall’s chequered tiles', () => {
  it('have a tile’s middle under the middle of every cell', () => {
    // Main cells are centred on corners where both numbers are even, and gap cells where both are odd.
    for (const [i, j] of [[0, 0], [4, -2], [-6, 8], [1, 1], [-3, 5], [7, -1]]) {
      const [x, y] = [i * H, j * H];
      const [mx, my] = tileMiddle(...tileOver([x, y]));
      expect(Math.hypot(mx - x, my - y)).toBeLessThan(1e-9);
    }
  });
  it('are dark and light by turns', () => {
    for (const [c, r] of [[0, 0], [3, -2], [-5, 4]]) for (const [dc, dr] of [[1, 0], [0, 1]]) expect(isDarkTile(c, r)).not.toBe(isDarkTile(c + dc, r + dr));
  });
});

/** Four tiles by three, with the way out at the far left and ways in at the near corners. */
const floor = (): BargeFloor => ({
  room: 'hall', width: 4, height: 3, open: new Uint8Array(12).fill(1), square: TILE, isDarkFirst: true, ways: [0, 3], beyond: 'next', entry: 1,
  origin: { x: 0, y: 2, z: 0 }, right: { x: 1, y: 0, z: 0 }, away: { x: 0, y: 0, z: -1 }, extent: { left: -1, right: 4, near: -1, far: 3 }, camera: undefined!, close: undefined!,
  door: { square: 8, way: 0, at: { x: 0, y: 2, z: -2 }, wide: 1, gap: 0, through: 1.5 },
});

describe('what stands in a hall to be played with', () => {
  it('leaves a way through for everybody, or is known not to', () => {
    expect(isWalkable(floor(), new Set([1, 5]))).toBe(true);
    expect(isWalkable(floor(), new Set([1, 5, 9]))).toBe(false);
    expect(isWalkable(floor(), new Set([3])), 'before a doorway').toBe(false);
  });

  const stands = (things: OnTile[]) => {
    let isOpen = false;
    const open = vi.fn(() => { isOpen = true; });
    return { own: hallStanding({ floor: floor(), things: () => things, isOpen: () => isOpen, open, show: () => ({ idle() {}, dispose() {} }) }), open };
  };
  it('shuts the way out until it is open, and is solid itself for as long', () => {
    const { own, open } = stands([{ square: 5, wide: 0.6, high: 0.5 }]);
    const [door, jar] = own.shut();
    expect(door.at).toEqual([0, 2, 2]);
    expect(jar.at[0]).toBeCloseTo(TILE);
    expect(jar.at[1]).toBeCloseTo(TILE);
    own.open();
    own.open();
    expect(open).toHaveBeenCalledTimes(1);
    expect(own.shut()).toHaveLength(1);
  });
  it('left where nobody could get by, hinders nobody once the way is open', () => {
    const { own } = stands([1, 5, 9].map((square) => ({ square, wide: 0.6, high: 0.5 })));
    own.open();
    expect(own.shut()).toEqual([]);
  });
  it('loses whatever stands where somebody is to ride', () => {
    const { own } = stands([{ square: 5, wide: 0.6, high: 0.5 }, { square: 7, wide: 0.6, high: 0.5 }]);
    const was = own.version;
    own.clear!(({ x }) => x < TILE * 2);
    expect([...own.gone]).toEqual([5]);
    expect(own.shut()).toHaveLength(2);
    expect(own.version).toBeGreaterThan(was);
  });
  it('stands otherwise once it has been played', () => {
    const { own } = stands([]);
    const was = own.version;
    own.isPlayed = true;
    expect(own.version).toBe(was);
    own.isPlayed = false;
    expect(own.version).toBeGreaterThan(was);
  });
});

describe('a game that shuts the way on', () => {
  const beat = (...rooms: string[]) => ({ route: { through: rooms.slice(0, -1) }, where: { room: rooms.at(-1) } }) as unknown as Beat;
  it('is not put where somebody has gone that way before, from either side', () => {
    const own = beat('stair', 'hall', 'gallery');
    expect(isUsedBefore([beat('hall', 'gallery'), own], 1, 'hall')).toBe(true);
    expect(isUsedBefore([beat('gallery', 'hall', 'yard'), own], 1, 'hall')).toBe(true);
    expect(isUsedBefore([beat('stair', 'hall', 'yard'), own], 1, 'hall')).toBe(false);
    expect(isUsedBefore([beat('hall', 'gallery'), own, beat('hall', 'gallery')], 0, 'hall')).toBe(false);
  });
  it('nor where somebody set out that way from the room they were in already', () => {
    // Places 0 to 2 in the stairwell, the hall and the yard, with the doorways between them: Owlscar 8, where Mouse set out from the clock and Dog’s wall stood in her way.
    const graph = { room: ['stairwell', '', 'hall', '', 'yard'] } as unknown as NavGraph;
    const goes = (...path: number[]) => ({ ...beat(...path.map((id) => graph.room[id]).filter(Boolean).slice(1)), route: { path, through: path.map((id) => graph.room[id]).filter(Boolean).slice(1, -1) } }) as unknown as Beat;
    const dog = goes(4, 3, 2, 1, 0);
    expect(isUsedBefore([goes(0, 1, 2), dog], 1, 'hall', graph)).toBe(true);
    expect(isUsedBefore([goes(4, 3, 2), dog], 1, 'hall', graph)).toBe(false);
  });
});
