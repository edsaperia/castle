// The run of the bonk (docs/MINIGAMES.md): a friend is being led off by the scruff, and another of the crew comes up
// behind, keeps out of the guard's light when he looks back, and knocks him out by hand: a cartoon bonk, stars, and
// snoring. Nobody is hurt. Seen, or too slow, and he is off with them. Plain data, with no drawing.
import { CALM, think, type Mind } from '../../guards/brain';
import type { GuardBody } from '../../guards/guards';
import { crouchedTuning, facing, hearingOf, sightOf } from '../../guards/senses';
import type { Level } from '../../player/level';
import { STEEPEST_LOOK, WALK_SPEED } from '../../player/measures';
import { placePlayer, tick as walkOn, type Player } from '../../player/movement';
import { metres } from '../../scale';
import { judge, type Asked, type Happening, type MinigameResult } from '../frame';
import { isClearIn } from '../evade/sight';
import { withPeople } from '../evade/solid';
import { along, guardAt, lasts, type Lead, type Spot } from './lead';
import { BONK, LEADING, leadingTuning } from './measures';

export type BonkKind = 'stops' | 'looks' | 'goes on' | 'unsure' | 'swung wide' | 'bonk' | 'gone';

const STEP = 1 / 60;
const STRIDES = 2.7;
/** Whoever he holds hangs so far before him, and so high. */
const HELD = { ahead: metres(0.55), up: metres(0.3) } as const;

