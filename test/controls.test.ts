// The sticks as a browser drives them: pointer events in, and what the player wants out.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createControls, type Controls } from '../src/player/controls';
import { turnedPlace, type DrawnPage } from '../src/player/drawnPage';
import { DEFAULT_SETTINGS, readSettings, saveSettings, type ControlSettings } from '../src/player/settings';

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
let settings: ControlSettings;
let looks: number;
const touch = (type: string, pointerId: number, clientX: number, clientY: number) =>
  surface.dispatchEvent(Object.assign(new Event(type), { pointerId, pointerType: 'touch', clientX, clientY }));
/** The older kind of event, which says how many fingers are on the glass. */
const fingers = (type: string, count: number) => window.dispatchEvent(Object.assign(new Event(type), { touches: Array(count).fill({}) }));

beforeEach(() => {
  vi.stubGlobal('window', Object.assign(new EventTarget(), { innerWidth: 844 }));
  vi.stubGlobal('document', new EventTarget());
  surface = new Element();
  [settings, looks] = [{ ...DEFAULT_SETTINGS }, 0];
  controls = createControls(surface as unknown as HTMLElement, ring() as unknown as HTMLElement, settings, () => { looks++; });
});
afterEach(() => vi.unstubAllGlobals());

describe('where the walking stick is', () => {
  /** Its ring as the page has it, resting on (88, 306), 112 wide. */
  const onPage = () => createControls(surface as unknown as HTMLElement, Object.assign(ring(), { offsetLeft: 32, offsetTop: 250, offsetWidth: 112 }) as unknown as HTMLElement, settings, () => { looks++; });

  // A stranger's swipe there "hardly turned" (#419): it walked sideways.
  it('is about its ring, and a finger elsewhere on that half looks round', () => {
    surface = new Element();
    controls = onPage();
    for (const [x, y] of [[330, 200], [300, 320], [100, 120]]) {
      touch('pointerdown', 5, x, y);
      touch('pointermove', 5, x + 56, y);
      expect(controls.wish(), `${x}, ${y}`).toMatchObject({ right: 0, forward: 0 });
      expect(controls.takeLook().left, `${x}, ${y}`).toBeCloseTo((-56 / 422) * Math.PI, 6);
      touch('pointerup', 5, x + 56, y);
    }
    for (const [x, y] of [[88, 306], [20, 380], [200, 200], [210, 380]]) {
      touch('pointerdown', 6, x, y);
      touch('pointermove', 6, x, y - 56);
      expect(controls.wish().forward, `${x}, ${y}`).toBe(1);
      expect(controls.takeLook().left).toBeCloseTo(0, 9);
      touch('pointerup', 6, x, y - 56);
    }
  });
});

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
    // 56 px of 422 for half a turn.
    expect(controls.takeLook().left).toBeCloseTo((-56 / 422) * Math.PI, 6);
    expect(controls.wish().forward).toBe(1);
  });
});

