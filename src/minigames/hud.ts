// What the player sees of a minigame besides the castle: the task and one line about this moment, the grip that is left,
// what the button does, and at the end how it went. Words only, in the heist's own box and manner.
import { boxOf } from '../deeds/boxes';
import type { Box } from '../deeds/settle';
import type { MinigameResult, Round } from './frame';
import type { Playing } from './minigame';
import { onlyPlays } from './onlyPlays';
import './minigames.css';

export interface HudHandlers { again(): void; round(round: Round): void; another(): void; leave(): void; /** One of the minigame's own small buttons. */ act?(name: string): void; /** How a line is told just now (src/heist/alone.ts). */ tells?(line: string): string }

export interface MinigameHud {
  /** `isAlone` for one played by itself, which has its own clock: a heist's runs beside the cog. `intro` is said in place of what matters just now, and `buttons` are the small ones, if they are not only its own. */
  show(playing: Playing, isAlone: boolean, intro?: string, buttons?: Playing['actions']): void;
  /** The end, with what can be done next, of one played by itself. */
  end(playing: Playing, result: MinigameResult): void;
  /** How it went, for a moment, in a heist, which goes on. */
  tell(verdict: string): void;
  /** That a castle has no place for it. */
  refuse(words: string): void;
  hide(): void;
}

export const seconds = (time: number): string => (time < 59.5 ? `${Math.round(time)} s` : `${Math.floor(Math.round(time) / 60)}:${String(Math.round(time) % 60).padStart(2, '0')}`);
/** How long the words and the meter take to fade, in seconds, and a little over: `transition` in minigames.css. */
const FADES = 0.3;
const times = (count: number, one: string, many: string) => (count === 0 ? undefined : count === 1 ? one : `${count} ${many}`);

export function tally({ seconds: took, par, clean, mistakes, noises }: MinigameResult, counts: Playing['counts']): string {
  return [`${seconds(took)}, for ${seconds(par)} in the plan`, times(clean, ...counts.clean), times(mistakes, ...counts.mistakes), counts.noises && times(noises, ...counts.noises)]
    .filter(Boolean).join(' · ');
}

/** Between the line about this moment and the box above that it goes under; and how near it may come to any. */
const [UNDER, APART] = [6, 4];
/** How much further to the left and down the countdown reaches as it beats. */
const BEATS = [14, 6] as const;

const meets = (one: Box, other: Box) => one.left < other.right + APART && other.left < one.right + APART && one.top < other.bottom + APART && other.top < one.bottom + APART;

/**
 * The heist's countdown at its largest, as it is in its last seconds with time just added and what it is said under it:
 * its own place, grown so far to the left and down. Looked at once for each size of the page, on a copy no one sees.
 */
function largestCountdown(face: HTMLElement): Box | undefined {
  const now = boxOf(face);
  if (!now) return undefined;
  const copy = face.cloneNode(true) as HTMLElement;
  copy.removeAttribute('id');
  copy.id = 'heist-countdown';
  face.id = '';
  copy.classList.add('is-low');
  copy.classList.remove('is-warned');
  copy.style.visibility = 'hidden';
  copy.style.animation = 'none';
  const plus = copy.querySelector<HTMLElement>('.heist-added');
  if (plus) plus.textContent = '+0:45';
  const why = copy.querySelector<HTMLElement>('.heist-why');
  if (why) why.hidden = false;
  face.after(copy);
  const whole = boxOf(copy);
  const under = why && boxOf(why);
  copy.remove();
  face.id = 'heist-countdown';
  if (!whole) return now;
  // And a little more, for it beats, larger by a few hundredths, in its last seconds.
  return { left: Math.min(now.left, whole.left, under?.left ?? Infinity) - BEATS[0], top: now.top, right: now.right, bottom: Math.max(now.bottom, whole.bottom, under?.bottom ?? 0) + BEATS[1] };
}

