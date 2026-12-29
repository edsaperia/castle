// The buttons at the things themselves (docs/DEEDS.md): which are there, where they stand, whose press it is, and what a
// gesture has come to. With no browser.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createBoard, type Board, type Frame } from '../src/deeds/board';
import { SLACK, type Deed, type Done, type Gesture, type OnPage, type Place } from '../src/deeds/deed';
import { inPicture } from '../src/deeds/inPicture';
import { isInSight } from '../src/deeds/inSight';
import { createMeshLevel } from '../src/player/meshLevel';
import { APART, RADIUS, settle, type Box } from '../src/deeds/settle';
import { FIELD_OF_VIEW } from '../src/player/measures';
import type { View } from '../src/player/walk';

const [WIDE, HIGH] = [844, 390];
const EYE: View = { x: 0, y: 1, z: 0, yaw: 0, pitch: 0 };
const frame = (more: Partial<Frame> = {}): Frame => ({ view: EYE, wide: WIDE, high: HIGH, page: { left: 8, top: 8, right: WIDE - 8, bottom: HIGH - 8 }, boxes: [], isClear: () => true, ...more });
/** Straight ahead, in the middle of the picture. */
const AHEAD: Place = { x: 0, y: 1, z: -2 };
const MIDDLE = { x: WIDE / 2, y: HIGH / 2 };
const take: Deed = { id: 'take', at: AHEAD, word: 'Take', gesture: { kind: 'press' }, far: 0.5 };
const TICK = 1 / 60;

/** Offers these for a picture, and gives what was done of the first. */
function played(board: Board = createBoard()) {
  let now = frame();
  return {
    board,
    set frame(next: Frame) { now = next; },
    next(deeds: Deed | readonly Deed[], pictures = 1, seconds = TICK): Done {
      const own = [deeds].flat() as Deed[];
      let done: Done | undefined;
      for (let i = 0; i < pictures; i++) {
        const all = own.map((deed) => board.offer(deed));
        done = all[0];
        this.buttons = board.picture(now, seconds);
      }
      return done!;
    },
    buttons: [] as ReturnType<Board['picture']>,
  };
}

describe('where a place is in the picture', () => {
  it('is where the drawing library has it', () => {
    const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, WIDE / HIGH, 0.1, 100);
    for (const [yaw, pitch, x, y, z] of [[0, 0, 0.4, 1.2, -3], [0.7, -0.4, -2, 0.1, -2], [-2.4, 0.3, 1.5, 2, 2.2]]) {
      const view: View = { x: 0.2, y: 1.1, z: 0.3, yaw, pitch };
      camera.position.set(view.x, view.y, view.z);
      camera.rotation.set(pitch, yaw, 0, 'YXZ');
      camera.updateMatrixWorld();
      const by = new THREE.Vector3(x, y, z).project(camera);
      expect(Math.abs(by.z)).toBeLessThan(1);
      const own = inPicture({ view, wide: WIDE, high: HIGH }, { x, y, z })!;
      expect(own.x).toBeCloseTo(((by.x + 1) / 2) * WIDE, 3);
      expect(own.y).toBeCloseTo(((1 - by.y) / 2) * HIGH, 3);
    }
    expect(inPicture({ view: EYE, wide: WIDE, high: HIGH }, { x: 0, y: 1, z: 2 })).toBeUndefined();
  });
});

it('is in sight with nothing but its own wall behind it, or an open door’s leaf before it, which the camera sees through', () => {
  const wall = (z: number) => createMeshLevel([new THREE.BoxGeometry(4, 4, 0.1).translate(0, 1, z)]);
  expect(isInSight(wall(-1.9), EYE, AHEAD)).toBe(true);
  expect(isInSight(wall(-1), EYE, AHEAD)).toBe(false);
  expect(isInSight({ ...wall(-1), pastLeaves: wall(-2.2) }, EYE, AHEAD)).toBe(true);
  expect(isInSight({ ...wall(-1), pastLeaves: wall(-1) }, EYE, AHEAD)).toBe(false);
});