describe('looking by swiping the right half', () => {
  const HALF_TURN = 422;
  const left = () => controls.takeLook().left;

  it('turns as far as the finger goes, and not while it is still or gone', () => {
    touch('pointerdown', -7, 600, 200);
    expect(left()).toBeCloseTo(0);
    touch('pointermove', -7, 640, 200);
    touch('pointermove', -7, 700, 200);
    expect(left()).toBeCloseTo((-100 / HALF_TURN) * Math.PI, 6);
    // Far from where it landed, and still.
    expect(left()).toBeCloseTo(0);
    touch('pointerup', -7, 700, 200);
    expect(left()).toBeCloseTo(0);
  });

  it('adds swipes up, from wherever each begins', () => {
    for (const from of [500, 640, 440]) {
      touch('pointerdown', -7, from, 200);
      touch('pointermove', -7, from + 200, 260);
      touch('pointerup', -7, from + 200, 260);
    }
    const look = controls.takeLook();
    expect(look.left).toBeCloseTo((-600 / HALF_TURN) * Math.PI, 6);
    expect(look.up).toBeCloseTo((-180 / HALF_TURN) * Math.PI, 6);
  });

  it('goes on into the left half, and leaves the move stick alone', () => {
    touch('pointerdown', -7, 430, 200);
    touch('pointermove', -7, 130, 200);
    expect(left()).toBeCloseTo((300 / HALF_TURN) * Math.PI, 6);
    expect(controls.wish()).toEqual({ right: 0, forward: 0, fast: false });
  });

  it('heeds the first finger only', () => {
    touch('pointerdown', -7, 600, 200);
    touch('pointerdown', -8, 700, 200);
    touch('pointermove', -8, 800, 200);
    expect(left()).toBeCloseTo(0);
  });

  it('is not locked by a finger whose lifting was never heard of', () => {
    touch('pointerdown', -7, 600, 200);
    touch('pointerdown', -8, 650, 200);
    fingers('touchstart', 1);
    touch('pointermove', -8, 750, 200);
    expect(left()).toBeCloseTo((-100 / HALF_TURN) * Math.PI, 6);
  });

  it('tells the page of the first look, and not of a tap', () => {
    touch('pointerdown', -7, 600, 200);
    touch('pointerup', -7, 600, 200);
    expect(looks).toBe(0);
    touch('pointerdown', -7, 600, 200);
    touch('pointermove', -7, 610, 200);
    expect(looks).toBeGreaterThan(0);
  });

  it('heeds the sensitivities at once', () => {
    Object.assign(settings, { look: 2, isUpInverted: true, move: 2 });
    touch('pointerdown', -7, 600, 200);
    touch('pointermove', -7, 700, 180);
    const look = controls.takeLook();
    expect(look.left).toBeCloseTo((-200 / HALF_TURN) * Math.PI, 6);
    expect(look.up).toBeCloseTo((-40 / HALF_TURN) * Math.PI, 6);
    // Twice as sensitive: a full push is 28 px.
    touch('pointerdown', -8, 100, 300);
    touch('pointermove', -8, 100, 272);
    expect(controls.wish()).toEqual({ right: 0, forward: 1, fast: true });
  });

  it('turns by the mouse as before, 0.0022 a pixel, times the same sensitivity', () => {
    Object.assign(document, { pointerLockElement: surface });
    const move = () => document.dispatchEvent(Object.assign(new Event('mousemove'), { movementX: 100, movementY: 50 }));
    move();
    expect(controls.takeLook()).toEqual({ left: expect.closeTo(-0.22, 9), up: expect.closeTo(-0.11, 9) });
    Object.assign(settings, { look: 0.5, isUpInverted: true });
    move();
    expect(controls.takeLook()).toEqual({ left: expect.closeTo(-0.11, 9), up: expect.closeTo(0.055, 9) });
  });
});

// A phone 390 by 844 held sideways with its rotation locked: the page is drawn 844 wide and 390 high, turned clockwise.
describe('on a page drawn sideways', () => {
  let turn: () => void;
  /** The same touch, told as the phone tells it, whose own page is still upright. */
  const upright = (type: string, id: number, x: number, y: number) => touch(type, id, 390 - y, x);
  beforeEach(() => {
    Object.assign(window, { innerWidth: 390 });
    const page: DrawnPage = { isTurned: true, width: 844, placeOf: (at) => turnedPlace(at, { top: 0, right: 390 }), onTurn(act) { turn = act; } };
    controls = createControls(surface as unknown as HTMLElement, ring() as unknown as HTMLElement, settings, () => {}, undefined, undefined, page);
  });

  it('a push up the drawn page walks forward, and a swipe along it turns the head', () => {
    upright('pointerdown', -7, 100, 300);
    upright('pointermove', -7, 100, 244);
    expect(controls.wish()).toEqual({ right: 0, forward: 1, fast: true });
    upright('pointerdown', -8, 600, 200);
    upright('pointermove', -8, 700, 180);
    const look = controls.takeLook();
    expect(look.left).toBeCloseTo((-100 / 422) * Math.PI, 6);
    expect(look.up).toBeCloseTo((20 / 422) * Math.PI, 6);
  });

  it('the halves are the drawn page\'s, whichever way up the phone\'s own is', () => {
    upright('pointerdown', -7, 430, 300);
    expect([controls.moveStick.touch, controls.lookPad.touch]).toEqual([undefined, -7]);
    upright('pointerdown', -8, 410, 20);
    expect(controls.moveStick.touch).toBe(-8);
  });

  it('a thumb is let go when the phone turns its own page, so nothing jumps', () => {
    upright('pointerdown', -7, 100, 300);
    upright('pointermove', -7, 100, 244);
    upright('pointerdown', -8, 600, 200);
    turn();
    expect(controls.wish()).toEqual({ right: 0, forward: 0, fast: false });
    touch('pointermove', -8, 700, 200);
    expect(controls.takeLook().left).toBeCloseTo(0);
  });
});

