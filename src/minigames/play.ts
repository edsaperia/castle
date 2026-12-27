// Minigames on the castle's page: one is begun in the castle being walked in, takes the stick, the button, the body and
// the camera while it lasts, and gives them back at its end. The heist begins one with `begin`; the address begins one by
// itself, `?minigame=climb&round=2`, which `minigames.html` writes, with a card at the end to play it again.
import type { OpenCastle } from '../castle/createCastle';
import { setGuardsInPlay } from '../guards/live';
import { daylightOf } from '../guards/senses';
import type { DrawnPage } from '../player/drawnPage';
import { STAND_STILL, type Player, type Wish } from '../player/movement';
import type { View, Walk } from '../player/walk';
import type { Doing } from '../crew/acts';
import type { Sky } from '../sky/sky';
import type { HeardAt } from '../sounds/ears';
import type { MinigameResult, Round } from './frame';
import { createMinigameHud } from './hud';
import type { Playing, Spot } from './minigame';
import { minigameNamed } from './minigames';
import { askedFor } from './names';
import { minigameStage } from './stage';

export interface MinigamePlay {
  /** Whether one is under way, and has the stick, the button and the camera. */
  readonly isPlaying: boolean;
  /** A castle that can be walked in now. If the address asks for a minigame, it begins. */
  open(castle: OpenCastle, sky: Sky): void;
  /** Begins one in the castle being walked in, by its name or as it has been laid out already, in one room of it if one is named. `done` is told how it went. False if the castle has no place for it. */
  begin(which: string | ((castle: OpenCastle) => Playing), round: Round, seed: number, done?: (result: MinigameResult, ends: Spot) => void, room?: string): boolean;
  /**
   * Begins one that is laid out already. It is drawn, but stands still until `isHeld` is set to false. With `isSeen`, it has the
   * body and the camera from the first, for a picture that cuts to it.
   */
  hold(laid: (castle: OpenCastle) => Playing, done: (result: MinigameResult, ends: Spot) => void, isSeen?: boolean): void;
  isHeld: boolean;
  stop(): void;
  /** Lets time pass in the walk, with the minigame moving the player. `turned` is how far a swipe or the mouse has turned since the last picture. */
  advance(walk: Walk, seconds: number, wish: Wish, isPressed: boolean, turned?: { left: number; up: number }): void;
  /** What the paws do, and the way the body faces, while it plays. */
  readonly doing: Doing;
  readonly facing: number | undefined;
  /** The camera's place, given the page's own: the minigame's while it plays, and for a moment after, on the way back. */
  view<Own extends View>(own: Own, seconds: number): Own;
  /** What is new to be heard in it, with which of the crew plays it: up to its end, that moment too. */
  heard(animal: string): readonly HeardAt[];
  /** Draws the minigame's own things. */
  draw(seconds: number, paws: { x: number; y: number; z: number }): void;
  /** For the browser checks: what is under way, and how fast time goes in it: 0 holds it still. */
  readonly playing: Playing | undefined;
  pace: number;
}

/** How long the camera takes to go back to the page's own. */
const HAND_BACK = 1.1;
/** A press just after a flight has landed was meant to end the flight, not to leap: in milliseconds. */
const SETTLES = 450;
/** What a heist's minigame begins with is said for so long, in seconds. */
const INTRO = 2;
/** It goes back over no more than this, 16 m. */
const FURTHEST_BACK = 8;
/** And to come from it, when the heist begins one. */
const COMES_IN = 0.7;
/** How long over the top before the card comes. */
const CARD_AFTER = 1.2;

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const turnTo = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

const between = (a: View, b: View, k: number) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), yaw: turnTo(a.yaw, b.yaw, k), pitch: lerp(a.pitch, b.pitch, k) });