describe('which are there', () => {
  it('comes up once its thing is in reach and in view, and stays a little past the edge of reach', () => {
    const own = played();
    own.next({ ...take, far: 1.05 });
    expect(own.buttons).toHaveLength(0);
    own.next({ ...take, far: 1 });
    expect(own.buttons).toMatchObject([{ x: MIDDLE.x, y: MIDDLE.y }]);
    own.next({ ...take, far: SLACK - 0.01 });
    expect(own.buttons).toHaveLength(1);
    own.next({ ...take, far: SLACK + 0.01 });
    expect(own.buttons).toHaveLength(0);
    // And it does not come up again at that.
    own.next({ ...take, far: SLACK - 0.01 });
    expect(own.buttons).toHaveLength(0);
  });

  it('is gone with its thing: out of the picture, behind the eye, or no longer offered', () => {
    const own = played();
    own.next(take);
    for (const yaw of [1.5, Math.PI]) {
      own.frame = frame({ view: { ...EYE, yaw } });
      own.next(take);
      expect(own.buttons, `${yaw}`).toHaveLength(0);
    }
    own.frame = frame();
    own.next(take);
    expect(own.buttons).toHaveLength(1);
    own.next([]);
    expect(own.buttons).toHaveLength(0);
  });

  it('is at the foot of the page for what is just before one’s paws, under the picture', () => {
    const own = played();
    own.next({ ...take, id: 'low', at: { x: 0, y: 0.7, z: -0.36 } });
    expect(own.buttons).toMatchObject([{ x: MIDDLE.x, y: HIGH - 8 - RADIUS }]);
    // And not for what is over it, or behind.
    own.next([{ ...take, id: 'high', at: { x: 0, y: 1.3, z: -0.36 } }, { ...take, id: 'back', at: { x: 0, y: 0.7, z: 0.36 } }]);
    expect(own.buttons).toHaveLength(0);
  });

  it('never comes up behind stone, and goes when stone has been before it for a moment', () => {
    const own = played();
    own.frame = frame({ isClear: () => false });
    own.next(take, 30);
    expect(own.buttons).toHaveLength(0);
    own.frame = frame();
    own.next(take);
    own.frame = frame({ isClear: () => false });
    own.next(take, 6);
    expect(own.buttons).toHaveLength(1);
    own.next(take, 12);
    expect(own.buttons).toHaveLength(0);
  });

  it('goes with its thing as the view turns', () => {
    const own = played();
    own.next(take);
    own.frame = frame({ view: { ...EYE, yaw: 0.2 } });
    own.next(take);
    expect(own.buttons[0].x).toBeCloseTo(inPicture(frame({ view: { ...EYE, yaw: 0.2 } }), AHEAD)!.x, 6);
    expect(own.buttons[0].x).toBeGreaterThan(MIDDLE.x + 50);
  });
});

