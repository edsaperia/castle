// Every minigame. A new one is a file or a folder of its own and one line here.
import { climb } from './climb/onPage';
import { fit } from './fit/onPage';
import { glide } from './glide/onPage';
import { shot } from './shot/onPage';
import type { Minigame } from './minigame';

export const MINIGAMES: readonly Minigame[] = [
  climb,
  shot,
  glide,
  fit,
];

export const minigameNamed = (name: string | null): Minigame | undefined => MINIGAMES.find((one) => one.name === name);
