// The offer between rounds, answered by a press: *Leave* and *Go deeper* as two buttons under the plan that the two ways are
// drawn on, each with what it is for, and the time in hand between them. Real buttons, so that a thumb, a pointer and the
// keys all do.
import type { Answer } from '../offering';

/** What leaving keeps, what going deeper is for and puts at stake, and the time in hand. */
export interface Asks { readonly held: string; readonly next: string; readonly time: string; readonly risk: string }

export interface OfferButtons {
  /** Shows them, *Leave* and then *Go deeper* each so strong, as its way is drawn: under half, it cannot be pressed yet. */
  show(asks: Asks, strengths: readonly number[], ink: string): void;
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
    // The page's own press would only skip.
    button.addEventListener('pointerdown', (event) => event.stopPropagation());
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
        own[1].replaceChildren(line('Go deeper', 'offer-title'), line(asks.next, 'offer-what'), line(asks.risk, 'offer-risk'));
        time.textContent = asks.time;
      }
      row.hidden = false;
      document.body.classList.add('offer-asked');
      own.forEach((button, i) => {
        Object.assign(button.style, { opacity: `${strengths[i]}`, borderColor: ink });
        button.disabled = strengths[i] < 0.5;
      });
    },
    hide() {
      row.hidden = true;
      document.body.classList.remove('offer-asked');
    },
  };
}