describe('where they stand', () => {
  const page: Box = { left: 8, top: 8, right: WIDE - 8, bottom: HIGH - 8 };
  const isClear = (at: OnPage, box: Box) => at.x + RADIUS <= box.left || at.x - RADIUS >= box.right || at.y + RADIUS <= box.top || at.y - RADIUS >= box.bottom;

  it('is whole on the page, clear of all else on it, and apart from the others', () => {
    // As on a phone: the words, the countdown and the cog, and the stick.
    const boxes: Box[] = [{ left: 10, top: 10, right: 380, bottom: 90 }, { left: 660, top: 10, right: 770, bottom: 50 }, { left: 788, top: 8, right: 836, bottom: 56 }, { left: 32, top: 250, right: 144, bottom: 362 }];
    let seed = 1;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let round = 0; round < 300; round++) {
      const wanted = Array.from({ length: 1 + (round % 4) }, () => ({ x: random() * WIDE, y: random() * HIGH }));
      const at = settle(wanted, page, boxes);
      at.forEach((one, i) => {
        expect(one.x >= page.left + RADIUS - 0.1 && one.x <= page.right - RADIUS + 0.1 && one.y >= page.top + RADIUS - 0.1 && one.y <= page.bottom - RADIUS + 0.1, `${round}: on the page`).toBe(true);
        for (const box of boxes) expect(isClear(one, box), `${round}: clear of ${JSON.stringify(box)} at ${JSON.stringify(one)}`).toBe(true);
        for (const other of at.slice(0, i)) expect(Math.hypot(one.x - other.x, one.y - other.y), `${round}: apart`).toBeGreaterThan(RADIUS * 2 + APART / 2);
      });
    }
  });

  it('is just where it is wanted where nothing is in the way', () => {
    expect(settle([{ x: 300, y: 200 }, { x: 500, y: 210 }], page, [])).toEqual([{ x: 300, y: 200 }, { x: 500, y: 210 }]);
  });

  it('is under the thumbs, left and right, for those that stay there', () => {
    const own = played();
    const under = (id: string, at: Deed['at']): Deed => ({ id, at, word: id, gesture: { kind: 'press' } });
    own.next([under('one', 'right thumb'), under('two', 'left thumb'), under('three', 'right thumb')]);
    const [one, two, three] = own.buttons;
    expect(one.x).toBeGreaterThan(WIDE - 80);
    expect(two.x).toBeLessThan(80);
    expect(one.x - three.x).toBeGreaterThan(RADIUS * 2);
    // Each keeps its place when another goes.
    own.next([under('three', 'right thumb')]);
    expect(own.buttons[0].x).toBe(three.x);
  });
});

