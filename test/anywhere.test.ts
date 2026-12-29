import { describe, expect, it } from 'vitest';
import { NOTHING_DONE, type Deed, type Done } from '../src/deeds/deed';
import { createAnywhere } from '../src/minigames/anywhere';

const deed = (id: string, more: Partial<Deed> = {}): Deed => ({ id, at: { x: 0, y: 0, z: 0 }, word: 'Go', gesture: { kind: 'hold' }, ...more });
const NO_PRESS = { press: false, isHeld: false };
const TICK = 1 / 60;
const done = (id: string, more: Partial<Done> = {}) => new Map([[id, { ...NOTHING_DONE, ...more }]]);

describe('a press anywhere on the right half', () => {
  it('is one on the only deed there is, held as long and let go once', () => {
    const { tell } = createAnywhere();
    const deeds = [deed('one')];
    expect(tell(deeds, done('one'), { press: true, isHeld: true }, TICK).get('one')).toMatchObject({ isPressed: true, isHeld: true, isLetGo: false });
    expect(tell(deeds, done('one'), { press: false, isHeld: true }, TICK).get('one')).toMatchObject({ isPressed: false, isHeld: true });
    expect(tell(deeds, done('one'), NO_PRESS, TICK).get('one')).toMatchObject({ isHeld: false, isLetGo: true });
    expect(tell(deeds, done('one'), NO_PRESS, TICK).get('one')).toMatchObject({ isLetGo: false });
  });
  it('is nobody’s where there are two, or where one stands under a thumb', () => {
    const { tell } = createAnywhere();
    for (const deeds of [[deed('one'), deed('two')], [deed('one', { at: 'right thumb' })], []]) expect([...tell(deeds, new Map(), { press: true, isHeld: true }, TICK)]).toEqual([]);
  });
  it('is not told twice where the board tells of the same thumb as it is let go beside the button', () => {
    const { tell } = createAnywhere();
    const deeds = [deed('one', { gesture: { kind: 'press' } })];
    expect(tell(deeds, done('one'), { press: true, isHeld: true }, TICK).get('one')).toMatchObject({ isPressed: true, isDone: true });
    for (let i = 0; i < 6; i++) tell(deeds, done('one'), { press: false, isHeld: true }, TICK);
    expect(tell(deeds, done('one', { isPressed: true, isDone: true, isLetGo: true, heldFor: 0.1 }), NO_PRESS, TICK).get('one')).toMatchObject({ isPressed: false, isDone: false });
    // And another press after it is one of its own.
    for (let i = 0; i < 20; i++) tell(deeds, done('one'), NO_PRESS, TICK);
    expect(tell(deeds, done('one', { isPressed: true, isHeld: true }), NO_PRESS, TICK).get('one')).toMatchObject({ isPressed: true, isDone: true });
  });
});
