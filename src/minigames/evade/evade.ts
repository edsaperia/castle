// The run of a scene past the guards (docs/MINIGAMES.md): the player walks as they always do, the guards walk their rounds,
// and see and hear by the guards' own rules (src/guards/). Seen for too long, they are caught by the scarf, which costs
// time, and are put back where they last hid. It ends at the way out, or by another way round. Plain data, no drawing.
import { CALM, think, type Mind } from '../../guards/brain';
import type { GuardBody } from '../../guards/guards';
import { crouchedTuning, hearingOf, sightOf, turnBetween, yawTowards, type Pace } from '../../guards/senses';
import type { Level } from '../../player/level';
import { STEEPEST_LOOK, WALK_SPEED } from '../../player/measures';
import { placePlayer, tick as walkOn, type Player } from '../../player/movement';
import { metres } from '../../scale';
import { judge, type Asked, type Happening, type MinigameResult } from '../frame';
import { EVADE, tuningOf } from './measures';
import type { Watch } from './place';
import { lookOf, poseAt, type Spot } from './round';
import { isClearIn } from './sight';
import { withPeople } from './solid';

export type EvadeKind = 'unsure' | 'calm' | 'caught' | 'put back' | 'hidden' | 'past' | 'another way';

/** What the plan allows for it: a way past as it was found, once round to learn it, and a little more. */
export const parOf = ({ takes, period }: Watch): number => Math.round(takes * 1.15 + period * 0.35 + 3);

/** The way out is reached within this of it. */
const AT_EXIT = metres(0.9);
/** A hiding place is one they are in within this of it. */
const IN_HIDE = metres(0.8);
/** Further on than this, it is another hiding place, and not the same one shuffled about in. */
const ANOTHER = metres(1.5);
/** He runs to whoever he has seen, and has them by this long after. */
const DASH = 0.35;
/** He holds them up this high, and this far in front of him. */
const LIFT = metres(0.45);
const HOLDS = metres(0.75);
const STEP = 1 / 60;

