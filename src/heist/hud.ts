// What the player sees of the heist: one line at a time in the top left, the countdown at the top in the middle, and at the end
// each beat's time against its target. Words only: no arrows, no markers, no map.
import { WHY_NOT } from './scenes/wentWrong';
import { labelOf, our } from './crewNames';
import type { Clock } from './clock';
import { breakGoal } from './dogBreaks';
import { clockFace, COUNTDOWN } from './countdown';
import type { Mood } from './guide';
import { endsWith, stopsOf, type Plan } from './plan';
import { called, whereIs, type NamedRoom } from './places';
import { MORE_TIME } from './rounds';
import './heist.css';

/** The guide's line while the clock runs, with the step just done, ticked, and a beat's place just reached. */
export interface Told { words: string; mood: Mood; /** Under the line, smaller: on which side its way is from where they face now. */ side?: string; ticked?: string; arrived?: string; /** Beside that, for a piece of a set: a small mark for each there is, filled for each that is ours. */ pieces?: { readonly had: number; readonly all: number }; /** They are in the beat's own room: where it is going is not told any more. */ isThere?: boolean; /** Where they are going first, where the beat's own place is not that: to a key that is to be brought there. */ goal?: string; /** The offer between rounds, where it is answered by walking, in place of an ordinary line. */ offer?: OfferView; /** The plan is blown: the line and nothing under it, for no beat is being played. */ isRun?: boolean }

/** The offer, as shown: what is held and what is next, plain at a glance, the time in hand, and the way to each. */
export interface OfferView { /** What going on is called. */ title: string; held: string; next: string; time: string; way: readonly string[] }

/** The countdown as shown: seconds left, and the last addition with how long ago it was made. */
export interface CountdownView { left: number; added?: { seconds: number; ago: number }; lost?: { seconds: number; ago: number }; /** The heist's first addition: said in words. */ isFirst?: boolean }

export interface HeistHud {
  /** `told` is the guide's line while the clock runs; `before`, what is said until it does, or with nothing in it, nothing.
   * `ending`, at the end, says what was got away with, above the plan's own result. */
  show(plan: Plan | undefined, clock: Clock, told?: Told, before?: string, ending?: string): void;
  /** The countdown, always on the screen while it runs, or put away. */
  countdown(view: CountdownView | undefined): void;
  hide(): void;
}

/** How long the first of the time added is shown, in words, in seconds. */
const FIRST_SHOWN = 6;

/** How long the words stay on the road before they fade, in seconds. */
const ON_THE_ROAD = 5;

