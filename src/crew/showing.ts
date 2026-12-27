// The poses the crew's page shows, each as what the player and the paws would be doing for it, at any moment.
import { metres } from '../scale';
import { placePlayer, type Player } from '../player/movement';
import type { Doing } from './acts';

/** What is drawn with a pose, for the paws to be on: a wall ahead, a ceiling, a rope, a thing carried, a table with one on it, a sill ahead or under it, a cell's bars, a lock too high, a crate, a thing in its feet, a thing to swing, a guard who has it by the scruff, or another of them. */
export type Set = 'wall' | 'ceiling' | 'rope' | 'thing' | 'table' | 'sill ahead' | 'sill under' | 'bars' | 'lock' | 'crate' | 'underneath' | 'swung' | 'guard' | 'friend' | undefined;
export interface Showing {
  readonly name: string;
  readonly set?: Set;
  /** At `t` seconds. The animal is drawn `up` over the floor, in grid units, or on it, and has a thing between its paws if it `holds` one. */
  at(t: number): { player: Player; doing?: Doing; up?: number; holds?: boolean };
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

/** At a run for a second and a half, then stood still, over and over, taking up its pace and leaving it as the player does. */
function startsAndStops(t: number) {
  const into = t % 3.2;
  const [top, hurry] = [metres(3.5), metres(14)];
  const pace = Math.max(0, Math.min(top, into * hurry, (1.5 - into) * hurry + top));
  // How far it has gone, near enough for the feet: whole rounds, and the part of this one.
  const gone = (from: number) => Math.min(from, 1.5 + top / hurry) * top - (top * top) / hurry / 2;
  return { player: player({ z: -(Math.floor(t / 3.2) * gone(9) + Math.max(0, gone(into))), vz: -pace }) };
}
/** Up a wall, and over the top of it, which is 1.2 m higher and 0.7 m further on. */
const EDGE = 1.2;
function overALedge(t: number): ReturnType<Showing['at']> {
  if (t < EDGE) return { player: player({ y: metres(0.7) * t, standing: false }), doing: { hold: { on: 'wall', out: [0, 1] } } };
  return { player: player({ y: metres(0.7 * EDGE + 1.2), z: metres(-0.7) }) };
}

/** Metres up of the table that the page shows a thing taken from. */
export const SHOWN_TABLE = 0.75;
/** Something off a table, looked at, and put away, over and over. The times are the clips' own (`art/storybook/acting.py`). */
function takesAndHides(t: number): ReturnType<Showing['at']> {
  const into = t % 4;
  const doing: Doing = into < 2 ? { play: 'take', tableAt: SHOWN_TABLE, ...(into > 1.5 && { feels: 'delighted' }) } : into < 2.9 ? { play: 'put away', feels: 'sly' } : {};
  return { player: player(), doing, holds: into > 0.55 && into < 2.42 };
}
/** A clip played for so long, and a rest of a second before it is played again. */
const plays = (play: string, seconds: number, up = 0) => (t: number): ReturnType<Showing['at']> => ({ player: player(), ...(up && { up }), doing: t % (seconds + 1) < seconds ? { play } : {} });

/** One that goes over the ground as it plays, at so many metres a second, ahead or, less than none, back. */
const plods = (play: string, pace: number) => (t: number): ReturnType<Showing['at']> => ({ player: player({ z: metres(-pace) * t, vz: metres(-pace) }), doing: { play } });
/** Looks up for something, and catches it or does not; the time it lands is the clips' own (`art/storybook/friends.py`). */
const waitsFor = (ends: 'caught it' | 'missed it') => (t: number): ReturnType<Showing['at']> => {
  const into = t % 5;
  if (into < 2.4) return { player: player(), doing: { play: 'look up for it', feels: 'alert' } };
  return { player: player(), doing: into < 4.4 ? { play: ends, feels: ends === 'caught it' ? 'delighted' : 'afraid' } : {}, holds: ends === 'caught it' && into > 2.55 && into < 4.4 };
};
/** With something in its feet, and then without it. */
function dropsIt(t: number): ReturnType<Showing['at']> {
  const into = t % 5;
  const banks = Math.sin(t * 1.2);
  const play = into < 1.6 ? 'fly laden' : into < 3.2 ? 'glide laden' : into < 3.9 ? 'let go' : 'glide';
  return { player: player({ z: metres(-5) * t, standing: false }), doing: { play, banks }, up: OFF, holds: into < 3.42 };
}

/** How often the page's guard is bonked, and when in that it lands. */
export const [BONKS_EVERY, BONK_LANDS] = [3, 0.34];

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
  { name: 'Climbing along', set: 'wall', at: (t) => ({ player: player({ x: metres(-0.7) * t, standing: false }), doing: { hold: { on: 'wall', out: [0, 1] } }, up: OFF }) },
  { name: 'Carrying', set: 'thing', at: (t) => ({ player: player({ z: metres(-1.4) * t, vz: metres(-1.4) }), doing: { isCarrying: true } }) },
  { name: 'Aiming', at: (t) => ({ player: player(), doing: { aim: { yaw: 0, pitch: 0.35 * Math.sin(t) }, shot: t % 2 < 1 / 60 } }) },
  { name: 'Throwing', set: 'thing', at: (t) => ({ player: player(), doing: { isCarrying: t % 2 < 1.2, threw: t % 2 >= 1.2 && t % 2 < 1.2 + 1 / 60 } }) },
  { name: 'Setting off and stopping', at: startsAndStops },
  { name: 'Looking about', at: (t) => ({ player: player({ yaw: Math.sin(t * 0.8) * 0.9 }) }) },
  { name: 'Over a ledge', at: (t) => overALedge(t % 2.4) },
  { name: 'Sitting', at: () => ({ player: player(), doing: { play: 'sit' } }) },
  { name: 'Taking from a table', set: 'table', at: takesAndHides },
  { name: 'Waving the next on', at: plays('wave on', 1.5) },
  // What only one of them does; the others stand.
  { name: 'Out over a sill (fox)', set: 'sill ahead', at: plays('out over the sill', 2.6, metres(0.9)) },
  { name: 'On to a sill (fox)', set: 'sill under', at: plays('on to the sill', 1.4, metres(1.4)) },
  { name: 'Flying (bat)', at: (t) => ({ player: player({ z: metres(-5) * t, standing: false }), doing: { play: 'fly' }, up: OFF }) },
  { name: 'Gliding (bat)', at: (t) => ({ player: player({ z: metres(-5) * t, vy: metres(-1), standing: false }), doing: { play: 'glide', banks: Math.sin(t * 1.2), flies: { left: 0.5 * Math.sin(t * 1.2), up: 0.25 * Math.sin(t * 0.7) } }, up: OFF }) },
  { name: 'Out of a hole (dachshund)', at: plays('out of the hole', 2.9) },
  { name: 'Behind bars', set: 'bars', at: (t) => ({ player: player(), doing: t % 7 < 4 ? { play: 'behind bars' } : t % 7 < 5.8 ? { play: 'waves through', feels: 'delighted' } : { play: 'behind bars' } }) },
  { name: 'A hug', set: 'friend', at: (t) => ({ player: player(), doing: t % 3.4 < 2.2 ? { play: 'hug', beside: 0, feels: 'delighted' } : {} }) },
  { name: 'Held by the scruff', set: 'guard', at: () => ({ player: player(), doing: { play: 'held by the scruff', feels: 'afraid' } }) },
  { name: 'A bonk', set: 'swung', at: (t) => ({ player: player(), doing: t % BONKS_EVERY < 1.8 ? { play: 'bonk', feels: t % BONKS_EVERY < BONK_LANDS ? 'straining' : 'delighted' } : {}, holds: true }) },
  { name: 'Catching it', set: 'thing', at: waitsFor('caught it') },
  { name: 'Missing it', at: waitsFor('missed it') },
  { name: 'Dropping it (bat)', set: 'underneath', at: dropsIt },
  { name: 'A bow (bat)', at: plays('bow', 1.8) },
  { name: 'At a lock (mouse)', set: 'lock', at: (t) => ({ player: player(), doing: t % 6 < 3 ? { play: 'at a lock', feels: 'alert' } : t % 6 < 5 ? { play: 'it gives', feels: 'delighted' } : {} }) },
  { name: 'Pushing (dachshund)', set: 'crate', at: plods('push', 3.1) },
  { name: 'Pulling (dachshund)', set: 'crate', at: plods('pull', -2.8) },
  { name: 'It won\u2019t budge (dachshund)', set: 'crate', at: () => ({ player: player(), doing: { play: 'lean on it', feels: 'straining' } }) },
  { name: 'Proud of it (dachshund)', at: plays('proud', 2.5) },
  ...(['alert', 'sly', 'afraid', 'delighted', 'straining'] as const).map((feels) => ({ name: `Feeling ${feels}`, at: () => ({ player: player(), doing: { feels } }) })),
];
