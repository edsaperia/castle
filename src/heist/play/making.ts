// From a castle to the heist's plan, in play: what is looked for while the player is on their way in, the plan told
// (../wholePlan.ts), and its minigames placed a few milliseconds a picture as the heist goes on (#267).
import type { Player } from '../../player/movement';
import { givenMore, sceneSeconds } from '../countdown';
import { startsOf } from '../fromAnswer';
import type { Tried } from '../tried';
import { placeScenes } from '../watches';
import { last, linkedPlanSteps } from '../wholePlan';
import { withDarkLink } from '../links';
import { findBatsWayIn } from '../batRope';
import { findOpeningClimb, OPENING_ROUND, startsOver } from '../openingClimb';
import { paced, type HardnessChoice } from '../hardness';
import { marksOf, nameRooms } from '../places';
import type { Beat, Plan, Start } from '../plan';
import { withoutEmpty } from '../leftOut';
import { lastTouches } from '../cutShort';
import type { HeistMinigames, HeistNow } from './now';
import type { HeistHud } from '../hud';
import type { Where } from './where';
import type { Standings } from './standing';

/** Each picture gives at least so long, in milliseconds, to looking for the bat's way down, which the plan waits for. */
const SEEKING_SHARE = 9;

/** What this needs of the rest of the heist's play, besides the heist itself. */
export interface MakingTools extends Pick<Where, 'hasSetOut'>, Pick<Standings, 'standThings' | 'showInPlay'> {
  hud: HeistHud;
  tried: Tried;
  reset(isAgain?: boolean): void;
  hardness: HardnessChoice;
  minigames: HeistMinigames;
}