/** "1:05", or "48 s". */
export const time = (seconds: number) => {
  const whole = Math.round(seconds);
  return whole < 60 ? `${whole} s` : `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

/** `tells` is how a line is told just now: as it is written, or by Fox alone (alone.ts). */
export function createHeistHud(page: HTMLElement, names: () => ReadonlyMap<string, NamedRoom> | undefined, again: () => void, tells: (line: string) => string = (line) => line): HeistHud {
  const box = document.createElement('div');
  box.id = 'heist';
  box.setAttribute('role', 'status');
  box.hidden = true;
  page.append(box);
  let shown = '';
  // The countdown: large, at the top in the middle, clear of the thumbs and the cog.
  const face = document.createElement('div');
  face.id = 'heist-countdown';
  face.setAttribute('aria-live', 'off');
  face.hidden = true;
  const [digits, plus, why] = ['heist-time', 'heist-added', 'heist-why'].map((name) => { const own = document.createElement('span'); own.className = name; return own; });
  why.textContent = 'time for this scene';
  face.append(digits, plus, why);
  page.append(face);
  let [faceShown, left] = ['', 0];
  /** The page knows whether the clock is there by a word of its own, for what has to keep clear of it. */
  const show = (isShown: boolean) => {
    face.hidden = !isShown;
    page.classList.toggle('heist-counts', isShown);
  };
  let fading: ReturnType<typeof setTimeout> | undefined;

  /**
   * Puts its content in, unless it is the same as before: the page is not rebuilt sixty times a second. On the road the
   * words go after a few seconds, for the walk up is the castle's to show, and come back at the gate.
   */
  function fill(key: string, build: () => Node[]) {
    box.hidden = false;
    if (key === shown) return;
    shown = key;
    box.replaceChildren(...build());
    box.classList.remove('faded');
    clearTimeout(fading);
    if (key.startsWith('waiting') || key.startsWith('making')) fading = setTimeout(() => box.classList.add('faded'), ON_THE_ROAD * 1000);
  }
  const line = (words: string, className?: string) => {
    const p = document.createElement('p');
    p.textContent = tells(words);
    if (className) p.className = className;
    return p;
  };
  const arrivedLine = (words: string, pieces: Told['pieces']) => {
    const p = line(`✓ ${words}`, 'heist-arrived');
    if (!pieces) return p;
    // The words say it all; these are for a glance.
    const row = document.createElement('span');
    row.className = 'heist-pieces';
    row.setAttribute('aria-hidden', 'true');
    row.append(...Array.from({ length: pieces.all }, (_, i) => { const mark = document.createElement('i'); mark.classList.toggle('is-ours', i < pieces.had); return mark; }));
    p.append(row);
    return p;
  };
  const button = () => {
    const own = document.createElement('button');
    own.type = 'button';
    own.textContent = 'Start again';
    own.addEventListener('click', () => {
      own.blur();
      again();
    });
    return own;
  };

  return {
    show(plan, clock, told, before, ending) {
      if (before === '') {
        // Not what was said before, either, for the picture in which it is next seen.
        [box.hidden, shown] = [true, ''];
        return;
      }
      if (!plan) return fill(`making ${before}`, () => [line(before ?? 'Making the plan…')]);
      if (!plan.beats.length) return fill('none', () => [line('This castle has no plan: too few rooms to tell apart.')]);
      if (clock.state === 'waiting') {
        if (before) return fill(`waiting ${before}`, () => [line(before, 'heist-line')]);
        if (plan.starts?.length) return fill(`inside ${told?.words} ${told?.side ?? ''}`, () => [line(told?.words ?? plan.beats[0].stages[0].words, 'heist-line'), ...(told?.side ? [line(told.side, 'heist-side')] : []), line('The clock starts as you set out', 'heist-clock')]);
        return fill('waiting', () => [line('Walk up to the castle. The clock starts at the gate.')]);
      }
      if (clock.state === 'running' && told?.offer) {
        // Answered by walking: the choice was told on the plan, so here is only the way to each, no larger than any other line.
        const { way, title, time: inHand } = told.offer;
        return fill(`offer ${title} ${way.join('|')} ${inHand}`, () => [
          line(`Leave now, or ${title[0].toLowerCase()}${title.slice(1)}?`, 'heist-line'),
          ...way.map((words) => line(words, 'heist-offer-way')),
          line(`${inHand}, ${MORE_TIME}`, 'heist-clock'),
        ]);
      }
      if (clock.state === 'running' && told?.isRun) return fill('run', () => [line(told.words, 'heist-line is-go')]);
      if (clock.state === 'running') {
        const words = told?.words ?? plan.beats[clock.beat].stages[0].words;
        // Where the beat is going, so that every line is a step towards something named.
        const { where } = plan.beats[endsWith(plan, clock.beat)];
        const place = names()?.get(where.room);
        const beat = plan.beats[clock.beat];
        const toLetOut = beat.friend ? `let ${beat.friend.who === 'fox' ? 'me' : our(beat.friend.who)} out` : '';
        const goal = told?.goal ? told.goal : beat.kind === 'out' ? beat.words.slice(0, -1) : beat.kind === 'break' && beat.links?.[0] ? breakGoal(beat.links[0].for) : told?.isThere ? (toLetOut && `To ${toLetOut}`) : place ? `To ${whereIs(place, where.floor)}${toLetOut && `, to ${toLetOut}`}` : '';
        const under = [...(plan.crew.length > 1 ? [labelOf(beat.who)] : []), ...(goal ? [goal] : [])].join(' · ');
        // Above the line: a beat's place just reached, or the step just done, ticked, for a moment.
        const above = told?.arrived ? arrivedLine(told.arrived, told.pieces) : told?.ticked ? line(`✓ ${told.ticked}`, 'heist-done') : undefined;
        return fill(`${clock.beat}${goal} ${told?.arrived ?? ''} ${told?.pieces?.had ?? ''} ${told?.ticked ?? ''} ${told?.mood} ${words} ${told?.side ?? ''}`, () => [
          ...(above ? [above] : []),
          line(words, `heist-line is-${told?.mood ?? 'go'}`),
          ...(told?.side ? [line(told.side, 'heist-side')] : []),
          ...(under ? [line(under, 'heist-clock')] : []),
        ]);
      }
      const results = () => {
        const list = document.createElement('ol');
        stopsOf(plan, clock.took).forEach(({ beat, target, took }) => {
          const item = document.createElement('li');
          const place = names()?.get(beat.where.room);
          // What was carried out is told by that, and not by where it was carried to.
          const where = beat.kind === 'out' ? beat.words.replace(/\.$/, '') : place ? called(place) : beat.where.room;
          item.textContent = `${where[0].toUpperCase()}${where.slice(1)}: ${took === undefined ? '—' : time(took)} of ${time(target)}`;
          list.append(item);
        });
        return list;
      };
      // What was left on the countdown at the end, in place of how far ahead or behind.
      const spare = left > 0 ? `Done, with ${clockFace(left)} to spare.` : 'Done, as time ran out.';
      if (clock.state === 'blown') return fill(`blown ${clock.beat}`, () => [line('Time ran out: the plan is blown.'), results(), button()]);
      // A plan that was blown was never tried: there is no time to its name.
      if (ending === WHY_NOT) return fill(`not tried ${clock.took.length}`, () => [line(ending, 'heist-ending'), button()]);
      return fill(`done ${clock.took.length} ${ending ?? ''} ${spare}`, () => [...(ending ? [line(ending, 'heist-ending')] : []), line(spare), results(), button()]);
    },
    countdown(view) {
      show(view !== undefined);
      if (!view) return;
      left = view.left;
      const isAdded = view.added !== undefined && view.added.ago < COUNTDOWN.shown;
      // What a crash took off, unless something was added since.
      const isLost = view.lost !== undefined && view.lost.ago < COUNTDOWN.shown && !(isAdded && view.added!.ago < view.lost.ago);
      // The first time, what it is for as well, and for longer.
      const isFirst = view.isFirst === true && view.added !== undefined && view.added.ago < FIRST_SHOWN;
      const beside = isLost ? `−${view.lost!.seconds}` : isFirst || isAdded ? `+${clockFace(view.added!.seconds)}` : '';
      why.hidden = !isFirst || isLost;
      const key = `${clockFace(view.left)} ${beside} ${view.left <= COUNTDOWN.low}`;
      if (key === faceShown) return;
      // A new addition flies in, from below.
      if (beside && plus.textContent !== beside) {
        plus.classList.remove('is-new');
        void plus.offsetWidth;
        plus.classList.add('is-new');
      }
      faceShown = key;
      digits.textContent = clockFace(view.left);
      plus.textContent = beside;
      plus.classList.toggle('is-lost', isLost);
      // Half a minute left, then ten seconds: by more than colour, for it pulses, and then grows and beats each second.
      face.classList.toggle('is-warned', view.left <= COUNTDOWN.warn && view.left > COUNTDOWN.low);
      face.classList.toggle('is-low', view.left <= COUNTDOWN.low);
    },
    hide() {
      show(false);
      box.hidden = true;
      shown = '';
      clearTimeout(fading);
    },
  };
}