export interface BonkRun {
  readonly lead: Lead;
  readonly player: Player;
  /** Whether it is still opening, with the look at the guard and whoever he has. He walks on meanwhile, but nobody follows yet. */
  readonly isLooking: boolean;
  readonly time: number;
  readonly guard: GuardBody;
  /** Where the friend is: in his grip, and on their own feet once he is down. */
  readonly friend: Spot & { readonly yaw: number; readonly isHeld: boolean };
  /** Whether a press now would do it. */
  readonly canBonk: boolean;
  /** How far he sees whoever comes behind, as they are now. */
  readonly sees: number;
  readonly happenings: readonly Happening<BonkKind>[];
  readonly par: number;
  /** Whether the friend is free. Undefined until it is over. */
  readonly isFreed: boolean | undefined;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

export const parOf = (lead: Lead): number => Math.round(BONK.looksFor + Math.min(lasts(lead) * 0.7, 28));

export function startBonk(lead: Lead, level: Level): BonkRun {
  const { round, way } = lead;
  const tuning = leadingTuning(round);
  const low = crouchedTuning(tuning);
  const isClear = isClearIn(level);
  const first = along(way, 0);
  let player: Player = placePlayer(first.x, first.y, first.z, first.yaw);
  let [time, left, number, noises] = [0, 0, 0, 0];
  /** His own clock, which a swing that misses sends on to his next look. */
  let his = 0;
  let mind: Mind = CALM;
  /** Since when he has been looking round at a noise: his clock stands meanwhile. */
  let startledAt: number | undefined;
  let looking: number = BONK.looksFor;
  let downSince: number | undefined;
  let isFreed: boolean | undefined;
  let result: MinigameResult | undefined;
  let was = { isStopped: false, isLooking: false };
  const happenings: Happening<BonkKind>[] = [];
  const happens = (kind: BonkKind) => { happenings.push({ kind, number: ++number, at: time }); };

  function him() {
    const now = guardAt(lead, his);
    const since = startledAt === undefined ? undefined : time - startledAt;
    const { turns, looks } = BONK.startled;
    const round = since === undefined ? 0 : Math.max(0, Math.min(1, since / turns, (turns * 2 + looks - since) / turns));
    const [gone, isStopped, turned] = [now.gone, now.isStopped || since !== undefined, Math.max(now.turned, round)];
    const at = along(way, gone);
    return { ...at, gone, isStopped, turned, look: at.yaw + Math.PI * turned };
  }
  const peopled = withPeople(level, () => (downSince === undefined ? [him()] : []));

  function canBonk(): boolean {
    if (downSince !== undefined || result) return false;
    const guard = him();
    const [dx, dz] = [player.x - guard.x, player.z - guard.z];
    const far = Math.hypot(dx, dz);
    if (far > BONK.reach || Math.abs(player.y - guard.y) > metres(0.8) || guard.turned > 0.5) return false;
    // Behind him: on the side away from the way he goes.
    const ahead = facing(guard.yaw);
    return -(dx * ahead.x + dz * ahead.z) / (far || 1) > Math.cos(BONK.behind);
  }

  function end(freed: boolean) {
    isFreed = freed;
    if (!freed) happens('gone');
    result = judge({ seconds: time, par: parOf(lead), noises: 0, mistakes: noises + (freed ? 0 : 2), clean: freed && noises === 0 ? 1 : 0 });
  }

  function once(asked: Asked) {
    time += STEP;
    if (looking > 0) {
      looking -= STEP;
      his += STEP;
      if (time > BONK.looksLeast && Math.hypot(asked.right, asked.up) > 0.3) looking = 0;
      return;
    }
    if (downSince !== undefined) {
      if (time - downSince >= BONK.falls) end(true);
      return;
    }
    const pitch = Math.min(STEEPEST_LOOK, Math.max(-STEEPEST_LOOK, player.pitch + (asked.turnUp ?? 0)));
    player = walkOn(peopled, { ...player, yaw: player.yaw + (asked.turnLeft ?? 0), pitch }, { right: asked.right, forward: asked.up, fast: asked.fast ?? false, crouch: asked.crouch });
    if (asked.press) {
      if (canBonk()) {
        downSince = time;
        happens('bonk');
        return;
      }
      noises++;
      happens('swung wide');
      startledAt ??= time;
    }
    if (guardAt(lead, his).isDone) return end(false);
    if (startledAt === undefined) his += STEP;
    else if (time - startledAt > BONK.startled.turns * 2 + BONK.startled.looks) startledAt = undefined;
    const guard = him();
    if (guard.isStopped && !was.isStopped) happens('stops');
    if (guard.turned > 0.5 && !was.isLooking) happens('looks');
    if (!guard.isStopped && was.isStopped) happens('goes on');
    was = { isStopped: guard.isStopped, isLooking: guard.turned > 0.5 };

    const speed = Math.hypot(player.vx, player.vz);
    const pace = speed < metres(0.15) ? 'still' : player.crouching ? 'creeping' : speed > WALK_SPEED * 1.3 ? 'running' : 'walking';
    const looker = { x: guard.x, y: guard.y, z: guard.z, yaw: guard.look };
    const sight = sightOf(looker, player, 1, isClear, player.crouching ? low : tuning);
    const hearing = sight > 0 ? 0 : hearingOf(guard, player, pace, isClear, tuning);
    const before = mind;
    mind = think(before, { sight, hearing, player, canTouch: false, struck: false, arrived: true }, STEP, tuning).mind;
    if (before.state === 'patrolling' && mind.state !== 'patrolling') {
      noises++;
      happens('unsure');
      if (hearing > 0) startledAt ??= time;
    }
    if (mind.state === 'chasing') end(false);
  }

  return {
    lead, happenings,
    par: parOf(lead),
    get player() { return player; },
    get isLooking() { return looking > 0; },
    get time() { return time; },
    get canBonk() { return canBonk(); },
    get sees() { return (player.crouching ? low : tuning).sightRange; },
    get isFreed() { return isFreed; },
    get result() { return result; },
    get guard() {
      const { x, y, z, yaw, look, turned, isStopped, gone } = him();
      const down = downSince === undefined ? 0 : Math.min(1, (time - downSince) / 0.9);
      return {
        x, y, z, yaw: yaw + (look - yaw) * 0.6, head: (look - yaw) * 0.4,
        state: downSince !== undefined ? 'stunned' : mind.state, awareness: mind.awareness, stride: gone * STRIDES,
        speed: isStopped || down ? 0 : LEADING[round].pace, down, hasLantern: true,
        act: { clip: downSince === undefined ? (isStopped || turned > 0 ? 'holding' : 'lead') : down < 1 ? 'fall' : 'asleep' },
      };
    },
    get friend() {
      const { x, y, z, yaw, look } = him();
      const free = downSince === undefined ? 0 : Math.min(1, (time - downSince) / 0.35);
      const ahead = facing(yaw + (look - yaw) * 0.6);
      return { x: x + ahead.x * HELD.ahead, y: y + HELD.up * (1 - free * free), z: z + ahead.z * HELD.ahead, yaw: free ? look + Math.PI : yaw, isHeld: free === 0 };
    },
    tick(seconds, asked) {
      left += seconds;
      for (let isFirst = true; left >= STEP - 1e-9 && !result; isFirst = false) {
        left -= STEP;
        once(isFirst ? asked : { ...asked, press: false, turnLeft: 0, turnUp: 0 });
      }
    },
  };
}
