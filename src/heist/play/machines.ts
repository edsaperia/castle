// The castle's machines on the way of a heist, in play: Mouse going up with the dinner, the levers that whoever comes up to
// one throws, the high bridge that a rope is left over, and the guard who goes his round on the landing of a lift.
import { metres } from '../../scale';
import type { Player } from '../../player/movement';
import { SLEEPS_IN } from './caught';
import { createLevers } from '../../machines/levers';
import { LEVERS, WINCH } from '../../castle/drawnBridges';
import { throwingLever } from '../leverScene';
import { carriersIn, SPEED } from '../../castle/machines/lift';
import { aboutOf, heightOf } from '../../castle/carriers';
import { asLiftSets, guardOnStairs } from '../stairGuard';
import { goingUp } from '../waiterScene';
import { cooksNow, hatchOf, isDinnerUp, keepDown, leverToThrow } from '../dinner';
import { machinesInPlay } from '../../machines/live';
import { setGuardsInPlay } from '../../guards/live';
import { isSameRope } from '../../ropes/ropes';
import { cue } from '../guide';
import { SLACK } from '../../deeds/deed';
import { pullDeed } from '../walkDeeds';
import type { HeistMinigames, HeistNow } from './now';
import type { HeistHud } from '../hud';

/** She gets in so near to the dumb waiter, whose shaft keeps her 0.4 from its middle. */
const WAITER_REACH = 0.7;
/** By no lever at all. */
const NOWHERE = { x: 1e6, y: 0, z: 1e6 };
/** So far from one who sleeps on the floor he is out of sight. */
const AWAY_FROM_HIM = metres(14);

/** What this needs of the rest of the heist's play, besides the heist itself. */
export interface MachinesTools {
  minigames: HeistMinigames;
  hud: HeistHud;
}

