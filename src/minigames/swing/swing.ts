// The swing itself, a tick at a time, as plain numbers. A thing held (docs/DEEDS.md), he hangs on it and swings; let go, he flies on and spins; held
// again near the next thing, he has it. He never falls: missed, his wings bring him to it, and only the flow is lost.
// Along his way in metres, over its floor.
import { judge, type Happening, type MinigameResult } from '../frame';
import { along } from '../way';
import { armOf, paceAt, type Course, type Thing } from './course';
import { BODY, GIVES, MEASURES, PLANNED, SWINGING, WAY, WORTH } from './measures';
import { clamp, ease } from '../../sums';

/** `joined` is a thing let go of on its first swing; `swings back` one that was not. `turns` is a whole turn in the air, told as he is caught. */
export type SwingKind = 'leaps' | 'takes' | 'joined' | 'swings back' | 'lets go' | 'turns' | 'misses' | 'flaps' | 'bell' | 'lands';
export interface SwingHappening extends Happening<SwingKind> { readonly run?: number; readonly turns?: number }

export interface SwingRun {
  readonly course: Course;
  readonly time: number;
  readonly doing: 'waits' | 'leaps' | 'hangs' | 'flies' | 'flaps' | 'slides' | 'bows';
  readonly since: number;
  /** The middle of him: along the way, and over the floor. */
  readonly s: number;
  readonly y: number;
  /** The thing he is on, or was last on. */
  readonly on: number;
  /** How far each thing hangs out of the upright, ahead of what it hangs from. */
  readonly angles: readonly number[];
  /** Hanging: how far he has let go of the air for the thing, 0 to 1. */
  readonly held: number;
  /** How far round he has spun since he let go, and whether he reaches out. */
  readonly spin: number;
  readonly isReaching: boolean;
  /** Which of the things is the one to hold now: the next, as he flies to it, and then that, for as long as he hangs on it. None once he has the bell rope. */
  readonly grips: number | undefined;
  /** He hangs by himself, with nothing held. */
  readonly isAlone: boolean;
  /** If he let go now: where he would fly, and whether that brings him to the next; none where he does not hang. */
  readonly ahead: { readonly places: readonly { readonly s: number; readonly y: number }[]; readonly isGood: boolean } | undefined;
  /** The next is near enough to take now. */
  readonly isNear: boolean;
  /** And will soon be too far off again. */
  readonly isLate: boolean;
  readonly combo: number;
  readonly style: number;
  readonly turns: number;
  readonly joined: number;
  readonly misses: number;
  readonly happenings: readonly SwingHappening[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, isHeld: boolean): void;
}

/** The ring turns so long before the next is out of reach. */
const LATE = 0.25;
export const parFor = ({ things }: Pick<Course, 'things'>): number => Math.round(PLANNED.looks + things.length * PLANNED.each);

