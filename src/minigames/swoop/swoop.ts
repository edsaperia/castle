// The swoop itself, a tick at a time, as plain numbers. A finger draws one line through every candle that burns, as long as
// his breath lasts; let go, he flies it and puts them out as he goes by. Held while he flies, he rolls: it is faster and it
// is a trick, but with his wings shut he puts out nothing.
import { judge, type Happening, type MinigameResult } from '../frame';
import type { Hall, Place } from './hall';
import type { Spot } from '../minigame';
import { createLine, passes, type Flown, type Line } from './line';
import { FLYING, HALL, HELP, MEASURES, PLANNED, SHAVES, WORTH } from './measures';

/** `on the line` is a candle that the line being drawn has come by; `flickers` one that he rolled past; `out of breath` a line as long as it can be. */
export type SwoopKind = 'on the line' | 'out of breath' | 'some left' | 'sets off' | 'out' | 'flickers' | 'rolls' | 'opens' | 'loop' | 'all out' | 'lands' | 'shown';
export interface SwoopHappening extends Happening<SwoopKind> { readonly candle?: number; /** How many one after another, with the line unbroken. */ readonly run?: number; /** His wings were open again only just in time for it. */ readonly isShave?: boolean }

/** What a finger did in this tick, where it is over the hall, and whether anything is held. */
export interface SwoopAsked { readonly touches: readonly { readonly kind: 'down' | 'move' | 'up' | 'lost'; readonly at: Place }[]; readonly isHeld: boolean }

export interface SwoopRun {
  readonly hall: Hall;
  readonly time: number;
  readonly doing: 'draws' | 'flies' | 'lands' | 'bows';
  /** Since when, in seconds. */
  readonly since: number;
  readonly line: Line;
  /** How much of his breath the line leaves, 1 to 0. */
  readonly breath: number;
  readonly isDrawing: boolean;
  /** Which burn, and which of them the line comes by. */
  readonly lit: readonly boolean[];
  readonly taken: readonly boolean[];
  /** Where he is, the way he goes, how far he leans, and how far round in a roll, from 0 to 1. */
  readonly at: Place & { readonly y: number };
  readonly yaw: number;
  readonly lean: number;
  readonly roll: number;
  readonly speed: number;
  /** How far along the line he is. */
  readonly s: number;
  /** Tricks done, and how many things went right one after another. */
  readonly tricks: { readonly rolls: number; readonly loops: number; readonly shaves: number };
  /** What the showing off is worth: each trick by how many went right in a row before it. */
  readonly style: number;
  readonly combo: number;
  /** The best line is shown, for one who has been at it for long. */
  readonly isShown: boolean;
  readonly happenings: readonly SwoopHappening[];
  readonly par: number;
  /** Where he comes down: as near as there is clear floor to the end of the line he flew. */
  readonly ends: Spot;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: SwoopAsked): void;
}

/** Touched this near to the line, it is taken up again from there. */
const GRAB = 0.5;
/** Shown the way after so long, and flown for them after so much longer. */
const [SHOWN, FLOWN] = [45, 100];

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const ease = (k: number) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };

/** What the plan gives for a hall. */
export const parFor = ({ candles, length }: Pick<Hall, 'candles' | 'length'>): number => Math.round(PLANNED.looks + candles.length * PLANNED.each + length / FLYING.speed);

