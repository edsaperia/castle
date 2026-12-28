// The echo itself, a tick at a time, as plain numbers. Bat flies along his way in the dark and never stops. He cries, and
// what is across his way rings, one after another; then it is dark, and he flies it from memory: held, he dips, and let go,
// he rises. Along his way in metres, over its floor.
import { gradeOf, judge, type Happening, type MinigameResult } from '../frame';
import { lowestAt } from '../way';
import type { Course } from './course';
import { CLOSE, CRY, FLYING, MEASURES, NEARS, PLANNED, THINGS, WORTH } from './measures';
import { clamp, ease } from '../../sums';

export type EchoKind = 'rises' | 'cries' | 'rings' | 'dark' | 'nears' | 'dips' | 'climbs' | 'past' | 'brushes' | 'all past' | 'lands';
export interface EchoHappening extends Happening<EchoKind> { readonly thing?: number; readonly hangs?: boolean; readonly run?: number; readonly isClose?: boolean }

export interface EchoRun {
  readonly course: Course;
  readonly time: number;
  /** `listens` while he cries and the things ring; `flies` in the dark. */
  readonly doing: 'stands' | 'rises' | 'listens' | 'flies' | 'lands' | 'bows';
  readonly since: number;
  /** The middle of him, along the way and over the floor, and how fast he goes up. */
  readonly s: number;
  readonly y: number;
  readonly climbs: number;
  readonly isLow: boolean;
  /** How far along the cry has come, while there is one. */
  readonly wave: number | undefined;
  /** When each thing last rang, and when he passed it or brushed it. */
  readonly rang: readonly (number | undefined)[];
  readonly passed: readonly ({ readonly at: number; readonly isBrushed: boolean } | undefined)[];
  /** The next of them, by its number. */
  readonly next: number;
  /** How near he is to the next thing, from 0 to 1, in the dark. */
  readonly nears: number;
  readonly combo: number;
  readonly style: number;
  readonly brushes: number;
  readonly closes: number;
  readonly cries: number;
  readonly canCry: boolean;
  /** Whether the last cry was asked for again, and not the next one of the way. */
  readonly isAgain: boolean;
  /** Cries again for what is left of what the last one showed. The row is broken. */
  cry(): void;
  readonly happenings: readonly EchoHappening[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, isHeld: boolean): void;
}

const STANDS = 0.7;
const versesOf = ({ things }: Pick<Course, 'things'>) => things.at(-1)!.verse + 1;
export const parFor = (course: Pick<Course, 'things' | 'round'>): number => Math.round(PLANNED.looks + (course.things.at(-1)!.s + THINGS.last) / MEASURES[course.round].speed + versesOf(course) * PLANNED.cry);

