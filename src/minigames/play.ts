// Minigames on the castle's page: one is begun in the castle being walked in, takes the stick, the button, the body and
// the camera while it lasts, and gives them back at its end. The heist begins one with `begin`; the address begins one by
// itself, `?minigame=climb&round=2`, which `minigames.html` writes, with a card at the end to play it again.
import { NO_DEEDS, type Deeds, type Done } from '../deeds/deed';
import type { OpenCastle } from '../castle/createCastle';
import type { GuardBody } from '../guards/guards';
import { setGuardsInPlay } from '../guards/live';
import { daylightOf } from '../guards/senses';
import type { DrawnPage } from '../player/drawnPage';
import { STAND_STILL, type Player, type Wish } from '../player/movement';
import type { View, Walk } from '../player/walk';
import type { Doing } from '../crew/acts';
import type { Sky } from '../sky/sky';
import type { HeardAt } from '../sounds/ears';
import type { MinigameResult, Round, Touch } from './frame';
import { createMinigameHud } from './hud';
import type { Playing, Seen, Spot } from './minigame';
import { minigameNamed } from './minigames';
import { crossbowIn } from './fit/crossbow/onPage';
import { createAnywhere } from './anywhere';
import { createButton } from './button';
import { askedFor, asksForCrossbow } from './names';
import { minigameStage } from './stage';
import { createStickAfresh } from './walkedIn';

/** How a heist's plan begins one: just as it was found; and, for one that is being tried, with a way out of it. */
export interface BeginsAs {
  readonly laid?: unknown;
  /** It can be left once it has been played for a while, and an error in it ends it and nothing else. */
  readonly isRough?: boolean;
}

export interface MinigamePlay {
  /** Whether one is under way, and has the stick, the button and the camera. */
  readonly isPlaying: boolean;
  /** A castle that can be walked in now. If the address asks for a minigame, it begins. */
  open(castle: OpenCastle, sky: Sky): void;
  /** Begins one in the castle being walked in, by its name or as it has been laid out already, in one room of it if one is named. `done` is told how it went. False if the castle has no place for it. */
  begin(which: string | ((castle: OpenCastle) => Playing), round: Round, seed: number, done?: (result: MinigameResult, ends: Spot) => void, room?: string, as?: BeginsAs): boolean;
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
  /** A scene has the picture now: what comes after it is nowhere near where the last minigame was seen from. */
  cutAway(): void;
  /** What is new to be heard in it, with which of the crew plays it: up to its end, that moment too. */
  heard(animal: string): readonly HeardAt[];
  /** Draws the minigame's own things. */
  draw(seconds: number, paws: { x: number; y: number; z: number }): void;
  /** For the browser checks: what is under way, and how fast time goes in it: 0 holds it still. */
  readonly playing: Playing | undefined;
  pace: number;
  /** How the heist tells a line just now (src/heist/alone.ts), for the words on the screen. */
  tells(line: string): string;
}

/** How long the camera takes to go back to the page's own. */
const HAND_BACK = 1.1;
/** What a heist's minigame begins with is said for so long, in seconds. */
const INTRO = 2;
/** It goes back over no more than this, 16 m. */
const FURTHEST_BACK = 8;
/** And to come from it, when the heist begins one. */
const COMES_IN = 0.7;
/** A rough one can be left after so long, in seconds, unless it says sooner itself. */
export const LEAVE_AFTER = 30;
const LEAVE = { name: 'leave it', label: 'Leave it', key: 'KeyL' } as const;
/** How long over the top before the card comes. */
const CARD_AFTER = 1.2;
/** A finger that has pressed and moves so far, in pixels of the page, is swiping, where swipes look round: a still thumb moves less (two fresh players fired by drags of some 10 px, when it was 14). */
const LOOKS_AFTER = 6;

