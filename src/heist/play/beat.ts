// A beat of a heist as it is played: what its player comes to, in the order it is looked for, whether it is done, and what
// comes of the picture it ends in (the end, the offer, what was taken, the next of the crew).
import { kindOf } from '../beats';
import { tick } from '../clock';
import { beginsAt } from '../watches';
import { isPrizes, type Table } from '../../minigames/paw/place';
import { LINK_KINDS } from './links';
import { reachOf } from '../inReach';
import { SLACK } from '../../deeds/deed';
import { takeDeed } from '../walkDeeds';
import { meetsGuard } from '../stairGuard';
import { onwardSeconds } from '../lockedUp';
import { called } from '../places';
import { cue } from '../guide';
import { isRoundEnd } from '../rounds';
import { ARRIVED, type Prize } from './prize';
import type { Player } from '../../player/movement';
import type { HeistNow } from './now';
import type { Slips } from '../slips';
import type { Begins } from './begins';
import type { Standings } from './standing';
import type { Machines } from './machines';
import type { Jail } from './jail';
import type { Caught } from './caught';
import type { Asleep } from './asleep';
import type { Counting } from './counting';
import type { Leaving } from './leaving';
import type { Between } from './between';
import type { Told } from '../telling/live';

/** What this needs of the rest of the heist's play, besides the heist itself. */
export interface BeatPlayTools extends Pick<Begins, 'beginGame' | 'playAt'>, Pick<Standings, 'linksNow'>, Pick<Machines, 'throwLever' | 'goUp' | 'isToGoUp' | 'leverLeft'>, Pick<Jail, 'springs'>, Pick<Caught, 'goOnWith' | 'setPhase'>, Pick<Prize, 'takeSet' | 'isWellIn' | 'walkItOut'>, Pick<Asleep, 'nodOff'>, Pick<Counting, 'count'>, Pick<Leaving, 'getAway' | 'offerAfter'>, Pick<Between, 'goHome'>, Pick<Told, 'wantsThePlan'> {
  /** Whether the door of a room is shut before them yet (`play/latched.ts`). */
  isShutBefore(room: string, here: string | undefined): boolean;
  /** The beats done whose minigame was never met, or was gone round. */
  missed: Set<number>;
  slips: Slips;
}