describe('a click on the view', () => {
  it('asks for the mouse where there is one to hold, and for nothing on an iPhone, which has no pointer lock', () => {
    // As a browser would report it: Node tells of an error in a listener only after the test.
    const listen = vi.spyOn(surface, 'addEventListener');
    createControls(surface as unknown as HTMLElement, ring() as unknown as HTMLElement, settings);
    const click = listen.mock.calls.find(([type]) => type === 'click')![1] as (event: Event) => void;
    // An iPhone's click does not say that it was a touch.
    expect(() => click(new Event('click'))).not.toThrow();
    const requestPointerLock = vi.fn(() => Promise.resolve());
    Object.assign(surface, { requestPointerLock });
    click(new Event('click'));
    expect(requestPointerLock).toHaveBeenCalledTimes(1);
  });
});

describe('the sensitivities kept on the device', () => {
  const store = (text: string | null) => {
    let kept = text;
    return { getItem: () => kept, setItem: (_: string, value: string) => { kept = value; } };
  };

  it('come back as they were saved', () => {
    const device = store(null);
    expect(readSettings(device)).toEqual({ look: 1, move: 1, isUpInverted: false, view: 'third', playAs: 'fox' });
    saveSettings(device, { look: 1.5, move: 0.8, isUpInverted: true, view: 'first', playAs: 'bat' });
    expect(readSettings(device)).toEqual({ look: 1.5, move: 0.8, isUpInverted: true, view: 'first', playAs: 'bat' });
  });

  it.each([
    ['nonsense', '{oops', { look: 1, move: 1, isUpInverted: false, view: 'third', playAs: 'fox' }],
    ['another kind of thing', '3', { look: 1, move: 1, isUpInverted: false, view: 'third', playAs: 'fox' }],
    ['numbers beyond the sliders', '{"look":99,"move":0}', { look: 3, move: 0.7, isUpInverted: false, view: 'third', playAs: 'fox' }],
    ['a view that is not one of the two', '{"view":"sideways"}', { look: 1, move: 1, isUpInverted: false, view: 'third', playAs: 'fox' }],
    ['first person, as chosen', '{"view":"first"}', { look: 1, move: 1, isUpInverted: false, view: 'first', playAs: 'fox' }],
    ['an animal, as chosen', '{"playAs":"mouse"}', { look: 1, move: 1, isUpInverted: false, view: 'third', playAs: 'mouse' }],
    ['an animal that is no word', '{"playAs":7}', { look: 1, move: 1, isUpInverted: false, view: 'third', playAs: 'fox' }],
    ['words for numbers', '{"look":"fast","move":1.2,"isUpInverted":"no"}', { look: 1, move: 1.2, isUpInverted: false, view: 'third', playAs: 'fox' }],
  ])('are made good where the device holds %s', (_, text, good) => {
    expect(readSettings(store(text))).toEqual(good);
  });

  it('do without a device that keeps nothing', () => {
    const refuses = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('SecurityError'); } };
    expect(readSettings(refuses)).toEqual({ look: 1, move: 1, isUpInverted: false, view: 'third', playAs: 'fox' });
    expect(() => saveSettings(refuses, DEFAULT_SETTINGS)).not.toThrow();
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
    expect(controls.takeLook().left).toBeLessThan(0);
    // On a button the surface hears of no touch.
    window.dispatchEvent(new Event('pointerdown'));
    fingers('touchstart', 1);
    touch('pointermove', -8, 800, 300);
    expect(controls.takeLook().left).toBeCloseTo(0);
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
      'touch -7 down at 100, 300: move', 'touch -7 moved, 2 times, to 100, 250', 'touch -8 down at 120, 300: taken already', 'move let go of touch -7, never lifted', 'touch -8 given move',
    ]);
  });

  it('keeps only the last of the record', () => {
    for (let i = 0; i < 30; i++) touch('pointerup', i, 0, 0);
    expect(controls.touches).toHaveLength(12);
    expect(controls.touches.at(-1)!.words).toBe('touch 29 up');
  });
});

