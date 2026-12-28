// What is heard of the guards (docs/SOUNDS.md): their boots on whatever they walk on, what they mutter to themselves on
// their rounds, and what they make of the player, in grunts and never in words. Plain data, with no browser.
import { WALK_SPEED } from '../player/measures';
import { createRng } from '../rng';
import type { Underfoot } from '../castle/underfoot';
import type { HeardAt } from '../sounds/ears';
import type { GuardState } from './brain';
import type { HouseName } from '../houses';
import type { GuardBody } from './guards';
import { turnBetween } from './senses';
import { NEARLY } from './tuning';
import { doingOf, dueOf, NOTHING, type Doing } from './storybook/heard';

/** Further off than this, 40 m, a guard is not listened to at all. */
const FAR = 20;
/** How far off boots and voices are still as loud as near by, and where they are heard no more. */
const BOOTS = { loud: 1.5, pitch: 0.7, runs: 1.6, near: 1, far: 11 } as const;
const VOICE = { near: 2.2, far: FAR, height: 0.8 } as const;
/** Seconds between what one mutters on his round, and between shouts in a chase. */
const MUTTERS = [9, 26] as const;
const SHOUTS = [2.6, 4.6] as const;
/** Turned so far on the spot, in radians, he has moved a foot. */
const SHIFTS = 0.8;
/** Asleep, he snores with every breath. */
const BREATHS = [3.1, 3.7] as const;

/** What one says as he comes to a state of mind, by the one before. */
function says(was: GuardState, now: GuardState): HeardAt['name'] | undefined {
  switch (now) {
    case 'suspicious': return 'who is there';
    case 'chasing': return 'guard shouts';
    // Lost them, or up again after a bolt; but not when he only goes to look, for he has asked already.
    case 'searching': return was === 'suspicious' ? undefined : 'guard grumbles';
    case 'returning': return 'guard grumbles';
    case 'stunned': return 'guard groans';
    case 'patrolling': return undefined;
  }
}

/** Called each picture, with the seconds since the last, it gives what is new. Those of a `house` are heard doing what they do, too. */
export function createGuardEars(underfoot: (x: number, y: number, z: number) => Underfoot, seed = 1, house?: HouseName): (seconds: number, bodies: readonly GuardBody[], player: { x: number; y: number; z: number }) => HeardAt[] {
  const rng = createRng(seed);
  const between = ([low, high]: readonly [number, number]) => low + rng() * (high - low);
  interface Known { state: GuardState; steps: number; next: number; sure: number; isAlmost: boolean; yaw: number; turned: number; doing: Doing; readonly pitch: number }
  let known: Known[] = [];

  return (seconds, bodies, player) => {
    // Others than before: they are met afresh.
    if (known.length !== bodies.length) known = bodies.map(({ state, stride }) => ({ state, steps: Math.floor(stride + 0.5), next: between(MUTTERS) * rng(), sure: 0, isAlmost: false, yaw: NaN, turned: 0, doing: NOTHING, pitch: 0.9 + 0.22 * rng() }));
    return bodies.flatMap((body, i) => {
      const own = known[i];
      const [was, steps] = [own.state, Math.floor(body.stride + 0.5)];
      // Turning about where he stands, he shifts his feet.
      if (!Number.isNaN(own.yaw) && body.speed < 0.01 && body.state !== 'stunned' && !body.act) own.turned += Math.abs(turnBetween(own.yaw, body.yaw));
      own.yaw = body.yaw;
      const isShifting = own.turned > SHIFTS;
      if (isShifting) own.turned = 0;
      const isStep = steps > own.steps || isShifting;
      const before = own.doing;
      own.doing = doingOf(before, body, house, seconds);
      [own.state, own.steps] = [body.state, steps];
      if (was !== body.state) own.next = between(body.state === 'chasing' ? SHOUTS : MUTTERS);
      else own.next -= seconds;
      const isAsleep = body.act?.clip === 'asleep';
      // All but noticed: a “hm?” as it passes.
      if (body.state !== 'patrolling' || body.act) own.isAlmost = false;
      else if (body.awareness >= NEARLY && body.awareness > own.sure) own.isAlmost = true;
      const isHm = own.isAlmost && body.awareness < own.sure;
      if (isHm) own.isAlmost = false;
      own.sure = body.awareness;
      if (isAsleep) own.next = Math.min(own.next, BREATHS[1]);
      const wants = own.next <= 0;
      if (wants) own.next = between(isAsleep ? BREATHS : body.state === 'chasing' ? SHOUTS : MUTTERS);
      const due = house ? dueOf(house, before, own.doing) : [];
      const away = Math.hypot(body.x - player.x, body.y - player.y, body.z - player.z);
      if (away > FAR && !due.some(({ far }) => away < far)) return [];

      const heard: HeardAt[] = [];
      const { surface, room = null } = underfoot(body.x, body.y, body.z);
      if (isStep) {
        const isRunning = body.speed > WALK_SPEED * 1.3;
        heard.push({ name: `step on ${surface}`, loud: BOOTS.loud * (isRunning ? BOOTS.runs : 1) * (0.9 + 0.2 * rng()), pitch: BOOTS.pitch * (0.96 + 0.08 * rng()), at: { x: body.x, y: body.y, z: body.z }, near: BOOTS.near, far: BOOTS.far, room });
      }
      // Bonked, he says nothing at all.
      const isBonked = body.state === 'stunned' && body.act?.clip === 'fall';
      // A house's guard has a snore of his own (`dueOf`).
      const word = was !== body.state ? (isBonked ? 'bonk' : says(was, body.state)) : isHm ? 'guard mutters' : !wants ? undefined : isAsleep ? (house ? undefined : 'guard snores') : body.state === 'chasing' ? 'guard shouts' : body.state === 'patrolling' && !own.doing.isBusy ? 'guard mutters' : undefined;
      // Each has a voice of his own.
      if (word) heard.push({ name: word, loud: 0.9 + 0.2 * rng(), pitch: own.pitch * (isHm ? 1.2 : 1) * (0.97 + 0.06 * rng()), at: { x: body.x, y: body.y + VOICE.height, z: body.z }, near: VOICE.near, far: VOICE.far, room });
      // A snore is the same man's voice, and his feet and his biscuit are not a voice at all.
      for (const { name, loud, near, far, height, isVoice, isThroughWalls } of due) {
        heard.push({ name, loud: loud * (0.9 + 0.2 * rng()), pitch: (isVoice ? own.pitch : 1) * (0.97 + 0.06 * rng()), at: { x: body.x, y: body.y + height, z: body.z }, near, far, ...(!isThroughWalls && { room }) });
      }
      return heard;
    });
  };
}