export function createMachines(heist: HeistNow, { minigames, hud }: MachinesTools) {
  /** What a lever opens is found shut, until whoever is played comes up to it. */
  const levers = createLevers();

  /** The beats in which Mouse has gone up with the dinner. */
  const ridden = new Set<number>();

  /** Every lever is as it was, and Mouse has not gone up with any dinner. */
  function machinesAgain() {
    levers.reset();
    ridden.clear();
  }

  /** The lever that whoever is in the kitchen has still to throw, for the dinner to go up: their scene is not over before. */
  const leverLeft = () => (heist.castle && heist.plan && !heist.leaving && cooksNow(heist.plan, heist.clock) ? leverToThrow(machinesInPlay(heist.castle.dressed)) : undefined);

  /** For the browser checks: where they come up to it, with what they came for taken, at the height `y`. */
  function placeToThrow(y: number): { x: number; y: number; z: number } | undefined {
    const { item } = heist.plan?.beats[heist.clock.beat] ?? {};
    const lever = item && !heist.things.some(({ at, isTaken }) => at === item.at && isTaken) ? undefined : leverLeft();
    return lever && { x: lever.at.x + Math.sin(lever.yaw) * metres(0.8), y, z: lever.at.z + Math.cos(lever.yaw) * metres(0.8) };
  }

  /** Whether Mouse is in the kitchen with all that she came for, and the dinner going: up with it she goes, before the beat is over. */
  function isToGoUp(): boolean {
    const beat = heist.plan?.beats[heist.clock.beat];
    if (!heist.castle || !beat?.dinner?.rides || heist.playing !== 'mouse' || heist.leaving || heist.clock.state !== 'running' || ridden.has(heist.clock.beat) || heist.here !== beat.where.room) return false;
    const thing = beat.item && heist.things.find(({ at }) => at === beat.item!.at);
    return (!thing || thing.isTaken) && isDinnerUp(machinesInPlay(heist.castle.dressed));
  }

  /** For the browser checks: where she stands to get in then, at the height `y`. */
  function placeToGoUp(y: number): { x: number; y: number; z: number } | undefined {
    const hatch = isToGoUp() ? hatchOf(heist.castle!.dressed)?.part : undefined;
    return hatch && { x: hatch.at.x + Math.sin(hatch.yaw) * WAITER_REACH * 0.7, y, z: hatch.at.z + Math.cos(hatch.yaw) * WAITER_REACH * 0.7 };
  }

  /** Come up to the waiter then, she gets in. */
  function goUp(player: Player): boolean {
    if (!isToGoUp() || !heist.castle) return false;
    const hatch = hatchOf(heist.castle.dressed);
    const run = hatch && machinesInPlay(heist.castle.dressed).find(({ machine }) => machine === hatch.machine);
    if (!hatch || !run) { ridden.add(heist.clock.beat); return false; }
    // It has gone up to show that it goes, and come down again: from then on it waits for her.
    keepDown(run, hatch);
    if (Math.hypot(hatch.part.at.x - player.x, hatch.part.at.z - player.z) > WAITER_REACH) return false;
    ridden.add(heist.clock.beat);
    const { level } = heist.castle;
    const before = heist.game;
    heist.game = { beat: -1, isOver: false };
    const isBegun = minigames.begin(() => goingUp(hatch, run, level, player, heist.plan!.seed), 1, heist.plan!.seed, ({ seconds }) => {
      heist.game = before;
      heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + seconds };
      heist.guiding = undefined;
    });
    if (isBegun) hud.hide();
    else heist.game = before;
    return isBegun;
  }

  /** A high bridge is let down only for a rope over it, and until whoever walks that has been over; and nobody who leaves finds it so. */
  const isBridgeDown = () => heist.plan?.rope !== undefined && heist.clock.state !== 'done' && heist.clock.beat >= heist.plan.rope.by && heist.clock.beat <= heist.plan.rope.for && !heist.leaving;

  /** The rope is there from the end of the scene that leaves it; and the bridge comes up by itself where nobody has thrown its lever in time. */
  function tendBridge() {
    if (!heist.castle || !heist.plan) return;
    if (heist.plan.rope && heist.clock.beat > heist.plan.rope.by && heist.ropeLeft !== heist.plan.rope) {
      heist.ropeLeft = heist.plan.rope;
      const { strung } = heist.plan.rope;
      // Where he has strung it himself, it is there already.
      if (!heist.castle.ropes.all.some((one) => isSameRope(one, strung))) heist.castle.ropes.leave(strung);
    }
    if (isBridgeDown()) {
      // The lever on the near side let it down: it is over already, and stays so.
      const run = machinesInPlay(heist.castle.dressed).find(({ machine: { name } }) => name === heist.plan!.rope!.bridge);
      const near = LEVERS.find((id) => id !== heist.plan!.rope!.lever)!;
      // Down from the first, though nobody has walked anywhere yet: Bat comes to it over the roofs.
      if (run) levers.come([run], NOWHERE, false);
      if (run && !run.faultOf(near)) run.fail(near, 'jammed');
      if (run?.movedOf(near) !== 1) run?.put(near, 1);
      return;
    }
    for (const run of machinesInPlay(heist.castle.dressed)) if (run.machine.parts.some(({ id }) => id === WINCH) && (run.faultOf(WINCH) === 'shut' || LEVERS.some((id) => run.faultOf(id)))) for (const id of [WINCH, ...LEVERS]) run.mend(id);
  }

  /** Whoever is played, come up to a machine's lever that is still to be thrown, drags it over by its button: up they jump, and hang on it till it goes. */
  function throwLever(player: Player): boolean {
    const found = heist.castle && levers.come(machinesInPlay(heist.castle.dressed).filter(({ machine: { name, parts } }) => !parts.some(({ id }) => id === WINCH) || (name === heist.plan?.rope?.bridge && isBridgeDown())), player, cooksNow(heist.plan!, heist.clock) !== undefined || heist.plan?.rope?.for === heist.clock.beat, SLACK);
    if (!heist.castle || !found || !heist.deeds.offer(pullDeed(`${found.run.machine.name} ${found.lever.id}`, found.lever, found.far)).isDone) return false;
    cue('right');
    const { level } = heist.castle;
    // It is on their way, and no game of the beat's: that is still to come, or is over, as it was before.
    const before = heist.game;
    const own = { beat: -1, isOver: false };
    heist.game = own;
    const isBegun = minigames.begin(() => throwingLever(found, level, player), 1, heist.plan!.seed, ({ seconds }) => {
      heist.game = before;
      heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + seconds };
      heist.guiding = undefined;
    });
    if (isBegun) hud.hide();
    else {
      heist.game = before;
      found.throws();
    }
    return isBegun;
  }

  /** Whoever sleeps by the way is in the picture until they are well away from him. */
  const isBySleeper = () => heist.asleep.some(({ x, y, z, state }) => state !== 'stunned' || !heist.seen || Math.hypot(heist.seen.x - x, (heist.seen.y - y) * 3, heist.seen.z - z) < AWAY_FROM_HIM);

  /** He goes his round on the landing for as long as a beat goes by him, and nobody plays with him or with anything else. */
  function standOnStairs(seconds: number) {
    heist.stairTime += seconds;
    const [lift] = heist.castle ? carriersIn(heist.castle.dressed) : [];
    const isTaken = lift !== undefined && lift.ride.speed > 0 && heist.seen !== undefined && aboutOf(lift, heist.seen).isOn;
    const own = !heist.leaving && !heist.taken && !isBySleeper() && !minigames.isPlaying ? heist.plan?.beats[heist.clock.beat]?.onStairs : undefined;
    if (own && lift && isTaken && !heist.isLifted) heist.stairTime = asLiftSets(own, heightOf(lift), SPEED);
    heist.isLifted = isTaken;
    if (own && heist.castle) setGuardsInPlay({ dressed: heist.castle.dressed, bodies: () => guardOnStairs(own, heist.stairTime), lightOf: () => SLEEPS_IN });
    else if (heist.isOnStairs && !minigames.isPlaying && !heist.taken && !isBySleeper()) setGuardsInPlay(undefined);
    heist.isOnStairs = own !== undefined;
  }

  return { levers, ridden, machinesAgain, leverLeft, placeToThrow, isToGoUp, placeToGoUp, goUp, tendBridge, throwLever, standOnStairs };
}

export type Machines = ReturnType<typeof createMachines>;
