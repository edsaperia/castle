// What is said while Dog walks in the great wheel.
import { NEARLY, type Landing, type WheelWalk } from './wheel';

export const TASK = 'The bridge is up. Walk it down, for our way out. Softly, or they hear it land.';
/** And with somebody come to look at what fell. */
export const STILL_TASK = 'Keep still, till he has gone.';
export const INTRO = 'And the dog gets the gate. It’s a big gate.';
export const FOR_US = 'The dog lets the bridge down, for our way out.';

/** From this pace on she is told to ease off. */
const FAST = 1.45;

export function saysNow({ phase, share, isTreading, pace, awayFor, landed, visit }: WheelWalk): string | undefined {
  if (phase === 'keeps still' && visit) {
    if (visit.phase === 'has her') return 'And there he has her.';
    if (visit.heard > 0 && visit.phase !== 'goes') return 'It creaked, and he heard. Not a paw, now.';
    return visit.phase === 'comes' ? 'Somebody’s coming to look. Not a paw.' : visit.phase === 'looks' ? 'Still. A wheel, with nobody in it.' : 'And off he goes. Still, till he’s gone.';
  }
  if (phase === 'there') return landed === 'softly' ? 'Like a feather. That’s our way out.' : landed === 'heavily' ? 'Down, with a thump. That’s our way out.' : 'They heard that in the next valley. Still, that’s our way out.';
  if (phase !== 'walks') return undefined;
  if (awayFor !== undefined) return 'It’s running away with her!';
  if (pace > FAST) return isTreading ? 'Let go! The bridge is pulling.' : 'She digs in…';
  if (share < 0.02 && !isTreading) return 'Hold to walk.';
  if (share > NEARLY) return 'Nearly down. Softly now.';
  if (share > 0.25 && share < 0.45) return 'It pulls now. A little at a time.';
  return isTreading || pace > 0 ? undefined : 'It stays where she leaves it. Walk on.';
}

export const VERDICTS: Readonly<Record<Landing, string>> = { softly: 'The bridge is down, and nobody heard a thing.', heavily: 'The bridge is down, with a thump.', 'with a bang': 'The bridge is down. All of it, at once.' };