export function startSwing(course: Course): SwingRun {
  const { things, round } = course;
  const { reach, sways } = MEASURES[round];
  const near = BODY.hangs + reach;
  let [time, since, on] = [0, 0, -1];
  let doing: SwingRun['doing'] = 'waits';
  let [s, y, vs, vy]: number[] = [0, BODY.feet, 0, 0];
  let [angle, pace, held, spin] = [0, 0, 1, 0];
  let [from, wasHeld, isReaching, isPassive] = [{ s: 0, y: 0 }, false, false, false];
  /** Swings back on this one; missed, the thing he is brought to. */
  let [backs, to] = [0, 0];
  let [combo, style, turns, joined, misses, idle] = [0, 0, 0, 0, 0, 0];
  let isHelped = false;
  let result: MinigameResult | undefined;
  const angles = things.map(() => 0);
  const par = parFor(course);
  const happenings: SwingHappening[] = [];
  const tell = (kind: SwingKind, more: Partial<SwingHappening> = {}) => { happenings.push({ kind, number: happenings.length + 1, at: time, ...more }); };
  const now = (next: SwingRun['doing']) => { [doing, since] = [next, time]; };
  const middle = (thing: Thing, out: number) => ({ s: thing.s + Math.sin(out) * armOf(thing), y: thing.top - Math.cos(out) * armOf(thing) });
  const holdOf = (i: number) => ({ s: things[i].s + Math.sin(angles[i]) * things[i].long, y: things[i].top - Math.cos(angles[i]) * things[i].long });
  const isNear = (i: number) => i < things.length && Math.hypot(s - holdOf(i).s, y - holdOf(i).y) < near;

  /** `isAlone` is with nothing held: he hangs there until it is, and is let go of. */
  function take(i: number, isAlone = false, isBrought = false) {
    const thing = things[i];
    from = { s, y };
    on = i;
    angle = clamp(Math.atan2(s - thing.s, Math.max(0.2, thing.top - y)), -0.85, 0.5);
    const arm = armOf(thing);
    pace = clamp((vs * Math.cos(angle) + vy * Math.sin(angle)) / arm, 0.4, paceAt(arm, 0));
    [held, backs, idle] = [0, 0, 0];
    isPassive = isAlone;
    const whole = isBrought ? 0 : Math.floor(spin / (2 * Math.PI) + 0.12);
    spin = 0;
    if (whole > 0) {
      turns += whole;
      combo++;
      style += WORTH.turn * whole * combo;
      tell('turns', { turns: whole, run: combo });
    }
    tell('takes', { run: combo });
    if (i === things.length - 1) {
      tell('bell', { run: combo });
      now('slides');
    } else now('hangs');
  }
  function letsGo() {
    const arm = armOf(things[on]);
    vs = pace * arm * Math.cos(angle) * SWINGING.springs;
    vy = pace * arm * Math.sin(angle) * SWINGING.springs;
    spin = 0;
    if (backs === 0 && pace > 0) {
      joined++;
      combo++;
      style += WORTH.joined * combo;
      tell('joined', { run: combo });
    }
    tell('lets go');
    now('flies');
  }
  function goesPast() {
    misses++;
    combo = 0;
    tell('misses');
    // To the nearer of the one he left and the one he made for, or a passed one: never back over what he has done.
    const next = Math.min(things.length - 1, on + 1);
    to = s > (things[on].s + things[next].s) / 2 ? next : on;
    from = { s, y };
    now('flaps');
  }
  const ceilingAt = (at: number) => along(course, at).ceiling;
  function look(): SwingRun['ahead'] {
    if (doing !== 'hangs' || on >= things.length - 1) return undefined;
    const arm = armOf(things[on]);
    let [px, py] = [s, y];
    const vx = pace * arm * Math.cos(angle) * SWINGING.springs;
    let up = pace * arm * Math.sin(angle) * SWINGING.springs;
    const places = [{ s: px, y: py }];
    const next = holdOf(on + 1);
    let within = 0;
    if (pace > 0) for (let t = 0; t < 1.6; t += 1 / 30) {
      px += vx / 30;
      py = Math.min(py + up / 30, ceilingAt(px) - BODY.round);
      up -= SWINGING.floats / 30;
      if (py < BODY.feet + 0.1) break;
      places.push({ s: px, y: py });
      if (Math.hypot(px - next.s, py - next.y) < near) within++;
      else if (within > 0) break;
    }
    return { places, isGood: within >= 5 };
  }

  return {
    course, par, happenings, angles,
    get time() { return time; }, get doing() { return doing; }, get since() { return since; }, get s() { return s; }, get y() { return y; }, get on() { return on; },
    get held() { return held; }, get spin() { return spin; }, get isReaching() { return isReaching; }, get isAlone() { return doing === 'hangs' && isPassive; }, get ahead() { return look(); }, get isNear() { return doing === 'flies' && isNear(on + 1); },
    get grips() {
      if (result || doing === 'slides' || doing === 'bows') return undefined;
      return doing === 'waits' || doing === 'leaps' ? 0 : doing === 'flies' ? Math.min(things.length - 1, on + 1) : doing === 'flaps' ? to : on;
    },
    get isLate() {
      if (doing !== 'flies' || !isNear(on + 1)) return false;
      const next = holdOf(on + 1);
      return Math.hypot(s + vs * LATE - next.s, y + vy * LATE - (SWINGING.floats * LATE ** 2) / 2 - next.y) >= near || y + vy * LATE - (SWINGING.floats * LATE ** 2) / 2 < BODY.feet + WAY.clear * 0.4;
    },
    get combo() { return combo; }, get style() { return style; }, get turns() { return turns; }, get joined() { return joined; }, get misses() { return misses; }, get result() { return result; },
    tick(seconds, isHeld) {
      if (result) return;
      time += seconds;
      things.forEach((thing, i) => {
        // What nobody is on sways, and one that was let go of swings on by itself for a while.
        const rest = (sways / thing.long) * Math.sin(time * 1.7 + thing.phase);
        if (i !== on || doing !== 'hangs' && doing !== 'slides') angles[i] += (rest - angles[i]) * (1 - Math.exp(-2.5 * seconds));
      });
      const isNew = isHeld && !wasHeld;
      if (doing === 'waits') {
        idle += seconds;
        if (isNew || idle > GIVES.asleep) {
          if (!isNew) isHelped = true;
          from = { s, y };
          tell('leaps');
          now('leaps');
        }
      } else if (doing === 'leaps' || doing === 'flaps') {
        const goal = doing === 'leaps' ? 0 : to;
        const k = (time - since) / (doing === 'leaps' ? SWINGING.leaps : SWINGING.flaps);
        const hangs = middle(things[goal], -0.35);
        const t = ease(k);
        s = from.s + (hangs.s - from.s) * t;
        y = from.y + (hangs.y - from.y) * t + (doing === 'flaps' ? 0.25 * Math.sin(Math.PI * t) : 0);
        if (k >= 1) {
          [vs, vy] = [1.6, 0];
          const wasBrought = doing === 'flaps';
          if (wasBrought) tell('flaps');
          take(goal, !isHeld, wasBrought);
        }
      } else if (doing === 'hangs') {
        const thing = things[on];
        const arm = armOf(thing);
        idle += seconds;
        pace -= (SWINGING.falls / arm) * Math.sin(angle) * seconds;
        // He works it up to its height, the way it goes.
        const wish = paceAt(arm, angle);
        if (pace > 0 && wish > pace) pace += (wish - pace) * (1 - Math.exp(-SWINGING.works * seconds));
        const before = pace;
        angle += pace * seconds;
        if (angle > SWINGING.up) [angle, pace] = [SWINGING.up, Math.min(0, pace)];
        if (angle < -SWINGING.up) [angle, pace] = [-SWINGING.up, Math.max(0, pace)];
        if ((before > 0 || angle === SWINGING.up) && pace <= 0) {
          // Back again: the flow waits for him.
          backs++;
          if (backs === 1) {
            combo = 0;
            tell('swings back');
          }
        }
        held = Math.min(1, held + seconds / SWINGING.takes);
        angles[on] = angles[on] + (angle - angles[on]) * held;
        const at = middle(thing, angle);
        [s, y] = [from.s + (at.s - from.s) * ease(held), from.y + (at.y - from.y) * ease(held)];
        if (isPassive && isNew) isPassive = false;
        // For one who does nothing: he goes on by himself when it is right.
        const isLeft = idle > (isHelped ? GIVES.next : GIVES.after) && angle > 0.3 && look()?.isGood === true;
        if (isLeft) {
          isHelped = true;
          to = on + 1;
          from = { s, y };
          now('flaps');
        } else if (!isPassive && !isHeld) letsGo();
      } else if (doing === 'flies') {
        isReaching = isHeld;
        s += vs * seconds;
        y += vy * seconds;
        vy -= SWINGING.floats * seconds;
        const top = ceilingAt(s) - BODY.round;
        if (y > top) [y, vy] = [top, Math.min(0, vy)];
        // Reaching out, he comes the right way up again.
        spin = isHeld ? spin + (2 * Math.PI * Math.round(spin / (2 * Math.PI)) - spin) * (1 - Math.exp(-9 * seconds)) : spin + (2 * Math.PI * seconds) / SWINGING.turn;
        const next = holdOf(on + 1);
        if (isHeld && isNear(on + 1)) take(on + 1);
        else if (isHeld && time - since > 0.5 && vs < 0.4 && isNear(on)) take(on);
        else if (y < BODY.feet + WAY.clear * 0.4 || s > next.s + near || vs < 0 && time - since > 0.6) goesPast();
      } else if (doing === 'slides') {
        const thing = things[on];
        const k = ease((time - since) / SWINGING.slides);
        angle += (0 - angle) * (1 - Math.exp(-5 * seconds));
        held = Math.min(1, held + seconds / SWINGING.takes);
        angles[on] += (angle * (1 - k) - angles[on]) * held;
        const at = middle(thing, angle);
        [s, y] = [from.s + (at.s - from.s) * ease(held), from.y + (at.y - from.y) * ease(held)];
        s += (thing.s - s) * k;
        y += (BODY.feet - y) * k;
        if (time - since >= SWINGING.slides) {
          [s, y] = [thing.s, BODY.feet];
          tell('lands');
          now('bows');
        }
      } else if (time - since >= SWINGING.bow) {
        result = judge({ seconds: time, par, noises: 0, mistakes: misses, clean: joined }, isHelped);
      }
      wasHeld = isHeld;
    },
  };
}
