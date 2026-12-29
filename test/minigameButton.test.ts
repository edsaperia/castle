// The minigames' one button (src/minigames/button.ts): a press too soon is not heeded, but one that stays down is holding it
// from when the game can take it.
import { beforeEach, describe, expect, it } from 'vitest';
import { createButton, SETTLES, type Button } from '../src/minigames/button';

const [NOTHING, HELD, PRESSED] = [{ press: false, isHeld: false }, { press: false, isHeld: true }, { press: true, isHeld: true }];

describe('the button of a minigame', () => {
  let time = 0;
  let button: Button;
  const after = (more: number) => { time += more; };
  const nobody = () => false;
  beforeEach(() => {
    time = 10_000;
    button = createButton(() => time);
  });

  it('is pressed once, and held until it is let go', () => {
    button.begins(nobody);
    button.press('Space', true);
    expect([button.take(), button.take()]).toEqual([PRESSED, HELD]);
    button.letGo('Space');
    expect(button.take()).toEqual(NOTHING);
  });

  it('is held, and not pressed, by one that was down before the game began, once that has settled', () => {
    button.press('Space', false);
    button.begins(nobody);
    expect(button.take()).toEqual(NOTHING);
    after(SETTLES - 1);
    expect(button.take()).toEqual(NOTHING);
    after(1);
    expect(button.take()).toEqual(HELD);
  });

  it('is held by one that went down in the picture a game opens with, or just after it', () => {
    for (const [before, isTaken] of [[true, false], [false, true]]) {
      button = createButton(() => time);
      button.begins(nobody);
      after(5000);
      if (before) button.press('pointer 1', isTaken);
      button.settles();
      after(100);
      if (!before) button.press('pointer 1', isTaken);
      expect(button.take()).toEqual(NOTHING);
      after(SETTLES);
      expect(button.take()).toEqual(HELD);
    }
  });

  it('knows nothing of a hop on the way in, nor of a press that ended the picture', () => {
    button.press('Space', false);
    button.begins(nobody);
    after(150);
    button.letGo('Space');
    after(SETTLES);
    expect(button.take()).toEqual(NOTHING);
    button.settles();
    button.press('Space', true);
    after(150);
    button.letGo('Space');
    after(SETTLES);
    expect(button.take()).toEqual(NOTHING);
  });

  it('is pressed at once by a new press, though another is down from before', () => {
    button.press('Space', false);
    button.begins(nobody);
    button.press('pointer 1', true);
    expect(button.take()).toEqual(PRESSED);
  });

  it('lets go of what the game says is over as it begins, and of all when nobody can tell', () => {
    button.press('finger 1', true);
    button.begins((by) => by.startsWith('finger'));
    after(SETTLES);
    expect(button.take()).toEqual(NOTHING);
    button.press('Space', true);
    button.clear();
    expect(button.take()).toEqual(PRESSED);
    expect(button.take()).toEqual(NOTHING);
  });
});
