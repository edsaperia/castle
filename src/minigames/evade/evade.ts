// The run of a scene past the guards (docs/minigames/evade.md): the player walks as they always do, the guards walk their rounds,
// and see and hear by the guards' own rules (src/guards/). Seen for too long, they are caught by the scarf, which costs
// time, and are put back where they last hid. It ends at the way out, or by another way round. Plain data, no drawing.
import { CALM, think, type Mind } from '../../guards/brain';
import type { GuardBody } from '../../guards/guards';
import { NEARLY } from '../../guards/tuning';
import { ALL_LIT, coneOf, crouchedTuning, hearingOf, lightBefore, sightOf, turnBetween, yawTowards, type Cone, type HowLit, type Pace } from '../../guards/senses';
import type { Level } from '../../player/level';
import { STEEPEST_LOOK, WALK_SPEED } from '../../player/measures';
import { placePlayer, tick as walkOn, type Player } from '../../player/movement';
import { metres } from '../../scale';
import { judge, type Asked, type Happening, type MinigameResult } from '../frame';
import { EVADE, tuningOf } from './measures';
import { isTurned, middleOf, type Watch } from './place';
import { lookOf, poseAt, type Spot } from './round';
import { byTheScarf, type Capture, type OnCaught } from './caught';
import { isClearIn } from './sight';
import { withPeople } from './solid';

export type EvadeKind = 'unsure' | 'calm' | 'nearly' | 'caught' | 'put back' | 'hidden' | 'past' | 'another way' | 'looks round' | 'drinks' | 'drops';
/** Whether a guard has anything on his mind: not one on his round, nor one who sleeps. */
export const isRoused = ({ state }: Pick<GuardBody, 'state'>): boolean => state !== 'patrolling' && state !== 'stunned';

/** What the plan allows for it: a way past as it was found, once round to learn it, and a little more. */
export const parOf = ({ takes, period }: Watch): number => Math.round(takes * 1.15 + period * 0.35 + 3 + EVADE.looksFor);

/** They are out once they are so far through the doorway, and no further to the side of its middle than this. */
const THROUGH = metres(0.35);
const BESIDE = metres(1.2);
/** A hiding place is one they are in within this of it. */
const IN_HIDE = metres(0.8);
/** Further on than this, it is another hiding place, and not the same one shuffled about in. */
const ANOTHER = metres(1.5);
/** His movement of holding somebody up is under way until so long after he saw them. */
const HOLDS_UP = 1;
/** Whoever is walking already goes on from where they are, if that is so near to the start. */
export const JOINS = metres(4);
const STEP = 1 / 60;
/** Nose and tail are so far aside of their middle, and his light on one of them for so long, in seconds, is a near thing too. */
const [ASIDE, GRAZED] = [metres(0.35), 0.4];
/** So far to either side of where they look, whoever plays has him in the picture. */
const IN_PICTURE = 0.8;
/** It is told no oftener than this. */
const NOT_AGAIN = 12;
/** How light it is before the guards is looked at once in so many steps. */
const LOOKS_EVERY = 4;

export interface EvadeRun {
  readonly watch: Watch;
  readonly player: Player;
  /** Since it began, without what being caught has cost; and with it. */
  readonly time: number;
  readonly took: number;
  /** How large each guard's cone is now, by how light it is where he looks and by whether whoever plays is crouched: what he sees, and what is drawn. */
  readonly cones: readonly Cone[];

  /** Whether it is still opening, with the look at the way out. The rounds go on, but nobody walks. */
  readonly isLooking: boolean;
  /** The picture is on the one who drinks: nobody else does anything meanwhile. */
  readonly isOnHim: boolean;
  /** While they are held up by the scarf: for how long so far. */
  readonly heldFor: number | undefined;
  /** Which of the guards has them, by his place among them. */
  readonly heldBy: number | undefined;
  readonly guards: readonly GuardBody[];
  /** At his dinner, he is looking round, or about to: whoever stands still is not seen. */
  readonly isLookingRound: boolean;
  /** How it is with the one who has the draught in his cup, if any has. */
  readonly cup: 'waits' | 'drinks' | 'asleep' | undefined;
  /** Whoever is unsure has only heard something, and has seen nobody since. */
  readonly isOnlyHeard: boolean;
  /** Where they go back to when caught. */
  readonly hide: Spot;
  readonly timesCaught: number;
  readonly happenings: readonly Happening<EvadeKind>[];
  readonly par: number;
  readonly result: MinigameResult | undefined;
  /** Whoever has them is leading them off. */
  readonly isTaken: boolean;
  /** They went round by some other way, and never got past. */
  readonly wentRound: boolean;
  tick(seconds: number, asked: Asked): void;
  /** Something falls over, or makes any other noise, at a place: every guard within `carries` (grid units, half as far through a wall) turns to look there. It never shows them who did it. */
  noise(at: Spot, carries: number): void;
  /** Lets somebody who walks already go on from where they are, if that is at the way in, facing the guards. */
  joins(player: Pick<Player, 'x' | 'y' | 'z'>): void;
}

