// The player's controls in the browser: keys and mouse on a computer, a stick under the left thumb and swipes of the right on a phone. They only
// say what is wanted; the movement decides what happens.
import { plainPage, type Drawn, type DrawnPage } from './drawnPage';
import { STAND_STILL, type Wish } from './movement';
import type { ControlSettings } from './settings';
import { lookFromSwipe, STICK_REACH, stickPush, wishFromStick, type Push } from './sticks';

export interface Controls {
  wish(): Wish;
  /** How far the head has turned since this was last asked, in radians to the left and up. */
  takeLook(): { left: number; up: number };
  /** The browser's number for the thumb on the move stick, if there is one, and how far it pushes. */
  readonly moveStick: { touch: number | undefined; push: Push };
  /** The browser's number for the finger that is looking round, if there is one. */
  readonly lookPad: { touch: number | undefined };
  /** What was last heard of touches, for a report of what went wrong: in words, and when, as `performance.now` has it. */
  readonly touches: readonly TouchNote[];
  /** Whether the player has chosen to crouch: C, or the crouch button, turns it on and off. */
  readonly isCrouching: boolean;
  /** Whether a jump has been pressed since this was last asked: Space, or the jump button. */
  takeJump(): boolean;
  /** Whether Space or the jump button is held down now. */
  readonly isJumpHeld: boolean;
  /** Up from a crouch, as for one of the crew who has only just begun. */
  stand(): void;
  /** Lets something else decide whether a press of the jump button is a jump: false keeps it for itself. */
  gateJump(gate: () => boolean): void;
  /** Something else has this touch from now on: a button that it had landed beside (src/deeds/). It neither walks nor looks round any more. */
  yields(touch: number): void;
  /** Crouches, or stands up again, as its button does. */
  toggleCrouch(): void;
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
/** One switch, for Ed to turn (X219): whether the stick is only about its ring, and a finger elsewhere on the left half looks round; or, with false, wherever a thumb lands on that half. */
const IS_BY_RING = true;
/** So far from the middle of its ring a thumb still takes the stick, in widths of the ring. */
const BY_RING = 1.25;
const NO_PUSH: Push = { right: 0, up: 0 };

/** Half of the screen, for one finger at a time. */
interface Side {
  readonly name: string;
  readonly touch: number | undefined;
  isFree(): boolean;
  holds(id: number): boolean;
  /** A touch lands on it, at a place on the page as it is drawn, as every place here is. */
  press(touch: number, at: Drawn): void;
  drag(to: Drawn): void;
  release(): void;
}

/** One stick: a ring that comes to where the thumb lands, and a knob under the thumb. `reachNow` is how far a full push is. */
function createStick(ring: HTMLElement, reachNow: () => number): Side & { readonly push: Push } {
  const knob = ring.firstElementChild as HTMLElement;
  /** The touch that holds it. Its number says nothing by itself: an iPhone's are often below 0. */
  let pointer: number | undefined;
  let [x, y] = [0, 0];
  let push = NO_PUSH;
  let reach = STICK_REACH;
  const place = () => {
    ring.style.left = `${x}px`;
    ring.style.top = `${y}px`;
  };
  return {
    name: 'move',
    get touch() { return pointer; },
    get push() { return push; },
    isFree: () => pointer === undefined,
    holds: (id: number) => id === pointer,
    press(touch: number, at: Drawn) {
      [pointer, x, y] = [touch, at.x, at.y];
      reach = reachNow();
      ring.classList.add('held');
      place();
    },
    drag(to: Drawn) {
      let [right, down] = [to.x - x, to.y - y];
      const over = Math.hypot(right, down) / reach;
      if (over > 1) {
        // The ring comes along behind a thumb that goes past its rim, so turning back works at once.
        [right, down] = [right / over, down / over];
        [x, y] = [to.x - right, to.y - down];
        place();
      }
      knob.style.transform = `translate(${right}px, ${down}px)`;
      push = stickPush(right, down, reach);
    },
    release() {
      pointer = undefined;
      push = NO_PUSH;
      ring.classList.remove('held');
      ring.style.left = ring.style.top = knob.style.transform = '';
    },
  };
}

/** The other half: a pad where the view turns as far as the finger goes, wherever it began, and rests when it does. */
function createPad(turn: (right: number, down: number) => void): Side {
  // As with the stick, any number is a finger's.
  let pointer: number | undefined;
  let [x, y] = [0, 0];
  return {
    name: 'look',
    get touch() { return pointer; },
    isFree: () => pointer === undefined,
    holds: (id) => id === pointer,
    press(touch, at) { [pointer, x, y] = [touch, at.x, at.y]; },
    drag(to) {
      turn(to.x - x, to.y - y);
      [x, y] = [to.x, to.y];
    },
    release() { pointer = undefined; },
  };
}

/**
 * `surface` is what is clicked or touched. The ring is an element with a knob inside; its resting place is the page's.
 * `settings` is read at each use, so a change to it holds at once. `onLook` is told whenever a finger turns the view.
 * `crouchButton`, if there is one, turns crouching on and off, and is marked `held` while it is on; `jumpButton` jumps.
 * `page` says where on the page as it is drawn a touch is.
 */
export function createControls(surface: HTMLElement, moveRing: HTMLElement, settings: Readonly<ControlSettings>, onLook: () => void = () => {}, crouchButton?: HTMLElement, jumpButton?: HTMLElement, page: DrawnPage = plainPage): Controls {
  const held = new Set<string>();
  let isJumpPressed = false;
  let [isButtonHeld, heldBy] = [false, -1];
  let gate: () => boolean = () => true;
  jumpButton?.addEventListener('pointerdown', (event) => {
    event.preventDefault?.();
    if (gate()) isJumpPressed = true;
    isButtonHeld = true;
    heldBy = event.pointerId;
  });
  // A thumb that slides off it holds it still, until it is lifted.
  for (const end of ['pointerup', 'pointercancel']) window.addEventListener(end, (event) => { if ((event as PointerEvent).pointerId === heldBy) isButtonHeld = false; });
  let isCrouching = false;
  const crouch = (on: boolean) => {
    isCrouching = on;
    crouchButton?.setAttribute?.('aria-pressed', String(on));
    if (on) crouchButton?.classList.add('held');
    else crouchButton?.classList.remove('held');
  };
  // At the press, for a thumb that lands on it: it never turns the view, for the surface does not hear of it.
  crouchButton?.addEventListener('pointerdown', (event) => {
    event.preventDefault?.();
    crouch(!isCrouching);
  });
  /** How far the head has turned since it was last asked. */
  let [left, up] = [0, 0];
  const turnHead = (by: { left: number; up: number }) => {
    left += by.left * settings.look;
    up += by.up * settings.look * (settings.isUpInverted ? -1 : 1);
  };
  const moveStick = createStick(moveRing, () => STICK_REACH / settings.move);
  const lookPad = createPad((right, down) => {
    turnHead(lookFromSwipe(right, down));
    if (right || down) onLook();
  });
  const sides: readonly Side[] = [moveStick, lookPad];

  window.addEventListener('keydown', (event) => {
    // Leave the browser's own shortcuts alone.
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.code in KEYS) event.preventDefault();
    if (event.code === 'KeyC' && !event.repeat) crouch(!isCrouching);
    if (event.code === 'Space') {
      event.preventDefault?.();
      if (!event.repeat) isJumpPressed = true;
    }
    held.add(event.code);
  });
  window.addEventListener('keyup', ({ code }) => held.delete(code));
  // A key or thumb let go while the page is not looking is never heard of.
  const letGo = () => {
    held.clear();
    isButtonHeld = false;
    for (const side of sides) side.release();
  };
  window.addEventListener('blur', letGo);
  // When the phone turns its page, a thumb on the glass is all at once somewhere else on it, and has to land again.
  page.onTurn(letGo);
  document.addEventListener('visibilitychange', letGo);