export function createMaking(heist: HeistNow, { hud, tried, hasSetOut, reset, hardness, standThings, minigames, showInPlay }: MakingTools) {
  /**
   * What is looked for before there is a plan, a share of each picture at a time: the ways cleared of furniture, the climb
   * that the heist opens with, the bat's way in, and then the plan itself (wholePlan.ts). Whether it was at that.
   */
  function seekPlan(player: Player, before: string | undefined, now: number, share: number): boolean {
    if (!heist.castle || !heist.graph || !(heist.clearing || heist.seeking || heist.seekingFlight)) return false;
    const wait = () => { hud.show(undefined, heist.clock, undefined, before); return true; };
    if (heist.clearing?.(share)) {
      heist.clearing = undefined;
      heist.seeking = findOpeningClimb(heist.castle, heist.graph, startsOf(heist.castle.dressed, heist.graph).find(({ who }) => who === 'fox'), OPENING_ROUND, heist.castle.plan.seed);
    } else if (heist.seeking) {
      let sought = heist.seeking.next();
      while (!sought.done && performance.now() < now + share) sought = heist.seeking.next();
      if (!sought.done) return wait();
      const { value } = sought;
      [heist.seeking, heist.openingClimb] = [undefined, value];
      heist.seekingFlight = findBatsWayIn(heist.castle, heist.graph, startsNow(), heist.castle.plan.seed);
    } else if (heist.seekingFlight) {
      let sought = heist.seekingFlight.next();
      while (!sought.done && performance.now() < now + Math.max(SEEKING_SHARE, share)) sought = heist.seekingFlight.next();
      if (!sought.done) return wait();
      [heist.seekingFlight, heist.flight] = [undefined, sought.value];
      // The same steps as the timeline page's (wholePlan.ts).
      heist.made = last(linkedPlanSteps(heist.castle, heist.graph, startsNow(), heist.flight))?.plan;
      heist.names = nameRooms(heist.castle.dressed);
      heist.marks = marksOf(heist.castle.dressed, heist.made?.signs);
      heist.placing = heist.made && placeScenes(heist.made, heist.castle.dressed, heist.castle.level, heist.names, heist.graph, { seen: tried.seen(), wants: tried.wants });
      // The castle has been cleared since the starts were found, so that a spot in the furniture has given way to
      // another. Whoever has set out meanwhile is left where they are.
      const isOnTheWay = before === undefined && hasSetOut(player);
      heist.starts = heist.made?.starts ?? [];
      reset(!isOnTheWay);
    }
    return wait();
  }

  /** Whether beat `i` of the plan is begun, and so left as it is by what is placed since. */
  const isBegun = (i: number) => heist.clock.state !== 'waiting' && i <= heist.clock.beat;

  /**
   * Whether beat `i` is to be as `now` has it, with what has been placed since: not begun; or being played, by the same way,
   * with no minigame begun in it and the rooms of its minigames not come to (#267).
   */
  function isToGive(i: number, now: Beat | undefined) {
    const was = heist.plan!.beats[i];
    if (!now || was.kind === 'out') return false;
    if (!isBegun(i)) return true;
    if (i !== heist.clock.beat || heist.clock.state !== 'running' || !now.game || heist.game?.beat === i) return false;
    if (was.where.room !== now.where.room || was.route.path.length !== now.route.path.length || was.route.path.some((node, k) => node !== now.route.path[k])) return false;
    const isCome = (room: string) => heist.here === room || (heist.beenIn.beat === i && heist.beenIn.rooms.has(room));
    return !isCome(now.game.room) && !(was.game && isCome(was.game.room));
  }

  /** A beat still to be played is given the minigame placed for it so far, as soon as it is placed (#267). */
  function giveSoFar(made: Plan) {
    const { beats } = paced(made, hardness.times);
    const toGive = heist.plan!.beats.flatMap((beat, i) => (beats[i]?.game && beats[i].game !== beat.game && beat.route.path.length === beats[i].route.path.length && beat.route.path.every((node, k) => node === beats[i].route.path[k]) && isToGive(i, beats[i]) ? [i] : []));
    if (!toGive.length) return;
    const [scene] = heist.countdown.scenes.slice(-1);
    const given = scene === undefined ? 0 : sceneSeconds(heist.plan!, scene);
    heist.plan = { ...heist.plan!, beats: heist.plan!.beats.map((beat, i) => (toGive.includes(i) ? beats[i] : beat)) };
    // And to the plan that the heist is paced from again, by another hardness or as it starts again: else those are lost.
    if (heist.made) heist.made = { ...heist.made, beats: heist.made.beats.map((beat, i) => (toGive.includes(i) ? made.beats[i] : beat)) };
    standThings();
    if (scene !== undefined) heist.countdown = givenMore(heist.countdown, sceneSeconds(heist.plan, scene) - given);
  }

  /** Minigames are placed while the heist goes on, for it takes a phone a while; a beat already begun is left as it is. */
  function placeMore(share: number) {
    if (!heist.placing || !heist.plan) return;
    const until = performance.now() + share;
    let now = heist.placing.next();
    let soFar: Plan | undefined;
    while (!now.done && performance.now() < until) {
      soFar = now.value ?? soFar;
      now = heist.placing.next();
    }
    if (!now.done) {
      soFar = now.value ?? soFar;
      if (soFar) giveSoFar(soFar);
      return;
    }
    heist.placing = undefined;
    // With its shots placed, a room whose lamps one shoots out for another to cross (links.ts).
    heist.made = heist.graph && heist.castle ? withDarkLink(now.value, heist.graph, heist.castle.dressed.lamps) : now.value;
    if (heist.castle && heist.graph && heist.names) {
      // A scene that came to nothing is left out, and nobody goes back the way another came, for as long as nobody has set out: from then on the plan has the scenes it has.
      const isBegun = heist.clock.state !== 'waiting' || Boolean(tried.wants || heist.game || minigames.playing);
      const guide = { graph: heist.graph, storeys: heist.castle.dressed.storeys, names: heist.names, marks: marksOf(heist.castle.dressed, heist.made.signs) };
      const { beats } = heist.made;
      heist.made = lastTouches(isBegun ? heist.made : withoutEmpty(heist.made, guide), guide, heist.castle.dressed, heist.castle.level, isBegun);
      if (heist.made.beats !== beats) {
        heist.marks = marksOf(heist.castle.dressed, heist.made.signs);
        return reset(false);
      }
    }
    const { beats } = paced(heist.made, hardness.times);
    const darks = heist.made.darks?.filter(({ by }) => !isBegun(by));
    const [scene] = heist.countdown.scenes.slice(-1);
    const given = scene === undefined ? 0 : sceneSeconds(heist.plan, scene);
    // Leaving, the beats still to come are the ways out, which have no minigames.
    heist.plan = { ...heist.plan, beats: heist.plan.beats.map((beat, i) => (isToGive(i, beats[i]) ? beats[i] : beat)), ...(heist.made.signs && { signs: heist.made.signs }), ...(heist.made.dozers && { dozers: heist.made.dozers }), ...(heist.made.doors && heist.made.doors.every(({ by }, k) => k < (heist.plan!.doors?.length ?? 0) || !isBegun(by)) && { doors: heist.made.doors }), ...(heist.made.rope && !isBegun(heist.made.rope.for) && { rope: heist.made.rope }), ...(darks?.length ? { darks } : {}) };
    // The scenes past the guards have shields by their ways out.
    if (heist.castle) {
      heist.marks = marksOf(heist.castle.dressed, heist.plan.signs);
      showInPlay();
    }
    standThings();
    // A scene that has had its time already is given that of a minigame placed in it since.
    if (scene !== undefined) heist.countdown = givenMore(heist.countdown, sceneSeconds(heist.plan, scene) - given);
  }

  /** Where each of them starts, with the fox in at the window it climbs to. */
  function startsNow(): Start[] {
    const own = startsOf(heist.castle!.dressed, heist.graph!);
    return heist.openingClimb && heist.openingClimb !== 'looking' ? startsOver(own, heist.openingClimb, heist.graph!) : own;
  }

  return { seekPlan, placeMore };
}

export type Making = ReturnType<typeof createMaking>;
