// What is said during the shot: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import { SHOT } from './measures';
import type { Range } from './place';
import type { ShotRun } from './shot';

/** What there is to do, less what is done. */
export function taskOf({ marks }: Range, hitAt: ShotRun['hitAt'] = []): string {
  const count = (kind: string) => marks.filter((one, i) => one.kind === kind && hitAt[i] === undefined).length;
  const jobs = [
    count('lantern') > 1 ? 'put out the lanterns' : count('lantern') ? 'put out the lantern' : '',
    count('rope') ? 'cut the sack’s rope' : '',
    count('bell') ? 'ring the bell' : '',
  ].filter(Boolean);
  if (!jobs.length) return 'All done.';
  const all = jobs.length > 1 ? `${jobs.slice(0, -1).join(', ')} and ${jobs.at(-1)}` : jobs[0];
  return `${all[0].toUpperCase()}${all.slice(1)}.`;
}

/**
 * Said as it begins: what is to be done, and what for, the plan's own reasons, in a breath (#161: two fresh players did not
 * know what the shot was for, nor whether it went well): *"Put out the lantern and ring the bell: we want the dark, and
 * the others to hear it."*
 */
export function whyOf(range: Pick<Range, 'marks'>): string {
  const has = (kind: string) => range.marks.some((one) => one.kind === kind);
  const wants = [has('lantern') ? 'the dark' : '', has('rope') ? 'that sack' : '', has('bell') ? 'the others to hear it' : ''].filter(Boolean);
  const task = taskOf(range as Range).slice(0, -1);
  if (!wants.length) return `${task}.`;
  return `${task}: we want ${wants.length > 1 ? `${wants.slice(0, -1).join(', ')}, and ${wants.at(-1)}` : wants[0]}.`;
}

/** In somebody else's scene (brought.ts). */
export const BROUGHT = 'Old fox has brought the crossbow.';

const SAID_FOR = 1.6;
const HIT = { lantern: 'Out it goes.', bell: 'There goes the bell.', rope: 'Down comes the sack.' } as const;
/** Off by less than this, in radians, is not worth a word. */
const NEAR = 0.012;

/** Which way a miss went, and what to do about it. */
function ofMiss({ right, up }: { right: number; up: number }, isFirst: boolean): string {
  if (Math.abs(right) > Math.abs(up)) return right > 0 ? 'Too far right.' : 'Too far left.';
  if (up < 0) return isFirst || up < -4 * NEAR ? 'Low. A bolt falls as it flies: aim higher.' : 'A little low.';
  return up > 4 * NEAR ? 'High.' : 'A little high.';
}

/** What there is only so much of: the bolts, and in the last third of its time, the seconds, for it ends when they are gone, whatever is still to hit. */
export function leftOf({ bolts, time, par, result }: Pick<ShotRun, 'bolts' | 'time' | 'par' | 'result'>): string {
  const own = bolts === 1 ? 'one bolt' : bolts ? `${bolts} bolts` : 'no bolts';
  return time > par * 2 && result === undefined ? `${own} · ${Math.max(0, Math.ceil(par * 3 - time))} s left` : own;
}

export function saysNow(run: ShotRun): string | undefined {
  const { happenings, time, range, bolts, lastMiss, hitAt } = run;
  /** Whether this was the last thing to come of a bolt or a breath, a moment ago. */
  const outcome = happenings.filter(({ kind }) => kind !== 'wound' && kind !== 'loosed').at(-1);
  const latest = (kind: string) => outcome?.kind === kind && time - outcome.at < SAID_FOR;
  if (latest('empty')) return run.bolts > 0 ? 'Out of time.' : 'No bolts left.';
  if (latest('missed') && lastMiss) return ofMiss(lastMiss, run.misses === 1);
  const struck = range.marks[hitAt.indexOf(Math.max(...hitAt.map((at) => at ?? -1)))];
  if (struck && (latest('centre') || latest('hit'))) return `${latest('centre') ? 'Dead centre. ' : ''}${HIT[struck.kind]}`;
  if (latest('gasps') && run.winding === 0) return 'Out of breath. Wait, and hold again.';
  const has = (kind: string) => happenings.some((one) => one.kind === kind);
  if (SHOT[range.round].shows) {
    // Until the first hit, and all through the first round, what the ring says is said in words too.
    if ((range.round === 1 || hitAt.every((one) => one === undefined)) && run.winding === 0) {
      if (run.isOn) return run.steady > 0.9 ? 'Gold: let go!' : 'Gold. Hold, to steady the bow.';
      if (run.isShort) return 'A bolt falls as it flies. Aim a little higher.';
      if (run.steady > 0.9) return 'Bring the ring to a mark. Gold, and it will hit.';
    }
  } else if (!has('loosed')) return run.steady > 0.9 ? 'On a mark? Let go to shoot.' : 'No gold ring now. Trust your eye.';
  if (range.round <= 2 && !has('loosed')) return 'Point at a mark. Hold, and the eye comes to the sight; let go to shoot.';
  if (bolts === 1 && run.winding === 0 && run.hitAt.includes(undefined)) return 'The last bolt.';
  return undefined;
}

/** What came of each kind of mark: hit, and not. */
const CAME_OF = {
  lantern: { hit: 'out goes the light', missed: 'that light still burns' },
  rope: { hit: 'down comes the sack', missed: 'the sack still hangs' },
  bell: { hit: 'the bell rings out', missed: 'the bell never rang' },
} as const;

/**
 * Said as it is over: what came of it, mark by mark, and not how well it was shot, which the tally says: *"Out goes the
 * light, and the bell rings out."*, or on a slip *"Out goes the light, but the bell never rang. It will have to do."*
 */
export function resultWords(_result: MinigameResult, marks: readonly Pick<Range['marks'][number], 'kind'>[], hitAt: ShotRun['hitAt']): string {
  const kinds = (isHit: boolean) => [...new Set(marks.flatMap(({ kind }, i) => ((hitAt[i] !== undefined) === isHit ? [kind] : [])))];
  const [hit, missed] = [kinds(true), kinds(false)];
  if (!hit.length) return 'Not one. We’ll think of something.';
  const said = (all: readonly string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')}, and ${all.at(-1)}` : all[0]);
  const done = said(hit.map((kind) => CAME_OF[kind].hit));
  const capital = `${done[0].toUpperCase()}${done.slice(1)}`;
  // A lantern still lit where another went out is a slip too, and said.
  return missed.length ? `${capital}, but ${said(missed.map((kind) => CAME_OF[kind].missed))}. It will have to do.` : `${capital}.`;
}