  surface.addEventListener('click', (event) => {
    if ((event as PointerEvent).pointerType === 'touch' || document.pointerLockElement === surface) return;
    // An iPhone has no such thing, and does not say that a tap was a touch.
    if (!surface.requestPointerLock) return;
    // Refused if it is asked for too soon after Esc: the next click asks again.
    Promise.resolve(surface.requestPointerLock()).catch(() => {});
  });
  document.addEventListener('mousemove', ({ movementX, movementY }) => {
    if (document.pointerLockElement !== surface) return;
    turnHead({ left: -movementX * MOUSE_TURN, up: -movementY * MOUSE_TURN });
  });

  const touches: TouchNote[] = [];
  const note = (words: string) => {
    touches.push({ words, at: performance.now() });
    if (touches.length > MOST_NOTES) touches.shift();
  };
  const placeOf = (event: PointerEvent) => {
    const { x, y } = page.placeOf(event);
    return `${Math.round(x)}, ${Math.round(y)}`;
  };
  /** The stick is for a thumb that lands about its ring, or below or outside that. Elsewhere on its half a finger looks round, as on the other. */
  function isByRing({ x, y }: Drawn): boolean {
    const { offsetLeft, offsetTop, offsetWidth } = moveRing;
    return !IS_BY_RING || !offsetWidth || (x < offsetLeft + offsetWidth * (0.5 + BY_RING) && y > offsetTop + offsetWidth * (0.5 - BY_RING));
  }
  const sideFor = (event: PointerEvent) => {
    const at = page.placeOf(event);
    return at.x < page.width / 2 && isByRing(at) ? moveStick : lookPad;
  };
  function take(side: Side, event: PointerEvent) {
    surface.setPointerCapture(event.pointerId);
    side.press(event.pointerId, page.placeOf(event));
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
    const side = sideFor(event);
    note(`touch ${event.pointerId} down at ${placeOf(event)}: ${side.isFree() ? side.name : 'taken already'}`);
    if (side.isFree()) take(side, event);
  });
  surface.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'touch') return;
    const isSame = moves.touch === event.pointerId && touches.at(-1)?.words.startsWith(`touch ${event.pointerId} moved`);
    moves = { touch: event.pointerId, count: isSame ? moves.count + 1 : 1 };
    if (isSame) touches.pop();
    note(`touch ${event.pointerId} moved, ${moves.count} times, to ${placeOf(event)}`);
    sides.find((side) => side.holds(event.pointerId))?.drag(page.placeOf(event));
  });
  for (const end of ['pointerup', 'pointercancel'] as const) {
    surface.addEventListener(end, (event) => {
      if (event.pointerType === 'touch') note(`touch ${event.pointerId} ${end.slice('pointer'.length)}`);
      if (newest?.pointerId === event.pointerId) newest = undefined;
      sides.find((side) => side.holds(event.pointerId))?.release();
    });
  }

  // A browser may never say that a touch has ended. Its side would then wait for it for ever, and take no other. The
  // older touch events say how many fingers are on the glass, so a side held by one that is not there is let go.
  const letGoOfLost = (isThere: (side: Side) => boolean) => {
    for (const side of sides) {
      if (side.isFree() || isThere(side)) continue;
      note(`${side.name} let go of touch ${side.touch}, never lifted`);
      side.release();
    }
  };
  window.addEventListener('touchstart', (event) => {
    if (event.touches.length !== 1) return;
    letGoOfLost((side) => newest !== undefined && side.holds(newest.pointerId));
    if (!newest || sides.some((side) => side.holds(newest!.pointerId))) return;
    note(`touch ${newest.pointerId} given ${sideFor(newest).name}`);
    take(sideFor(newest), newest);
  }, { passive: true });
  for (const end of ['touchend', 'touchcancel'] as const) {
    window.addEventListener(end, (event) => { if (event.touches.length === 0) letGoOfLost(() => false); }, { passive: true });
  }
  surface.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    moveStick, lookPad, touches,
    get isCrouching() { return isCrouching; },
    get isJumpHeld() { return isButtonHeld || held.has('Space'); },
    stand() { if (isCrouching) crouch(false); },
    takeJump() {
      const was = isJumpPressed;
      isJumpPressed = false;
      return was;
    },
    gateJump(next) { gate = next; },
    yields(touch) { sides.find((side) => side.holds(touch))?.release(); },
    toggleCrouch() { crouch(!isCrouching); },
    wish() {
      const wish = ownWish();
      // Crouched, never at the faster pace.
      return isCrouching ? { ...wish, fast: false, crouch: true } : wish;
    },
    takeLook() {
      const look = { left, up };
      [left, up] = [0, 0];
      return look;
    },
  };

  /** What the stick or the keys ask for, before crouching. */
  function ownWish(): Wish {
    if (!moveStick.isFree()) return wishFromStick(moveStick.push);
    let [right, forward] = [0, 0];
    for (const code of held) {
      right += KEYS[code]?.[0] ?? 0;
      forward += KEYS[code]?.[1] ?? 0;
    }
    if (right === 0 && forward === 0) return STAND_STILL;
    return { right: Math.sign(right), forward: Math.sign(forward), fast: held.has('ShiftLeft') || held.has('ShiftRight') };
  }
}
