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
  /** Begins one in the castle being walked in. `done` is told how it went. False if the castle has no place for it. */
  begin(name: string, round: Round, seed: number, done?: (result: MinigameResult, ends: Spot) => void): boolean;
  stop(): void;
  /** Lets time pass in the walk, with the minigame moving the player. */
  advance(walk: Walk, seconds: number, wish: Wish, isPressed: boolean): void;
  /** What the paws do, and the way the body faces, while it plays. */
  readonly doing: Doing;
  readonly facing: number;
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
/** How long over the top before the card comes. */
const CARD_AFTER = 1.2;

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const turnTo = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

/** `surface` is the view: on a phone a touch anywhere on its right half is a press of the button. */
export function createMinigamePlay(surface: HTMLElement, page: DrawnPage, body: HTMLElement = document.body): MinigamePlay {
  const asked = askedFor(location.search);
  let castle: OpenCastle | undefined;
  let light = 1;
  let playing: Playing | undefined;
  let told: ((result: MinigameResult, ends: Spot) => void) | undefined;
  let [round, turn] = [asked?.round ?? 1 as Round, asked?.turn ?? 0];
  let isPressed = false;
  let held = 0;
  /** The camera as it was when the minigame ended, and how much of the way back is left. */
  let last: View | undefined;
  let back = 0;
  let card: ReturnType<typeof setTimeout> | undefined;

  const hud = createMinigameHud(body, document.querySelector<HTMLElement>('#jump'), asked !== undefined, {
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
  });

  surface.addEventListener('pointerdown', (event) => {
    if (!playing || playing.result) return;
    if (event.pointerType === 'touch' && page.placeOf(event).x < page.width / 2) return;
    isPressed = true;
    held = event.pointerId;
  });
  const letGo = ({ pointerId }: PointerEvent) => { if (pointerId === held) held = 0; };
  surface.addEventListener('pointerup', letGo);
  surface.addEventListener('pointercancel', letGo);

  function stop() {
    clearTimeout(card);
    playing?.dispose();
    playing = undefined;
    told = undefined;
    hud.hide();
    setGuardsInPlay(undefined);
  }

  function begin(name: string, own: Round, seed: number, done?: typeof told): boolean {
    stop();
    [last, back] = [undefined, 0];
    playing = castle && minigameNamed(name)?.begin(castle, own, seed);
    told = done;
    isPressed = false;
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
    get isPlaying() { return playing !== undefined && playing.result === undefined; },
    get playing() { return playing; },
    pace: 1,
    open(next, sky) {
      stop();
      castle = next;
      light = Math.max(0.4, daylightOf(sky));
      alone();
    },
    begin, stop,
    advance(walk, seconds, wish, press) {
      const own = playing;
      if (!own) return;
      if (press) isPressed = true;
      walk.advance(seconds * this.pace, STAND_STILL, (player): Player => {
        own.tick(1 / 60, { right: wish.right, up: wish.forward, press: isPressed, isHeld: held !== 0 || press });
        isPressed = false;
        const { x, y, z, yaw, standing, vy } = own.body;
        return { ...player, x, y, z, yaw, pitch: 0, vx: 0, vz: 0, vy, standing, crouching: false };
      });
      const others = own.others;
      setGuardsInPlay(castle && others.length ? { dressed: castle.dressed, bodies: () => others, lightOf: () => light } : undefined);
      if (!own.result) {
        hud.show(own);
        return;
      }
      setGuardsInPlay(undefined);
      hud.hide();
      back = 1;
      const [result, done] = [own.result, told];
      told = undefined;
      done?.(result, own.ends);
      if (asked) card = setTimeout(() => hud.end(own, result), CARD_AFTER * 1000);
    },
    get doing() { return playing?.body.doing ?? {}; },
    get facing() { return playing?.body.yaw ?? 0; },
    view(own, seconds) {
      if (playing && !playing.result) {
        last = playing.camera(seconds);
        return { ...own, ...last, distance: 10, isFirstPerson: false };
      }
      if (!last || back <= 0) return own;
      back = Math.max(0, back - seconds / HAND_BACK);
      const k = 1 - back * back * (3 - 2 * back);
      return { ...own, x: lerp(last.x, own.x, k), y: lerp(last.y, own.y, k), z: lerp(last.z, own.z, k), yaw: turnTo(last.yaw, own.yaw, k), pitch: lerp(last.pitch, own.pitch, k), distance: 10, isFirstPerson: false };
    },
    heard: (animal) => playing?.heard?.(animal) ?? [],
    draw(seconds, paws) {
      if (playing && minigameStage.latest) playing.draw(minigameStage.latest, seconds, paws);
    },
  };
}
