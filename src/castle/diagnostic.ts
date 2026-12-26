// What `?debug` in the address shows: how the page is doing, as a few lines to screenshot on a phone that has no console.
import type { Wish } from '../player/movement';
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
    `Walk is told: right ${two(wish.right)}, forward ${two(wish.forward)}${wish.fast ? ', fast' : ''}`,
    `Graphics: ${graphics}`,
    `Code: ${code}`,
    userAgent,
  ].join('\n');
}

const MOST_ERRORS = 5;
const wordsOf = (what: unknown) => (what instanceof Error ? `${what.name}: ${what.message}` : String(what));

/** The first few different errors, for the later ones mostly follow from them. */
export function createErrorList() {
  const errors: string[] = [];
  return {
    errors: errors as readonly string[],
    add(what: unknown) {
      const words = wordsOf(what).slice(0, 300);
      if (errors.length < MOST_ERRORS && !errors.includes(words)) errors.push(words);
    },
  };
}

/** Puts the panel on the page and hears of every error. It keeps its own time, so that it goes on when the drawing stops. */
export function showDiagnostic(read: (errors: readonly string[]) => Condition): void {
  const { errors, add } = createErrorList();
  window.addEventListener('error', ({ error, message }) => add(error ?? message));
  window.addEventListener('unhandledrejection', ({ reason }) => add(reason));
  // Three.js tells of a shader that fails here, and only here.
  const { error: log } = console;
  console.error = (...all: unknown[]) => {
    add(all.map(wordsOf).join(' '));
    log.apply(console, all);
  };
  const panel = document.createElement('pre');
  panel.id = 'diagnostic';
  document.body.append(panel);
  const show = () => { panel.textContent = diagnosticText(read(errors)); };
  // Not before the rest of the page's script has run.
  setInterval(show, 200);
}
