import { describe, expect, it } from 'vitest';
import { NOTHING_DONE, type Deed, type Done } from '../src/deeds/deed';
import { createAnywhere } from '../src/minigames/anywhere';
import { createAtThings, type AtThing } from '../src/minigames/roofs/atThings';

const TICK = 1 / 60;
const EDGE: AtThing = { name: 'rope', label: 'Rope down', key: 'KeyC', at: { x: 1, y: 2, z: 3 } };
const done = (more: Partial<Done> = {}) => new Map([['rope', { ...NOTHING_DONE, ...more }]]);

describe('Bat’s small buttons, each at its own thing', () => {
  it('is at its thing for as long as that is to be seen, and a small one a moment after it is not', () => {
    const own = createAtThings();
    expect(own.deeds([EDGE])).toMatchObject([{ id: 'rope', at: EDGE.at, word: 'Rope down', key: 'KeyC' }] satisfies Partial<Deed>[]);
    for (let i = 0; i < 60; i++) own.tick(TICK, done({ isShown: true }));
    expect(own.small([EDGE])).toEqual([]);
    for (let i = 0; i < 12; i++) own.tick(TICK, done());
    expect(own.small([EDGE])).toEqual([]);
    for (let i = 0; i < 12; i++) own.tick(TICK, done());
    expect(own.small([EDGE])).toEqual([{ name: 'rope', label: 'Rope down', key: 'KeyC' }]);
    own.tick(TICK, done({ isShown: true }));
    expect(own.small([EDGE])).toEqual([]);
  });
  it('says what was pressed', () => expect(createAtThings().tick(TICK, done({ isPressed: true }))).toEqual(['rope']));
  it('has no press that was the leap’s, a little beside it', () => {
    const { apart } = createAnywhere();
    // Heard by the button in the corner as it went down, and told of the deed as it was let go.
    apart(done(), true, TICK);
    for (let i = 0; i < 6; i++) apart(done(), false, TICK);
    expect(apart(done({ isPressed: true, isDone: true, heldFor: 0.1 }), false, TICK).get('rope')).toMatchObject({ isPressed: false, isDone: false });
    for (let i = 0; i < 30; i++) apart(done(), false, TICK);
    expect(apart(done({ isPressed: true, isDone: true }), false, TICK).get('rope')).toMatchObject({ isPressed: true, isDone: true });
  });
});
