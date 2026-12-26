// The player's controls in the browser: keys and mouse on a computer, two sticks under the thumbs on a phone. They only
// say what is wanted; the movement decides what happens.
import { STAND_STILL, type Wish } from './movement';
import { lookFromStick, STICK_REACH, stickPush, wishFromStick, type Push } from './sticks';

export interface Controls {
  wish(): Wish;
  /** How far the head has turned since this was last asked, in radians to the left and up. */
  takeLook(seconds: number): { left: number; up: number };
  /** The browser's number for the thumb on the move stick, if there is one, and how far it pushes. */
  readonly moveStick: { touch: number | undefined; push: Push };
  readonly lookStick: { touch: number | undefined; push: Push };
  /** What was last heard of touches, for a report of what went wrong: in words, and when, as `performance.now` has it. */
  readonly touches: readonly TouchNote[];
}

export interface TouchNote { words: string; at: number }
const MOST_NOTES = 12;

/** Radians for each pixel the mouse moves: a sweep of 18 cm at 800 pixels to the inch turns right round. */
const MOUSE_TURN = 0.0022;
/** The keys by where they are, so that W, A, S and D sit together on every keyboard. */
const KEYS: Record<string, readonly [right: number, forward: number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1],
  KeyS: [0, -1], ArrowDown: [0, -1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
const NO_PUSH: Push = { right: 0, up: 0 };

/** One stick: a ring that comes to where the thumb lands, and a knob under the thumb. */
function createStick(ring: HTMLElement) {
  const knob = ring.firstElementChild as HTMLElement;
  /** The touch that holds it. Its number says nothing by itself: an iPhone's are often below 0. */
  let pointer: number | undefined;
  let [x, y] = [0, 0];
  let push = NO_PUSH;
  const place = () => {
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
  };
  return {
    get touch() { return pointer; },
    get push() { return push; },
    isFree: () => pointer === undefined,
    holds: (id: number) => id === pointer,
    press(event: PointerEvent) {
      [pointer, x, y] = [event.pointerId, event.clientX, event.clientY];
      ring.classList.add('held');
      place();
    },
    drag({ clientX, clientY }: PointerEvent) {
      let [right, down] = [clientX - x, clientY - y];
      const over = Math.hypot(right, down) / STICK_REACH;
      if (over > 1) {
        // The ring comes along behind a thumb that goes past its rim, so turning back works at once.
        [right, down] = [right / over, down / over];
        [x, y] = [clientX - right, clientY - down];
        place();
      }
      knob.style.transform = `translate(${right}px, ${down}px)`;
      push = stickPush(right, down);
    },
    release() {
      pointer = undefined;
      push = NO_PUSH;
      ring.classList.remove('held');
      ring.style.left = ring.style.top = knob.style.transform = '';
    },
  };
}

/** `surface` is what is clicked or touched. The rings are elements with a knob inside; their resting places are the page's. */
export function createControls(surface: HTMLElement, moveRing: HTMLElement, lookRing: HTMLElement): Controls {
  const held = new Set<string>();
  const [moveStick, lookStick] = [createStick(moveRing), createStick(lookRing)];
  const sticks = [moveStick, lookStick];
  let [left, up] = [0, 0];

  window.addEventListener('keydown', (event) => {
    // Leave the browser's own shortcuts alone.
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code in KEYS) event.preventDefault();
    held.add(event.code);
  });
  window.addEventListener('keyup', ({ code }) => held.delete(code));
  // A key or thumb let go while the page is not looking is never heard of.
  const letGo = () => {
    held.clear();
    for (const stick of sticks) stick.release();
  };
  window.addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', letGo);

  surface.addEventListener('click', (event) => {
    if ((event as PointerEvent).pointerType === 'touch' || document.pointerLockElement === surface) return;
    // Refused if it is asked for too soon after Esc: the next click asks again.
    Promise.resolve(surface.requestPointerLock()).catch(() => {});
  });
  document.addEventListener('mousemove', ({ movementX, movementY }) => {
    if (document.pointerLockElement !== surface) return;
    left -= movementX * MOUSE_TURN;
    up -= movementY * MOUSE_TURN;
  });

  const touches: TouchNote[] = [];
  const note = (words: string) => {
    touches.push({ words, at: performance.now() });
    if (touches.length > MOST_NOTES) touches.shift();
  };
  const nameOf = (stick: typeof moveStick) => (stick === moveStick ? 'move' : 'look');
  const placeOf = ({ clientX, clientY }: PointerEvent) => `${Math.round(clientX)}, ${Math.round(clientY)}`;
  const stickFor = ({ clientX }: PointerEvent) => (clientX < window.innerWidth / 2 ? moveStick : lookStick);
  function take(stick: typeof moveStick, event: PointerEvent) {
    surface.setPointerCapture(event.pointerId);
    stick.press(event);
  }
  /** The last touch to land on the surface, unless it has been lifted; and how often one has moved. */
  let newest: PointerEvent | undefined;
  let moves = { touch: NaN, count: 0 };
  // This comes before the surface hears of it, which it does not if the touch is on a button.
  window.addEventListener('pointerdown', ({ target, pointerId, pointerType }) => {
    newest = undefined;
    if (pointerType === 'touch' && target !== surface) note(`touch ${pointerId} down on ${(target as Element).id || (target as Element).tagName}`);
  }, { capture: true });
  surface.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch') return;
    newest = event;
    const stick = stickFor(event);
    note(`touch ${event.pointerId} down at ${placeOf(event)}: ${stick.isFree() ? nameOf(stick) : 'no stick free'}`);
    if (stick.isFree()) take(stick, event);
  });
  surface.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'touch') return;
    const isSame = moves.touch === event.pointerId && touches.at(-1)?.words.startsWith(`touch ${event.pointerId} moved`);
    moves = { touch: event.pointerId, count: isSame ? moves.count + 1 : 1 };
    if (isSame) touches.pop();
    note(`touch ${event.pointerId} moved, ${moves.count} times, to ${placeOf(event)}`);
    sticks.find((stick) => stick.holds(event.pointerId))?.drag(event);
  });
  for (const end of ['pointerup', 'pointercancel'] as const) {
    surface.addEventListener(end, (event) => {
      if (event.pointerType === 'touch') note(`touch ${event.pointerId} ${end.slice('pointer'.length)}`);
      if (newest?.pointerId === event.pointerId) newest = undefined;
      sticks.find((stick) => stick.holds(event.pointerId))?.release();
    });
  }

  // A browser may never say that a touch has ended. Its stick would then wait for it for ever, and take no other. The
  // older touch events say how many fingers are on the glass, so a stick held by one that is not there is let go.
  const letGoOfLost = (isThere: (stick: typeof moveStick) => boolean) => {
    for (const stick of sticks) {
      if (stick.isFree() || isThere(stick)) continue;
      note(`${nameOf(stick)} let go of touch ${stick.touch}, never lifted`);
      stick.release();
    }
  };
  window.addEventListener('touchstart', (event) => {
    if (event.touches.length !== 1) return;
    letGoOfLost((stick) => newest !== undefined && stick.holds(newest.pointerId));
    if (!newest || sticks.some((stick) => stick.holds(newest!.pointerId))) return;
    note(`touch ${newest.pointerId} given ${nameOf(stickFor(newest))}`);
    take(stickFor(newest), newest);
  }, { passive: true });
  for (const end of ['touchend', 'touchcancel'] as const) {
    window.addEventListener(end, (event) => { if (event.touches.length === 0) letGoOfLost(() => false); }, { passive: true });
  }
  surface.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    moveStick, lookStick, touches,
    wish() {
      if (!moveStick.isFree()) return wishFromStick(moveStick.push);
      let [right, forward] = [0, 0];
      for (const code of held) {
        right += KEYS[code]?.[0] ?? 0;
        forward += KEYS[code]?.[1] ?? 0;
      }
      if (right === 0 && forward === 0) return STAND_STILL;
      return { right: Math.sign(right), forward: Math.sign(forward), fast: held.has('ShiftLeft') || held.has('ShiftRight') };
    },
    takeLook(seconds) {
      const turning = lookFromStick(lookStick.push);
      const look = { left: left + turning.left * seconds, up: up + turning.up * seconds };
      [left, up] = [0, 0];
      return look;
    },
  };
}
