// Every minigame. A new one is a file or a folder of its own and one line here.
import { balance } from './balance/onPage';
import { bank } from './bank/onPage';
import { barge } from './barge/onPage';
import { bonk } from './bonk/onPage';
import { box } from './box/onPage';
import { cogs } from './cogs/onPage';
import { pipes } from './pipes/onPage';
import { climb } from './climb/onPage';
import { drop } from './drop/onPage';
import { evade } from './evade/onPage';
import { fit } from './fit/onPage';
import { glide } from './glide/onPage';
import { longshot } from './longshot/onPage';
import { paw } from './paw/onPage';
import { push } from './push/onPage';
import { swoop } from './swoop/onPage';
import { echo } from './echo/onPage';
import { swing } from './swing/onPage';
import { brew } from './brew/onPage';
import { roofs } from './roofs/onPage';
import { over } from './roofs/overPage';
import { shot } from './shot/onPage';
import { snatch } from './snatch/onPage';
import { topple } from './topple/onPage';
import { trap } from './trap/onPage';
import { tray } from './tray/onPage';
import { ram } from './ram/onPage';
import { tug } from './tug/onPage';
import { hoist } from './hoist/onPage';
import { sluice } from './sluice/onPage';
import { haul } from './haul/onPage';
import { sweep } from './sweep/onPage';
import { stopped } from './stopped/onPage';
import { wheel } from './wheel/onPage';
import { walls } from './walls/onPage';
import type { Minigame } from './minigame';

export const MINIGAMES: readonly Minigame[] = [
  climb,
  shot,
  glide,
  fit,
  push,
  barge,
  topple,
  tug,
  ram,
  sluice,
  hoist,
  haul,
  tray,
  evade,
  bonk,
  drop,
  snatch,
  trap,
  swoop,
  roofs,
  over,
  swing,
  echo,
  bank,
  paw,
  box,
  cogs,
  pipes,
  brew,
  sweep,
  wheel,
  stopped,
  balance,
  walls,
  longshot,
];

export const minigameNamed = (name: string | null): Minigame | undefined => MINIGAMES.find((one) => one.name === name);
