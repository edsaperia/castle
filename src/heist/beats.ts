// Every kind of beat. A new kind is a file in `beats/` and one line here.
import type { BeatKind } from './beats/kind';
import { mend } from './beats/mend';
import { lock } from './beats/lock';
import { haul } from './beats/haul';
import { breaks } from './beats/break';
import { out } from './beats/out';
import { pickUp } from './beats/pickUp';
import { key } from './beats/key';
import { pass } from './beats/pass';
import { spring } from './beats/spring';
import { unbar } from './beats/unbar';
import { unlatch } from './beats/unlatch';
import { walk } from './beats/walk';

export const BEAT_KINDS: readonly BeatKind[] = [
  walk,
  pickUp,
  spring,
  out,
  unbar,
  breaks,
  unlatch,
  mend,
  lock,
  haul,
  key,
  pass,
];

export const kindOf = (name: string): BeatKind => {
  const found = BEAT_KINDS.find(({ kind }) => kind === name);
  if (!found) throw new Error(`no kind of beat called ${name}`);
  return found;
};