describe('whose press it is', () => {
  const at = (right: number, up = 0): OnPage => ({ x: MIDDLE.x + right, y: MIDDLE.y - up });

  it('is a button’s if it lands on it, and is told once', () => {
    const own = played();
    own.next(take);
    expect(own.board.press('1', at(20))).toBe('its own');
    expect(own.next(take)).toMatchObject({ isPressed: true, isDone: true, isHeld: true });
    expect(own.next(take)).toMatchObject({ isPressed: false, isDone: false, isHeld: true });
    own.board.letGo('1');
    expect(own.next(take)).toMatchObject({ isLetGo: true, isHeld: false });
    expect(own.next(take)).toMatchObject({ isLetGo: false });
  });

  it('counts beside a lone one, if it is a tap; a swipe from there is none', () => {
    const own = played();
    own.next(take);
    expect(own.board.press('1', at(80))).toBe('maybe');
    expect(own.next(take, 3).isPressed).toBe(false);
    own.board.letGo('1');
    expect(own.next(take)).toMatchObject({ isPressed: true, isDone: true });
    own.next(take);
    expect(own.board.press('2', at(80))).toBe('maybe');
    own.board.move('2', at(95));
    own.board.letGo('2');
    expect(own.next(take).isPressed).toBe(false);
    // Far from it, it is nobody's.
    expect(own.board.press('3', at(200))).toBeUndefined();
  });

  it('is the nearest one’s, where there are several', () => {
    const own = played();
    const other: Deed = { ...take, id: 'other', at: { x: 0.8, y: 1, z: -2 } };
    own.next([take, other]);
    const [first, second] = own.buttons;
    expect(second.x - first.x).toBeGreaterThan(100);
    expect(own.board.press('1', { x: second.x - 50, y: second.y })).toBe('maybe');
    own.board.letGo('1');
    const [one, two] = [own.board.offer(take), own.board.offer(other)];
    expect([one.isPressed, two.isPressed]).toEqual([false, true]);
    own.board.picture(frame(), TICK);
    // And no longer from as far as beside a lone one.
    expect(own.board.press('2', at(-80))).toBeUndefined();
  });

  it('is that thumb’s until it is let go, wherever the view turns and however far off its thing is', () => {
    const own = played();
    const lift: Deed = { ...take, gesture: { kind: 'hold' } };
    own.next(lift);
    own.board.press('1', at(5));
    own.next(lift);
    own.frame = frame({ view: { ...EYE, yaw: Math.PI }, isClear: () => false });
    expect(own.next({ ...lift, far: 9 }, 60).isHeld).toBe(true);
    expect(own.buttons).toMatchObject([{ x: MIDDLE.x, y: MIDDLE.y, isHeld: true }]);
    own.board.letGo('1');
    expect(own.next({ ...lift, far: 9 })).toMatchObject({ isLetGo: true });
    expect(own.buttons).toHaveLength(0);
  });

  it('is two at once for two thumbs', () => {
    const own = played();
    const [left, right]: Deed[] = [{ id: 'left', at: 'left thumb', word: 'Lean left', shape: { kind: 'arrow', way: 'left' }, gesture: { kind: 'hold' } }, { id: 'right', at: 'right thumb', word: 'Lean right', shape: { kind: 'arrow', way: 'right' }, gesture: { kind: 'hold' } }];
    own.next([left, right]);
    own.board.press('1', own.buttons[0]);
    own.board.press('2', own.buttons[1]);
    expect([own.board.offer(left).isHeld, own.board.offer(right).isHeld]).toEqual([true, true]);
  });

  it('is by its key too, and of two with the same key the nearer’s, which alone shows it', () => {
    const own = played();
    const [near, far]: Deed[] = [{ ...take, id: 'near', far: 0.2, key: 'KeyE' }, { ...take, id: 'far', at: { x: 0.8, y: 1, z: -2 }, far: 0.8, key: 'KeyE' }];
    own.next([far, near]);
    expect(own.buttons.map(({ deed, key }) => [deed.id, key])).toEqual([['far', undefined], ['near', 'KeyE']]);
    expect(own.board.key('KeyX', true)).toBe(false);
    expect(own.board.key('KeyE', true)).toBe(true);
    expect(own.board.offer(near)).toMatchObject({ isPressed: true });
    // Nothing is pressed that is not there to be seen.
    const none = played();
    none.next({ ...take, far: 2, key: 'KeyE' });
    expect(none.board.key('KeyE', true)).toBe(false);
  });

  it('is nobody’s once the page took it away, or it was after something else', () => {
    const own = played();
    own.next(take);
    own.board.press('1', at(80));
    own.board.letGo('1', true);
    expect(own.next(take).isPressed).toBe(false);
    own.board.press('2', at(80));
    own.board.forget('2');
    own.board.letGo('2');
    expect(own.next(take).isPressed).toBe(false);
  });
});

