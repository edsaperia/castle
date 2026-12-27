// What is heard of Dog's push (docs/SOUNDS.md), from what happens in it, with sounds there are already: steps, a crate
// scraping and thudding into place, a plate's clunk and a rising note for each held, and a cheer at the end. Plain data.
import { createRng } from '../../rng';
import { TREADS, type HeardAt } from '../../sounds/ears';
import { grilleUp, type PushKind, type PushRun } from './run';

/** Each plate held is a step higher, as the glide's rings are. */
const RISES = [1, 5 / 4, 3 / 2, 2] as const;

/** Listens to one run. Called each picture with who plays it, it gives what is new. */
export function createPushEars(run: PushRun, hasGrille = false): (animal: string) => HeardAt[] {
  const rng = createRng(run.puzzle.start.dog * 31 + run.puzzle.best);
  const vary = (by: number) => 1 + by * (2 * rng() - 1);
  let told = -1;
  /** How far the grille has been heard going: begun, and come to its top. */
  let grille = 0;
  return (animal) => {
    const { loud, pitch } = TREADS[animal] ?? TREADS.dachshund ?? { loud: 1, pitch: 1 };
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], size = 1, high = 1) => heard.push({ name, loud: size * vary(0.08), pitch: high * vary(0.02) });
    const held = () => run.puzzle.board.plates.filter((plate) => run.state.crates.includes(plate)).length;
    const SOUNDS: Readonly<Partial<Record<PushKind, () => void>>> = {
      walk: () => add('step on stone', 0.8 * loud, pitch),
      push() {
        add('paws scrabble', 0.9 * loud, 0.8 * pitch);
        add('sack lands', 0.7, 0.7);
      },
      pull() {
        add('paws scrabble', 0.9 * loud, 0.75 * pitch);
        add('sack lands', 0.6, 0.65);
      },
      blocked: () => add('put down', 0.5, 0.7),
      hold: () => add('taken', 0.6, 0.9),
      'let go': () => add('put down', 0.4, 1.1),
      plate() {
        add('stone lands', 0.8, 0.6);
        add('clean spring', 1, RISES[Math.min(held() - 1, RISES.length - 1)]);
      },
      again: () => add('breath out', 0.7),
      undo: () => add('put down', 0.5, 0.9),
      done: () => add('clean spring', 1.2, 2),
    };
    for (const { kind, number } of run.happenings) if (number > told) SOUNDS[kind]?.();
    // The grille: its chain creaks as it starts up, and its iron clinks as it stops.
    const up = hasGrille && run.took < run.time ? grilleUp(run) : 0;
    if (up > 0 && grille === 0) {
      add('rope creaks', 1, 0.55);
      grille = 1;
    }
    if (up >= 1 && grille === 1) {
      add('armour clinks', 0.9, 0.7);
      grille = 2;
    }
    told = run.happenings.at(-1)?.number ?? told;
    return heard;
  };
}
