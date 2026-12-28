// What Fox says when it goes wrong (Ed, 2026-12-27: "if a bit of a plan is flubbed, then luckily fox made a backup plan. If
// the plan falls apart entirely, the narrator says - and that's why we didn't try *that*"). The heist is being told at the
// tavern's table, before any of it has happened: so a slip has its other line ready, and a plan that is blown is one that
// was thought of, and not tried.

/** As the time runs out, for as long as the chase lasts: which way is nobody's to say, for none lets them out. */
export const RUN = 'Blown! Run!';
/** Over the picture that has stopped, with a paw on somebody's collar. */
export const WHY_NOT = '…and that’s why we didn’t try that.';
/** And then at the table, with a new sheet. */
export const INSTEAD = 'So. Instead…';
/** Beside them, for whoever wonders what became of what they had. */
export const NOTHING_LOST = 'Nothing is lost. Nobody has gone anywhere yet.';
/** The button that has another castle for it. */
export const INSTEAD_OF_THAT = { label: 'What did we do instead?', note: 'Play another castle' } as const;
/** Over the plan that they went with, and got to the end of. */
export const JUST_SO = 'And that is exactly how it went.';

/** Of the first slip in a heist, and of the second: by the castle's seed, so that a castle tells it the same way twice. */
const BACKUPS: readonly (readonly string[])[] = [
  ['Luckily, Fox has a backup plan.', 'Luckily, there was another line under that one.', 'Which is why Fox always draws two plans.'],
  ['Luckily, there is a backup to the backup.', 'No matter. Fox had thought of that.', 'And that is what the pencil is for.'],
];
/** The third is said with a sigh; after that there is nothing left to say, and it is only drawn. */
const SIGHS: readonly string[] = ['Yes, well. Luckily, Fox has a backup plan.', 'Luckily… oh, never mind. Like this.'];

/** What is said of the `nth` slip of a heist, from 1; nothing after the third. */
export function backupWords(seed: number, nth: number): string | undefined {
  const all = nth === 3 ? SIGHS : BACKUPS[nth - 1];
  return all?.[seed % all.length];
}

/** Every line there is here but `JUST_SO`, which is one of the way home, for whoever records them. */
export const everyLineWrong = (): string[] => [RUN, WHY_NOT, INSTEAD, ...BACKUPS.flat(), ...SIGHS];
