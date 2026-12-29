// What can be chosen at the tavern's table: words beside the thing each belongs to, a card of choices for the one that is
// pressed, and *Let's go*. Nothing here knows of the castle or the heist; `opening.ts` gives it what to show and to do.
import './menu.css';
import type { Thing } from './tavern';

export interface Choice { readonly label: string; readonly note?: string; readonly isChosen?: boolean; choose(): void }
export interface Setting {
  /** The thing its words stand by, or the corner of the picture. */
  readonly by: Thing | 'corner';
  /** What it is, and how it is now. */
  readonly name: string;
  now(): string;
  /** Its card: groups of choices, each under a heading of its own if there is more than one. With none, a press does `open`. */
  groups?(): readonly { readonly name: string; readonly choices: readonly Choice[] }[];
  open?(): void;
  /** It opens nothing here: it is the way out of the tavern, and is drawn as one. */
  readonly isWayOut?: true;
}

export interface Menu {
  /** Reads every setting again, and puts the words by their things. */
  refresh(): void;
  /** The start has been pressed, and the table waits for the castle; or it has not. */
  wait(isWaiting: boolean): void;
  /** Something the player must be told, in place of the start. */
  tell(words: string): void;
  /** Whether *The whole plan* is offered beside the start: after a try that was blown, when the start tells only one line. */
  offerWhole(isOffered: boolean): void;
  remove(): void;
}

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, words?: string): HTMLElementTagNameMap[K] => {
  const one = document.createElement(tag);
  one.className = className;
  if (words !== undefined) one.textContent = words;
  return one;
};

/** `whole`: what a press on *The whole plan* does, where it is offered (`offerWhole`). */
export function createMenu(into: HTMLElement, settings: readonly Setting[], spot: (thing: Thing) => { x: number; y: number }, start: () => void, whole?: () => void): Menu {
  const menu = make('div', 'tavern-menu');
  const card = make('div', 'tavern-card');
  card.setAttribute('role', 'dialog');
  card.hidden = true;
  const go = make('button', 'tavern-go', 'Let’s go');
  const more = make('button', 'tavern-whole', 'The whole plan');
  more.type = 'button';
  more.hidden = true;
  const note = make('p', 'tavern-note');
  note.setAttribute('role', 'status');
  let opened: Setting | undefined;

  const words = settings.map((setting) => {
    const button = make('button', `tavern-words by-${setting.by}${setting.isWayOut ? ' is-way-out' : ''}`);
    button.type = 'button';
    const [name, now] = [make('span', 'tavern-name', setting.name), make('span', 'tavern-now')];
    button.append(name, now);
    button.addEventListener('click', () => {
      button.blur();
      if (setting.open) {
        show(undefined);
        setting.open();
      } else show(opened === setting ? undefined : setting);
    });
    return { setting, button, now };
  });
  more.addEventListener('click', () => {
    more.blur();
    show(undefined);
    whole?.();
  });
  go.type = 'button';
  go.addEventListener('click', () => {
    go.blur();
    show(undefined);
    start();
  });

  function show(setting: Setting | undefined) {
    opened = setting;
    card.hidden = !setting;
    for (const one of words) one.button.setAttribute('aria-expanded', String(one.setting === setting));
    if (!setting) return;
    card.setAttribute('aria-label', setting.name);
    card.className = `tavern-card by-${setting.by}`;
    card.replaceChildren(...setting.groups!().map(({ name, choices }) => {
      const group = make('div', 'tavern-group');
      group.append(make('h2', '', name), ...choices.map(({ label, note: more, isChosen, choose }) => {
        const button = make('button', 'tavern-choice', label);
        button.type = 'button';
        if (isChosen !== undefined) button.setAttribute('aria-pressed', String(isChosen));
        if (more) button.append(make('small', '', more));
        button.addEventListener('click', () => {
          choose();
          // A card of several groups stays, for there may be more to choose.
          show(setting.groups!().length > 1 ? setting : undefined);
          refresh();
        });
        return button;
      }));
      return group;
    }));
  }

  function refresh() {
    for (const { setting, button, now } of words) {
      now.textContent = setting.now();
      if (setting.by === 'corner') continue;
      const { x, y } = spot(setting.by);
      button.style.setProperty('--x', String(x));
      button.style.setProperty('--y', String(y));
    }
  }

  // A press beside the card closes it. Keys are the menu's while it is there: the walk listens for them everywhere.
  const beside = ({ target }: Event) => { if (opened && !card.contains(target as Node) && !words.some(({ button }) => button.contains(target as Node))) show(undefined); };
  const key = (event: KeyboardEvent) => {
    if (event.key === 'Escape') show(undefined);
    event.stopPropagation();
  };
  menu.addEventListener('keydown', key);
  menu.addEventListener('keyup', key);
  document.addEventListener('pointerdown', beside, { capture: true });
  menu.append(...words.map(({ button }) => button), note, more, go, card);
  into.append(menu);
  refresh();

  return {
    refresh,
    wait(isWaiting) {
      menu.classList.toggle('is-waiting', isWaiting);
      go.disabled = isWaiting;
      go.textContent = isWaiting ? 'Nearly ready…' : 'Let’s go';
    },
    tell(said) { note.textContent = said; },
    offerWhole(isOffered) { more.hidden = !isOffered || !whole; },
    remove() {
      document.removeEventListener('pointerdown', beside, { capture: true });
      menu.remove();
    },
  };
}
