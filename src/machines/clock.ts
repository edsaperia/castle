// What a clock does by itself, on whatever machine has hands and bells (docs/MACHINES.md, *The clock*): it strikes the
// quarters and the hours. Plain data, with no drawing and no browser.
import type { MachineRun } from './run';

/** Its hour is a quarter of one by a player's watch: a heist is a few minutes long, and hears it strike four times. */
export const HOUR = 15 * 60;
/** Seconds between the two bells of a quarter, from one quarter to the next, and between the strokes of an hour. */
const BETWEEN = { bells: 0.55, quarters: 1.5, hours: 1.9 } as const;
export const CLOCK_BELLS = { hour: 'great bell', quarters: ['small bell', 'middle bell'] } as const;

export interface Stroke { readonly bell: string; /** Seconds after it begins to strike. */ readonly after: number }

/** What is struck at a quarter: 0 is the hour itself. Two small bells for each quarter gone, and the great bell for each hour. */
export function strokesAt(hour: number, quarter: number): Stroke[] {
  if (quarter) return Array.from({ length: quarter }, (_, k) => CLOCK_BELLS.quarters.map((bell, i) => ({ bell, after: k * BETWEEN.quarters + i * BETWEEN.bells }))).flat();
  return Array.from({ length: ((hour + 11) % 12) + 1 }, (_, k) => ({ bell: CLOCK_BELLS.hour, after: k * BETWEEN.hours }));
}

/** The clock that all the castle hears, if it has one: what has hands, and a bell for the hour that is no small one in a room. */
export const clockAmong = (runs: readonly MachineRun[]): MachineRun | undefined => runs.find(({ machine: { parts } }) => parts.some(({ kind }) => kind === 'hands') && parts.some(({ id, what }) => id === CLOCK_BELLS.hour && what !== 'hung'));

/** Strikes a clock's bells as its hands come to each quarter. */
export function strikes(run: MachineRun): (seconds: number) => void {
  const quarterNow = () => Math.floor(run.movedOf('hands') * 4 + 1e-6);
  let last = quarterNow();
  let [due, since]: [Stroke[], number] = [[], 0];
  return (seconds) => {
    since += seconds;
    const now = quarterNow();
    // Put to another hour, it does not strike all that lies between.
    if (now === last + 1) [due, since] = [strokesAt(Math.floor(now / 4), now % 4), 0];
    last = now;
    while (due.length && due[0].after <= since) run.ring(due.shift()!.bell);
  };
}

/** Puts a clock on so that it strikes the third quarter in so many seconds: six strokes, which hide a noise for some 5½ s. If it is nearer to it already, it is left. */
export function hastenTo(run: MachineRun, seconds: number): void {
  if (run.stateOf('hands') !== 'going') return;
  const hour = run.movedOf('hands');
  run.put('hands', Math.max(hour, Math.floor(hour + 0.25) + 0.75 - seconds / HOUR));
}

/** Puts a clock on to just before its next quarter, that it may strike in so many seconds, or so many after its hands go if it stands still: never the hour, which can be twelve strokes. */
export function hastenOn(run: MachineRun, seconds: number): void {
  const next = Math.floor(run.movedOf('hands') * 4 + 1e-6) + 1;
  run.put('hands', (next % 4 ? next : next + 1) / 4 - seconds / HOUR);
}

/** Puts a clock on so that it strikes twelve in so many seconds: twelve strokes, for some 21 s. */
export function strikeTwelveIn(run: MachineRun, seconds: number): void {
  const now = run.movedOf('hands');
  run.put('hands', (Math.floor(now / 12) + 1) * 12 - seconds / HOUR);
}

/** Seconds until a clock begins to strike, or undefined while it stands still. */
export function untilItStrikes(run: MachineRun): number | undefined {
  if (run.stateOf('hands') !== 'going') return undefined;
  const quarters = run.movedOf('hands') * 4;
  return ((Math.floor(quarters + 1e-6) + 1 - quarters) / 4) * HOUR;
}
