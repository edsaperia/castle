// What `?debug` in the address shows: how the page is doing, as a few lines to screenshot on a phone that has no console.
import type { Wish } from '../player/movement';
import type { ControlSettings } from '../player/settings';
import type { Push } from '../player/sticks';

export interface Took { name: string; seconds: number }

/** How the page is doing at one moment. */
export interface Condition {
  /** What the making of the castle has got to, and for how many seconds it has been there. */
  stage: string;
  seconds: number;
  /** How long each stage before it took, and each task on the other threads, in seconds. */
  stages: readonly Took[];
  tasks: readonly Took[];
  errors: readonly string[];
  hasWalk: boolean;
  isDrawing: boolean;
  isMaking: boolean;
  /** How many times the page has walked and drawn: it stands still if that has stopped. */
  pictures: number;
  player?: { x: number; y: number; z: number; yaw: number; standing: boolean };
  /** The browser's number for the thumb on the move stick, if there is one, and how far it pushes. */
  stick: { touch: number | undefined; push: Push };
  /** What the walk is told to do. */
  wish: Wish;
  graphics: string;
  /** The file this page's code came from, which changes with each version. */
  code: string;
  userAgent: string;
}

const percent = (share: number) => `${Math.round(share * 100)}%`;
const yes = (is: boolean) => (is ? 'yes' : 'no');
const listed = (all: readonly Took[]) => all.map(({ name, seconds }) => `${name} ${seconds.toFixed(1)}`).join(', ') || 'none yet';
const two = (value: number) => value.toFixed(2);

export function diagnosticText({ stage, seconds, stages, tasks, errors, hasWalk, isDrawing, isMaking, pictures, player, stick, wish, graphics, code, userAgent }: Condition): string {
  return [
    `Stage: ${stage}, ${Math.floor(seconds)} s`,
    `Took: ${listed(stages)}`,
    `Threads: ${listed(tasks)}`,
    `Errors: ${errors.length ? '' : 'none'}`,
    ...errors.map((error) => `  ${error}`),
    `Walk: ${yes(hasWalk)}  drawing: ${yes(isDrawing)}  making: ${yes(isMaking)}  pictures: ${pictures}`,
    player ? `Player: ${two(player.x)} ${two(player.y)} ${two(player.z)}, facing ${two(player.yaw)}, ${player.standing ? 'standing' : 'falling'}` : 'Player: none',
    `Stick: ${stick.touch === undefined ? 'free' : `touch ${stick.touch}`}, right ${two(stick.push.right)}, up ${two(stick.push.up)}`,
    `Walk is told: right ${two(wish.right)}, forward ${two(wish.forward)}${wish.fast ? ', fast' : ''}${wish.crouch ? ', crouched' : ''}`,
    `Graphics: ${graphics}`,
    `Code: ${code}`,
    userAgent,
  ].join('\n');
}

const MOST_ERRORS = 5;
const wordsOf = (what: unknown) => (what instanceof Error ? `${what.name}: ${what.message}` : String(what));

/** Where an error came from: the first few places of its stack, without the site's address. */
export function placesOf(what: unknown): string {
  if (!(what instanceof Error) || !what.stack) return '';
  // Chrome begins with the message, and Safari does not. Both give each place as a name and a file with two numbers.
  const places = what.stack.split('\n').filter((line) => /:\d+:\d+\)?$/.test(line));
  return places.slice(0, 3).map((line) => line.trim().replace(/^at /, '').replace(/https?:\/\/[^\s)]*\//, '')).join(' < ');
}

export interface PageError { words: string; places: string }

/** The first few different errors, for the later ones mostly follow from them. */
export function createErrorList() {
  const [errors, told]: [string[], PageError[]] = [[], []];
  return {
    errors: errors as readonly string[],
    /** The same with where each came from. */
    told: told as readonly PageError[],
    add(what: unknown, from: unknown = what) {
      const words = wordsOf(what).slice(0, 300);
      if (errors.length >= MOST_ERRORS || errors.includes(words)) return;
      errors.push(words);
      told.push({ words, places: placesOf(from) });
    },
  };
}
export type ErrorList = ReturnType<typeof createErrorList>;

