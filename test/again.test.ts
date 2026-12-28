// Again, Undo and help after a while, shared by the puzzles (#267, item 5).
import { describe, expect, it } from 'vitest';
import { againAndUndo, againOrUndo, againSounds, createUndos, HELP_AFTER, isHelpDue } from '../src/minigames/again';

describe('the buttons', () => {
  it('are Again on R and Undo on U, Undo off while there is nothing to put back', () => {
    expect(againAndUndo({ canUndo: false })).toEqual([{ name: 'again', label: 'Again', key: 'KeyR' }, { name: 'undo', label: 'Undo', key: 'KeyU', isOff: true }]);
    expect(againAndUndo({ canUndo: true })).toEqual([{ name: 'again', label: 'Again', key: 'KeyR' }, { name: 'undo', label: 'Undo', key: 'KeyU', isOff: false }]);
    // The box's Again is off too while nothing has been slid.
    expect(againAndUndo({ canUndo: false }, true)[0]).toEqual({ name: 'again', label: 'Again', key: 'KeyR', isOff: true });
  });

  it('begin again and put back, and do nothing for another name', () => {
    const done: string[] = [];
    const run = { canUndo: true, beginAgain: () => done.push('again'), undo: () => done.push('undo') };
    for (const name of ['undo', 'again', 'ask', 'undo']) againOrUndo(name, run);
    expect(done).toEqual(['undo', 'again', 'undo']);
  });
});

describe('the moves to put back', () => {
  it('are put back the last first, and none after Again', () => {
    const undos = createUndos<string>();
    expect([undos.count, undos.last, undos.back()]).toEqual([0, undefined, undefined]);
    undos.keep('a');
    undos.keep('b');
    expect([undos.count, undos.last]).toEqual([2, 'b']);
    expect(undos.back()).toBe('b');
    expect([undos.count, undos.last]).toEqual([1, 'a']);
    undos.keep('c');
    undos.clear();
    expect([undos.count, undos.last, undos.back()]).toEqual([0, undefined, undefined]);
  });
});

describe('help after a while', () => {
  it('comes to Dog at twice the par', () => {
    expect(HELP_AFTER).toBe(2);
  });

  it('comes to Mouse once so many pars are gone, and only after so long with nothing done', () => {
    const comes = { after: 1.25, quiet: 6 };
    // A par of 40 s: from 50 s on, and 6 s after the last move.
    expect(isHelpDue(49.9, 40, 0, comes)).toBe(false);
    expect(isHelpDue(50, 40, 0, comes)).toBe(true);
    expect(isHelpDue(50, 40, 44.1, comes)).toBe(false);
    expect(isHelpDue(50, 40, 44, comes)).toBe(true);
    expect(isHelpDue(80, 40, 75, comes)).toBe(false);
  });
});

describe('the sounds', () => {
  it('are a breath out for Again, and something put down for Undo, as loud as the puzzle has it', () => {
    const heard: unknown[][] = [];
    const sounds = againSounds((...sound) => { heard.push(sound); }, 0.8);
    sounds.again();
    sounds.undo();
    expect(heard).toEqual([['breath out', 0.7], ['put down', 0.8, 0.9]]);
  });
});