/** `isUnderNoise` is whether something louder hides what they do, such as the castle's bells: then nobody hears them walk or run. */
export function startEvade(watch: Watch, level: Level, onCaught: OnCaught = byTheScarf, howLit: HowLit = ALL_LIT, isUnderNoise: () => boolean = () => false): EvadeRun {
  // Whoever hears nothing for his own noise does not feel somebody beside him either, short of being run into.
  const tuning = { ...tuningOf(watch.round), ...(isTurned(watch) && { catchReach: metres(0.3) }) };
  const low = crouchedTuning(tuning);
  const roused = { ...tuning, noticeRate: tuning.noticeRate * EVADE.halfTurn.notices };
  const isClear = isClearIn(level);
  const par = parOf(watch);
  const { start, exit } = watch;
  /** Which way they face as it begins: to the guards. But one who has his dinner stands elsewhere than on his round, maybe behind a wall: then as far along the way as can be seen. */
  function facesFrom(from: Spot): number {
    const eye = (at: Spot) => ({ x: at.x, y: at.y + tuning.eyeHeight, z: at.z });
    const middle = watch.cup ? watch.guards[watch.cup.by].posts[watch.cup.post] : middleOf(watch.guards);
    if (watch.dinner !== 'fed' || isClear(eye(from), eye(middle))) return yawTowards(from, middle);
    const ahead = [...watch.straight, exit].filter((at) => Math.hypot(at.x - from.x, at.z - from.z) > metres(1) && isClear(eye(from), eye(at))).at(-1);
    return yawTowards(from, ahead ?? exit);
  }
  let player = placePlayer(start.x, start.y, start.z, facesFrom(start));
  let [time, cost, rounds, left] = [0, 0, watch.begins, 0];
  let minds: Mind[] = watch.guards.map(() => CALM);
  /** How far each has turned from his round to look at something. */
  let aside = watch.guards.map(() => 0);
  let held: { by: number; capture: Capture } | undefined;
  let hide: Spot = start;
  /** The one last told of. */
  let told: Spot = start;
  let [timesCaught, noises, number] = [0, 0, 0];
  let looking: number = EVADE.looksFor;
  let result: MinigameResult | undefined;
  let wentRound = false;
  let isOnlyHeard = false;
  /** His one half turn with his mouth full: when it began, and how far round from his dinner he looks. */
  let halfTurn: { readonly at: number; by: number } | undefined;
  const isLookingRound = () => halfTurn !== undefined && (time - halfTurn.at < EVADE.halfTurn.listens + Math.abs(halfTurn.by) / EVADE.turns + EVADE.halfTurn.looks || aside.some((one) => Math.abs(one) > 1e-3));
  /** For how long he has stood with his cup and nothing to trouble him, and then how long ago he began to drink. */
  let [thirst, sipped] = [0, undefined as number | undefined];
  const isOnHim = () => watch.cup?.eye !== undefined && sipped !== undefined && sipped < EVADE.cup.drinks + EVADE.cup.drops;
  /** A moment more of his drinking, and of his sleep. */
  function sips() {
    if (sipped! < EVADE.cup.drinks && sipped! + STEP >= EVADE.cup.drinks) happens('drops');
    sipped! += STEP;
  }
  const isOutOfIt = (i: number) => watch.cup?.by === i && sipped !== undefined;
  /** Who of them has all but noticed, and is still on his round. */
  let almost = watch.guards.map(() => false);
  /** For how long his light has been on their nose or tail, and not on their middle, by which he sees them. */
  let grazed = watch.guards.map(() => 0);
  const happenings: Happening<EvadeKind>[] = [];
  const happens = (kind: EvadeKind) => { happenings.push({ kind, number: ++number, at: time }); };

  const lookers = () => watch.guards.map((round, i) => {
    const post = watch.cup?.by === i ? round.posts[watch.cup.post] : undefined;
    const pose = post ? { x: post.x, y: post.y, z: post.z, yaw: post.yaw, head: sipped === undefined ? EVADE.headTurn * Math.sin((2 * Math.PI * time) / EVADE.headSweep) : 0, speed: 0, stride: 0 } : poseAt(round, rounds);
    return { ...pose, look: lookOf(pose) + aside[i] };
  });

  // Down, he is stepped over: he may lie where there is no way round him.
  const peopled = withPeople(level, () => lookers().filter((_, i) => !isOutOfIt(i) || sipped! < EVADE.cup.drinks));
  /** How light it is where each of them looks, which is how large his light is. */
  let [lights, looked] = [[] as number[], 0];
  const look = () => { lights = lookers().map((guard) => lightBefore({ x: guard.x, y: guard.y, z: guard.z, yaw: guard.look }, howLit, isClear, tuning)); };
  look();

  function paceOf({ vx, vz, crouching }: Player): Pace {
    const speed = Math.hypot(vx, vz);
    return speed < metres(0.15) ? 'still' : crouching ? 'creeping' : speed > WALK_SPEED * 1.3 ? 'running' : 'walking';
  }

  /** Whether his light falls on either side of them, as seen from him, and they look his way: of a light on their back from somebody out of the picture, whoever plays knows nothing. */
  function isGrazed(looker: Spot & { yaw: number }, i: number, own: typeof tuning): boolean {
    const [dx, dz] = [player.x - looker.x, player.z - looker.z];
    const far = Math.hypot(dx, dz);
    if (far < 1e-6 || far > own.sightRange || Math.abs(turnBetween(player.yaw, yawTowards(player, looker))) > IN_PICTURE) return false;
    return [-1, 1].some((side) => sightOf(looker, { ...player, x: player.x - (dz / far) * ASIDE * side, z: player.z + (dx / far) * ASIDE * side }, lights[i], isClear, own) > 0);
  }

  /** Whether they are going by behind him, where he could see them if he turned. */
  function goesBy(guard: Spot, pace: Pace): boolean {
    if (watch.dinner !== 'fed' || halfTurn || pace === 'still') return false;
    const far = Math.hypot(player.x - guard.x, player.z - guard.z);
    const nearest = Math.min(...watch.straight.map(({ x, z }) => Math.hypot(x - guard.x, z - guard.z)));
    return far < Math.min(tuning.sightRange, nearest + EVADE.halfTurn.within)
      && isClear({ x: guard.x, y: guard.y + tuning.eyeHeight, z: guard.z }, { x: player.x, y: player.y + tuning.chestHeight, z: player.z });
  }

  function end(isRound: boolean) {
    wentRound = isRound;
    happens(isRound ? 'another way' : 'past');
    result = { ...judge({ seconds: time + cost, par, noises: 0, mistakes: timesCaught, clean: timesCaught === 0 && noises === 0 ? 1 : 0, lost: cost }), ...(isRound && { isMissed: true }) };
  }

  function once(asked: Asked) {
    time += STEP;
    if (++looked % LOOKS_EVERY === 0) look();
    if (looking > 0) {
      looking -= STEP;
      rounds += STEP;
      if (time > EVADE.looksLeast && Math.hypot(asked.right, asked.up) > 0.3) {
        // The picture cuts, and the guards are where they would have been: setting off sooner is no way round them.
        rounds += Math.max(0, looking);
        looking = 0;
      }
      return;
    }
    if (held) {
      held.capture.tick(STEP);
      if (!held.capture.isOver) return;
      if (held.capture.isTaken) {
        result = { ...judge({ seconds: time + cost, par, noises: 0, mistakes: timesCaught, clean: 0, lost: cost }), isTaken: true };
        return;
      }
      player = { ...placePlayer(hide.x, hide.y, hide.z, yawTowards(hide, exit)), standing: true };
      minds = watch.guards.map(() => CALM);
      almost = watch.guards.map(() => false);
      grazed = watch.guards.map(() => 0);
      aside = aside.map(() => 0);
      held = undefined;
      happens('put back');
      return;
    }
    if (isOnHim()) return sips();
    const pitch = Math.min(STEEPEST_LOOK, Math.max(-STEEPEST_LOOK, player.pitch + (asked.turnUp ?? 0)));
    player = walkOn(peopled, { ...player, yaw: player.yaw + (asked.turnLeft ?? 0), pitch }, { right: asked.right, forward: asked.up, fast: asked.fast ?? false, crouch: asked.crouch });

    const pace = paceOf(player);
    const own = player.crouching ? low : tuning;
    const eater = lookers()[0];
    const isNew = goesBy(eater, pace);
    if (isNew) happens('looks round');
    // After them while they move, and to where they stopped.
    if (isNew || (halfTurn && pace !== 'still' && time - halfTurn.at < EVADE.halfTurn.listens + EVADE.halfTurn.looks)) {
      const by = turnBetween(eater.look - aside[0], yawTowards(eater, player));
      halfTurn = { at: halfTurn?.at ?? time, by: Math.sign(by) * Math.min(Math.abs(by), EVADE.halfTurn.most) };
    }
    // With his mouth full he makes out only what moves.
    const isStatue = pace === 'still' && isLookingRound();
    lookers().forEach((guard, i) => {
      // His nose is in his cup, and then on the floor.
      if (isOutOfIt(i)) return void (minds[i] = CALM);
      const looker = { x: guard.x, y: guard.y, z: guard.z, yaw: guard.look };
      const sight = isStatue ? 0 : sightOf(looker, player, lights[i], isClear, own);
      // Whoever is seen is not heard as well, or close by there would be no time between his ? and his !.
      const hearing = sight > 0 || isTurned(watch) || isUnderNoise() ? 0 : hearingOf(guard, player, pace, isClear, tuning);
      const before = minds[i];
      const { mind } = think(before, { sight, hearing, player, canTouch: false, struck: false, arrived: true }, STEP, isLookingRound() ? roused : tuning);
      minds[i] = mind;
      if (sight > 0 && mind.state !== 'patrolling') isOnlyHeard = false;
      if (before.state === 'patrolling' && mind.state === 'suspicious') {
        noises++;
        isOnlyHeard = sight === 0;
        happens('unsure');
      } else if (before.state !== 'patrolling' && mind.state === 'patrolling') happens('calm');
      // So near to a ? and yet none: it is told once it has passed.
      if (mind.state !== 'patrolling') almost[i] = false;
      else if (mind.awareness >= NEARLY || (grazed[i] = sight === 0 && isGrazed(looker, i, own) ? grazed[i] + STEP : 0) > GRAZED) almost[i] = true;
      else if (almost[i] && mind.awareness === 0 && grazed[i] === 0) {
        almost[i] = false;
        if (!happenings.some(({ kind, at }) => kind === 'nearly' && time - at < NOT_AGAIN)) happens('nearly');
      }
      if (mind.state !== 'chasing' || held) return;
      held = { by: i, capture: onCaught(guard, player) };
      timesCaught++;
      cost += held.capture.costs;
      happens('caught');
    });
    if (held) return;

    // Whoever is unsure stands and turns to it, and every round waits for him, so that they stay as they were learnt.
    const isCalm = minds.every(({ state }) => state === 'patrolling');
    lookers().forEach((guard, i) => {
      const { state, lastKnown } = minds[i];
      const since = halfTurn ? time - halfTurn.at - EVADE.halfTurn.listens : -1;
      const round = halfTurn && since > 0 && since < Math.abs(halfTurn.by) / EVADE.turns + EVADE.halfTurn.looks ? halfTurn.by : 0;
      const want = state === 'patrolling' || !lastKnown ? round : turnBetween(guard.look - aside[i], yawTowards(guard, lastKnown));
      const turn = turnBetween(aside[i], want);
      aside[i] = turnBetween(0, aside[i] + Math.sign(turn) * Math.min(Math.abs(turn), EVADE.turns * STEP));
    });
    if (isCalm && aside.every((one) => Math.abs(one) < 1e-3)) rounds += STEP;
    if (watch.cup) {
      if (sipped !== undefined) sips();
      else if (minds[watch.cup.by].state === 'patrolling' && (thirst += STEP) >= EVADE.cup.waits) {
        sipped = 0;
        happens('drinks');
      }
    }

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
    const { prize } = watch;
    const [dx, dz] = [player.x - exit.x, player.z - exit.z];
    if (prize ? isLevel && Math.hypot(player.x - prize.x, player.z - prize.z) <= prize.reach : isLevel && dx * watch.out.x + dz * watch.out.z > THROUGH && Math.hypot(dx, dz) < BESIDE) end(false);
    else if (watch.places.every((one) => Math.hypot(one.x - player.x, one.z - player.z) > EVADE.leash || Math.abs(one.y - player.y) >= metres(1.2))) end(true);
  }

  return {
    watch, par,
    get player() { return held?.capture.player ?? player; },
    get isLooking() { return looking > 0; },
    get isOnHim() { return isOnHim(); },
    get cones() { return lights.map((light, i) => (isOutOfIt(i) ? { reach: 0, halfAngle: 0 } : coneOf(light, player.crouching ? low : tuning))); },
    get time() { return time; },
    get took() { return time + cost; },
    get heldFor() { return held?.capture.since; },
    get heldBy() { return held?.by; },
    get guards() {
      return lookers().map((guard, i): GuardBody => {
        const by = held?.by === i ? held.capture.guard : undefined;
        const { x, y, z } = by ?? guard;
        const cup = watch.cup?.by === i && !by ? (sipped === undefined ? 'waits' : sipped < EVADE.cup.drinks ? 'drinks' : 'asleep') : undefined;
        if (cup === 'asleep') return { x, y, z, yaw: guard.yaw, state: 'stunned', awareness: 0, stride: 0, speed: 0, down: 1, hasLantern: true, cup: 'on the floor' };
        return {
          x, y, z, yaw: by ? by.yaw : guard.yaw + aside[i] * 0.75, head: by ? 0 : guard.head + aside[i] * 0.25,
          ...(watch.dinner && { hasNapkin: true }),
          ...(cup && { cup: cup === 'drinks' ? 'in his paws' : 'on his belt' }), ...(cup === 'drinks' && { act: { clip: 'drinks' } }),
          ...(by && !by.isRunning && { act: { clip: held!.capture.since < HOLDS_UP ? 'hold up' : 'holding' } }),
          state: by ? 'chasing' : minds[i].state === 'chasing' ? 'suspicious' : minds[i].state, awareness: minds[i].awareness,
          stride: guard.stride + (by?.stride ?? 0), speed: by?.isRunning ? metres(4) : minds.some(({ state }) => state !== 'patrolling') || held ? 0 : guard.speed, down: 0, hasLantern: true,
        };
      });
    },
    get isLookingRound() { return isLookingRound(); },
    get cup() { return watch.cup && (sipped === undefined ? 'waits' : sipped < EVADE.cup.drinks ? 'drinks' : 'asleep'); },
    get isOnlyHeard() { return isOnlyHeard; },
    get isTaken() { return held?.capture.isTaken ?? false; },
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
    noise(at, carries) {
      if (held || result) return;
      lookers().forEach((guard, i) => {
        if (isOutOfIt(i)) return;
        const isInTheOpen = isClear({ x: guard.x, y: guard.y + tuning.eyeHeight, z: guard.z }, { x: at.x, y: at.y + tuning.chestHeight, z: at.z });
        if (Math.hypot(guard.x - at.x, guard.y - at.y, guard.z - at.z) > (isInTheOpen ? carries : carries / 2)) return;
        if (minds[i].state === 'patrolling') {
          noises++;
          isOnlyHeard = true;
          happens('unsure');
        }
        minds[i] = { state: 'searching', awareness: Math.max(minds[i].awareness, tuning.suspicious), timer: tuning.searchFor, lastKnown: at };
      });
    },
    joins({ x, y, z }) {
      if (Math.hypot(x - start.x, z - start.z) < JOINS && Math.abs(y - start.y) < metres(0.5)) player = { ...player, x, y, z, yaw: facesFrom({ x, y, z }) };
    },
  };
}