/** Hears of every error on the page from now on. */
export function hearErrors(): ErrorList {
  const list = createErrorList();
  window.addEventListener('error', ({ error, message }) => list.add(error ?? message));
  window.addEventListener('unhandledrejection', ({ reason }) => list.add(reason));
  // Three.js tells of a shader that fails here, and only here.
  const { error: log } = console;
  console.error = (...all: unknown[]) => {
    list.add(all.map(wordsOf).join(' '), all.find((one) => one instanceof Error));
    log.apply(console, all);
  };
  return list;
}

/** Puts the panel on the page. It keeps its own time, so that it goes on when the drawing stops. */
export function showDiagnostic(read: () => Condition): void {
  const panel = document.createElement('pre');
  panel.id = 'diagnostic';
  document.body.append(panel);
  // Not before the rest of the page's script has run.
  setInterval(() => { panel.textContent = diagnosticText(read()); }, 200);
}

/** The last time the player was told to walk: for how long, how long ago it ended, and how far it got them. */
export interface LastWalk { seconds: number; ago: number; distance: number }

/** Keeps `LastWalk`. */
export function createWalkRecord() {
  let last: { from: number; to: number; distance: number } | undefined;
  let isWalking = false;
  return {
    /** Tells of one picture: whether the player was told to walk, and how far they went. Times are in seconds. */
    add(now: number, isTold: boolean, distance: number) {
      if (isTold && !isWalking) last = { from: now, to: now, distance: 0 };
      if (isTold && last) [last.to, last.distance] = [now, last.distance + distance];
      isWalking = isTold;
    },
    read: (now: number): LastWalk | undefined => last && { seconds: last.to - last.from, ago: now - last.to, distance: last.distance },
  };
}

/** What a report says besides what the panel shows. */
export interface Report extends Condition {
  /** When it was made, by the device's clock. */
  when: string;
  commit: string;
  offline: string;
  address: string;
  castle: string;
  sky: string;
  told: readonly PageError[];
  lastWalk?: LastWalk;
  pitch: number;
  lookTouch: number | undefined;
  settings: Readonly<ControlSettings>;
  /** What was heard of touches, and how many seconds ago. */
  touches: readonly { words: string; ago: number }[];
  screen: string;
}

/** Everything that may matter to someone who was not there, as text to paste. */
export function reportText(report: Report): string {
  const { when, commit, offline, address, castle, sky, told, lastWalk, pitch, lookTouch, settings, touches, screen } = report;
  return [
    `Castle debug info, ${when}`,
    `Version: ${commit}`,
    `Offline: ${offline}`,
    `Address: ${address}`,
    `Castle: ${castle}`,
    `Sky: ${sky}`,
    diagnosticText({ ...report, errors: told.map(({ words, places }) => (places ? `${words} [${places}]` : words)) }),
    `Pitch: ${two(pitch)}`,
    `Look: by swiping, ${lookTouch === undefined ? 'free' : `touch ${lookTouch}`}`,
    `Sensitivity: look ${percent(settings.look)}, move ${percent(settings.move)}, up and down ${settings.isUpInverted ? 'inverted' : 'not inverted'}`,
    `View: ${settings.view} person, as the ${settings.playAs}`,
    lastWalk ? `Last walk: told for ${lastWalk.seconds.toFixed(1)} s, until ${lastWalk.ago.toFixed(1)} s ago, went ${two(lastWalk.distance)}${lastWalk.seconds > 0.5 && lastWalk.distance < 0.05 ? ' (STUCK)' : ''}` : 'Last walk: never told to',
    `Touches: ${touches.length ? '' : 'none'}`,
    ...touches.map(({ words, ago }) => `  ${ago.toFixed(1)} s ago: ${words}`),
    `Screen: ${screen}`,
  ].join('\n');
}
