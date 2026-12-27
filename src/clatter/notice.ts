// What the page says as something rocks or goes over: a few words in the middle for a moment, so that nobody has to guess
// what a clink meant or what a crash cost.
import './clatter.css';

export const NOTICES = {
  /** Said once in a heist, the first time. */
  rocks: 'It wobbles! Go round it, or creep by.',
  crash: (seconds: number) => `Crash! Everyone freezes: ${seconds} seconds lost.`,
} as const;
/** How long they stay, in seconds. */
const STAYS = 2.4;

export interface Notice { say(words: string): void; advance(seconds: number): void; hide(): void }

export function createNotice(page: HTMLElement): Notice {
  const box = document.createElement('p');
  box.id = 'clatter-notice';
  box.setAttribute('role', 'status');
  box.hidden = true;
  page.append(box);
  let left = 0;
  const hide = () => { [left, box.hidden] = [0, true]; };
  return {
    say(words) { [box.textContent, box.hidden, left] = [words, false, STAYS]; },
    advance(seconds) { if (left > 0 && (left -= seconds) <= 0) hide(); },
    hide,
  };
}
