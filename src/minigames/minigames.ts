// Every minigame. A new one is a file or a folder of its own and one line here.
import { bank } from './bank/onPage';
import { climb } from './climb/onPage';
import { drop } from './drop/onPage';
import { evade } from './evade/onPage';
import { fit } from './fit/onPage';
import { glide } from './glide/onPage';
import { paw } from './paw/onPage';
import { push } from './push/onPage';
import { shot } from './shot/onPage';
import { sweep } from './sweep/onPage';
import type { Minigame } from './minigame';

export const MINIGAMES: readonly Minigame[] = [
  climb,
  shot,
  glide,
  fit,
  push,
  evade,
  drop,
  bank,
  paw,
  sweep,
];

export const minigameNamed = (name: string | null): Minigame | undefined => MINIGAMES.find((one) => one.name === name);