export function startEcho(course: Course): EchoRun {
  const { things, round } = course;
  const { rings, speed } = MEASURES[round];
  const STAND = 0.7;
  let [time, since, s, y, climbs, pace]: number[] = [0, 0, 0, STAND, 0, 0];
  let doing: EchoRun['doing'] = 'stands';
  let isLow = false;
  let changed = -9;
  let wave: number | undefined;
  /** The cry shows them up to this one, and not beyond. */
  let [next, shown, cried] = [0, -1, -1];
  let [combo, style, brushes, closes, cries, clean] = [0, 0, 0, 0, 0, 0];
  let brushedAt = -9;
  let isAgain = false;
  let neared = -1;
  const rang: (number | undefined)[] = things.map(() => undefined);
  const passed: EchoRun['passed'][number][] = things.map(() => undefined);
  let from = { s: 0, y: 0 };
  let result: MinigameResult | undefined;
  const par = parFor(course);
  const happenings: EchoHappening[] = [];
  const tell = (kind: EchoKind, more: Partial<EchoHappening> = {}) => { happenings.push({ kind, number: happenings.length + 1, at: time, ...more }); };
  const now = (to: EchoRun['doing']) => { [doing, since] = [to, time]; };
  const canCry = () => doing === 'flies' && next < things.length && time - since > 0.3;

  const nears = () => (doing === 'flies' && next < things.length ? clamp(1 - (things[next].s - s) / (NEARS * speed), 0, 1) : 0);
  function callsOut() {
    cries++;
    isAgain = false;
    cried = things[next].verse;
    wave = s;
    shown = things.reduce((last, { verse }, i) => (verse === cried ? i : last), -1);
    tell('cries');
    now('listens');
  }
  function goesAlong(seconds: number, isHeld: boolean) {
    if (isHeld !== isLow) {
      isLow = isHeld;
      changed = time;
      tell(isLow ? 'dips' : 'climbs');
    }
    const wish = time - brushedAt < FLYING.brushedFor ? FLYING.brushed : doing === 'listens' ? FLYING.listens : speed;
    pace += (wish - pace) * (1 - Math.exp(-3.5 * seconds));
    const to = Math.min(isLow ? FLYING.low : FLYING.high, lowestAt(course, s) - FLYING.under);
    climbs += (FLYING.answers ** 2 * (to - y) - 2 * FLYING.answers * climbs) * seconds;
    y += climbs * seconds;
    s += pace * seconds;
    if (next > neared && nears() > 0) {
      neared = next;
      tell('nears', { thing: next });
    }
    while (next < things.length && s >= things[next].s) {
      const { hangs } = things[next];
      const isBrushed = hangs ? y + FLYING.round > THINGS.hangs : y - FLYING.round < THINGS.stands;
      passed[next] = { at: time, isBrushed };
      if (isBrushed) {
        brushes++;
        combo = 0;
        brushedAt = time;
        tell('brushes', { thing: next, hangs });
      } else {
        clean++;
        combo++;
        const isClose = time - changed < CLOSE;
        if (isClose) closes++;
        style += (WORTH.past + (isClose ? WORTH.close : 0)) * combo;
        tell('past', { thing: next, hangs, run: combo, isClose });
      }
      next++;
    }
  }

  return {
    course, par, happenings, rang, passed,
    get time() { return time; }, get doing() { return doing; }, get since() { return since; }, get s() { return s; }, get y() { return y; }, get climbs() { return climbs; },
    get isLow() { return isLow; }, get wave() { return wave; }, get next() { return next; }, get nears() { return nears(); }, get combo() { return combo; }, get style() { return style; },
    get brushes() { return brushes; }, get closes() { return closes; }, get cries() { return cries; }, get canCry() { return canCry(); }, get isAgain() { return isAgain; }, get result() { return result; },
    cry() {
      if (!canCry()) return;
      combo = 0;
      callsOut();
      isAgain = true;
    },
    tick(seconds, isHeld) {
      if (result) return;
      time += seconds;
      if (doing === 'stands') {
        if (time - since >= STANDS) {
          tell('rises');
          now('rises');
        }
      } else if (doing === 'rises') {
        const k = ease((time - since) / FLYING.rises);
        y = STAND + (Math.min(FLYING.high, lowestAt(course, s) - FLYING.under) - STAND) * k;
        s += FLYING.listens * k * seconds;
        pace = FLYING.listens;
        if (k >= 1) callsOut();
      } else if (doing === 'listens' || doing === 'flies') {
        if (wave !== undefined) {
          wave += CRY.speed * seconds;
          things.forEach(({ s: at, hangs, verse }, i) => {
            if (i < next || i > shown || verse !== cried || at > wave! || (rang[i] ?? -9) >= since) return;
            rang[i] = time;
            tell('rings', { thing: i, hangs });
          });
        }
        goesAlong(seconds, isHeld);
        if (doing === 'listens' && (next > shown || (rang[shown] ?? -9) >= since && time - rang[shown]! > rings + CRY.after)) {
          wave = undefined;
          tell('dark');
          now('flies');
        }
        if (next >= things.length) {
          if (s >= things.at(-1)!.s + THINGS.last * 0.5) {
            wave = undefined;
            from = { s, y };
            tell('all past', { run: combo });
            now('lands');
          }
        } else if (doing === 'flies' && things[next].verse !== cried) callsOut();
      } else if (doing === 'lands') {
        const k = ease((time - since) / FLYING.down);
        const end = Math.min(course.length, things.at(-1)!.s + THINGS.last + 0.6);
        s = from.s + (end - from.s) * k;
        y = from.y + (STAND - from.y) * k;
        climbs = 0;
        if (k >= 1) {
          tell('lands');
          now('bows');
        }
      } else if (time - since >= FLYING.bow) {
        // It takes as long whatever is brushed, so the time alone would call it well done: each counts by how few there are.
        const own = judge({ seconds: time, par, noises: 0, mistakes: brushes, clean });
        const quality = Math.max(0, own.quality * (1 - (1.2 * brushes) / things.length));
        result = { ...own, quality, grade: gradeOf(quality) };
      }
    },
  };
}
