// The poses the crew's page shows, each as what the player and the paws would be doing for it, at any moment.
import { metres } from '../scale';
import { placePlayer, type Player } from '../player/movement';
import type { Doing } from './acts';

/** What is drawn with a pose, for the paws to be on: a wall ahead, a ceiling, a rope, or a thing carried. */
export type Set = 'wall' | 'ceiling' | 'rope' | 'thing' | undefined;
export interface Showing {
  readonly name: string;
  readonly set?: Set;
  /** At `t` seconds. The animal is drawn `up` over the floor, in grid units, or on it. */
  at(t: number): { player: Player; doing?: Doing; up?: number };
}

const GRAVITY = metres(9.81);
const player = (more: Partial<Player> = {}): Player => ({ ...placePlayer(0, 0, 0, 0), standing: true, ...more });
const going = (pace: number, more: Partial<Player> = {}) => (t: number) => ({ player: player({ z: -pace * t, vz: -pace, ...more }) });
/** Up from the ground at `speed`, down again, and a rest, over and over. */
const leaps = (speed: number, every: number) => (t: number) => {
  const into = t % every;
  const y = speed * into - (GRAVITY * into * into) / 2;
  return y > 0 ? { player: player({ y, vy: speed - GRAVITY * into, standing: false }), up: y } : { player: player() };
};
/** How far off the floor the climbing and hanging ones are shown. */
const OFF = metres(0.5);

export const SHOWINGS: readonly Showing[] = [
  { name: 'Standing', at: () => ({ player: player() }) },
  { name: 'Walking', at: going(metres(1.4)) },
  { name: 'Jogging', at: going(metres(3.5)) },
  { name: 'Crouching', at: () => ({ player: player({ crouching: true }) }) },
  { name: 'Creeping', at: going(metres(0.9), { crouching: true }) },
  { name: 'Jumping', at: leaps(metres(3.13), 1.6) },
  { name: 'Falling', at: (t) => ({ player: player({ y: -t, vy: metres(-6), standing: false }), up: OFF }) },
  { name: 'Climbing', set: 'wall', at: (t) => ({ player: player({ y: metres(0.7) * t, standing: false }), doing: { hold: { on: 'wall', out: [0, 1] } }, up: OFF }) },
  { name: 'Hanging', set: 'ceiling', at: (t) => ({ player: player({ z: metres(-0.6) * t, standing: false }), doing: { hold: { on: 'ceiling' } }, up: OFF }) },
  { name: 'On the rope', set: 'rope', at: (t) => ({ player: player({ y: metres(1.2) * t, standing: false }), doing: { hold: { on: 'rope', up: [0, 1, 0], isPulled: false } }, up: OFF }) },
  { name: 'Carrying', set: 'thing', at: (t) => ({ player: player({ z: metres(-1.4) * t, vz: metres(-1.4) }), doing: { isCarrying: true } }) },
];
