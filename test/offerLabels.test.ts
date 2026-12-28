// Where *Leave* and *Go deeper* are put on the plan (src/heist/scenes/offerLabels.ts).
import { canAnswer, READY, wayMeant } from '../src/heist/scenes/offerButtons';
import { describe, expect, it } from 'vitest';
import { goesThrough, placeLabels, type Box } from '../src/heist/scenes/offerLabels';

const SHEET: Box = { left: 0, right: 600, top: 0, foot: 300 };
const CASTLE: Box = { left: 150, right: 450, top: 60, foot: 240 };
const words = (end: readonly [number, number], wide = 90) => ({ wide, high: 20, end });
const over = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.foot && a.foot > b.top;

describe('the words of an offer', () => {
  it('are beside the castle, on the side that their way ends at, with a short line to it', () => {
    const [leave, deeper] = placeLabels([words([170, 150]), words([430, 150])], SHEET, CASTLE, []);
    expect(leave.box.right).toBeLessThanOrEqual(150);
    expect(deeper.box.left).toBeGreaterThanOrEqual(450);
    expect(leave.line[1]).toEqual([170, 150]);
    for (const { line: [[ax, ay], [bx, by]] } of [leave, deeper]) expect(Math.hypot(ax - bx, ay - by)).toBeLessThan(40);
  });
  it('are over no pawn, not over each other, and on the sheet, wherever the ways end', () => {
    for (let i = 0; i < 60; i++) {
      const at = (k: number): [number, number] => [160 + ((i * 37 + k * 91) % 280), 70 + ((i * 53 + k * 67) % 160)];
      const pawns = [1, 2, 3, 4].map((k): Box => { const [x, y] = at(k); return { left: x - 20, right: x + 20, top: y - 45, foot: y + 10 }; });
      const [a, b] = placeLabels([words(at(0), 50), words(at(1))], SHEET, CASTLE, pawns).map(({ box }) => box);
      expect(over(a, b)).toBe(false);
      for (const box of [a, b]) {
        for (const pawn of pawns) expect(over(box, pawn)).toBe(false);
        expect(box.left >= 0 && box.right <= 600 && box.top >= 0 && box.foot <= 300).toBe(true);
      }
    }
  });
  it('are not read as one, where both ways end by one door', () => {
    const [a, b] = placeLabels([words([300, 230], 50), words([310, 230])], SHEET, CASTLE, []).map(({ box }) => box);
    expect(Math.hypot(Math.max(0, a.left - b.right, b.left - a.right), Math.max(0, a.top - b.foot, b.top - a.foot))).toBeGreaterThan(60);
  });
  it('have a line that goes round a pawn, if the words can be elsewhere for it', () => {
    const pawn: Box = { left: 200, right: 240, top: 120, foot: 180 };
    const [{ line }] = placeLabels([words([250, 150])], SHEET, CASTLE, [pawn]);
    expect(goesThrough(line, pawn)).toBe(false);
    expect(goesThrough([[100, 150], [250, 150]], pawn)).toBe(true);
    expect(goesThrough([[100, 100], [250, 100]], pawn)).toBe(false);
  });
});

it('can be answered once both buttons have stood there, though the paw is still at the plan; but not by whoever only hurries it', () => {
  const at = (shownFor: number, heldFor = 0, isHurried = false) => canAnswer({ shownFor, heldFor, isHurried });
  expect([at(0), at(READY.seen + 0.01), at(0, 0.01)]).toEqual([false, true, true]);
  expect([at(5, 0.01, true), at(5, READY.hurried + 0.01, true)]).toEqual([false, true]);
});

it('is meant by a press on a button that can be read, and by none on one that is hardly there', () => {
  const on = (opacity: number) => ({ closest: () => ({ style: { opacity: String(opacity) }, dataset: { answer: 'deeper' } }) }) as unknown as Element;
  expect([wayMeant(on(0.1)), wayMeant(on(0.5)), wayMeant({ closest: () => null } as unknown as Element), wayMeant(null)]).toEqual([undefined, 'deeper', undefined, undefined]);
});