describe('what a gesture has come to', () => {
  const by = (gesture: Gesture, more: Partial<Deed> = {}): Deed => ({ ...take, gesture, ...more });
  const begun = (deed: Deed) => { const own = played(); own.next(deed); return own; };

  it('a hold: done after so long, and what was done of it sinks again', () => {
    const lift = by({ kind: 'hold', seconds: 1, sinks: 2 });
    const own = begun(lift);
    own.board.press('1', MIDDLE);
    expect(own.next(lift, 31).share).toBeCloseTo(0.5, 1);
    expect(own.buttons[0].ring).toMatchObject({ is: 'fills' });
    own.board.letGo('1');
    expect(own.next(lift, 31).share).toBeCloseTo(0.25, 1);
    own.board.press('1', MIDDLE);
    let done = 0;
    for (let i = 0; i < 90; i++) if (own.next(lift).isDone) done++;
    expect(done).toBe(1);
  });

  it('a hold that lands beside it is one once it has stayed, and the look lets go of it', () => {
    const lift = by({ kind: 'hold' });
    const own = begun(lift);
    expect(own.board.press('1', { x: MIDDLE.x + 70, y: MIDDLE.y })).toBe('maybe');
    expect(own.next(lift, 5).isHeld).toBe(false);
    expect(own.board.taken()).toEqual([]);
    expect(own.next(lift, 8).isHeld).toBe(true);
    expect(own.board.taken()).toEqual(['1']);
  });

  it('a drag: as far as the thumb goes along its line, back if it is let go, and done at its end', () => {
    // A lever, from up on the wall to down.
    const pull = by({ kind: 'drag', to: { x: 0, y: 0.6, z: -2 } });
    const own = begun(pull);
    const line = own.buttons[0].line!;
    expect(Math.abs(line.x)).toBeLessThan(1);
    expect(line.y).toBeGreaterThan(60);
    own.board.press('1', MIDDLE);
    own.next(pull);
    own.board.move('1', { x: MIDDLE.x + 40, y: MIDDLE.y + line.y / 2 });
    own.next(pull);
    expect(own.next(pull)).toMatchObject({ isDone: false });
    expect(own.next(pull).share).toBeCloseTo(0.5, 6);
    expect(own.buttons[0].y).toBeCloseTo(MIDDLE.y + line.y / 2, 6);
    own.board.letGo('1');
    expect(own.next(pull, 30).share).toBe(0);
    own.board.press('1', MIDDLE);
    own.board.move('1', { x: MIDDLE.x, y: MIDDLE.y + line.y + 5 });
    own.next(pull);
    expect(own.next(pull)).toMatchObject({ isDone: true, share: 1 });
    expect(own.next(pull)).toMatchObject({ isDone: false });
  });

  it('a drag by its key goes all the way by itself while it is down', () => {
    const pull = by({ kind: 'drag', to: 'down' }, { key: 'KeyE' });
    const own = begun(pull);
    own.board.key('KeyE', true);
    let done = 0;
    for (let i = 0; i < 40; i++) if (own.next(pull).isDone) done++;
    expect(done).toBe(1);
  });

  it('a drag that runs straight away from the eye, or off the page, can be made all the same', () => {
    const away = by({ kind: 'drag', to: { x: 0, y: 1, z: -4 } });
    const own = begun(away);
    expect(own.buttons[0].line!.y).toBeGreaterThan(60);
    // Low in the picture, its line down would go off it.
    const low = by({ kind: 'drag', to: 'down' }, { id: 'low', at: { x: 0, y: 0, z: -2 } });
    const [button] = (own.next(low), own.buttons);
    expect(button.y + button.line!.y).toBeLessThanOrEqual(HIGH - 8 - RADIUS + 1e-6);
  });

  it('a door left ajar stays where it was left, and one that is only tapped is shoved', () => {
    let ajar = 0;
    const door = () => by({ kind: 'drag', to: 'right', from: ajar });
    const own = begun(door());
    own.board.press('1', MIDDLE);
    own.board.move('1', { x: MIDDLE.x + own.buttons[0].line!.x * 0.4, y: MIDDLE.y });
    own.next(door());
    ajar = own.next(door()).share;
    expect(ajar).toBeCloseTo(0.4, 6);
    own.board.letGo('1');
    expect(own.next(door()).isTap).toBe(false);
    expect(own.next(door(), 30).share).toBeCloseTo(0.4, 6);
    own.board.press('2', own.buttons[0]);
    own.next(door(), 3);
    own.board.letGo('2');
    expect(own.next(door())).toMatchObject({ isLetGo: true, isTap: true });
  });

  it('rapid presses add up, sink between them, and count beside it too', () => {
    const heave = by({ kind: 'rapid', presses: 5, sinks: 5 });
    const press = (every: number) => {
      const own = begun(heave);
      let done = 0;
      for (let i = 0; i < 20; i++) {
        expect(own.board.press('1', { x: MIDDLE.x + 60, y: MIDDLE.y })).toBe('its own');
        for (let k = 0; k < every; k++) {
          if (own.next(heave).isDone) done++;
          if (k === 2) own.board.letGo('1');
        }
        if (done) return i + 1;
      }
      return undefined;
    };
    expect(press(8)).toBeLessThan(9);
    // Slower than it sinks, never.
    expect(press(66)).toBeUndefined();
  });

  it('a press at a moment says how early it was, or how late', () => {
    const own = begun(by({ kind: 'timed', in: 0.3 }));
    expect(own.buttons[0].closes).toBeCloseTo(0.3, 6);
    own.board.press('1', MIDDLE);
    expect(own.next(by({ kind: 'timed', in: 0.28 }))).toMatchObject({ isDone: true, early: 0.3 });
  });

  it('one that is steered says where its thumb is, and is under it', () => {
    const ring = by({ kind: 'steer' });
    const own = begun(ring);
    own.board.press('1', MIDDLE);
    own.board.move('1', { x: MIDDLE.x + 39, y: MIDDLE.y - 78 });
    own.next(ring);
    const { thumb } = own.next(ring);
    expect(thumb!.right).toBeCloseTo(0.2, 6);
    expect(thumb!.up).toBeCloseTo(0.4, 6);
    expect(own.buttons[0]).toMatchObject({ x: MIDDLE.x + 39, y: MIDDLE.y - 78 });
  });

  it('under a thumb, a tap anywhere on its half is one on it', () => {
    const own = begun(by({ kind: 'hold' }, { at: 'right thumb', isAnywhere: true }));
    expect(own.board.press('1', { x: WIDE / 2 - 20, y: 100 })).toBeUndefined();
    expect(own.board.press('2', { x: WIDE / 2 + 20, y: 100 })).toBe('its own');
  });
});