export function startSwoop(hall: Hall): SwoopRun {
  const { candles, air, round, y: high, floor } = hall;
  const most = () => MEASURES[round].breath * hall.length * (fails >= HELP.after ? HELP.breath : 1);
  let [time, since, fails] = [0, 0, 0];
  let doing: SwoopRun['doing'] = 'draws';
  let from: Place & { yaw: number } = { x: hall.start.x, z: hall.start.z, yaw: hall.start.yaw };
  let line = createLine(from, air);
  let isDrawing = false;
  const lit = candles.map(() => true);
  let taken = candles.map(() => false);
  let [s, speed, lean, roll, y] = [0, 0, 0, 0, floor];
  let passed: { candle: number; s: number }[] = [];
  /** How far round he has gone one way, for a loop. */
  let wound = 0;
  const tricks = { rolls: 0, loops: 0, shaves: 0 };
  let style = 0;
  /** When his wings last came open again after a roll. */
  let openAt = -9;
  /** Something went right: the row grows, and a trick in it is worth as much as the row is long. */
  const goesOn = (worth = 0) => {
    combo++;
    style += worth * combo;
  };
  let [combo, flickers, clean] = [0, 0, 0];
  let [isShown, isHelped] = [false, false];
  let isOutOfBreath = false;
  let { ends } = hall;
  let result: MinigameResult | undefined;
  const par = parFor(hall);
  const happenings: SwoopHappening[] = [];
  const tell = (kind: SwoopKind, more: Partial<SwoopHappening> = {}) => { happenings.push({ kind, number: (happenings.at(-1)?.number ?? 0) + 1, at: time, ...more }); };
  const now = (next: SwoopRun['doing']) => { [doing, since] = [next, time]; };
  const length = () => line.flown.at(-1)?.s ?? 0;

  function look() {
    const before = taken;
    taken = candles.map((one, i) => lit[i] && passes(line.flown, one) !== undefined);
    taken.forEach((is, i) => { if (is && !before[i]) tell('on the line', { candle: i, run: taken.filter(Boolean).length }); });
    const isOver = length() >= most() - 1e-6;
    if (isOver && !isOutOfBreath) tell('out of breath');
    isOutOfBreath = isOver;
  }
  function draws({ kind, at }: SwoopAsked['touches'][number]) {
    if (kind === 'down') {
      isDrawing = true;
      let [near, least] = [undefined as Flown | undefined, GRAB];
      for (const one of line.flown) {
        const off = Math.hypot(one.x - at.x, one.z - at.z);
        // Of two as near, the later: what one is doing now.
        if (off <= least + 0.05) [near, least] = [one, Math.min(off, least)];
      }
      if (near && length() - near.s > GRAB) line.cut(near.s);
      else if (!near) line.to(at, most());
    } else if (kind === 'move' && isDrawing) {
      const last = line.drawn.at(-1)!;
      if (Math.hypot(last.x - at.x, last.z - at.z) > 0.06) line.to(at, most());
    } else if (isDrawing) {
      isDrawing = false;
      line.finish(most());
      look();
      if (taken.every((is, i) => is || !lit[i])) setsOff();
      else if (length() > 0) {
        if (isOutOfBreath) fails++;
        tell('some left');
      }
      return;
    }
    look();
  }
  function setsOff() {
    passed = candles.flatMap((one, i) => { const by = lit[i] ? passes(line.flown, one) : undefined; return by ? [{ candle: i, s: by.s }] : []; }).sort((a, b) => a.s - b.s);
    [s, wound, roll] = [0, 0, 0];
    tell('sets off');
    now('flies');
  }
  const on = (along: number): Flown => {
    const { flown } = line;
    const i = clamp(along / 0.05, 0, flown.length - 1);
    const [a, b] = [flown[Math.floor(i)], flown[Math.min(flown.length - 1, Math.floor(i) + 1)]];
    const k = i - Math.floor(i);
    return { ...a, x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, yaw: a.yaw + Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw)) * k };
  };
  /** He comes to each at its own height, and goes up a little between two. */
  function heightAt(along: number): number {
    const next = passed.findIndex(({ s: by }) => by >= along);
    const [to, from] = [passed[next < 0 ? passed.length - 1 : next], passed[next < 0 ? passed.length - 1 : next - 1]];
    if (!to) return high;
    const [a, b] = [from ? candles[from.candle].y : high, candles[to.candle].y];
    const far = to.s - (from?.s ?? 0);
    const k = far > 1e-6 ? clamp((along - (from?.s ?? 0)) / far, 0, 1) : 1;
    return a + (b - a) * ease(k) + HALL.rise * 0.75 * Math.sin(Math.PI * k) * Math.min(1, far / 2);
  }
  function flies(seconds: number, isHeld: boolean) {
    // The bend a little ahead of him and behind him: he eases into it.
    let bend = 0;
    for (let k = -4; k <= 8; k++) bend += on(s + k * 0.08).bend / 13;
    const isRolling = roll > 0 || isHeld;
    const wish = FLYING.speed * (1 - (1 - FLYING.inBends) * Math.min(1, Math.abs(bend) * FLYING.bend)) * (isRolling ? FLYING.rolling : 1) * ease(0.25 + (time - since) / FLYING.up);
    speed += (wish - speed) * (1 - Math.exp(-5 * seconds));
    lean += (clamp(bend * FLYING.bend, -1, 1) - lean) * (1 - Math.exp(-7 * seconds));
    if (isRolling) {
      if (roll === 0) tell('rolls');
      roll += (seconds / FLYING.roll) * (isHeld ? 1 : FLYING.hurries);
      if (roll >= 1) {
        tricks.rolls++;
        goesOn(WORTH.roll);
        openAt = time;
        tell('opens', { run: combo });
        // Still held, he goes straight into another.
        roll = isHeld ? 1e-6 : 0;
      }
    }
    const before = s;
    s += speed * seconds;
    for (const { candle, s: by } of passed) {
      if (by < before || by >= s || !lit[candle]) continue;
      if (roll > 0) {
        flickers++;
        combo = 0;
        tell('flickers', { candle });
      } else {
        lit[candle] = false;
        clean++;
        // Open again only just in time.
        const isShave = time - openAt < SHAVES;
        if (isShave) tricks.shaves++;
        goesOn(isShave ? WORTH.shave : 0);
        tell('out', { candle, run: combo, ...(isShave && { isShave }) });
      }
    }
    // Round and round one way is a loop; a bend the other way begins again.
    if (bend * wound < 0 && Math.abs(bend) * FLYING.bend > 0.25) wound = 0;
    wound += bend * (s - before);
    if (Math.abs(wound) > Math.PI * 1.9) {
      wound = 0;
      tricks.loops++;
      goesOn(WORTH.loop);
      tell('loop', { run: combo });
    }
    const up = heightAt(s);
    y += (floor + (up - floor) * ease((time - since) / FLYING.up) - y) * (1 - Math.exp(-9 * seconds));
    const end = length();
    if (s < end) return;
    const last = on(end);
    from = { x: last.x, z: last.z, yaw: last.yaw };
    roll = 0;
    if (lit.some(Boolean)) {
      // The line was broken: another through what is left, from where he is.
      line = createLine(from, air);
      taken = candles.map(() => false);
      isOutOfBreath = false;
      now('draws');
    } else {
      tell('all out', { run: combo });
      const off = (one: Place) => Math.hypot(one.x - from.x, one.z - from.z);
      const down = hall.clear.filter((one) => air.isOpen(from, one)).sort((a, b) => off(a) - off(b))[0];
      if (down) ends = { x: down.x, y: floor, z: down.z, yaw: from.yaw };
      now('lands');
    }
  }

  return {
    hall, par, happenings, tricks, lit,
    get time() { return time; }, get doing() { return doing; }, get since() { return since; }, get line() { return line; }, get isDrawing() { return isDrawing; },
    get breath() { return clamp(1 - length() / most(), 0, 1); }, get taken() { return taken; },
    get at() {
      if (doing === 'flies') { const { x, z } = on(s); return { x, y, z }; }
      if (doing === 'draws') return { ...from, y };
      const k = doing === 'bows' ? 1 : ease((time - since) / FLYING.down);
      return { x: from.x + (ends.x - from.x) * k, y: y + (ends.y - y) * k, z: from.z + (ends.z - from.z) * k };
    },
    get yaw() {
      if (doing === 'flies') return on(s).yaw;
      if (doing === 'draws') return from.yaw;
      const turn = Math.atan2(Math.sin(ends.yaw - from.yaw), Math.cos(ends.yaw - from.yaw));
      return from.yaw + turn * (doing === 'bows' ? 1 : ease((time - since) / FLYING.down));
    },
    get ends() { return ends; },
    get lean() { return lean; }, get roll() { return roll; }, get speed() { return doing === 'flies' ? speed : 0; }, get s() { return s; },
    get combo() { return combo; }, get style() { return style; }, get isShown() { return isShown; }, get result() { return result; },
    tick(seconds, asked) {
      if (result) return;
      time += seconds;
      if (doing === 'draws') {
        for (const touch of asked.touches) if (doing === 'draws') draws(touch);
        if (!isShown && (time > SHOWN || fails >= HELP.gives)) {
          isShown = true;
          tell('shown');
        }
        if (doing === 'draws' && time - since > FLOWN && !isDrawing) {
          isHelped = true;
          line = createLine(from, air);
          const left = candles.filter((_, i) => lit[i]);
          for (const one of hall.best.length && left.length === candles.length ? hall.best : left) line.to(one);
          line.finish();
          look();
          setsOff();
          // Whatever that line has missed is let be.
          lit.forEach((is, i) => { if (is && !passed.some(({ candle }) => candle === i)) lit[i] = false; });
        }
        lean *= Math.exp(-4 * seconds);
        return;
      }
      if (doing === 'flies') return flies(seconds, asked.isHeld);
      if (doing === 'lands' && time - since >= FLYING.down) {
        tell('lands');
        now('bows');
      } else if (doing === 'bows' && time - since >= FLYING.bow) {
        result = judge({ seconds: time, par: par + (tricks.rolls + tricks.loops + tricks.shaves) * PLANNED.trick, noises: 0, mistakes: flickers, clean }, isHelped);
      }
    },
  };
}
