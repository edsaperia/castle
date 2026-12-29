// Between two scenes of a heist, in play: the change that the page plays from one of the crew to the next (scenes/scenes.ts),
// which all others are kinds of (a thing taken, the offer, somebody caught, the end), going on as whoever is next, and the cuts.
import { seenIn } from '../scenes/lootShots';
import { atStake } from '../scenes/lootWords';
import { findPath } from '../../guards/navigation';
import type { Player } from '../../player/movement';
import type { PrototypeMode } from '../../prototypes/mode';
import { isInJump } from '../climbOut';
import { awayByRope, zipLineOf } from '../zipLine';
import { offItsHook } from '../bellHook';
import { untilBrewed } from '../draught';
import { outWords } from '../carryOut';
import { hatchOf } from '../dinner';
import { setGuardsInPlay } from '../../guards/live';
import { minigameNamed } from '../../minigames/minigames';
import type { HardnessChoice } from '../hardness';
import { bearing } from '../guide';
import { chooseCut, CUT_KINDS, HURRIED, wipeFrom, type CutKind } from '../cuts';
import type { CutPhase } from '../cutView';
import type { CrewName } from '../ask';
import { atTheBars, goesOnFrom } from '../friend';
import { endingHeadline, OFFER_RISK, won } from '../rounds';
import type { createOfferChoice } from '../offering';
import { meanwhile } from '../spoken';
import { backupWords, slippedWords, WHY_NOT } from '../scenes/wentWrong';
import { leavesFrom, offerWay, onBoard, progressOf, type Besides } from '../scenes/progress';
import { onSheet, onThePage, simplified, withoutKnots } from '../telling/strokes';
import { floorAt, withWords } from '../telling/board';
import { pagesOf } from '../../castle/pages';
import { opensTheNext } from '../telling/telling';
import type { Told } from '../telling/live';
import { towerOf } from '../scenes/bellTower';
import { awayWords, caughtWords, doneWords, homeWords, oursWords, OVER_THE_WALL } from '../scenes/words';
import type { Cut, HeistMinigames, Spot, HeistNow } from './now';
import type { Change } from '../scenes/scenes';
import type { Slips } from '../slips';
import type { Where } from './where';
import type { Prize } from './prize';
import type { Jail } from './jail';
import type { Machines } from './machines';
import type { Caught } from './caught';
import type { Begins } from './begins';

/** Whoever came to the rescue goes back to where they waited once the player is so far from them, 12 m, and nobody sees them go. */
const OUT_OF_THE_WAY = 6;
/** Whoever is next stands this near to the one before, 2 m, or not beside them at all; and where that one steps to then, to the side and ahead. */
const CLOSE_BY = 1;
/**
 * Tells the page's sounds of a cut: `heist-cut` on the window, its detail the kind (wipe, iris or straight), who from and
 * to, and the phase: 'start', 'switch' (the moment the picture changes: the drum's beat for a straight cut) or 'end'.
 */
const cutCue = ({ kind, from, to }: Cut, phase: CutPhase) => globalThis.dispatchEvent?.(new CustomEvent('heist-cut', { detail: { kind, from, to, phase } }));

/** What this needs of the rest of the heist's play, besides the heist itself. */
export interface BetweenTools extends Pick<Where, 'placeOf' | 'gather' | 'wayFrom' | 'faceTheWay' | 'goOnAs' | 'stepAside' | 'isOnTheWay'>, Pick<Prize, 'loadOf' | 'held'>, Pick<Jail, 'sprung'>, Pick<Machines, 'isToGoUp' | 'leverLeft'>, Pick<Caught, 'comeUpBehind'>, Pick<Begins, 'isToFly' | 'flyIn'>, Pick<Told, 'before' | 'board'> {
  mode: Pick<PrototypeMode, 'isOn'>;
  slips: Slips;
  hardness: HardnessChoice;
  /** The beats done whose minigame was never met, or was gone round. */
  missed: Set<number>;
  answering: ReturnType<typeof createOfferChoice>;
  playAs(who?: CrewName, spot?: Spot): void;
  minigames: HeistMinigames;
}

