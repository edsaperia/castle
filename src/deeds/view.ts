// The buttons drawn: an element for each that the board gives (`board.ts`), put where it says. Nothing is decided here.
import type { Button } from './board';
import type { Shape } from './deed';
import { RADIUS } from './settle';
import './deeds.css';

/** Seconds that one takes to be gone, and a little over: `transition` in deeds.css. */
const GOES = 0.2;
const SHAPES: Readonly<Record<Shape['kind'], string>> = {
  arrow: '<path d="M20 5 33 19H25V35H15V19H7Z"/>',
  'bent arrow': '<path d="M8 21a12 12 0 0 1 20-9l4-4 1 14-14-1 4-4a6 6 0 0 0-9 4c0 3 2 6 6 6v6A12 12 0 0 1 8 21Z"/>',
  eye: '<path fill-rule="evenodd" d="M3 20C9 11 15 8 20 8s11 3 17 12c-6 9-12 12-17 12S9 29 3 20Zm17 7a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm0-4a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/>',
};
/** A key as it is called on a keyboard. */
export const keyName = (code: string): string => code.replace(/^(Key|Digit)/, '').replace(/^Arrow/, '');

export interface DeedsView {
  show(buttons: readonly Button[]): void;
  /** The one that an element of the page belongs to. */
  of(target: EventTarget | null): string | undefined;
}

export function createDeedsView(layer: HTMLElement): DeedsView {
  interface Drawn { element: HTMLButtonElement; parts: Record<'line' | 'closes' | 'face' | 'key', HTMLElement>; is: string }
  const drawn = new Map<string, Drawn>();

  function make(id: string): Drawn {
    const element = document.createElement('button');
    element.type = 'button';
    element.tabIndex = -1;
    element.className = 'deed';
    element.dataset.deed = id;
    element.style.setProperty('--wide', `${RADIUS * 2}px`);
    const part = (name: string, tag = 'span') => {
      const own = document.createElement(tag);
      own.className = `deed-${name}`;
      element.append(own);
      return own;
    };
    const parts = { line: part('line'), closes: part('closes'), rim: part('rim'), face: part('face'), key: part('key', 'kbd') };
    layer.append(element);
    // Drawn small once, so that it grows from there.
    void element.offsetWidth;
    element.classList.add('is-there');
    return { element, parts, is: '' };
  }

  return {
    show(buttons) {
      for (const [id, { element }] of drawn) {
        if (buttons.some(({ deed }) => deed.id === id)) continue;
        drawn.delete(id);
        element.classList.remove('is-there', 'is-held');
        element.dataset.deed = '';
        setTimeout(() => element.remove(), GOES * 1000);
      }
      for (const { deed, x, y, isHeld, ring, closes, turned, line, key } of buttons) {
        if (!drawn.has(deed.id)) drawn.set(deed.id, make(deed.id));
        const own = drawn.get(deed.id)!;
        const { element: { style, classList }, parts } = own;
        // Near the end of its way there is no more of that to be seen than the button covers.
        const long = line ? Math.hypot(line.x, line.y) : 0;
        const hasLine = long > RADIUS + 10;
        style.translate = `${(x - RADIUS).toFixed(1)}px ${(y - RADIUS).toFixed(1)}px`;
        // What seldom changes is not written again in every picture.
        const is = [deed.word, deed.shape?.kind, deed.shape?.kind === 'bent arrow' && deed.shape.turns, key, deed.isIdle, deed.isOn, isHeld, ring?.is, hasLine, closes !== undefined].join('|');
        if (is !== own.is) {
          own.is = is;
          own.element.setAttribute('aria-label', deed.word);
          if (deed.isOn !== undefined) own.element.setAttribute('aria-pressed', String(deed.isOn));
          if (deed.shape) parts.face.innerHTML = `<svg viewBox="0 0 40 40" aria-hidden="true">${SHAPES[deed.shape.kind]}</svg>`;
          else parts.face.textContent = deed.word;
          parts.face.classList.toggle('is-flipped', deed.shape?.kind === 'bent arrow' && deed.shape.turns === 'left');
          parts.key.textContent = key ? keyName(key) : '';
          for (const [name, isSo] of Object.entries({ 'is-held': isHeld, 'is-idle': deed.isIdle, 'is-on': deed.isOn, 'has-ring': ring !== undefined, 'runs-out': ring?.is === 'runs out', 'has-line': hasLine, 'has-key': key !== undefined, closes: closes !== undefined })) classList.toggle(name, isSo === true);
        }
        if (ring) {
          style.setProperty('--share', `${(ring.share * 360).toFixed(1)}deg`);
          classList.toggle('is-low', ring.is === 'runs out' && ring.share < 0.3);
        }
        if (closes !== undefined) style.setProperty('--closes', (1 + closes).toFixed(3));
        if (turned !== undefined) style.setProperty('--turned', `${turned.toFixed(3)}rad`);
        if (line) {
          style.setProperty('--long', `${long.toFixed(1)}px`);
          style.setProperty('--goes', `${Math.atan2(line.y, line.x).toFixed(3)}rad`);
        }
      }
    },
    of: (target) => (target instanceof Element ? target.closest<HTMLElement>('.deed')?.dataset.deed || undefined : undefined),
  };
}
