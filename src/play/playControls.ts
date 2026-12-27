// The prototypes' controls on the page: the cog's switch, round buttons on the right of a phone's screen, the mouse and
// keys on a computer, the crosshair, and the signs that say what happened.
import type { Abilities } from './abilities';

export type Action = 'fire' | 'grapple' | 'use';

export interface PlayControls {
  /** Shows the switch and everything else as on or off. */
  setOn(isOn: boolean): void;
  /** Shows what the abilities have now: bolts, stamina, what is held, and any new sign. */
  show(abilities: Abilities | undefined): void;
  /**
   * A press of the page's jump button, which is also the grab (Ed, 2026-12-26: "jump is also climb"): while the
   * prototypes are on it takes hold, or lets go of what the hands hold. True if it is also a jump.
   */
  jump(): boolean;
  /** Whether the crossbow is raised to aim down its sights: Z held, or the Aim button pressed on. */
  readonly isAiming: boolean;
}

export interface PlayHandlers {
  act(action: Action): void;
  /** The grab held down, or let go. */
  grab(isHeld: boolean): void;
  /** The cog's switch was turned. */
  turn(isOn: boolean): void;
}

/** Computer keys, by where they are on the keyboard. */
export const KEYS: Readonly<Record<string, Action>> = { KeyE: 'use', KeyQ: 'grapple', KeyG: 'fire' };
const GRAB_KEY = 'Space';
const AIM_KEY = 'KeyZ';
/** A grab taken by the jump button that has caught nothing by the time the jump is over, in milliseconds, lets go. */
const JUMP_GRAB = 900;
/** How long a sign stays, in milliseconds. */
const SIGN_TIME = 1600;

const BUTTONS: readonly { name: Action | 'aim'; words: string; label: string }[] = [
  { name: 'grapple', words: 'Hook', label: 'Grappling hook' },
  { name: 'aim', words: 'Aim', label: 'Aim down the sights' },
  { name: 'use', words: 'Use', label: 'Pick up or put down' },
  { name: 'fire', words: 'Fire', label: 'Shoot, or throw what is held' },
];

function make<T extends HTMLElement>(tag: string, id: string, parent: HTMLElement = document.body): T {
  const element = document.createElement(tag) as T;
  element.id = id;
  parent.append(element);
  return element;
}

/**
 * `surface` is the view, which the mouse is locked to. The switch goes in the cog's panel `panel`, before `before`.
 * On a phone the grab button holds on from one press to the next, for the thumb that would hold it is the one that looks.
 */