export function createBetween(heist: HeistNow, { mode, slips, placeOf, hardness, loadOf, held, sprung, gather, missed, answering, wayFrom, faceTheWay, isToGoUp, leverLeft, goOnAs, comeUpBehind, playAs, stepAside, isOnTheWay, minigames, isToFly, flyIn, before, board }: BetweenTools) {
  /**
   * A cut to `to`, once the player stands (never in the air, on a rope or on a wall): its kind by the moment, or as asked.
   * The page then copies the picture and begins it.
   */
  function cutTo(to: CrewName, player: Player, kind?: CutKind) {
    if (!player.standing || !heist.plan) return;
    const at = heist.spots.get(to);
    const beat = heist.plan.beats[heist.clock.beat];
    // The side the next of the crew sets off to, by the first steps of their way as they face.
    const step = beat && beat.who === to && heist.graph ? beat.route.path[Math.min(3, beat.route.path.length - 1)] : undefined;
    const side = at && step !== undefined && heist.graph ? wipeFrom(bearing({ x: at.x, y: -at.z }, at.yaw, { x: heist.graph.x[step], y: heist.graph.y[step] })) : 'right';
    // Leaving, the cuts are quick.
    const chosen = heist.choice !== 'moment' ? heist.choice : kind ?? (heist.leaving ? 'straight' : chooseCut({ to, isFirstMeeting: !heist.met.has(to), left: heist.countdown.left, isSudden: heist.plan.beats[heist.clock.beat - 1]?.kind === 'pick up' }));
    heist.cut = { kind: chosen, to, from: heist.playing, side, isPlaying: false, isTry: false };
  }

  function tryCut() {
    if (!heist.playing || heist.cut || !mode.isOn()) return;
    heist.cut = { kind: heist.choice === 'moment' ? CUT_KINDS[Math.floor(Math.random() * CUT_KINDS.length)] : heist.choice, to: heist.playing, from: heist.playing, side: 'right', isPlaying: false, isTry: true };
  }

  /** Whoever came goes back to where they waited, once the player is gone from there: their own next scene begins where the plan has them. */
  function goHome(player?: Player) {
    if (!heist.taken || heist.taken.phase === 'led off' || heist.taken.phase === 'locked up' || heist.cut || heist.playing === heist.taken.rescuer) return;
    const { rescuer, home } = heist.taken;
    const at = heist.spots.get(rescuer);
    if (home && at && player && Math.hypot(at.x - player.x, at.z - player.z) < OUT_OF_THE_WAY && Math.abs(at.y - player.y) < 1) return;
    if (home) heist.spots.set(rescuer, home);
    heist.taken.home = undefined;
  }

  function changeWith(): Change | undefined {
    if (!heist.changing || heist.changing.isOn || heist.changing.end?.isOver || !heist.plan || !heist.playing || !heist.graph || !heist.names || !(heist.changing.player.standing || heist.changing.bend)) return undefined;
    const { beat, end, player, bend } = heist.changing;
    const { extent } = pagesOf(heist.castle!.dressed);
    const middle = (extent.left + extent.right) / 2;
    /** Where each of them is: the one played as they are, and the rest where they were left. */
    const standsAt = (who: CrewName) => (who === heist.playing ? player : heist.spots.get(who));
    /** What is said where a beat did not go by the plan, and the way that was walked, if that was another than the plan's. */
    // Said with what went wrong first, so that it is a backup for something (#366).
    const backup = () => {
      const [nth, why] = [slips.nthOf(beat), slips.whyOf(beat)];
      const said = nth === undefined ? undefined : backupWords(heist.plan!.seed, nth);
      return said && why ? slippedWords(why, minigameNamed(heist.plan!.beats[beat].game?.name ?? null)?.label, said) : said;
    };
    const besides = (): Besides => {
      const walked = slips.walked(beat);
      const { who, route: { path } } = heist.plan!.beats[beat];
      const off = slips.nthOf(beat) === undefined ? undefined : leavesFrom(walked, path.map((id) => onSheet(heist.graph!.x[id], heist.graph!.y[id])));
      if (!off) return { isSeen: heist.changing!.isSeen };
      // On the floor where they first went another way.
      const floor = floorAt(off.y);
      const own = walked.filter(({ y }) => floorAt(y) === floor).map(({ x, z }) => onSheet(x, -z));
      return { isSeen: heist.changing!.isSeen, bend: { floor, was: { who, line: onThePage(path, heist.graph!, floor).line }, now: { who, line: withoutKnots(simplified(own)) } } };
    };
    if (bend) {
      const { rescue: { rescuer, caught, lead: { way } } } = bend;
      const [from, to] = [heist.taken?.home ?? heist.spots.get(rescuer)!, way[0]];
      const [first, last] = [placeOf(from), placeOf(to)];
      const path = (first !== undefined && last !== undefined && findPath(heist.graph, first, last)) || [];
      // On the floor of the one who was caught, which is where the other comes to.
      const floor = floorAt(player.y);
      const comes = onThePage(path, heist.graph, floor);
      const now = withoutKnots([...(comes.line.length ? comes.line : [onSheet(from.x, -from.z)]), ...simplified(way.map(({ x, z }) => onSheet(x, -z)))]);
      return {
        from: heist.playing, to: rescuer, side: 'right', isLate: false, kind: heist.choice !== 'moment' ? heist.choice : 'wipe', isBend: true, board: board(beat),
        progress: progressOf(heist.plan, beat, (who) => (who === rescuer ? from : standsAt(who)), middle, undefined, { isSeen: true, bend: { isMidway: true, floor, was: { who: caught, line: onThePage(heist.plan.beats[beat].route.path, heist.graph, floor).line }, now: { who: rescuer, line: now } } }),
        words: [[caughtWords(caught), backupWords(heist.plan.seed, bend.nth)].filter(Boolean).join(' '), meanwhile(rescuer).words],
      };
    }
    if (heist.changing.isTake) {
      const { item } = heist.plan.beats[beat];
      return {
        from: heist.playing, to: heist.playing, side: 'right', isLate: false, kind: 'straight', isTake: true, isKept: heist.jingling !== undefined, holds: hardness.isLearning, thing: item && offItsHook(heist.things.find((one) => one.at === item.at), heist.plan.beats[beat], heist.changing.player),
        board: board(beat + 1), progress: progressOf(heist.plan, beat + 1, standsAt, middle, undefined, { isSeen: true }), words: [item && beat === heist.clock.beat ? oursWords(item.kind) : doneWords(heist.plan, beat, heist.names), ''],
      };
    }
    if (end && heist.leaving?.isBlown) {
      return { from: heist.playing, side: 'right', isLate: false, kind: 'straight', isStopped: true, board: board(heist.plan.beats.length), progress: progressOf(heist.plan, heist.plan.beats.length, standsAt, middle, { blownOn: heist.leaving.blownOn }), words: [WHY_NOT, ''] };
    }
    if (end) {
      const { item } = heist.plan.beats[beat];
      const how = heist.leaving ? 'left' : 'prize';
      // The plan as it was before they turned back, with what they never got to.
      const beats = [...heist.plan.beats, ...(heist.made?.beats.slice(heist.plan.beats.filter(({ kind, isBackup }) => kind !== 'out' && !isBackup).length) ?? [])];
      return {
        from: heist.playing, side: 'right', isLate: false, kind: heist.choice !== 'moment' ? heist.choice : 'iris',
        isKept: heist.jingling !== undefined, ...(heist.jingling && !heist.leaving && { says: outWords(heist.jingling.thing.kind, heist.jingling.hasRung) }),
        holds: hardness.isLearning, thing: heist.leaving ? undefined : item && offItsHook(heist.things.find((one) => one.at === item.at), heist.plan.beats[beat], heist.changing.player),
        escapes: end.who.map((who) => ({ who, load: loadOf(who), words: awayByRope(zipLineOf(heist.plan, heist.castle!.ropes), who, awayWords(who)) })),
        board: board(heist.plan.beats.length, undefined, { ...heist.plan, beats }), progress: progressOf({ ...heist.plan, beats }, heist.plan.beats.length, standsAt, middle, {}),
        words: [how === 'prize' ? won(held()) : endingHeadline(held(), false, heist.leaving?.round ?? 1, heist.leaving?.rounds ?? 1, sprung()), homeWords(how, held().length + (sprung() ? 1 : 0), heist.plan.seed, slips.count > 0)],
      };
    }
    if (heist.changing.locks) {
      const { own: { caught, springer, cell }, from, begins, nth } = heist.changing.locks;
      const { door } = heist.castle!.dungeon!.cells[cell];
      const told = before(beat + 1)!;
      const backup = backupWords(heist.plan.seed, nth);
      return {
        from: heist.playing, to: springer, side: 'right', isLate: heist.countdown.left < HURRIED, before: heist.changes, kind: heist.choice !== 'moment' ? heist.choice : 'wipe', isSeen: true, tellsTheWay: true,
        board: backup ? withWords(board(beat + 1, told), backup) : board(beat + 1, told), progress: progressOf(heist.plan, beat + 1, (who) => (who === springer ? begins : standsAt(who)), middle, undefined, { isSeen: true, caught: { who: caught, at: from, to: door, isNew: true } }),
        // That there is a plan for it, and what it is: who comes, and for whom.
        words: [caughtWords(caught), told.words], phrases: [...(backup ? [backup] : []), ...told.phrases.map(({ words }) => words)],
      };
    }
    if (!heist.changing.isOffer && !heist.changing.isFlown && beat >= 0) gather(beat + 1, player);
    if (heist.changing.isOffer && heist.offer) {
      const { item } = heist.plan.beats[beat];
      // Nobody is next yet: the same one goes on, one way or the other.
      const ahead = atStake(heist.plan, beat + 1, heist.names);
      const { next: _, ...far } = progressOf(heist.plan, beat + 1, standsAt, middle, undefined, besides());
      return {
        from: heist.playing, to: heist.playing, side: 'right', isLate: false, kind: heist.choice !== 'moment' ? heist.choice : 'wipe', isOffer: true,
        ...(ahead && { stake: { seen: seenIn(heist.castle!.dressed.storeys, ahead.shown[0].at!, ahead.shown[0].room), kind: ahead.shown[0].kind, turn: ahead.shown[0].turn, words: ahead.words, isPrize: ahead.shown[0].isPrize === true } }),
        holds: hardness.isLearning, thing: item && offItsHook(heist.things.find((one) => one.at === item.at), heist.plan.beats[beat], heist.changing.player), friend: heist.freed,
        board: board(beat + 1), progress: { ...far, offer: { who: heist.playing, out: offerWay(heist.offer.out.path, heist.graph), deeper: offerWay(heist.offer.deeper.path, heist.graph), title: heist.offer.view.title } },
        words: [doneWords(heist.hasBrewed ? heist.plan : untilBrewed(heist.plan), beat, heist.names, missed.has(beat), backup()), heist.offer.words],
        ...(answering.now === 'press' && { tellsTheWay: true, asks: { title: heist.offer.view.title, held: heist.offer.view.held, next: heist.offer.view.next, time: heist.offer.view.time, risk: OFFER_RISK } }),
      };
    }
    const to = heist.plan.beats[beat + 1].who;
    const item = heist.plan.beats[beat]?.item;
    const at = heist.spots.get(to);
    const progress = progressOf(heist.plan, beat + 1, standsAt, middle, undefined, beat < 0 ? { isSeen: heist.changing.isSeen } : besides());
    // Their pawn goes over to where they begin.
    const came = heist.cameFrom?.who === to ? onBoard(heist.cameFrom.at) : undefined;
    heist.cameFrom = undefined;
    // The first time that somebody is on their way to the bells, those are seen first.
    const tower = !heist.leaving && heist.plan.beats.findIndex(({ where }) => where.room === heist.castle!.dressed.bells?.room) === beat + 1 ? towerOf(heist.castle!.dressed.bells!, heist.plan.beats[beat + 1], heist.graph) : undefined;
    // One scene opens the next before our eyes: that was told with it, and there is no plan between.
    const isOpened = !heist.leaving && opensTheNext(heist.plan, beat);
    const told = before(beat + 1)!;
    return {
      ...(tower && { tower }),
      // Out of the chest that she came in, the first time that she is seen, if she is there still; and not on another try, whose opening is short.
      ...(heist.chest && to === 'mouse' && !heist.leaving && !heist.met.has(to) && !heist.isShort && at && isInJump(heist.chest, at) && { climbsOutOf: heist.chest }),
      from: heist.playing, to, side: at ? wipeFrom(wayFrom(to, beat + 1) - at.yaw) : 'right', isLate: heist.countdown.left < HURRIED, before: heist.changes,
      // Leaving, straight on to the next who is still inside.
      kind: heist.choice !== 'moment' ? heist.choice : heist.leaving ? 'straight' : chooseCut({ to, isFirstMeeting: !heist.met.has(to), left: heist.countdown.left, isSudden: false }),
      isSeen: heist.changing.isSeen, isFlown: heist.changing.isFlown, isStraightOn: isOpened, tellsTheWay: heist.changing.isSeen && answering.now === 'press',
      holds: hardness.isLearning, thing: heist.leaving || heist.changing.isSeen ? undefined : item && heist.things.find((one) => one.at === item.at && !one.isShown),
      ...(!heist.leaving && !heist.changing.isSeen && heist.freed ? { friend: heist.freed } : {}),
      // Whoever has walked out is seen to be away.
      ...(heist.leaving && { escapes: [{ who: heist.playing, load: loadOf(heist.playing), words: awayByRope(zipLineOf(heist.plan, heist.castle!.ropes), heist.playing, awayWords(heist.playing)) }] }),
      board: board(beat + 1, isOpened ? undefined : told), progress: came ? { ...progress, pawns: progress.pawns.map((one) => (one.who === to ? { ...one, from: came } : one)) } : progress,
      words: [beat < 0 ? OVER_THE_WALL : doneWords(heist.hasBrewed ? heist.plan : untilBrewed(heist.plan), beat, heist.names, missed.has(beat), backup()), isOpened ? told.phrases[0].words : told.words],
      ...(!isOpened && { phrases: told.phrases.map(({ words }) => words) }),
    };
  }

  function goOn(): void {
    // Seen to come out, they are where that has left them.
    if (heist.freed) heist.spots.set(heist.freed.who, heist.freed.to);
    if (heist.freed && heist.castle?.dungeon && heist.freed.who === heist.plan?.friend) heist.castle.dungeon.things.isGone = true;
    if (!heist.changing || heist.changing.isOn || !heist.plan || !heist.seen) return;
    heist.changing.isOn = true;
    if (heist.changing.isTake) {
      // Turned from the table to the way on, or to the lever or the waiter.
      faceTheWay(leverLeft()?.at ?? (isToGoUp() ? hatchOf(heist.castle!.dressed)?.part.at : undefined));
      heist.guiding = undefined;
      return;
    }
    if (heist.changing.bend) {
      // Held still under the plan, as it will begin.
      const { rescuer } = heist.changing.bend.rescue;
      goOnAs(rescuer, heist.seen);
      heist.met.add(rescuer);
      heist.guiding = undefined;
      if (heist.taken?.isComing) comeUpBehind(heist.taken);
      return;
    }
    if (heist.changing.isOffer || heist.changing.isFlown) return;
    if (heist.changing.locks) {
      const { own: { caught, springer, cell }, begins } = heist.changing.locks;
      setGuardsInPlay(undefined);
      heist.spots.set(caught, atTheBars(heist.castle!.dungeon!, cell, heist.castle!.level));
      heist.spots.set(springer, begins);
      heist.playing = springer;
      playAs(springer, begins);
      heist.met.add(springer);
      return;
    }
    const { who } = heist.plan.beats[heist.changing.beat + 1];
    const at = heist.spots.get(who);
    if (at) heist.spots.set(who, { ...at, yaw: wayFrom(who, heist.changing.beat + 1) });
    if (heist.leaving && heist.playing) heist.away.add(heist.playing);
    const [before, isBeside] = [heist.playing, at !== undefined && Math.hypot(at.x - heist.seen.x, at.z - heist.seen.z) < CLOSE_BY && Math.abs(at.y - heist.seen.y) < 0.3];
    const beside = heist.spots.get(who);
    // Just let out, they are a few steps on their way already.
    const { graph, castle, freed } = heist;
    const on = at && freed?.who === who && graph && castle ? goesOnFrom(at, heist.plan.beats[heist.changing.beat + 1].route.path.map((id) => ({ x: graph.x[id], z: -graph.y[id] })), castle.level) : undefined;
    if (on) heist.spots.set(who, on);
    goOnAs(who, heist.seen);
    if (before && before !== who && isBeside) heist.spots.set(before, stepAside(heist.spots.get(before)!, beside!));
    // Nor in the way that the next is to go: beside it, and turned to whoever comes.
    else if (before && before !== who && isOnTheWay(heist.spots.get(before)!, heist.changing.beat + 1)) heist.spots.set(before, stepAside(heist.spots.get(before)!, heist.spots.get(before)!));
    heist.met.add(who);
    if (who === 'mouse') heist.isShort = false;
    heist.guiding = undefined;
  }

  function changed(): void {
    if (heist.changing?.end) {
      for (const who of heist.changing.end.who) heist.away.add(who);
      heist.changing.end.isOver = true;
    } else if (heist.changing?.bend) {
      heist.changing = undefined;
      minigames.isHeld = false;
    } else {
      heist.freed = undefined;
      if (!heist.changing?.isOffer && !heist.changing?.isTake) heist.changes++;
      const wasFlown = heist.changing?.isFlown;
      heist.changing = undefined;
      if (wasFlown && heist.seen) cutTo('bat', { ...heist.seen, standing: true });
    }
  }

  function beginCut(): void {
    if (!heist.cut || heist.cut.isPlaying) return;
    heist.cut.isPlaying = true;
    cutCue(heist.cut, 'start');
    if (!heist.cut.isTry && heist.seen) {
      goOnAs(heist.cut.to, heist.seen);
      heist.met.add(heist.cut.to);
      heist.guiding = undefined;
      if (isToFly() && heist.clock.state !== 'done') flyIn(true);
    }
  }

  function cutPhase(phase: CutPhase): void {
    if (!heist.cut) return;
    cutCue(heist.cut, phase);
    if (phase === 'end') {
      if (heist.flown === 'flying') minigames.isHeld = false;
      heist.cut = undefined;
    }
  }

  return { tryCut, goHome, changeWith, goOn, changed, beginCut, cutPhase };
}

export type Between = ReturnType<typeof createBetween>;
