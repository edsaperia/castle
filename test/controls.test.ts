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
