// The offer between rounds, answered by a press: *Leave* and *Go deeper* as two buttons under the plan that the two ways are
// drawn on, each with what it is for, and the time in hand between them. Real buttons, so that a thumb, a pointer and the
// keys all do.
import type { Answer } from '../offering';
import { MORE_TIME } from '../rounds';

/** What leaving keeps, what going on is called (*Go deeper*, or *Try the vault*), what it is for and puts at stake, and what of the clock goes on with them. */
export interface Asks { readonly title: string; readonly held: string; readonly next: string; readonly time: string; readonly risk: string }

/** Where a press hurried the drawing, the buttons have to be there for so long, or the next such press would choose; and where nobody did, both of them so long as they stay, though the paw is still at the plan. In seconds. */
export const READY = { hurried: 0.45, seen: 0.6 } as const;
/** Whether an offer can be answered: `heldFor` so long after all of it is drawn, `shownFor` so long after both buttons are. A stranger pressed one that stood there in full, and it did nothing (#553). */
export const canAnswer = ({ heldFor, shownFor, isHurried }: { readonly heldFor: number; readonly shownFor: number; readonly isHurried: boolean }): boolean => (isHurried ? heldFor > READY.hurried : heldFor > 0 || shownFor > READY.seen);

/** So strongly drawn, a button can be read, and whoever presses it means it; before that they only hurry the drawing. */
const READ = 0.4;
/** Which way is meant by a press on this, if any is. */
export const wayMeant = (on: Pick<HTMLElement, 'closest'> | Element | null | undefined): Answer | undefined => {
  const button = on?.closest<HTMLElement>('.offer-answer');
  return button && Number(button.style.opacity) >= READ ? button.dataset.answer as Answer : undefined;
};

export interface OfferButtons {
  /** Shows them, *Leave* and then *Go deeper* each so strong, as its way is drawn. */
  show(asks: Asks, strengths: readonly number[], ink: string): void;
  /** Whether they can be pressed: not until both ways are drawn, for whoever only meant to hurry it on. Until then they are dim. */
  readyFor(isReady: boolean): void;
  hide(): void;
}

export function createOfferButtons(box: HTMLElement, answer: (way: Answer) => void): OfferButtons {
  const row = document.createElement('div');
  row.className = 'offer-answers';
  row.hidden = true;
  const own = (['out', 'deeper'] as const).map((way) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'offer-answer';
    button.dataset.answer = way;
    button.disabled = true;
    button.addEventListener('click', () => answer(way));
    return button;
  });
  const time = document.createElement('p');
  time.className = 'offer-time';
  row.append(own[0], time, own[1]);
  box.append(row);
  const line = (words: string, className: string) => {
    const one = document.createElement('span');
    [one.textContent, one.className] = [words, className];
    return one;
  };
  let said: Asks | undefined;
  // From the one to the other by the arrows, and none is chosen until then: a key still held down answers nothing.
  addEventListener('keydown', ({ key, repeat }) => {
    if (row.hidden || repeat || !key.startsWith('Arrow')) return;
    own[document.activeElement === own[0] ? 1 : document.activeElement === own[1] ? 0 : key === 'ArrowRight' || key === 'ArrowDown' ? 1 : 0].focus();
  });
  return {
    show(asks, strengths, ink) {
      if (said !== asks) {
        said = asks;
        own[0].replaceChildren(line('Leave', 'offer-title'), line(asks.held, 'offer-what'));
        own[1].replaceChildren(line(asks.title, 'offer-title'), line(asks.next, 'offer-what'), line(asks.risk, 'offer-risk'));
        time.replaceChildren(line(asks.time, 'offer-left'), line(MORE_TIME, 'offer-more'), line('The clock waits for you', 'offer-stands'));
      }
      row.hidden = false;
      document.body.classList.add('offer-asked');
      own.forEach((button, i) => {
        Object.assign(button.style, { opacity: `${strengths[i]}`, borderColor: ink });
      });
    },
    readyFor(isReady) { for (const button of own) button.disabled = !isReady; },
    hide() {
      row.hidden = true;
      document.body.classList.remove('offer-asked');
    },
  };
}
