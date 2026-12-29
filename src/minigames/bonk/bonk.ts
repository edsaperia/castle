// The run of the bonk (docs/minigames/bonk.md): a friend is being led off by the scruff, and another of the crew comes up
// behind, keeps out of the guard's light when he looks back, and knocks him out by hand: a cartoon bonk, stars, and
// snoring. Nobody is hurt. Seen, or too slow, and he is off with them. Plain data, with no drawing.
import { SLACK, type Deed } from '../../deeds/deed';
import { CALM, think, type Mind } from '../../guards/brain';
import type { GuardBody } from '../../guards/guards';
import { ALL_LIT, coneOf, crouchedTuning, facing, hearingOf, lightBefore, sightOf, turnBetween, yawTowards, type Cone, type HowLit } from '../../guards/senses';
import type { Level } from '../../player/level';
import { STEEPEST_LOOK, WALK_SPEED } from '../../player/measures';
import { placePlayer, tick as walkOn, type Player } from '../../player/movement';
import { metres } from '../../scale';
import { judge, type Asked, type Happening, type MinigameResult } from '../frame';
import { isClearIn } from '../evade/sight';
import { withPeople } from '../evade/solid';
import { along, guardAt, lasts, type Lead, type Spot } from './lead';
import { BONK, LEADING, leadingTuning } from './measures';

export type BonkKind = 'stops' | 'looks' | 'goes on' | 'unsure' | 'bonk' | 'gone';

const STEP = 1 / 60;
const STRIDES = 2.7;
/** Where whoever he holds has their place, from his, in metres: to his right, ahead of him and up, as he leads them and as he stands. Each house's guard has his own (`heldAt`, src/guards/storybook/holds.ts). */
export interface Hold { readonly right: number; readonly ahead: number; readonly up: number }
export interface Holds { readonly leading: Hold; readonly standing: Hold }
const HOLDS: Holds = { leading: { right: 0.2, ahead: 0.3, up: 0.3 }, standing: { right: 0.2, ahead: 0.3, up: 0.4 } };
/** He takes so long to lift them from the one to the other, and they to fall to the floor. */
const LIFTS = 0.25;
/** The word is *Bonk*, by this name. */
export const BONKS = 'bonk';
/** How light it is before him is looked at once in so many steps. */
const LOOKS_EVERY = 4;
const DROPS = 0.35;

export interface BonkRun {
  readonly lead: Lead;
  readonly player: Player;
  /** Whether it is still opening, with the look at the guard and whoever he has. He walks on meanwhile, but nobody follows yet. */
  readonly isLooking: boolean;
  readonly time: number;
  readonly guard: GuardBody;
  /** Where the friend is: in his grip, and on their own feet once he is down. */
  readonly friend: Spot & { readonly yaw: number; readonly isHeld: boolean };
  /** Since when whoever plays has been swinging, once they do: it lands `BONK.lands` later. */
  readonly swungFor: number | undefined;
  /** Whether he is in reach, from behind. */
  readonly canBonk: boolean;
  /** The bonk, at the back of his helmet, once he is in reach (docs/DEEDS.md). Nothing else can be pressed. */
  readonly deeds: readonly Deed[];
  /** What he is at when he stands: about to look round, or looking. */
  readonly looks: 'soon' | 'back' | undefined;
  /** Whether it was a noise that he last turned to. */
  readonly isStartled: boolean;
  /** How large his cone is for whoever comes behind, as they are now, by how light it is where he looks. */
  readonly cone: Cone;
  readonly happenings: readonly Happening<BonkKind>[];
  readonly par: number;
  /** Whether the friend is free. Undefined until it is over. */
  readonly isFreed: boolean | undefined;
  readonly result: MinigameResult | undefined;
  tick(seconds: number, asked: Asked): void;
}

export const parOf = (lead: Lead): number => Math.round(BONK.looksFor + Math.min(lasts(lead) * 0.7, 28));

