import { describe, expect, it } from 'vitest';
import { SIZE, type CellBoard } from '../src/minigames/push/cells';
import { standCells, type LaidCells } from '../src/minigames/push/cellsOnPage';
import { standingFor } from '../src/minigames/standing';
import type { DogsWork } from '../src/heist/dogsWork';

// Dog's things stand in the castle as Dog's other games' do (src/minigames/standing.ts, #284): solid from when the plan has
// them, hidden while the push draws them itself, and left as Dog left them.
function laidOn(): LaidCells {
  // Three cells in a row, two units apart along x, on the ground floor; a crate at 0 and a sack at 2, the plate at 1.
  const cells = [0, 1, 2].map((i) => ({ id: `c${i}`, x: i * 2, y: 0, z: 0, rim: [[i * 2 - 1, 1], [i * 2 + 1, 1], [i * 2 + 1, -1], [i * 2 - 1, -1]] as [number, number][] }));
  const board: CellBoard = { cells, walks: [[1], [0, 2], [1]], next: [[1], [0, 2], [1]], beyond: new Map([[0 * SIZE + 1, 2], [2 * SIZE + 1, 0]]), plates: [1], clear: [] };
  const work = { board, start: { dog: 1, crates: [0], sacks: [2] }, entry: 1, floor: 1, room: 'r', moves: 5, longer: 3, doorways: [], dogBeat: 0, forBeat: 1, forWho: 'mouse' } as unknown as DogsWork;
  return { work, round: 1, forWho: 'our mouse', rooms: ['r'] };
}

describe('Dog’s things, standing', () => {
  it('shut the ways where they stand, from the start, and are found by their place', () => {
    const laid = laidOn();
    const stands = standCells(laid);
    expect(standingFor(laid)).toBe(stands);
    const ways = stands.shut();
    // The crate at x 0 and the sack at x 4, in plan (x, -z) and at the floor's height.
    expect(ways.map(({ at }) => at)).toEqual([[0, -0, 0], [4, -0, 0]]);
    expect(stands.rooms).toEqual(['r']);
  });

  it('stand where Dog left them once played, and say so by their version', () => {
    const stands = standCells(laidOn());
    const before = stands.version;
    stands.isPlayed = true;
    stands.state = { dog: 0, crates: [1], sacks: [2] };
    stands.isPlayed = false;
    expect(stands.version).toBeGreaterThan(before);
    expect(stands.shut().map(({ at }) => at[0])).toEqual([2, 4]);
    // Opening its way moves nothing: the way round is always there.
    stands.open();
    expect(stands.shut().map(({ at }) => at[0])).toEqual([2, 4]);
  });
});