export function createBeatPlay(heist: HeistNow, { beginGame, isShutBefore, playAt, linksNow, throwLever, goUp, springs, goOnWith, setPhase, takeSet, isWellIn, isToGoUp, leverLeft, walkItOut, nodOff, count, missed, slips, getAway, offerAfter, goHome, wantsThePlan }: BeatPlayTools) {
  /**
   * A beat, in a picture of it: what begins as its player comes to it, whoever is let out, what is taken, and whether it is
   * done by now. Whether that is all of the picture: a minigame has begun, or something is to be seen.
   */
  function playBeat(player: Player, room: string | undefined, seconds: number): boolean {
    if (!heist.plan || !heist.castle) return false;
    const beatBefore = heist.clock.beat;
    const beat = heist.plan.beats[beatBefore];
    // The guard on the stairs is met besides whatever else the beat has, which may still come.
    if (heist.game?.isMeeting && heist.game.isOver && (heist.taken ? heist.taken.phase !== 'led off' && heist.taken.phase !== 'locked up' : !heist.rescue)) heist.game = undefined;
    if (beat.onStairs && heist.metOnStairs !== heist.clock.beat && meetsGuard(beat.onStairs, heist.castle.dressed, room, player)) {
      heist.metOnStairs = heist.clock.beat;
      beginGame({ name: 'evade', ...beat.onStairs }, true);
      if (!heist.game!.isOver) return true;
    }
    if (beat.game && heist.game?.beat !== heist.clock.beat && beginsAt(beat.game, room, player) && !isShutBefore(beat.game.room, room)) {
      beginGame(beat.game);
      if (!heist.game!.isOver) return true;
    }
    for (const kind of LINK_KINDS) kind.toBegin?.(heist, seconds);
    // At the links: a scene begun at one is all of the picture; else what is done to them by coming up to them.
    for (const scene of LINK_KINDS.flatMap((kind) => kind.scenes?.(heist, player) ?? [])) if (playAt(scene)) return true;
    for (const kind of LINK_KINDS) kind.play?.(linksNow(), player, seconds);
    if (throwLever(player)) return true;
    if (goUp(player)) return true;
    // Whoever is locked up is let out by the keys on their board, and then at their door.
    const isFree = springs(beat, player, seconds);
    if (isFree === undefined) return true;
    if (isFree && beat.isBackup && heist.taken) {
      goOnWith(onwardSeconds(heist.onward), heist.plan.beats[heist.clock.beat + 1].route.length);
      setPhase(heist.taken, 'sprung');
    }
    // A thing is taken by its button beside it, once they are up to it.
    const thing = beat.item && heist.things.find(({ at }) => at === beat.item!.at);
    // The crown is lifted off its hook in the steady paw, and is in Fox's paws as that is over.
    const isLifted = beat.game?.name === 'paw' && isPrizes(beat.game.laid as Table | undefined) && heist.game?.beat === heist.clock.beat && heist.game.isOver;
    const far = thing && !thing.isTaken && !isLifted ? reachOf(player, thing.at, heist.castle.level) : Infinity;
    if (thing && !thing.isTaken && (isLifted || (far <= SLACK && heist.deeds.offer(takeDeed(`${heist.clock.beat}`, thing.at, far)).isDone))) {
      thing.isTaken = true;
      // It is seen to be taken as a beat ends. Where there is more to do in the same one, now.
      if (beat.dinner?.rides || leverLeft()) {
        thing.isShown = true;
        // There still, until paws are on it.
        thing.carried = { ...thing.at, turn: thing.turn ?? 0, size: 1 };
        heist.changing = { beat: heist.clock.beat, player, isOn: false, isTake: true };
        return true;
      }
    }
    takeSet(player);
    // The countdown, not the running total, blows the plan.
    // A beat in which a link's key comes to somebody is done only once it has.
    const handed = LINK_KINDS.map((kind) => kind.handed?.(heist)).find((one) => one !== undefined);
    // Out with the great prize, not in its doorway, but once they are well in.
    const isInDoorway = heist.jingling !== undefined && beat.kind === 'out' && !isWellIn(player, room === beat.where.room, seconds);
    // Nor is the kitchen's before the dinner's lever is thrown: one player was sent for it, took what lay on the table, and was somebody else (#574).
    const isDone = !leverLeft() && !isToGoUp() && !isInDoorway && kindOf(beat.kind).isDone(beat, { room, hasItem: thing?.isTaken ?? false, opened: LINK_KINDS.some((kind) => kind.isOpened?.(heist)), handed, isGameOver: heist.game?.beat === heist.clock.beat && heist.game.isOver && !heist.game.isMeeting, isFree }) && (beat.hand === undefined || (handed ?? 0) >= beat.hand);
    if (isDone) walkItOut(thing, player, room);
    heist.clock = tick(heist.plan, heist.clock, seconds, isDone, Infinity);
    // Once the beat with a link's shot is done, its room's lamps are out, and stay out.
    for (const kind of LINK_KINDS) kind.ticked?.(linksNow());
    nodOff(room);
    // Not in the picture a beat ends in: the next scene's time is added once the player is in it, where they see it added.
    if (heist.clock.beat === beatBefore) count(seconds);
    return false;
  }

  /**
   * What comes of the picture that a beat ends in, if this is one: its place said, and then the end, the offer, what was
   * taken seen, or the next of the crew. Whether that is all of the picture.
   */
  function endBeat(beatBefore: number, wasRunning: boolean, player: Player): boolean {
    if (!heist.plan) return false;
    // Only on the picture a beat ends in: once the heist is over, there is no beat to read.
    if (wasRunning && (heist.clock.beat !== beatBefore || heist.clock.state === 'done')) {
      // A door that was to be unbarred in it is open, however they got on: whoever it was for would be stuck before it.
      for (const kind of LINK_KINDS) kind.ended?.(heist, beatBefore);
      if (heist.plan.beats[beatBefore].game && heist.game?.beat !== beatBefore) {
        missed.add(beatBefore);
        slips.note(beatBefore, 'passed');
      }
      // A beat done: its place said for a moment, the bigger moment.
      const place = heist.names!.get(heist.plan.beats[beatBefore].where.room);
      // But the beat that the plan was blown on was not done.
      // Nor is halfway a place to have come to: the way goes on.
      if (heist.leaving?.blownOn === beatBefore || heist.plan.beats[beatBefore].isHalfway) heist.arrived = undefined;
      else {
        heist.arrived = { words: place ? `${called(place)[0].toUpperCase()}${called(place).slice(1)}` : 'There', left: ARRIVED };
        cue('arrived');
      }
      // The end of the heist: each of them getting away, whoever has the great prize last, but for those already seen to.
      if (heist.clock.state === 'done' && heist.playing) {
        getAway(beatBefore, player);
        return true;
      }
      // The end of a round, and another after it: the offer to leave or go deeper.
      if (heist.clock.state === 'running' && !heist.leaving && isRoundEnd(heist.plan, beatBefore)) heist.offer = offerAfter(beatBefore, player);
      if (heist.offer) {
        heist.changing = { beat: beatBefore, player, isOn: false, isOffer: true };
        return true;
      }
    }
    // The same one goes on, and there is something to tell of that: over the plan, as of anybody.
    if (wasRunning && heist.clock.state === 'running' && heist.clock.beat > beatBefore && !heist.offer && heist.plan.beats[heist.clock.beat]?.who === heist.playing && wantsThePlan(heist.clock.beat)) {
      heist.changing = { beat: beatBefore, player, isOn: false };
      heist.arrived = undefined;
      return true;
    }
    // Taken, and straight on: what one came for is seen to be taken, though nobody else is next.
    const got = wasRunning && heist.clock.state === 'running' && heist.clock.beat > beatBefore && !heist.offer && heist.plan.beats[heist.clock.beat]?.who === heist.playing ? heist.plan.beats[beatBefore].item : undefined;
    if (got && heist.things.some((one) => one.at === got.at && one.isTaken && !one.isShown)) {
      heist.changing = { beat: beatBefore, player, isOn: false, isTake: true };
      return true;
    }
    // The next beat is somebody else's: the player goes on as them, the place just reached still said.
    const next = heist.plan.beats[heist.clock.beat]?.who;
    if (heist.playing && next && next !== heist.playing && heist.clock.state === 'running') {
      goHome();
      // Not the beat before this picture: at an offer the clock went on some pictures ago, and that scene's end was seen then.
      heist.changing = { beat: heist.clock.beat - 1, player, isOn: false, isSeen: heist.hasOffered, isFlown: next === 'bat' && heist.flight !== undefined && heist.flown === 'not yet' && !heist.leaving };
      heist.hasOffered = false;
      heist.arrived = undefined;
      return true;
    }
    return false;
  }

  return { playBeat, endBeat };
}

export type BeatPlay = ReturnType<typeof createBeatPlay>;