/** What is told of a deed once, in one tick; and what of that is untold yet, with what has been done since. */
const TOLD = { isPressed: false, isLetGo: false, isTap: false, isDone: false } as const;
const stillTold = (was: Done | undefined, now: Done): Done => (was ? { ...now, isPressed: was.isPressed || now.isPressed, isLetGo: was.isLetGo || now.isLetGo, isTap: was.isTap || now.isTap, isDone: was.isDone || now.isDone } : now);

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const turnTo = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

const between = (a: View, b: View, k: number) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k), yaw: turnTo(a.yaw, b.yaw, k), pitch: lerp(a.pitch, b.pitch, k) });
/**
 * The page's view with a minigame's camera `seen` in place of the walk's own. The body is drawn whole unless that camera says
 * otherwise, as the follow camera of one walked behind the shoulder does; with the eye where its head is, it is not drawn.
 */
export const seenIn = <Own extends View>(own: Own, seen: Seen) => ({ ...own, distance: 10, isFirstPerson: false, ...seen, body: seen.body ?? (seen.distance === 0 ? 0 : 1) });

/** `surface` is the view: on a phone a touch anywhere on its right half is a press of the button. `deeds` has the buttons at the things themselves. */
export function createMinigamePlay(surface: HTMLElement, page: DrawnPage, deeds: Deeds = NO_DEEDS, body: HTMLElement = document.body): MinigamePlay {
  const asked = askedFor(location.search);
  let castle: OpenCastle | undefined;
  let light = 1;
  let playing: Playing | undefined;
  let told: ((result: MinigameResult, ends: Spot) => void) | undefined;
  let [round, turn] = [asked?.round ?? 1 as Round, asked?.turn ?? 0];
  const button = createButton();
  const anywhere = createAnywhere();
  let isHeld = false;
  /** Begun while the player walks, it may go on from where they are. */
  let isJoining = false;
  /** Held, it is seen as it will begin. */
  let isSeen = false;
  /** Where each finger that pressed on the picture went down, for one whose swipes look round; and whether one has begun to since the last tick. */
  const pressedAt = new Map<number, { x: number; y: number }>();
  let isLook = false;
  /** What fingers have done on the picture since the last tick, for a minigame that is played with them. */
  let touches: Touch[] = [];
  let isTurned = false;
  let stick = createStickAfresh();
  /** What was done of the deeds that it offers, and is still to be told in a tick: a picture may be too short for one. */
  let doings: ReadonlyMap<string, Done> = new Map();
  /** The camera as it was when the minigame ended, and how much of the way back is left. */
  let last: Seen | undefined;
  let back = 0;
  /** Begun by the heist, with the player walking: the page's own camera then, and how much of the way from it is left. */
  let before: View | undefined;
  let near = 0;
  let card: ReturnType<typeof setTimeout> | undefined;
  /** Rough: it may be left; and it is to be, by the player or because something in it went wrong. */
  let [isRough, isLeft] = [false, false];
  /** How long it has been played, by the page's own clock. */
  let playedFor = 0;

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
    act,
    tells: (line) => play.tells(line),
  });

  const isLeavable = (own: Playing) => isRough && playedFor > (own.leaveAfter ?? LEAVE_AFTER);
  function act(name: string) {
    if (!playing || playing.result || isHeld) return;
    if (name === LEAVE.name) isLeft = isLeavable(playing);
    else playing.act?.(name);
  }
  /** What a minigame is asked to do. A rough one that fails at it is over, and the heist goes on. */
  function guarded<Got>(ask: () => Got, otherwise: Got): Got {
    if (!isRough) return ask();
    try {
      return ask();
    } catch (error) {
      if (!isLeft) console.warn('A rough minigame went wrong, and is left:', error);
      isLeft = true;
      return otherwise;
    }
  }
  /** Its own small buttons, and the way out of a rough one. */
  const actionsOf = (own: Playing): NonNullable<Playing['actions']> => [...(own.actions ?? []), ...(!own.isDone && isLeavable(own) ? [LEAVE] : [])];

  // The button is held for as long as any of them is: a finger on the right half, the mouse, the round button or Space.
  const press = (by: string) => button.press(by, playing !== undefined && !playing.result && !isHeld);
  /** Where one walks, a finger on the picture looks round, and only a button itself is a press. */
  const isWalked = (own: Playing) => own.walksToo === true || own.isSteered === true;
  /** Of a finger on the picture, which looks round where one walks. */
  const ON_PICTURE = 'finger';
  surface.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'touch' && page.placeOf(event).x < page.width / 2) return;
    if (!playing || playing.result || isWalked(playing)) return;
    press(`${ON_PICTURE} ${event.pointerId}`);
    pressedAt.set(event.pointerId, { x: event.clientX, y: event.clientY });
  });
  // A finger that swipes, where swipes look round, holds no more.
  window.addEventListener('pointermove', (event) => {
    const from = pressedAt.get(event.pointerId);
    if (!from || !playing?.swipeLooks || Math.hypot(event.clientX - from.x, event.clientY - from.y) < LOOKS_AFTER) return;
    pressedAt.delete(event.pointerId);
    if (button.letGo(`${ON_PICTURE} ${event.pointerId}`)) isLook = true;
  }, { capture: true });
  document.querySelector('#jump')?.addEventListener('pointerdown', (event) => press(`pointer ${(event as PointerEvent).pointerId}`));
  for (const end of ['pointerup', 'pointercancel'] as const) window.addEventListener(end, ({ pointerId }) => { for (const what of ['pointer', ON_PICTURE]) button.letGo(`${what} ${pointerId}`); pressedAt.delete(pointerId); });
  window.addEventListener('keydown', ({ code, repeat }) => {
    if (code === 'Space' && !repeat) press(code);
    if (code === 'KeyR' && !repeat) isTurned = true;
    // A minigame's own small buttons have keys of their own.
    const action = !repeat && playing && !playing.result && !isHeld ? actionsOf(playing).find(({ key }) => key === code) : undefined;
    if (action && !action.isOff) act(action.name);
  });
  window.addEventListener('keyup', ({ code }) => button.letGo(code));
  // What is let go while the page is not looking is never heard of.
  window.addEventListener('blur', () => button.clear());

  // One that is played on the picture itself gets every finger there, and the mouse: the page's own stick and view do not
  // hear of them, nor is the mouse caught by a click.
  const hasTouch = ({ target }: Event) => target === surface && playing?.isByTouch === true && !playing.result && (!isHeld || isSeen);
  const onPicture = (event: PointerEvent, kind: Touch['kind']) => {
    const { x, y } = page.placeOf(event);
    const [wide, high] = [surface.clientWidth, surface.clientHeight];
    touches.push({ kind, id: event.pointerId, x: (x - wide / 2) / (high / 2), y: (high / 2 - y) / (high / 2), isFinger: event.pointerType === 'touch' });
    event.stopPropagation();
  };
  window.addEventListener('pointerdown', (event) => {
    if (!hasTouch(event)) return;
    if (event.button === 2) {
      isTurned = true;
      event.stopPropagation();
      return;
    }
    surface.setPointerCapture(event.pointerId);
    onPicture(event, 'down');
  }, { capture: true });
  window.addEventListener('pointermove', (event) => { if (hasTouch(event) && (event.pointerType === 'touch' || event.buttons & 1)) onPicture(event, 'move'); }, { capture: true });
  for (const end of ['pointerup', 'pointercancel'] as const) window.addEventListener(end, (event) => { if (hasTouch(event)) onPicture(event, end === 'pointerup' ? 'up' : 'lost'); }, { capture: true });
  window.addEventListener('click', (event) => { if (hasTouch(event)) event.stopPropagation(); }, { capture: true });

  /** A minigame has just begun: nothing that was done before it counts, but a button that stays down is held. */
  function beginAfresh() {
    shut(true);
    [isTurned, touches] = [false, []];
    stick = createStickAfresh();
    button.begins((by) => by.startsWith(ON_PICTURE));
    if (playing?.isByTouch && document.pointerLockElement) document.exitPointerLock();
  }

  /** Whether the way that the minigame shuts, if it does, is shut. */
  function shut(isShut: boolean) {
    if (!playing?.shuts) return;
    if (isShut) castle?.shut.add(playing.shuts);
    else castle?.shut.delete(playing.shuts);
  }

  function stop() {
    clearTimeout(card);
    shut(false);
    guarded(() => playing?.dispose(), undefined);
    playing = undefined;
    told = undefined;
    [isHeld, isRough, isLeft] = [false, false, false];
    hud.hide();
    setGuardsInPlay(undefined);
  }

  function begin(which: string | ((castle: OpenCastle) => Playing | undefined), own: Round, seed: number, done?: typeof told, room?: string, as: BeginsAs = {}): boolean {
    stop();
    [isRough, playedFor] = [as.isRough === true, 0];
    [last, back, near] = [undefined, 0, asked ? 0 : 1];
    const from = castle;
    playing = from && guarded(() => {
      if (typeof which !== 'string') return which(from);
      const game = minigameNamed(which);
      return as.laid !== undefined && game?.beginLaid ? game.beginLaid(from, as.laid) : game?.begin(from, own, seed, room);
    }, undefined);
    if (playing?.isCutTo) near = 0;
    told = done;
    isJoining = !asked;
    beginAfresh();
    return playing !== undefined;
  }

  /** Has these guards of a minigame's own drawn, or none. */
  function drawGuards(bodies: readonly GuardBody[]) {
    setGuardsInPlay(castle && bodies.length ? { dressed: castle.dressed, bodies: () => bodies, lightOf: () => light } : undefined);
  }

  /** The page has the player again. */
  function over() {
    shut(false);
    setGuardsInPlay(undefined);
    hud.hide();
    back = 1;
  }
  /** Out of a rough one: the player is where it would have ended, or as they were if it cannot say, and it cost its time. */
  function leave(walk: Walk, own: Playing) {
    const done = told;
    const ends = guarded<Spot | undefined>(() => own.ends, undefined);
    const took = playedFor;
    over();
    if (ends) walk.advance(1 / 60, STAND_STILL, (player) => ({ ...player, ...ends, pitch: 0, vx: 0, vz: 0, vy: 0, standing: true, crouching: false }));
    guarded(() => own.dispose(), undefined);
    [playing, told, isRough, isLeft] = [undefined, undefined, false, false];
    const { x, y, z, yaw } = walk.player;
    done?.({ quality: 0, grade: 'badly', seconds: took, par: took, noises: 0, mistakes: 0, clean: 0, isLeft: true }, ends ?? { x, y, z, yaw });
  }

  /** As the address asks, by itself. */
  function alone() {
    if (!asked || !castle) return;
    const address = new URLSearchParams(location.search);
    address.set('round', String(round));
    address.set('turn', String(turn));
    history.replaceState(null, '', `?${address}`);
    const seed = castle.plan.seed + turn * 7919;
    if (!begin(asksForCrossbow(location.search) ? (from) => crossbowIn(from, round, seed) : asked.name, round, seed)) hud.refuse('This castle has no place for it. Try another castle.');
  }

  const play: MinigamePlay = {
    tells: (line) => line,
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
      [told, isHeld] = [done, true];
      beginAfresh();
      // The picture it is cut to is drawn before any time passes in it: without this, whoever a guard has by the scruff hung there by himself.
      if (isSeen && playing) drawGuards(playing.others);
    },
    get isHeld() { return isHeld; },
    set isHeld(next) {
      if (isHeld && !next) {
        button.settles();
        [touches, isTurned] = [[], false];
      }
      isHeld = next;
    },
    advance(walk, seconds, wish, press, turned = { left: 0, up: 0 }) {
      const own = playing;
      if (!own) return;
      if (!isHeld) playedFor += seconds;
      if (press) button.tap();
      let { left, up } = turned;
      doings = new Map(isHeld || own.result ? [] : guarded(() => own.deeds, undefined)?.map((deed) => [deed.id, stillTold(doings.get(deed.id), deeds.offer(deed))]));
      walk.advance(seconds * this.pace, STAND_STILL, (player): Player => guarded(() => {
        if (isJoining) own.joins?.(player);
        isJoining = false;
        const push = { right: wish.right, up: wish.forward };
        const pressed = button.take();
        const done = isWalked(own) ? doings : own.keepsButton ? anywhere.apart(doings, pressed.press, 1 / 60) : anywhere.tell(own.deeds ?? [], doings, pressed, 1 / 60);
        if (!isHeld) own.tick(1 / 60, { ...(own.isPointed || own.isByTouch ? stick(push) : push), ...pressed, isLook, turnLeft: left, turnUp: up, fast: wish.fast, crouch: wish.crouch, touches, deeds: done, turn: isTurned, wide: surface.clientWidth / surface.clientHeight });
        [isTurned, left, up, touches, isLook] = [false, 0, 0, [], false];
        if (doings.size) doings = new Map([...doings].map(([id, one]) => [id, { ...one, ...TOLD }]));
        const { x, y, z, yaw, standing, vy, walks } = own.body;
        return { ...player, x, y, z, yaw, pitch: 0, vx: 0, vz: 0, vy, standing, crouching: false, ...walks };
      }, player));
      if (isLeft) return leave(walk, own);
      drawGuards(own.others);
      if (!own.result) {
        guarded(() => hud.show(own, asked !== undefined, !asked && own.seconds < INTRO ? own.intro : undefined, actionsOf(own)), undefined);
        return;
      }
      over();
      drawGuards(own.stays ?? []);
      const [result, done] = [own.result, told];
      told = undefined;
      done?.(result, own.ends);
      if (!asked) { if (own.verdict) hud.tell(own.verdict); }
      else card = setTimeout(() => hud.end(own, result), CARD_AFTER * 1000);
    },
    get doing() { return guarded(() => playing?.body.doing, undefined) ?? {}; },
    get facing() { return guarded(() => (playing?.body.walks ? playing.body.faces : playing?.body.yaw ?? 0), 0); },
    view(own, seconds) {
      if (playing && !playing.result && (!isHeld || isSeen)) {
        const game = playing;
        const seen = guarded<Seen | undefined>(() => game.camera(seconds), last);
        if (!seen) return own;
        last = seen;
        // From somewhere far off, or somebody else, it is a cut.
        if (before && Math.hypot(last.x - before.x, last.y - before.y, last.z - before.z) > FURTHEST_BACK) near = 0;
        if (near > 0 && before) {
          near = Math.max(0, near - seconds / COMES_IN);
          last = between(before, last, 1 - near * near * (3 - 2 * near));
        }
        return seenIn(own, last);
      }
      before = own;
      // The player may be somebody else by now, somewhere else: that is a cut.
      if (last && Math.hypot(last.x - own.x, last.y - own.y, last.z - own.z) > FURTHEST_BACK) back = 0;
      if (!last || back <= 0) return own;
      back = Math.max(0, back - seconds / HAND_BACK);
      const k = 1 - back * back * (3 - 2 * back);
      return { ...own, ...between(last, own, k), distance: 10, isFirstPerson: false, body: 1 };
    },
    cutAway() { back = 0; },
    heard: (animal) => guarded(() => playing?.heard?.(animal), undefined) ?? [],
    draw(seconds, paws) {
      const [own, stage] = [playing, minigameStage.latest];
      if (own && stage) guarded(() => own.draw(stage, seconds, paws), undefined);
    },
  };
  return play;
}