export function createMinigameHud(page: HTMLElement, jump: HTMLElement | null, handlers: HudHandlers): MinigameHud {
  const make = <T extends HTMLElement>(tag: string, className: string, parent: HTMLElement) => {
    const element = document.createElement(tag) as T;
    element.className = className;
    parent.append(element);
    return element;
  };
  const box = make('div', '', page);
  box.id = 'minigame';
  box.setAttribute('role', 'status');
  box.hidden = true;
  const [task, clock] = [make('p', 'minigame-task', box), make('p', 'minigame-clock', box)];
  const now = make('p', '', page);
  now.id = 'minigame-now';
  now.setAttribute('role', 'status');
  const meter = make('div', '', page);
  meter.id = 'minigame-meter';
  meter.setAttribute('aria-hidden', 'true');
  const left = make('span', '', meter);
  const meterName = make('b', '', meter);
  const aim = make('div', '', page);
  aim.id = 'minigame-aim';
  aim.setAttribute('aria-hidden', 'true');
  const actions = make('div', '', page);
  actions.id = 'minigame-actions';
  actions.hidden = true;
  let actionsAre = '';
  const card = make('div', '', page);
  card.id = 'minigame-card';
  card.hidden = true;
  let telling: ReturnType<typeof setTimeout> | undefined;
  /**
   * Once faded, what was said and the meter's name are taken off the page, unless they are shown again meanwhile: words that
   * are only faded are still read out, by a screen reader or whoever reads the page's text (#161: a verdict was still in it
   * a scene later).
   */
  const empty = () => setTimeout(() => {
    if (!now.classList.contains('shown')) put(now, '');
    if (!meter.classList.contains('shown')) put(meterName, '');
  }, FADES * 1000);
  /** The line about this moment, or none: it fades, and has its place to itself till it is gone, for the buttons at the things keep clear of it for as long as it is `shown` (src/deeds/onPage.ts). */
  const showNow = (isSaid: boolean) => {
    if (isSaid) now.classList.add('shown');
    now.classList.toggle('fades', !isSaid && now.classList.contains('shown'));
    if (now.classList.contains('fades') && Number(getComputedStyle(now).opacity) < 0.05) now.classList.remove('shown', 'fades');
  };
  const jumpWords = jump?.textContent ?? '';
  const tells = (line: string) => handlers.tells?.(line) ?? line;
  const put = (element: HTMLElement, words: string) => { if (element.textContent !== words) element.textContent = words; };
  /** The countdown at its largest, for the page as large as it is now. */
  let largest: { size: string; place: Box | undefined } | undefined;
  /**
   * Keeps the line about this moment clear of everything else at the top: the game's own box, its meter, the cog and the
   * heist's countdown at its largest. Where it would be over one, it goes down under it. Asked each picture, for each of
   * those can change its size. Fading out, it stays where it was read.
   */
  const keepClear = () => {
    if (!now.classList.contains('shown') || now.classList.contains('fades')) return;
    now.style.top = '';
    const face = document.querySelector<HTMLElement>('#heist-countdown');
    const size = `${page.offsetWidth} ${page.offsetHeight}`;
    if (face && !face.hidden && largest?.size !== size) largest = { size, place: largestCountdown(face) };
    const others = [boxOf(box), boxOf(meter), ...['#cog'].map((selector) => { const one = document.querySelector<HTMLElement>(selector); return one ? boxOf(one) : undefined; }), face && !face.hidden ? largest?.place : undefined]
      .filter((one): one is Box => one !== undefined);
    for (let tries = 0; tries < others.length; tries++) {
      const own = boxOf(now);
      if (!own) return;
      const over = others.filter((one) => meets(one, own));
      if (!over.length) return;
      now.style.top = `${Math.max(...over.map((one) => one.bottom)) + UNDER - (own.top - now.offsetTop)}px`;
    }
  };

  const button = (words: string, act: () => void, isFirst = false) => {
    const own = make<HTMLButtonElement>('button', isFirst ? 'first' : '', card);
    own.type = 'button';
    own.textContent = words;
    own.addEventListener('click', () => {
      own.blur();
      act();
    });
  };

  return {
    show(playing, isAlone, intro, buttons = playing.actions) {
      card.hidden = true;
      box.hidden = false;
      page.classList.add('minigame');
      const { says } = playing;
      put(task, tells(says.task));
      const counts = [says.left, isAlone && seconds(playing.seconds)].filter(Boolean).join(' · ');
      put(clock, counts);
      // One that has nothing more to ask, as it plays to its end, has no empty box.
      box.hidden = !says.task && !counts;
      clock.classList.toggle('is-behind', isAlone && !playing.isUnhurried && playing.seconds > playing.par);
      const words = intro ?? says.now;
      if (words) put(now, tells(words));
      showNow(words !== undefined);
      keepClear();
      meter.classList.toggle('shown', playing.meter !== undefined && (playing.meterIs !== undefined || playing.meter < 0.995));
      meter.classList.toggle('low', playing.meterIs === 'a danger' ? (playing.meter ?? 0) > 0.66 : !playing.meterIs && (playing.meter ?? 1) < 0.3);
      put(meterName, playing.meterName);
      left.style.width = `${Math.round((playing.meter ?? 1) * 100)}%`;
      aim.classList.toggle('shown', playing.aim !== undefined);
      page.classList.toggle('minigame-aims', playing.aim !== undefined);
      page.classList.toggle('minigame-flies', playing.who !== undefined && !playing.saysLow && !playing.aim);
      page.classList.toggle('minigame-by-touch', playing.isByTouch === true);
      if (playing.aim) {
        const { steady, isOn, ready } = playing.aim;
        aim.classList.toggle('on', isOn);
        aim.classList.toggle('winding', ready < 1);
        aim.style.setProperty('--open', (1 - steady).toFixed(2));
        aim.style.setProperty('--ready', `${Math.round(ready * 360)}deg`);
      }
      page.classList.toggle('minigame-walks', playing.isSteered === true || playing.walksToo === true);
      page.classList.toggle('minigame-bare', playing.button === '');
      page.classList.toggle('minigame-plays', onlyPlays(playing));
      page.classList.toggle('minigame-by-deeds', !playing.keepsButton && (playing.deeds?.length ?? 0) > 0);
      page.classList.toggle('minigame-sees-through', playing.seesThrough === true);
      page.classList.toggle('minigame-all-button', playing.isAllButton === true);
      page.classList.toggle('minigame-ready', playing.isReady === true || playing.shows?.isHeld === true);
      page.classList.toggle('minigame-shows', playing.shows !== undefined);
      if (playing.shows) {
        page.style.setProperty('--shows-right', playing.shows.right.toFixed(2));
        page.style.setProperty('--shows-down', (-playing.shows.up).toFixed(2));
      }
      page.classList.toggle('minigame-idle', playing.isIdle === true);
      page.classList.toggle('minigame-low', playing.saysLow === true);
      if (jump) put(jump, playing.button);
      const own = buttons ?? [];
      const are = own.map(({ name, label, isOff }) => `${name} ${label} ${isOff ? 1 : 0}`).join('|');
      actions.hidden = own.length === 0 || onlyPlays(playing);
      if (are !== actionsAre) {
        actionsAre = are;
        actions.replaceChildren(...own.map(({ name, label, isOff }) => {
          const one = document.createElement('button');
          one.type = 'button';
          one.textContent = label;
          one.dataset.action = name;
          one.disabled = isOff === true;
          // Pressed at once, as a thumb expects; not the click after it.
          one.addEventListener('pointerdown', (event) => {
            event.preventDefault();
            handlers.act?.(name);
          });
          one.addEventListener('click', (event) => event.preventDefault());
          return one;
        }));
      }
    },
    end(playing, result) {
      this.hide();
      card.replaceChildren();
      card.hidden = false;
      make('p', 'minigame-verdict', card).textContent = playing.verdict ?? '';
      make('p', 'minigame-tally', card).textContent = tally(result, playing.counts);
      button('Again', handlers.again, true);
      if (playing.round < 5) button(`Round ${playing.round + 1}`, () => handlers.round((playing.round + 1) as Round));
      if (playing.round > 1) button(`Round ${playing.round - 1}`, () => handlers.round((playing.round - 1) as Round));
      button(playing.another, handlers.another);
      button('All minigames', handlers.leave);
    },
    tell(verdict) {
      put(now, tells(verdict));
      now.classList.remove('fades');
      now.classList.add('shown', 'verdict');
      keepClear();
      telling = setTimeout(() => { now.classList.remove('shown'); empty(); }, 2600);
    },
    refuse(words) {
      this.hide();
      card.replaceChildren();
      card.hidden = false;
      make('p', 'minigame-verdict', card).textContent = words;
      button('All minigames', handlers.leave, true);
    },
    hide() {
      clearTimeout(telling);
      now.classList.remove('verdict', 'fades');
      box.hidden = card.hidden = actions.hidden = true;
      now.classList.remove('shown');
      meter.classList.remove('shown');
      aim.classList.remove('shown');
      empty();
      // Every one that `show` has put there: one left behind would hide the stick from whoever walks on.
      page.classList.remove(...[...page.classList].filter((name) => name === 'minigame' || name.startsWith('minigame-')));
      if (jump) put(jump, jump.dataset?.walks ?? jumpWords);
    },
  };
}