// Crouching: a toggle, by C on a keyboard or a button on a phone; while it is on, the wish says so, and is never the
// faster pace.
describe('crouching', () => {
  const key = (type: string, code: string) => window.dispatchEvent(Object.assign(new Event(type), { code }));
  let button: Element;
  beforeEach(() => {
    button = new Element();
    controls = createControls(surface as unknown as HTMLElement, ring() as unknown as HTMLElement, settings, () => {}, button as unknown as HTMLElement);
  });

  it('is turned on and off by C, and holds with the keys that walk', () => {
    expect(controls.wish().crouch).toBeUndefined();
    key('keydown', 'KeyC');
    key('keyup', 'KeyC');
    expect(controls.wish()).toEqual({ right: 0, forward: 0, fast: false, crouch: true });
    key('keydown', 'KeyW');
    key('keydown', 'ShiftLeft');
    expect(controls.wish()).toEqual({ right: 0, forward: 1, fast: false, crouch: true });
    key('keydown', 'KeyC');
    expect(controls.wish()).toEqual({ right: 0, forward: 1, fast: true });
  });

  it('is turned on and off by the button, which shows it, and goes with the move stick', () => {
    button.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerId: 9, pointerType: 'touch' }));
    expect(button.classes.has('held')).toBe(true);
    touch('pointerdown', 3, 100, 300);
    touch('pointermove', 3, 100, 244);
    expect(controls.wish()).toEqual({ right: 0, forward: 1, fast: false, crouch: true });
    button.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerId: 9, pointerType: 'touch' }));
    expect(button.classes.has('held')).toBe(false);
    expect(controls.wish()).toEqual({ right: 0, forward: 1, fast: true });
  });
});

// Jumping: Space, or the Jump button on a phone. A press is kept until it is taken, once.
describe('jumping', () => {
  const key = (type: string, code: string) => window.dispatchEvent(Object.assign(new Event(type), { code }));
  let jump: Element;
  beforeEach(() => {
    jump = new Element();
    controls = createControls(surface as unknown as HTMLElement, ring() as unknown as HTMLElement, settings, () => {}, undefined, jump as unknown as HTMLElement);
  });

  it('is taken once for each press of Space, and not again while it is held', () => {
    expect(controls.takeJump()).toBe(false);
    key('keydown', 'Space');
    expect(controls.takeJump()).toBe(true);
    expect(controls.takeJump()).toBe(false);
    window.dispatchEvent(Object.assign(new Event('keydown'), { code: 'Space', repeat: true }));
    expect(controls.takeJump()).toBe(false);
  });

  it('is taken for a press of the button, unless the gate keeps it for something else', () => {
    jump.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerId: 4, pointerType: 'touch' }));
    expect(controls.takeJump()).toBe(true);
    let presses = 0;
    controls.gateJump(() => ++presses % 2 === 1);
    jump.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerId: 4, pointerType: 'touch' }));
    expect(controls.takeJump()).toBe(true);
    jump.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerId: 4, pointerType: 'touch' }));
    expect(controls.takeJump()).toBe(false);
  });

  it('is held for as long as the thumb is down, wherever it slides, and no longer', () => {
    jump.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerId: 4, pointerType: 'touch' }));
    window.dispatchEvent(Object.assign(new Event('pointerup'), { pointerId: 5 }));
    expect(controls.isJumpHeld).toBe(true);
    window.dispatchEvent(Object.assign(new Event('pointerup'), { pointerId: 4 }));
    expect(controls.isJumpHeld).toBe(false);
    key('keydown', 'Space');
    expect(controls.isJumpHeld).toBe(true);
    key('keyup', 'Space');
    expect(controls.isJumpHeld).toBe(false);
  });
});
