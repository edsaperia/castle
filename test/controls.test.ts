// The sticks as a browser drives them: pointer events in, and what the player wants out.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createControls, type Controls } from '../src/player/controls';

/** As much of an element as the sticks touch. */
class Element extends EventTarget {
  style: Record<string, string> = {};
  classes = new Set<string>();
  classList = { add: (name: string) => this.classes.add(name), remove: (name: string) => this.classes.delete(name) };
  firstElementChild?: Element;
  setPointerCapture() {}
}
const ring = () => Object.assign(new Element(), { firstElementChild: new Element() });

let surface: Element;
let controls: Controls;
const touch = (type: string, pointerId: number, clientX: number, clientY: number) =>
  surface.dispatchEvent(Object.assign(new Event(type), { pointerId, pointerType: 'touch', clientX, clientY }));
/** The older kind of event, which says how many fingers are on the glass. */
const fingers = (type: string, count: number) => window.dispatchEvent(Object.assign(new Event(type), { touches: Array(count).fill({}) }));

beforeEach(() => {
  vi.stubGlobal('window', Object.assign(new EventTarget(), { innerWidth: 844 }));
  vi.stubGlobal('document', new EventTarget());
  surface = new Element();
  controls = createControls(...[surface, ring(), ring()] as unknown as Parameters<typeof createControls>);
});
afterEach(() => vi.unstubAllGlobals());

// Safari on an iPhone numbers touches with big whole numbers that overflow, so they are often below 0.
describe.each([['as Chrome numbers touches', 2, 3], ['as an iPhone numbers touches', -1_438_265_983, -1_438_265_982], ['with 0 and -1', 0, -1]])('the sticks, %s', (_, first, second) => {
  it('walk while the left thumb pushes up, and stop when it lifts', () => {
    touch('pointerdown', first, 100, 300);
    touch('pointermove', first, 100, 244);
    expect(controls.wish()).toEqual({ right: 0, forward: 1, fast: true });
    touch('pointerup', first, 100, 244);
    expect(controls.wish()).toEqual({ right: 0, forward: 0, fast: false });
  });

  it('keep the first thumb when another lands on the same half', () => {
    touch('pointerdown', first, 100, 300);
    touch('pointermove', first, 100, 244);
    touch('pointerdown', second, 200, 300);
    touch('pointermove', second, 200, 356);
    expect(controls.wish()).toEqual({ right: 0, forward: 1, fast: true });
  });

  it('walk and look at once', () => {
    touch('pointerdown', first, 100, 300);
    touch('pointerdown', second, 700, 300);
    touch('pointermove', first, 100, 244);
    touch('pointermove', second, 756, 300);
    expect(controls.wish().forward).toBe(1);
    expect(controls.takeLook(0.1).left).toBeCloseTo(-0.2618, 4);
  });
});

// A browser may never say that a thumb was lifted. The stick must not wait for it for ever.
describe('after a thumb whose lifting was never heard of', () => {
  beforeEach(() => {
    touch('pointerdown', -7, 100, 300);
    touch('pointermove', -7, 100, 244);
    expect(controls.wish().forward).toBe(1);
  });
  const walksAgain = () => {
    touch('pointermove', -8, 120, 356);
    expect(controls.wish()).toEqual({ right: 0, forward: -1, fast: true });
  };

  it('the next touch takes the stick, if it is the only finger on the glass', () => {
    touch('pointerdown', -8, 120, 300);
    fingers('touchstart', 1);
    walksAgain();
  });

  it('the player stops when the next touch is for looking, or for something else', () => {
    touch('pointerdown', -8, 700, 300);
    fingers('touchstart', 1);
    expect(controls.wish().forward).toBe(0);
    touch('pointermove', -8, 756, 300);
    expect(controls.takeLook(0.1).left).toBeLessThan(0);
    // On a button the surface hears of no touch.
    window.dispatchEvent(new Event('pointerdown'));
    fingers('touchstart', 1);
    expect(controls.takeLook(0.1).left).toBeCloseTo(0);
  });

  it('the player stops as soon as no finger is on the glass', () => {
    fingers('touchend', 0);
    expect(controls.wish()).toEqual({ right: 0, forward: 0, fast: false });
  });

  it('a second finger on the glass still takes nothing from the first', () => {
    touch('pointerdown', -8, 120, 300);
    fingers('touchstart', 2);
    touch('pointermove', -8, 120, 356);
    fingers('touchend', 1);
    expect(controls.wish().forward).toBe(1);
  });

  it('a touch that was lifted never comes back, even if the fingers are counted before the next one lands', () => {
    touch('pointerup', -7, 100, 244);
    fingers('touchstart', 1);
    expect(controls.moveStick.touch).toBeUndefined();
    touch('pointerdown', -8, 120, 300);
    walksAgain();
  });

  it('is on record, with all that led to it', () => {
    touch('pointermove', -7, 100, 250);
    touch('pointerdown', -8, 120, 300);
    fingers('touchstart', 1);
    expect(controls.touches.map(({ words }) => words)).toEqual([
      'touch -7 down at 100, 300: move', 'touch -7 moved, 2 times, to 100, 250', 'touch -8 down at 120, 300: no stick free', 'move let go of touch -7, never lifted', 'touch -8 given move',
    ]);
  });

  it('keeps only the last of the record', () => {
    for (let i = 0; i < 30; i++) touch('pointerup', i, 0, 0);
    expect(controls.touches).toHaveLength(12);
    expect(controls.touches.at(-1)!.words).toBe('touch 29 up');
  });
});