/** What the review of the minigames has each of its buttons as (issue #612, groups B to E): each can be offered, shown, pressed and heard of. Nothing here is built yet. */
describe('the review’s cases, as data', () => {
  const [hold1, hold2]: Place[] = [{ x: -0.4, y: 1.4, z: -2 }, { x: 0.5, y: 1.5, z: -2 }];
  const press = { kind: 'press' } as const;
  const hold = { kind: 'hold' } as const;
  const CASES: Readonly<Record<string, readonly Deed[]>> = {
    'B, the climb: each hold in reach, the clean one just as the paws land': [
      { id: 'hold 1', at: hold1, word: 'Up left', shape: { kind: 'arrow', way: hold1 }, gesture: { kind: 'timed', in: 0.2 }, far: 0.7 },
      { id: 'hold 2', at: hold2, word: 'Up', gesture: press, far: 0.9 }],
    'B, the swing: the next beam or bell rope': [{ id: 'beam', at: hold1, word: 'Catch', gesture: hold, far: 0.8 }, { id: 'rope', at: hold2, word: 'Catch', gesture: hold, far: 0.9 }],
    'B, the drop: on his head, closing as Bat comes over': [{ id: 'his head', at: AHEAD, word: 'Let go', gesture: { kind: 'timed', in: 0.7 } }],
    'B, the snatch: the keys, then the lock': [{ id: 'keys', at: AHEAD, word: 'Swoop', gesture: { kind: 'timed', in: 0.4 }, isBeside: true }],
    'B, the bonk: at the back of his head': [{ id: 'bonk', at: AHEAD, word: 'Bonk', gesture: press, far: 1 }],
    'B, the sweep: an arrow to each dark strip': ([['left', 'left'], ['right', 'right'], ['two ahead', 'up']] as const).map(([id, way], i) => ({ id, at: { x: (i - 1) * 0.7, y: 0.4, z: -2 }, word: `Go ${id}`, shape: { kind: 'arrow', way }, gesture: press })),
    'B, the push: out for a push, in for a pull': [{ id: 'push', at: { x: 0.3, y: 1, z: -2 }, word: 'Push', shape: { kind: 'arrow', way: { x: 1.3, y: 1, z: -2 } }, gesture: hold }, { id: 'pull', at: { x: -0.4, y: 1, z: -2 }, word: 'Pull', shape: { kind: 'arrow', way: { x: -0.4, y: 1, z: -1 } }, gesture: hold }],
    'B, the topple: turned, and rammed': [{ id: 'turn', at: hold1, word: 'Turn', shape: { kind: 'bent arrow', turns: 'left' }, gesture: press }, { id: 'ram', at: hold2, word: 'Ram', shape: { kind: 'arrow', way: 'up' }, gesture: hold, ring: { share: 0.5, is: 'fills' } }],
    'B, over the roofs: each at its hook, edge or window': [{ id: 'hook', at: hold1, word: 'Pull', gesture: { kind: 'hold', seconds: 1 } }, { id: 'edge', at: AHEAD, word: 'Rope down', gesture: press }, { id: 'window', at: hold2, word: 'In', gesture: press }],
    'B, past the guards and inside the walls: a look round the corner': [{ id: 'peek', at: AHEAD, word: 'Peek', shape: { kind: 'eye' }, gesture: hold, key: 'KeyQ' }],
    'C, barge, ram and tray: held, the ring fills, let go': [{ id: 'wind up', at: 'right thumb', word: 'Wind up', gesture: hold, ring: { share: 0.75, is: 'fills' }, isAnywhere: true }],
    'C, the sluice: hand over hand': [{ id: 'left paw', at: 'left thumb', word: 'Left', gesture: hold }, { id: 'right paw', at: 'right thumb', word: 'Right', gesture: hold, isIdle: true }],
    'C, the vault: rapid presses while the door hangs': [{ id: 'heave', at: AHEAD, word: 'Heave', gesture: { kind: 'rapid', presses: 12, sinks: 3 } }],
    'C, the great wheel: in steps, left and right': [{ id: 'left', at: 'left thumb', word: 'Step', shape: { kind: 'arrow', way: 'up' }, gesture: press }, { id: 'right', at: 'right thumb', word: 'Step', shape: { kind: 'arrow', way: 'up' }, gesture: press }],
    'D, the shot: held for the breath, steered to aim, let go to shoot': [{ id: 'bow', at: 'right thumb', word: 'Shoot', gesture: { kind: 'steer' }, ring: { share: 0.6, is: 'runs out' }, isAnywhere: true }],
    'D, the glide: the flaps that are left': [{ id: 'flap', at: 'right thumb', word: 'Flap', gesture: press, ring: { share: 2 / 3, is: 'runs out' }, isAnywhere: true }],
    'E, the steady paw: the ring drawn along the wire, the breath held by the other thumb': [{ id: 'ring', at: AHEAD, word: 'Draw', gesture: { kind: 'steer' } }, { id: 'breath', at: 'left thumb', word: 'Hold breath', gesture: hold, ring: { share: 0.9, is: 'runs out' } }],
    'E, the beam: an arrow under each thumb': [{ id: 'lean left', at: 'left thumb', word: 'Lean left', shape: { kind: 'arrow', way: 'left' }, gesture: hold }, { id: 'lean right', at: 'right thumb', word: 'Lean right', shape: { kind: 'arrow', way: 'right' }, gesture: hold }],
  };
  it.each(Object.entries(CASES))('%s', (_, deeds) => {
    const own = played();
    own.next(deeds);
    expect(own.buttons.map(({ deed }) => deed.id)).toEqual(deeds.map(({ id }) => id));
    own.buttons.forEach((button, i) => expect(own.board.press(String(i), button), button.deed.id).toBe('its own'));
    for (const deed of deeds) expect(own.board.offer(deed), deed.id).toMatchObject({ isShown: true, isPressed: true, isHeld: true });
    own.board.picture(frame(), TICK);
    own.buttons.forEach((_, i) => own.board.letGo(String(i)));
    for (const deed of deeds) expect(own.board.offer(deed), deed.id).toMatchObject({ isLetGo: true, isHeld: false });
  });
});
