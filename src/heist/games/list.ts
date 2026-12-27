// Every minigame that a heist can place on somebody's way. A new one is a file of its own here and one line.
import { bank } from './bank';
import type { HeistGame } from './game';
import { paw } from './paw';
import { shot } from './shot';
import { sweep } from './sweep';

export const HEIST_GAMES: readonly HeistGame[] = [
  shot,
  bank,
  paw,
  sweep,
];

export const heistGameNamed = (name: string | null | undefined, games: readonly HeistGame[] = HEIST_GAMES): HeistGame | undefined => games.find((one) => one.name === name);
