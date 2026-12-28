// What is said during Dog's topple: the task, what matters just now, and how it went.
import type { MinigameResult } from '../frame';
import type { ToppleRun } from './run';

const SAID_FOR = 2.2;
const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const numbered = (count: number) => NUMBERS[count] ?? String(count);
const capital = (words: string) => `${words[0].toUpperCase()}${words.slice(1)}`;
const CALLED = { armour: 'the armour', bookcase: 'the bookcase', column: 'the column' } as const;

export const taskFor = (weight: number): string => `Topple ${numbered(weight)} in one run, into the barricade.`;
export const taskOf = (run: ToppleRun): string => (run.burstAt === undefined ? taskFor(run.laid.hall.door.weight) : 'Through.');

export function saysNow(run: ToppleRun): string | undefined {
  const { happenings, time, help, pieces, rocked, beside, laid: { hall: { door } } } = run;
  const latest = [...happenings].reverse().find(({ kind }) => kind !== 'walk' && kind !== 'winds' && kind !== 'wound up' && kind !== 'help');
  const just = (kind: string) => latest?.kind === kind && time - latest.at < SAID_FOR;
  if (run.burstAt !== undefined) return `${capital(numbered(run.count))} down in one run!`;
  if (run.falling && !run.falling.isOver) return run.count > 0 ? `${capital(numbered(run.count))}…` : undefined;
  if (just('held')) return `Only ${numbered(run.count)}: it takes ${numbered(door.weight)}.`;
  if (just('short')) return 'Nothing in reach of that one. Undo stands them up again.';
  if (just('face')) return 'Struck in the face, it only rocks: it has to fall away.';
  if (just('rocks') && rocked) return `Not hard enough for ${CALLED[pieces[rocked.piece].kind]}. Hold a little longer.`;
  if (run.isRamming && run.isFaced) return 'It faces her: it would only rock. Ram it from behind, or a side.';
  if (just('barricade')) return 'Too much for the dog alone. Bring something down on it.';
  if (just('again')) return 'From the start.';
  if (just('undo')) return 'Up they stand again.';
  if (just('nothing to turn')) return 'Nothing beside her to turn.';
  if (help) return help.way === undefined ? 'They all stand right. Ram the one with the frame.' : 'Turn the one with the frame, to fall the way the paw prints go.';
  const has = (kind: string) => happenings.some((one) => one.kind === kind);
  if (beside !== undefined && !has('turn') && run.rams === 0) return 'Tap to turn it. Hold to wind up, and let go to ram it.';
  if (run.rams === 0 && !has('turn')) return 'Each falls the way its arrow points, as far as its marks.';
  if (beside !== undefined && run.rams === 0 && time < 20) return 'Tap turns it; hold and let go rams it.';
  return undefined;
}

export function resultWords({ grade, isHelped }: MinigameResult & { isHelped?: boolean }, run: ToppleRun): string {
  // What came of it first: the barricade is down; and no numbers, for each is recorded (#161).
  if (isHelped) return 'The barricade is down, with a little help.';
  if (run.rams === 1) return 'The barricade is down, with one ram.';
  if (grade === 'well') return 'The barricade is down, and quick about it.';
  return grade === 'slowly' ? 'The barricade is down, in the end.' : 'The barricade is down. Somebody will have to put all that back.';
}