/** `surface` is the view: on a phone a touch anywhere on its right half is a press of the button. */
export function createMinigamePlay(surface: HTMLElement, page: DrawnPage, body: HTMLElement = document.body): MinigamePlay {
  const asked = askedFor(location.search);
  let castle: OpenCastle | undefined;
  let light = 1;
  let playing: Playing | undefined;
  let told: ((result: MinigameResult, ends: Spot) => void) | undefined;
  let [round, turn] = [asked?.round ?? 1 as Round, asked?.turn ?? 0];
  let isPressed = false;
  let isHeld = false;
  /** Begun while the player walks, it may go on from where they are. */
  let isJoining = false;
  /** Held, it is seen as it will begin. */
  let isSeen = false;
  /** Presses are heeded from this moment on. */
  let heedsFrom = 0;
  const held = new Set<string>();
  /** The camera as it was when the minigame ended, and how much of the way back is left. */
  let last: View & { isFirstPerson?: boolean } | undefined;
  let back = 0;
  /** Begun by the heist, with the player walking: the page's own camera then, and how much of the way from it is left. */
  let before: View | undefined;
  let near = 0;
  let card: ReturnType<typeof setTimeout> | undefined;

  const hud = createMinigameHud(body, document.querySelector<HTMLElement>('#jump'), {
    again: () => alone(),
    round(next) {
      round = next;
      alone();
    },
    another() {
      turn++;
      alone();
    },
    leave: () => { location.href = 'minigames.html'; },
    act(name) { if (playing && !playing.result && !isHeld) playing.act?.(name); },
  });

  // The button is held for as long as any of them is: a finger on the right half, the mouse, the round button or Space.
  const press = (by: string) => {
    if (!playing || playing.result || isHeld || performance.now() < heedsFrom) return;
    isPressed = true;
    held.add(by);
  };
  surface.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' && page.placeOf(event).x < page.width / 2) return;
    // Where one walks, the right thumb looks round: only the button itself is a press.
    if (playing?.walksToo) return;
    press(`pointer ${event.pointerId}`);
  });
  document.querySelector('#jump')?.addEventListener('pointerdown', (event) => press(`pointer ${(event as PointerEvent).pointerId}`));
  for (const end of ['pointerup', 'pointercancel'] as const) window.addEventListener(end, ({ pointerId }) => held.delete(`pointer ${pointerId}`));
  window.addEventListener('keydown', ({ code, repeat }) => {
    if (code === 'Space' && !repeat) press(code);
    // A minigame's own small buttons have keys of their own.
    const action = !repeat && playing && !playing.result && !isHeld ? playing.actions?.find(({ key }) => key === code) : undefined;
    if (action && !action.isOff) playing!.act?.(action.name);
  });
  window.addEventListener('keyup', ({ code }) => held.delete(code));
  // What is let go while the page is not looking is never heard of.
  window.addEventListener('blur', () => held.clear());

  function stop() {
    clearTimeout(card);
    playing?.dispose();
    playing = undefined;
    told = undefined;
    isHeld = false;
    hud.hide();
    setGuardsInPlay(undefined);
  }

  function begin(which: string | ((castle: OpenCastle) => Playing), own: Round, seed: number, done?: typeof told, room?: string): boolean {
    stop();
    [last, back, near] = [undefined, 0, asked ? 0 : 1];
    playing = castle && (typeof which === 'string' ? minigameNamed(which)?.begin(castle, own, seed, room) : which(castle));
    if (playing?.isCutTo) near = 0;
    told = done;
    isJoining = !asked;
    isPressed = false;
    held.clear();
    return playing !== undefined;
  }

  /** As the address asks, by itself. */
  function alone() {
    if (!asked || !castle) return;
    const address = new URLSearchParams(location.search);
    address.set('round', String(round));
    address.set('turn', String(turn));
    history.replaceState(null, '', `?${address}`);
    if (!begin(asked.name, round, castle.plan.seed + turn * 7919)) hud.refuse('This castle has no place for it. Try another castle.');
  }

  return {
    get isPlaying() { return playing !== undefined && playing.result === undefined && (!isHeld || isSeen); },
    get playing() { return playing; },
    pace: 1,
    open(next, sky) {
      stop();
      castle = next;
      light = Math.max(0.4, daylightOf(sky));
      alone();
    },
    begin, stop,
    hold(laid, done, seen = false) {
      stop();
      isSeen = seen;
      [last, back, near] = [undefined, 0, 0];
      playing = castle && laid(castle);
      [told, isHeld, isPressed] = [done, true, false];
      held.clear();
    },
    get isHeld() { return isHeld; },
    set isHeld(next) {
      if (isHeld && !next) heedsFrom = performance.now() + SETTLES;
      isHeld = next;
    },
    advance(walk, seconds, wish, press, turned = { left: 0, up: 0 }) {
      const own = playing;
      if (!own) return;
      if (press && performance.now() >= heedsFrom) isPressed = true;
      let { left, up } = turned;
      walk.advance(seconds * this.pace, STAND_STILL, (player): Player => {
        if (isJoining) own.joins?.(player);
        isJoining = false;
        if (!isHeld) own.tick(1 / 60, { right: wish.right, up: wish.forward, press: isPressed, isHeld: held.size > 0 || isPressed, turnLeft: left, turnUp: up, fast: wish.fast, crouch: wish.crouch });
        [isPressed, left, up] = [false, 0, 0];
        const { x, y, z, yaw, standing, vy, walks } = own.body;
        return { ...player, x, y, z, yaw, pitch: 0, vx: 0, vz: 0, vy, standing, crouching: false, ...walks };
      });
      const others = own.others;
      setGuardsInPlay(castle && others.length ? { dressed: castle.dressed, bodies: () => others, lightOf: () => light } : undefined);
      if (!own.result) {
        hud.show(own, !asked && own.seconds < INTRO ? own.intro : undefined, !asked);
        return;
      }
      setGuardsInPlay(undefined);
      hud.hide();
      back = 1;
      const [result, done] = [own.result, told];
      told = undefined;
      done?.(result, own.ends);
      if (!asked) hud.tell(own.verdict ?? '');
      else card = setTimeout(() => hud.end(own, result), CARD_AFTER * 1000);
    },
    get doing() { return playing?.body.doing ?? {}; },
    get facing() { return playing?.body.walks ? undefined : playing?.body.yaw ?? 0; },
    view(own, seconds) {
      if (playing && !playing.result && (!isHeld || isSeen)) {
        last = playing.camera(seconds);
        // From somewhere far off, or somebody else, it is a cut.
        if (before && Math.hypot(last.x - before.x, last.y - before.y, last.z - before.z) > FURTHEST_BACK) near = 0;
        if (near > 0 && before) {
          near = Math.max(0, near - seconds / COMES_IN);
          last = between(before, last, 1 - near * near * (3 - 2 * near));
        }
        return { ...own, distance: 10, isFirstPerson: false, ...last };
      }
      before = own;
      // The player may be somebody else by now, somewhere else: that is a cut.
      if (last && Math.hypot(last.x - own.x, last.y - own.y, last.z - own.z) > FURTHEST_BACK) back = 0;
      if (!last || back <= 0) return own;
      back = Math.max(0, back - seconds / HAND_BACK);
      const k = 1 - back * back * (3 - 2 * back);
      return { ...own, ...between(last, own, k), distance: 10, isFirstPerson: false };
    },
    heard: (animal) => playing?.heard?.(animal) ?? [],
    draw(seconds, paws) {
      if (playing && minigameStage.latest) playing.draw(minigameStage.latest, seconds, paws);
    },
  };
}
