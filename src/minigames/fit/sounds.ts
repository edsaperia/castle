// What is heard of Mouse at the lock (docs/SOUNDS.md), from what happens in it. Plain data, with no browser.
import type { Vec } from '../../play/vec';
import { createRng } from '../../rng';
import type { HeardAt } from '../../sounds/ears';
import type { FitKind, FitRun } from './fit';

/** Listens to one run. Called each picture, it gives what is new. `at` is where the lock is. */
export function createFitEars(run: FitRun, at: Vec): () => HeardAt[] {
  const rng = createRng(run.puzzle.seed * 19 + 11);
  let told = 0;
  return () => {
    const heard: HeardAt[] = [];
    const add = (name: HeardAt['name'], loud: number, pitch: number, after?: number) => heard.push({ name, at, loud: loud * (0.92 + 0.16 * rng()), pitch: pitch * (0.97 + 0.06 * rng()), ...(after !== undefined && { after }) });
    /** A small piece rings higher than a large one. */
    const size = (piece = 0) => 1.25 - 0.07 * run.puzzle.pieces[piece].area;
    for (const { number, kind, piece } of run.happenings) {
      if (number <= told) continue;
      told = number;
      const SOUNDS: Readonly<Record<FitKind, () => void>> = {
        taken: () => add('claws', 0.7, 1.3 * size(piece)),
        turned: () => add('bow is ready', 0.45, 1.6 * size(piece)),
        'over its place': () => add('claws', 0.5, 1.7),
        home() {
          add('bow is ready', 1, 1.05 * size(piece));
          add('hook bites', 0.35, 1.7 * size(piece));
        },
        'put down': () => add('put down', 0.6, 1.5 * size(piece)),
        slips: () => add('bolt on stone', 0.3, 1.5 * size(piece)),
        nearly: () => add('bolt on stone', 0.3, 1.5 * size(piece)),
        'turned wrong': () => add('bolt on stone', 0.3, 1.5 * size(piece)),
        helped() {
          add('bow is ready', 1, 0.9 * size(piece));
          add('hook bites', 0.35, 1.5 * size(piece), 0.05);
        },
        // The works turn over, quicker and quicker, and then the bolt goes back.
        full: () => { for (let i = 0; i < 4; i++) add('bow is ready', 0.6, 1.3 + i * 0.12, 0.1 + 0.09 * i * (1 - i * 0.06)); },
        bolt: () => add('bow winds', 0.7, 1.5),
        clunk() {
          add('hook bites', 1.6, 0.5);
          add('sack lands', 1.1, 0.8);
        },
        door: () => { for (const after of [0, 0.42, 0.9]) add('board creaks', 0.9, 0.7 + after * 0.2, after); },
      };
      SOUNDS[kind]();
    }
    return heard;
  };
}
