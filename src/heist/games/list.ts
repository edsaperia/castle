// Every minigame that a heist can place on somebody's way. A new one is a file of its own here and one line.
import { balance } from './balance';
import { bank } from './bank';
import { barge } from './barge';
import { cogs } from './cogs';
import { pipes } from './pipes';
import type { HeistGame } from './game';
import { box } from './box';
import { paw } from './paw';
import { brew } from './brew';
import { shot } from './shot';
import { echo } from './echo';
import { swing } from './swing';
import { swoop } from './swoop';
import { topple } from './topple';
import { trap } from './trap';
import { ram } from './ram';
import { tug } from './tug';
import { hoist } from './hoist';
import { sluice } from './sluice';
import { sweep } from './sweep';
import { stopped } from './stopped';
import { wheel } from './wheel';
import { longShot } from './longShot';
import { walls } from './walls';

export const HEIST_GAMES: readonly HeistGame[] = [
  // First: where the castle has it on Dog's way, it is what that beat is for.
  stopped,
  wheel,
  // At Bearbridge, Mouse's and then Fox's: their last beats are what they are for.
  longShot,
  shot,
  trap,
  swoop,
  swing,
  echo,
  barge,
  bank,
  topple,
  tug,
  ram,
  hoist,
  sluice,
  box,
  paw,
  cogs,
  pipes,
  brew,
  sweep,
  balance,
  walls,
];

export const heistGameNamed = (name: string | null | undefined, games: readonly HeistGame[] = HEIST_GAMES): HeistGame | undefined => games.find((one) => one.name === name);
