// What stands over the tavern's picture while nothing is chosen there: the narrator's lines, one at a time, and at the end of
// a heist how it went. A press anywhere goes on; a button of its own skips the rest.
import { labelOf } from '../heist/crewNames';
import type { Line } from './briefing';
import './narration.css';

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, words?: string): HTMLElementTagNameMap[K] => {
  const one = document.createElement(tag);
  one.className = className;
  if (words !== undefined) one.textContent = words;
  return one;
};

/** A press sooner than this after a line has come, in milliseconds, is the end of the one before. */
const TOO_SOON = 250;
/** One that goes on by itself waits no longer than this for the voice, in seconds. */
const HEARD_OUT = 6;

export interface Narration { remove(): void }

/**
 * Says its lines in turn. `line` gives one by its number, `'wait'` for one that is not known yet, or nothing after the
 * last. One that `goesOn` does so by itself, once it has been heard out (`isSpeaking`). `on` hears of each as it is said, and `done` once, at the end or when it is skipped.
 */
export function narrate(into: HTMLElement, line: (i: number) => Line | 'wait' | undefined, on: (line: Line | undefined) => void, done: () => void, isSpeaking: () => boolean = () => false): Narration & { refresh(): void } {
  const box = make('div', 'tavern-narration');
  const said = make('div', 'tavern-said');
  said.setAttribute('role', 'status');
  const skip = make('button', 'tavern-skip', 'Skip');
  skip.type = 'button';
  box.append(said, skip);
  into.append(box);
  let i = 0;
  let shown: string | undefined;
  let since = 0;
  let isOver = false;

  function finish() {
    if (isOver) return;
    isOver = true;
    remove();
    on(undefined);
    done();
  }
  function show() {
    const now = line(i);
    if (!now) return finish();
    const key = now === 'wait' ? 'wait' : `${i} ${now.words}`;
    if (key === shown) return;
    [shown, since] = [key, performance.now()];
    if (now === 'wait') {
      said.replaceChildren(make('p', 'tavern-hint', 'Nearly ready…'));
      return;
    }
    said.replaceChildren(...(now.who ? [make('p', 'tavern-who', labelOf(now.who))] : []), make('p', 'tavern-line', now.words), make('p', 'tavern-hint', now.goesOn ? 'Press for the next' : 'Press to go on'));
    on(now);
  }
  const next = () => {
    if (performance.now() - since < TOO_SOON || line(i) === 'wait') return;
    i++;
    show();
  };
  const press = ({ target }: Event) => { if (target !== skip) next(); };
  const key = (event: KeyboardEvent) => {
    event.stopPropagation();
    if (event.repeat) return;
    if (event.key === 'Escape') finish();
    // On the button itself, Enter and the space bar press it.
    else if (event.target !== skip && !['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) next();
  };
  skip.addEventListener('click', finish);
  into.addEventListener('pointerdown', press);
  document.addEventListener('keydown', key, { capture: true });
  function remove() {
    into.removeEventListener('pointerdown', press);
    document.removeEventListener('keydown', key, { capture: true });
    box.remove();
  }
  show();
  return {
    /** Something may be known now that was not. */
    refresh() {
      if (isOver) return;
      const now = line(i);
      const lasted = (performance.now() - since) / 1000;
      if (now && now !== 'wait' && now.goesOn && shown === `${i} ${now.words}` && lasted > now.goesOn && (!isSpeaking() || lasted > now.goesOn + HEARD_OUT)) i++;
      show();
    },
    remove() {
      isOver = true;
      remove();
    },
  };
}

export interface Outcome {
  readonly words: string;
  /** Each beat: where, how long it took, if it was done, and how long it had. */
  readonly beats: readonly { readonly where: string; readonly took: string | undefined; readonly target: string; readonly isLate: boolean }[];
  /** What was carried out, by name. */
  readonly haul?: readonly string[];
  /** What each of the crew did, a line each. */
  readonly deeds?: readonly string[];
}

/** How it went, with what can be done now. */
export function showOutcome(into: HTMLElement, { words, beats, haul, deeds }: Outcome, choices: readonly { readonly label: string; /** What it does, under it, where its words do not say so. */ readonly note?: string; choose(): void }[]): Narration {
  const box = make('div', 'tavern-outcome');
  const title = make('h2', '', words);
  title.setAttribute('role', 'status');
  const list = make('ol', '');
  list.append(...beats.map(({ where, took, target, isLate }) => {
    const item = make('li', isLate ? 'is-late' : '');
    item.append(make('span', '', where), make('span', 'tavern-time', took === undefined ? 'not done' : `${took} of ${target}`));
    return item;
  }));
  const buttons = make('div', 'tavern-choices');
  buttons.append(...choices.map(({ label, note, choose }) => {
    const button = make('button', '', label);
    button.type = 'button';
    if (note) button.append(make('small', '', note));
    button.addEventListener('click', choose, { once: true });
    return button;
  }));
  // What is on the table, and who did what: before the times, which matter less.
  const above: HTMLElement[] = [];
  if (haul?.length) {
    const table = make('ul', 'tavern-haul');
    table.append(...haul.map((name) => make('li', '', name)));
    above.push(table);
  }
  if (deeds?.length) {
    const told = make('div', 'tavern-deeds');
    told.append(...deeds.map((line) => make('p', '', line)));
    above.push(told);
  }
  // All but the title and the buttons scroll together, so that the buttons are always there.
  const body = make('div', 'tavern-outcome-body');
  body.append(...above, list);
  box.append(title, body, buttons);
  into.append(box);
  return { remove: () => box.remove() };
}
