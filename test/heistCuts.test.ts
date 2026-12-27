import { describe, expect, it } from 'vitest';
import { chooseCut, cutFromAddress, HURRIED, LEANING, wipeFrom, type CutMoment } from '../src/heist/cuts';

const moment = (change: Partial<CutMoment>): CutMoment => ({ to: 'fox', isFirstMeeting: false, left: 60, isSudden: false, ...change });

describe('the cut between the crew', () => {
  it('is an iris the first time each of the crew is met', () => {
    for (const to of ['fox', 'mouse', 'bat', 'dachshund'] as const) expect(chooseCut(moment({ to, isFirstMeeting: true }))).toBe('iris');
  });

  it('is straight when the countdown is nearly out, or the beat ended on a sudden act', () => {
    expect(chooseCut(moment({ left: HURRIED - 1 }))).toBe('straight');
    expect(chooseCut(moment({ isSudden: true }))).toBe('straight');
    // Only just late is not late.
    expect(chooseCut(moment({ left: HURRIED }))).toBe('wipe');
  });

  it('is otherwise a wipe, with plenty left or just enough', () => {
    expect(chooseCut(moment({ left: 120 }))).toBe('wipe');
    expect(chooseCut(moment({ left: 25, to: 'bat' }))).toBe('wipe');
  });

  it('has a tie settled by the leaning of whoever it cuts to, and else by the first meeting', () => {
    // Met for the first time, and late: the bat leans to the straight cut, the mouse to the iris.
    const tie = { isFirstMeeting: true, left: HURRIED - 5 };
    expect(LEANING).toEqual({ fox: 'wipe', mouse: 'iris', bat: 'straight', dachshund: 'wipe' });
    expect(chooseCut(moment({ ...tie, to: 'bat' }))).toBe('straight');
    expect(chooseCut(moment({ ...tie, to: 'mouse' }))).toBe('iris');
    // The fox and the dachshund lean to the wipe, which is not one of the two: the first meeting wins.
    expect(chooseCut(moment({ ...tie, to: 'dachshund' }))).toBe('iris');
    expect(chooseCut(moment({ ...tie, to: 'fox', isSudden: true }))).toBe('iris');
  });

  it('is the same for the same moment', () => {
    const one = moment({ to: 'mouse', left: 8 });
    expect(chooseCut(one)).toBe(chooseCut({ ...one }));
  });

  it('can be asked for by name in the address, to compare them', () => {
    expect(cutFromAddress('?heist&cut=iris')).toBe('iris');
    expect(cutFromAddress('?cut=straight')).toBe('straight');
    expect(cutFromAddress('?cut=moment')).toBe('moment');
    expect(cutFromAddress('?cut=fade')).toBeUndefined();
    expect(cutFromAddress('?heist')).toBeUndefined();
  });

  it('wipes in from the side the next of the crew sets off to: a step to their left comes in from the left', () => {
    expect(wipeFrom(Math.PI / 2)).toBe('left');
    expect(wipeFrom(-0.3)).toBe('right');
  });
});