export function createPlayControls(surface: HTMLElement, panel: HTMLElement, before: Element | null, handlers: PlayHandlers): PlayControls {
  const label = document.createElement('label');
  label.className = 'tick';
  label.innerHTML = '<input id="prototypes" type="checkbox" /> Prototypes';
  panel.insertBefore(label, before);
  const toggle = label.querySelector('input')!;
  toggle.addEventListener('change', () => {
    toggle.blur();
    handlers.turn(toggle.checked);
  });

  const crosshair = make('div', 'crosshair');
  crosshair.setAttribute('aria-hidden', 'true');
  const sign = make<HTMLParagraphElement>('p', 'play-sign');
  sign.setAttribute('role', 'status');
  const status = make('div', 'play-status');
  status.setAttribute('aria-hidden', 'true');
  const [count, stamina] = [make('span', 'play-bolts', status), make('span', 'play-stamina', status)];
  stamina.append(document.createElement('span'));
  const help = make<HTMLParagraphElement>('p', 'play-help');
  help.textContent = 'Click to shoot (or throw what you hold). Hold Z to aim. E picks up and puts down, Q throws the hook or lets go, hold Space to climb.';

  const buttons = make('div', 'play-buttons');
  let isOn = false;
  let isGrabLatched = false;
  let [isAimKeyHeld, isAimLatched] = [false, false];
  const aimButton = { element: undefined as HTMLButtonElement | undefined };
  for (const { name, words, label: spoken } of BUTTONS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `play-button play-${name}`;
    button.textContent = words;
    button.setAttribute('aria-label', spoken);
    buttons.append(button);
    if (name === 'aim') aimButton.element = button;
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      if (name !== 'aim') {
        handlers.act(name);
        button.classList.add('pressed');
        return;
      }
      // Pressed on, and off: the thumb that would hold it is the one that looks, and steadies the aim.
      isAimLatched = !isAimLatched;
      button.classList.toggle('held', isAimLatched);
    });
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) button.addEventListener(end, () => button.classList.remove('pressed'));
    // A press is not a click that the page hears again.
    button.addEventListener('click', (event) => event.preventDefault());
  }

  window.addEventListener('keydown', (event) => {
    if (!isOn || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
    if ((event.target as Element | null)?.closest?.('input, select, textarea, dialog')) return;
    if (event.code === GRAB_KEY) {
      event.preventDefault();
      handlers.grab(true);
    } else if (event.code === AIM_KEY) {
      isAimKeyHeld = true;
    } else if (event.code in KEYS) {
      handlers.act(KEYS[event.code]);
    }
  });
  window.addEventListener('keyup', ({ code }) => {
    if (isOn && code === GRAB_KEY) handlers.grab(false);
    if (code === AIM_KEY) isAimKeyHeld = false;
  });
  // A key let go while the page is not looking is never heard of.
  window.addEventListener('blur', () => {
    if (isOn && !isGrabLatched) handlers.grab(false);
    isAimKeyHeld = false;
  });
  document.addEventListener('mousedown', (event) => {
    if (!isOn || document.pointerLockElement !== surface) return;
    if (event.button === 0) handlers.act('fire');
    if (event.button === 2) handlers.act('use');
  });

  let shownSign = 0;
  let signTimer: ReturnType<typeof setTimeout> | undefined;
  let last = '';
  let hadGrip = false;
  let latchedAt = 0;
  return {
    get isAiming() { return isOn && (isAimKeyHeld || isAimLatched); },
    jump() {
      if (!isOn) return true;
      // A press while holding on lets go, and is no jump; otherwise the hands take hold of what they can, as they jump.
      if (isGrabLatched || hadGrip) {
        isGrabLatched = false;
        handlers.grab(false);
        return false;
      }
      isGrabLatched = true;
      latchedAt = performance.now();
      handlers.grab(true);
      return true;
    },
    setOn(on) {
      isOn = on;
      toggle.checked = on;
      document.body.classList.toggle('playing', on);
      if (!on && isGrabLatched) {
        isGrabLatched = false;
        handlers.grab(false);
      }
      if (!on && isAimLatched) {
        isAimLatched = false;
        aimButton.element?.classList.remove('held');
      }
    },
    show(abilities) {
      if (!abilities) return;
      const words = `${abilities.quiver} ${abilities.reloading > 0 ? 'spanning' : 'ready'} ${Math.round(abilities.stamina * 50)} ${abilities.grip ? 1 : 0} ${abilities.isGrabbing ? 1 : 0}`;
      if (words !== last) {
        last = words;
        count.textContent = `Bolts ${abilities.quiver}${abilities.reloading > 0 ? ' · spanning' : ''}`;
        (stamina.firstElementChild as HTMLElement).style.width = `${Math.round(abilities.stamina * 100)}%`;
        stamina.classList.toggle('shown', abilities.stamina < 1 || abilities.grip !== undefined);
      }
      // A grab held on from press to press lets go once a climb is over: on a top, on the ground, or worn out.
      if (isGrabLatched && !hadGrip && !abilities.grip && performance.now() - latchedAt > JUMP_GRAB) {
        isGrabLatched = false;
        handlers.grab(false);
      }
      if (isGrabLatched && hadGrip && !abilities.grip) {
        isGrabLatched = false;
        handlers.grab(false);
      }
      hadGrip = abilities.grip !== undefined;
      const { sign: said } = abilities;
      if (said && said.number !== shownSign) {
        shownSign = said.number;
        sign.textContent = said.words;
        sign.classList.add('shown');
        clearTimeout(signTimer);
        signTimer = setTimeout(() => sign.classList.remove('shown'), SIGN_TIME);
      }
    },
  };
}
