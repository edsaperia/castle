// What Mouse says of a mousehole that she tries (`takeTried`, src/castle/holeEyes.ts): most lead nowhere for the heist, and one
// player stood 35 seconds at such a one with no answer (#429). Plain data and pure functions.
import type { HoleSpot } from '../castle/holeEyes';
import type { Maze } from '../minigames/walls/maze';
import type { Plan } from './plan';

export const HOLE_SAYS = { none: '“Only a mousehole. Not our way,” says the mouse.', later: '“Not yet,” says the mouse.' } as const;
/** Where she stands before a hole, and the hole, are no further apart than this. */
const BESIDE = 0.8;

/** Whether a hole is the one that a beat goes in by. */
function goesIn({ game }: Plan['beats'][number], { x, y, z }: HoleSpot): boolean {
  const begins = game?.name === 'walls' ? (game.laid as Maze | undefined)?.begins : undefined;
  return begins !== undefined && Math.hypot(begins.x - x, begins.z - z) < BESIDE && Math.abs(begins.y - y) < 0.5;
}

/** What a hole is to a heist that has come to a beat: the way of that beat, of one still to come, or none. */
export const holeFor = ({ beats }: Pick<Plan, 'beats'>, now: number, spot: HoleSpot): 'now' | keyof typeof HOLE_SAYS =>
  beats[now] && goesIn(beats[now], spot) ? 'now' : beats.slice(now + 1).some((beat) => goesIn(beat, spot)) ? 'later' : 'none';