export interface EvadeRun {
  readonly watch: Watch;
  readonly player: Player;
  /** Since it began, without what being caught has cost; and with it. */
  readonly time: number;
  readonly took: number;
  /** While they are held up by the scarf: for how long so far. */
  readonly heldFor: number | undefined;
  readonly guards: readonly GuardBody[];
  /** Where they go back to when caught. */
  readonly hide: Spot;
  readonly timesCaught: number;
  readonly happenings: readonly Happening<EvadeKind>[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  /** They went round by some other way, and never got past. */
  readonly wentRound: boolean;
  tick(seconds: number, asked: Asked): void;
  /** Lets somebody who walks already go on from where they are, if that is at the way in. */
  joins(player: Pick<Player, 'x' | 'y' | 'z' | 'yaw' | 'pitch'>): void;
}

export function startEvade(watch: Watch, level: Level): EvadeRun {
  const tuning = tuningOf(watch.round);
  const low = crouchedTuning(tuning);
  const isClear = isClearIn(level);
  const par = parOf(watch);
  const { start, exit } = watch;
  let player = placePlayer(start.x, start.y, start.z, yawTowards(start, watch.way.find((spot) => Math.hypot(spot.x - start.x, spot.z - start.z) > metres(1.5)) ?? exit));
  let [time, cost, rounds, left] = [0, 0, 0, 0];
  let minds: Mind[] = watch.guards.map(() => CALM);
  /** How far each has turned from his round to look at something. */
  let aside = watch.guards.map(() => 0);
  let held: { by: number; since: number; at: Player } | undefined;
  let hide: Spot = start;
  /** The one last told of. */
  let told: Spot = start;
  let [timesCaught, noises, number] = [0, 0, 0];
  let result: MinigameResult | undefined;
  let wentRound = false;
  const happenings: Happening<EvadeKind>[] = [];
  const happens = (kind: EvadeKind) => { happenings.push({ kind, number: ++number, at: time }); };

  const lookers = () => watch.guards.map((round, i) => {
    const pose = poseAt(round, rounds);
    return { ...pose, look: lookOf(pose) + aside[i] };
  });

  const peopled = withPeople(level, lookers);

  function paceOf({ vx, vz, crouching }: Player): Pace {
    const speed = Math.hypot(vx, vz);
    return speed < metres(0.15) ? 'still' : crouching ? 'creeping' : speed > WALK_SPEED * 1.3 ? 'running' : 'walking';
  }

  function end(isRound: boolean) {
    wentRound = isRound;
    happens(isRound ? 'another way' : 'past');
    result = judge({ seconds: time + cost, par, noises: 0, mistakes: timesCaught, clean: timesCaught === 0 && noises === 0 ? 1 : 0 });
  }

  function once(asked: Asked) {
    time += STEP;
    if (held) {
      // Held up in the air, kicking, and then put down where they last hid.
      const since = held.since += STEP;
      if (since < EVADE.heldFor) return;
      player = { ...placePlayer(hide.x, hide.y, hide.z, yawTowards(hide, exit)), standing: true };
      minds = watch.guards.map(() => CALM);
      aside = aside.map(() => 0);
      held = undefined;
      happens('put back');
      return;
    }
    const pitch = Math.min(STEEPEST_LOOK, Math.max(-STEEPEST_LOOK, player.pitch + (asked.turnUp ?? 0)));
    player = walkOn(peopled, { ...player, yaw: player.yaw + (asked.turnLeft ?? 0), pitch }, { right: asked.right, forward: asked.up, fast: asked.fast ?? false, crouch: asked.crouch });

    const pace = paceOf(player);
    const own = player.crouching ? low : tuning;
    lookers().forEach((guard, i) => {
      const looker = { x: guard.x, y: guard.y, z: guard.z, yaw: guard.look };
      const sight = sightOf(looker, player, 1, isClear, own);
      // Whoever is seen is not heard as well, or close by there would be no time between his ? and his !.
      const hearing = sight > 0 ? 0 : hearingOf(guard, player, pace, isClear, tuning);
      const before = minds[i];
      const { mind } = think(before, { sight, hearing, player, canTouch: false, struck: false, arrived: true }, STEP, tuning);
      minds[i] = mind;
      if (before.state === 'patrolling' && mind.state === 'suspicious') {
        noises++;
        happens('unsure');
      } else if (before.state !== 'patrolling' && mind.state === 'patrolling') happens('calm');
      if (mind.state !== 'chasing' || held) return;
      held = { by: i, since: 0, at: player };
      timesCaught++;
      cost += EVADE.caughtCosts;
      happens('caught');
    });
    if (held) return;

    // Whoever is unsure stands and turns to it, and every round waits for him, so that they stay as they were learnt.
    const isCalm = minds.every(({ state }) => state === 'patrolling');
    lookers().forEach((guard, i) => {
      const { state, lastKnown } = minds[i];
      const want = state === 'patrolling' || !lastKnown ? 0 : turnBetween(guard.look - aside[i], yawTowards(guard, lastKnown));
      const turn = turnBetween(aside[i], want);
      aside[i] = turnBetween(0, aside[i] + Math.sign(turn) * Math.min(Math.abs(turn), EVADE.turns * STEP));
    });
    if (isCalm && aside.every((one) => Math.abs(one) < 1e-3)) rounds += STEP;

    if (isCalm) {
      const near = watch.hides.find((one) => Math.hypot(one.x - player.x, one.z - player.z) < IN_HIDE && Math.abs(one.y - player.y) < metres(1) && isClear({ ...one, y: one.y + tuning.chestHeight }, { x: player.x, y: player.y + tuning.chestHeight, z: player.z }));
      if (near && near !== hide) {
        // The nearest of those about, or they would be put back a step from where they were.
        const next = watch.hides.reduce((best, one) => (Math.hypot(one.x - player.x, one.z - player.z) < Math.hypot(best.x - player.x, best.z - player.z) ? one : best));
        if (Math.hypot(next.x - told.x, next.z - told.z) > ANOTHER) {
          told = next;
          happens('hidden');
        }
        hide = next;
      }
    }
    const isLevel = Math.abs(player.y - exit.y) < metres(1.2);
    if (isLevel && Math.hypot(player.x - exit.x, player.z - exit.z) < AT_EXIT) end(false);
    else if (!isLevel || watch.places.every((one) => Math.hypot(one.x - player.x, one.z - player.z) > EVADE.leash)) end(true);
  }

  /** Where the one who has them stands, and where they hang. */
  function hold() {
    if (!held) return undefined;
    const from = poseAt(watch.guards[held.by], rounds);
    const { at, since } = held;
    const yaw = yawTowards(from, at);
    const far = Math.hypot(at.x - from.x, at.z - from.z);
    const k = Math.min(1, since / DASH);
    // As near as he need come, and no nearer than he is.
    const go = Math.max(0, 1 - HOLDS / Math.max(far, 1e-6)) * k * (2 - k);
    return { yaw, k, guard: { x: from.x + (at.x - from.x) * go, y: from.y + (at.y - from.y) * go, z: from.z + (at.z - from.z) * go } };
  }

  return {
    watch, par,
    get player() {
      const by = hold();
      if (!by || !held) return player;
      const lifted = Math.min(1, Math.max(0, (held.since - DASH) / 0.25));
      return { ...player, vx: 0, vz: 0, vy: lifted > 0 ? -0.5 : 0, standing: lifted === 0, y: held.at.y + LIFT * lifted * (2 - lifted) + (lifted === 1 ? 0.02 * Math.sin(held.since * 9) : 0) };
    },
    get time() { return time; },
    get took() { return time + cost; },
    get heldFor() { return held?.since; },
    get guards() {
      const by = hold();
      return lookers().map((guard, i): GuardBody => {
        const isHolding = held?.by === i && by !== undefined;
        const { x, y, z } = isHolding ? by.guard : guard;
        const isRunning = isHolding && by.k < 1;
        return {
          x, y, z, yaw: isHolding ? by.yaw : guard.yaw + aside[i] * 0.75, head: isHolding ? 0 : guard.head + aside[i] * 0.25,
          state: isHolding ? 'chasing' : minds[i].state === 'chasing' ? 'suspicious' : minds[i].state, awareness: minds[i].awareness,
          stride: guard.stride + (isHolding ? by.k * 5 : 0), speed: isRunning ? metres(4) : minds.some(({ state }) => state !== 'patrolling') || held ? 0 : guard.speed, down: 0, hasLantern: true,
        };
      });
    },
    get hide() { return hide; },
    get timesCaught() { return timesCaught; },
    happenings,
    get result() { return result; },
    get wentRound() { return wentRound; },
    tick(seconds, asked) {
      left += seconds;
      for (let first = true; left >= STEP - 1e-9 && !result; first = false) {
        left -= STEP;
        once(first ? asked : { ...asked, turnLeft: 0, turnUp: 0, press: false });
      }
    },
    joins({ x, y, z, yaw, pitch }) {
      if (Math.hypot(x - start.x, z - start.z) < metres(4) && Math.abs(y - start.y) < metres(0.5)) player = { ...player, x, y, z, yaw, pitch };
    },
  };
}