export function startBonk(lead: Lead, level: Level, holds: Holds = HOLDS, howLit: HowLit = ALL_LIT, helmet = 1.56): BonkRun {
  const { round, way } = lead;
  const tuning = leadingTuning(round);
  const low = crouchedTuning(tuning);
  const isClear = isClearIn(level);
  const first = along(way, 0);
  let player: Player = placePlayer(first.x, first.y, first.z, first.yaw);
  let [time, left, number, noises] = [0, 0, 0, 0];
  /** His own clock, which stands while he looks round at a noise. */
  let his = 0;
  let mind: Mind = CALM;
  /** Since when he has been looking round at a noise: his clock stands meanwhile. */
  let startledAt: number | undefined;
  let looking: number = BONK.looksFor;
  /** Whether he has looked round already since he stopped. */
  let hasLooked = false;
  let swungAt: number | undefined;
  let stoodFrom: Player | undefined;
  let lifted = 0;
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
  /** How light it is where he looks. */
  let [light, looked] = [1, 0];
  const look = () => {
    const { x, y, z, look: yaw } = him();
    light = lightBefore({ x, y, z, yaw }, howLit, isClear, tuning);
  };
  look();
  const peopled = withPeople(level, () => (downSince === undefined ? [him()] : []));

  /** Up to `reach` of him, and behind him. */
  function canBonk(reach: number = BONK.reach): boolean {
    if (swungAt !== undefined || result || looking > 0) return false;
    const guard = him();
    const [dx, dz] = [player.x - guard.x, player.z - guard.z];
    const far = Math.hypot(dx, dz);
    if (far > reach || Math.abs(player.y - guard.y) > metres(0.8) || guard.turned > 0.5) return false;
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
    if (++looked % LOOKS_EVERY === 0) look();
    if (looking > 0) {
      looking -= STEP;
      his += STEP;
      // They face him as they set out, wherever the way bends.
      player = { ...player, yaw: yawTowards(player, him()) };
      if (time > BONK.looksLeast && Math.hypot(asked.right, asked.up) > 0.3) looking = 0;
      return;
    }
    if (downSince !== undefined) {
      if (time - downSince >= BONK.falls) end(true);
      return;
    }
    if (swungAt !== undefined) {
      // To where it lands from, a step or so behind him: no nearer through him, nor on over anything that stands there.
      const guard = him();
      const k = Math.min(1, (time - swungAt) / BONK.lands);
      const [dx, dz] = [stoodFrom!.x - guard.x, stoodFrom!.z - guard.z];
      const far = Math.hypot(dx, dz) || 1;
      const go = 1 + (BONK.from / far - 1) * k * (2 - k);
      const to = { x: guard.x + dx * go, z: guard.z + dz * go };
      const isFree = level.nearest(to.x, to.z, player.y + metres(0.4), player.y + metres(1), metres(0.2)) === undefined;
      player = { ...player, ...(isFree && to), vx: 0, vz: 0, crouching: false, yaw: yawTowards(player, guard) };
      if (k < 1) return;
      downSince = time;
      happens('bonk');
      return;
    }
    const pitch = Math.min(STEEPEST_LOOK, Math.max(-STEEPEST_LOOK, player.pitch + (asked.turnUp ?? 0)));
    player = walkOn(peopled, { ...player, yaw: player.yaw + (asked.turnLeft ?? 0), pitch }, { right: asked.right, forward: asked.up, fast: asked.fast ?? false, crouch: asked.crouch });
    if (asked.deeds?.get(BONKS)?.isPressed && canBonk(BONK.reach * SLACK)) {
      [swungAt, stoodFrom] = [time, player];
      return;
    }
    if (guardAt(lead, his).isDone) return end(false);
    if (startledAt === undefined) his += STEP;
    else if (time - startledAt > BONK.startled.turns * 2 + BONK.startled.looks) startledAt = undefined;
    const guard = him();
    if (guard.isStopped && !was.isStopped) happens('stops');
    if (guard.turned > 0.5 && !was.isLooking) happens('looks');
    if (!guard.isStopped && was.isStopped) happens('goes on');
    lifted = Math.min(1, Math.max(0, lifted + (guard.isStopped || guard.turned > 0 ? STEP : -STEP) / LIFTS));
    hasLooked = guard.isStopped && (hasLooked || guard.turned > 0.5);
    was = { isStopped: guard.isStopped, isLooking: guard.turned > 0.5 };

    const speed = Math.hypot(player.vx, player.vz);
    const pace = speed < metres(0.15) ? 'still' : player.crouching ? 'creeping' : speed > WALK_SPEED * 1.3 ? 'running' : 'walking';
    const looker = { x: guard.x, y: guard.y, z: guard.z, yaw: guard.look };
    const sight = sightOf(looker, player, light, isClear, player.crouching ? low : tuning);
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
    get swungFor() { return swungAt === undefined ? undefined : time - swungAt; },
    get looks() {
      const { isStopped, turned } = him();
      return downSince !== undefined || swungAt !== undefined ? undefined : turned > 0.5 ? 'back' : isStopped && !hasLooked ? 'soon' : undefined;
    },
    get isStartled() { return startledAt !== undefined; },
    get canBonk() { return canBonk(); },
    get deeds() {
      if (!canBonk(BONK.reach * SLACK)) return [];
      const { x, y, z } = him();
      return [{ id: BONKS, at: { x, y: y + metres(helmet), z }, isBeside: true, word: 'Bonk', gesture: { kind: 'press' } as const, far: Math.hypot(player.x - x, player.z - z) / BONK.reach, key: 'Space' }];
    },
    get cone() { return coneOf(light, player.crouching ? low : tuning); },
    get isFreed() { return isFreed; },
    get result() { return result; },
    get guard() {
      const { x, y, z, yaw, look, turned, isStopped, gone } = him();
      const down = downSince === undefined ? 0 : Math.min(1, (time - downSince) / 0.9);
      return {
        x, y, z, yaw: yaw + (look - yaw) * 0.6, head: (look - yaw) * 0.4,
        state: downSince !== undefined ? 'stunned' : mind.state, awareness: mind.awareness, stride: gone * STRIDES,
        speed: isStopped || swungAt !== undefined ? 0 : LEADING[round].pace, down, hasLantern: true,
        act: { clip: downSince === undefined ? (isStopped || turned > 0 || swungAt !== undefined ? 'holding' : 'lead') : down < 1 ? 'fall' : 'asleep' },
      };
    },
    get friend() {
      const { x, y, z, yaw, look } = him();
      const free = downSince === undefined ? 0 : Math.min(1, (time - downSince) / DROPS);
      const facingTo = yaw + (look - yaw) * 0.6;
      const ahead = facing(facingTo);
      const { leading, standing } = holds;
      const [right, on, up] = (['right', 'ahead', 'up'] as const).map((way) => metres(leading[way] + (standing[way] - leading[way]) * lifted));
      const at = { x: x + ahead.x * on - ahead.z * right, y: y + up * (1 - free * free), z: z + ahead.z * on + ahead.x * right };
      // On their own feet again, they turn to whoever came.
      return { ...at, yaw: facingTo + turnBetween(facingTo, yawTowards(at, player)) * free, isHeld: free === 0 };
    },
    tick(seconds, asked) {
      left += seconds;
      for (let isFirst = true; left >= STEP - 1e-9 && !result; isFirst = false) {
        left -= STEP;
        once(isFirst ? asked : { ...asked, deeds: undefined, turnLeft: 0, turnUp: 0 });
      }
    },
  };
}
