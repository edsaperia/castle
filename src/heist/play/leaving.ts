// Leaving a heist, in play: the offer after a round, to leave or go deeper; leaving, and blown, the scramble out, with
// Dog's ride down on her way; and the end, with what was got away with.
// `createHeistPlay` gives it the heist as it is now.
import type { MinigamePlay } from '../../minigames/play';
import type { LaidTray } from '../../minigames/tray/onPage';
import type { ThingKind } from '../../play/carry';
import type { Player } from '../../player/movement';
import type { CrewName } from '../ask';
import type { Scramble } from '../blown';
import { takenOn } from '../countdown';
import { HEIST } from '../measures';
import { called } from '../places';
import { LINK_KINDS } from './links';
import type { HeistNow } from './now';
import { laden, RIDE_NAME, RIDER, rideFrom, seekRide } from '../ride';
import { routeTo } from '../route';
import { endingWords, furtherIn, inHandWords, leavingBeats, DEEPER, nextRoundThings, offerHeld, offerNext, offerWords, outByWords, roundOf, springerOf, TO_THE_VAULT, vaultNext, offerTaken, outAct, offerWay } from '../rounds';
import type { Tried } from '../tried';
import { outByRope, zipLineOf } from '../zipLine';
import { guideOn, sideFrom } from '../guide';
import type { PlanRoute } from '../plan';
import type { Answer } from '../offering';
import { offered } from '../spoken';
import type { Where } from './where';
import type { HeistHud } from '../hud';

/** Dog's ride keeps so far from what stands on either side, 1.1 m. */
const RIDE_WIDE = 0.55;

/** Within this of the end of one of an offer's ways (a gate, a window, the place further in), in grid units, one is at it: 2 m. */
const OUT_REACH = 1;

/** What leaving needs of the rest of the heist's play, besides the heist itself. */
export interface LeavingTools extends Pick<Where, 'faceTheWay' | 'gather'> {
  hud: HeistHud;
  minigames: Pick<MinigamePlay, 'begin' | 'stop' | 'hold' | 'isHeld' | 'playing'>;
  tried: Tried;
  scramble: Scramble;
  held(): ThingKind[];
  sprung(): CrewName | undefined;
  keptNow(): number;
  placeOf(player: { x: number; y: number; z: number }, room?: string): number | undefined;
  whereEach(): Map<CrewName, number>;
  roomOf(player: Player): string | undefined;
}

export function createLeaving(heist: HeistNow, { hud, minigames, tried, scramble, held, sprung, keptNow, placeOf, whereEach, roomOf, faceTheWay, gather }: LeavingTools) {
  /**
   * After the last beat of a round, `done`: the offer to the crew as a whole, made by the one played, by walking (Ed): their
   * way out, or the way towards the next round's first place. Undefined if either cannot be walked.
   */
  function offerAfter(done: number, player: Player): typeof heist.offer {
    if (!heist.plan || !heist.graph || !heist.playing) return undefined;
    const round = roundOf(heist.plan.beats[done]);
    // Whoever was sprung goes out with the one who let them out.
    const own = heist.playing === heist.plan.friend ? springerOf(heist.plan) : heist.playing;
    const way = (heist.plan.waysOut ?? []).filter((one) => one.who === own && one.round <= round).at(-1);
    const from = placeOf(player, heist.here) ?? placeOf(player);
    const next = heist.plan.beats[done + 1];
    const deeper = from !== undefined && next ? routeTo(heist.graph, from, [next.route.path.at(-1)!]) : undefined;
    const out = from !== undefined && way ? routeTo(heist.graph, from, [way.route.path.at(-1)!]) : undefined;
    if (!out || !deeper) return undefined;
    // Each way named by where it goes, for the two may start through the same door.
    const outBy = outByWords(way!);
    const place = heist.names?.get(next.where.room);
    const [now, inHand] = [held(), takenOn(heist.countdown.left, keptNow())];
    // Of a set, some may be ours already.
    const further = notHeld(nextRoundThings(heist.plan, done), now);
    const { set } = heist.plan;
    const vault = vaultNext(heist.plan, done);
    const view = { title: vault ? TO_THE_VAULT : DEEPER, held: offerHeld(now, sprung(), set && { kind: set.kind, all: set.pieces.length }), next: offerNext(further), time: inHandWords(inHand) };
    return { words: offerWords(now, further, inHand, sprung(), vault && (vault.item ? [vault.item.kind] : [])), view, out, outBy, deeper, deeperTo: place ? called(place) : 'the next room' };
  }

  /** Leaving: the beats from here are each of the crew getting out, after this round; blown, as a scramble. `end` is where the way out ends of the one played, if they are out by it already. */
  function leave(isBlown: boolean, end?: number) {
    if (!heist.plan || !heist.graph || !heist.names) return;
    // Getting out, nobody is kept behind a door that was never opened: the crew unbar what is in their way.
    heist.castle?.greatDoors.open();
    for (const kind of LINK_KINDS) kind.leave?.(heist);
    // Taken, the clock has moved on to the next round's first beat; blown, it is on the beat that was being played.
    const done = isBlown ? Math.min(heist.clock.beat, heist.plan.beats.length - 1) : Math.max(0, heist.clock.beat - 1);
    const round = roundOf(heist.plan.beats[done]);
    // Whoever came to the rescue leaves from there.
    if (heist.taken) heist.taken.home = undefined;
    heist.leaving = { round, rounds: new Set(heist.plan.beats.map(roundOf)).size, isBlown, left: notHeld(furtherIn(heist.plan, heist.clock.beat - 1), held()) };
    // Whoever has yet to be played with what stands in a way is not to be, and the ways out may go by it.
    for (const own of heist.standing.values()) own.open();
    const from = whereEach();
    if (heist.playing && end !== undefined) from.set(heist.playing, end);
    const guide = { graph: heist.graph, storeys: heist.castle!.dressed.storeys, names: heist.names, marks: heist.marks };
    const ways = leavingBeats(heist.plan, round, heist.playing, guide, heist.plan.beats[done]?.hour ?? HEIST.firstHour, from);
    // After a hit with the long shot, down its rope, one after another; blown, or after a miss, the way there was before.
    const zip = isBlown ? undefined : zipLineOf(heist.plan, heist.castle!.ropes);
    const all = zip ? outByRope(ways, zip, guide, from, heist.plan.seed) : ways;
    // Blown, whoever is played runs for it, and the rest are seen to get away after them.
    const outs = isBlown ? all.filter(({ who }) => who === heist.playing) : all;
    if (isBlown) scramble.begin();
    // Blown part way through a beat, that beat is over, as long as it took: what came before still counts against the plan.
    if (isBlown && heist.clock.elapsed > 0 && heist.clock.beat < heist.plan.beats.length) heist.leaving.blownOn = heist.clock.beat;
    if (isBlown && heist.clock.elapsed > 0 && heist.clock.beat < heist.plan.beats.length) heist.clock = { ...heist.clock, beat: heist.clock.beat + 1, took: [...heist.clock.took, heist.clock.elapsed], elapsed: 0 };
    heist.plan = { ...heist.plan, beats: [...heist.plan.beats.slice(0, heist.clock.beat), ...outs] };
    heist.seekingRide = seekRide(heist.plan, heist.graph, heist.castle!.level, heist.clock.beat);
    // Everyone still at their way out (blown before anyone has gone far) is out at once.
    if (!outs.length) heist.clock = { ...heist.clock, state: 'done' };
    else if (isBlown) heist.clock = { ...heist.clock, state: 'running', elapsed: 0 };
    [heist.offer, heist.guiding] = [undefined, undefined];
  }

  /** Deeper it is: the offer is over, and whoever is next begins where it was taken. */
  function goDeeper() {
    [heist.offer, heist.guiding] = [undefined, undefined];
    heist.hasOffered = heist.playing !== undefined && heist.plan?.beats[heist.clock.beat]?.who !== heist.playing;
  }

  /** The end of the heist, after a beat: each who is still inside is seen to get away. */
  function getAway(beat: number, player: Player) {
    // They are seen on the road from the gate.
    heist.castle?.greatDoors.open(true);
    if (!heist.playing) return;
    const others = [...heist.spots.keys()].filter((who) => who !== heist.playing && !heist.away.has(who) && !heist.prisoners.has(who));
    heist.changing = { beat, player, isOn: false, end: { who: heist.leaving ? [heist.playing, ...others] : [...others, heist.playing], isOver: false } };
    heist.arrived = undefined;
  }

  /** Where a blown plan ran out of time, for whoever makes the next. */
  function ranOut(): string {
    const place = heist.leaving?.blownOn === undefined ? undefined : heist.names?.get(heist.plan!.beats[heist.leaving.blownOn].where.room);
    return place ? `That one ran out of time round about ${called(place)}.` : 'That one ran out of time on the way out.';
  }

  /** At the end, what was got away with and what was left. */
  function ending(): string | undefined {
    if (!heist.plan || heist.clock.state !== 'done') return undefined;
    const rounds = heist.leaving?.rounds ?? new Set(heist.plan.beats.map(roundOf)).size;
    return endingWords(held(), heist.leaving?.left ?? [], heist.leaving?.isBlown ?? false, heist.leaving?.round ?? rounds, rounds, sprung());
  }

  /** Whether Dog is on her shield, or winding up to it. */
  const isRiding = () => heist.game !== undefined && !heist.game.isOver && heist.leaving !== undefined && heist.plan?.beats[heist.game.beat]?.game?.name === RIDE_NAME;

  /** A picture of the scramble. `isRidden`: she has come down on her shield, and that was her run. Whether it is over, and the film has them out. */
  function scrambleOn(seconds: number, player: Player, isRidden = false): boolean {
    const now = scramble.tick(seconds, minigames.playing?.isUnstoppable);
    heist.tolls = now.tolls;
    // Wherever they have got to: once they are down, if they are in the air.
    if (!(scramble.left === 0 || isRidden) || !player.standing) return false;
    if (heist.game && !heist.game.isOver) {
      minigames.stop();
      heist.game = { ...heist.game, isOver: true };
    }
    heist.clock = { ...heist.clock, state: 'done', took: [...heist.clock.took, heist.clock.elapsed] };
    getAway(heist.clock.beat, player);
    return true;
  }

  /** Dog's ride down, once it is found: in her beat out, if that has not been gone too far with. */
  function placeRide(share: number) {
    if (!heist.seekingRide && !heist.filmingRide) return;
    // What stands to be played with is no hindrance to it: whatever she would come through is taken away before she does.
    for (const way of heist.shutNow) heist.castle?.shut.delete(way);
    seekOn(share);
    for (const way of heist.shutNow) heist.castle?.shut.add(way);
  }

  function seekOn(share: number) {
    // The camera's line down it is worked out while she walks there.
    if (heist.filmingRide?.work(share)) heist.filmingRide = undefined;
    if (!heist.seekingRide || !heist.plan) return;
    const until = performance.now() + share;
    let now = heist.seekingRide.search.next();
    while (!now.done && performance.now() < until) now = heist.seekingRide.search.next();
    if (!now.done) return;
    const { beat: i } = heist.seekingRide;
    // One who has walked on meanwhile takes it from where they are.
    const found = now.value && i === heist.clock.beat && heist.playing === RIDER && heist.seen ? rideFrom(now.value, heist.seen, roomOf(heist.seen)) : now.value;
    heist.seekingRide = undefined;
    const laid = found?.laid as LaidTray | undefined;
    heist.filmingRide = laid?.film;
    if (laid) for (const own of heist.standing.values()) own.clear?.(({ x, y, z }) => laid.course.points.some((point) => Math.abs(point.y - y) < 0.5 && Math.hypot(point.x - x, point.z - z) < RIDE_WIDE));
    if (found && i >= heist.clock.beat) heist.plan = { ...heist.plan, beats: heist.plan.beats.map((beat, k) => (k === i ? { ...beat, game: laden(found, held()) } : beat)) };
    else if (tried.wants === RIDE_NAME) heist.gone = tried.another() ? 'no place' : 'nowhere';
  }

  /**
   * While the offer stands: the clock waits, and the player walks one way or the other, told of both. Whether that is all
   * of the picture: not once they have taken one of them.
   */
  function standsAtOffer(player: Player, seconds: number): boolean {
    if (!heist.offer || !heist.plan || !heist.castle) return false;
    const room = heist.here = roomOf(player);
    const floor = Math.floor(player.y / 2 + 0.2) + 1;
    const spot = { room, floor, x: player.x, y: -player.z, yaw: player.yaw + heist.looksAside, height: player.y };
    const guide = { graph: heist.graph!, storeys: heist.castle.dressed.storeys, names: heist.names!, marks: heist.marks };
    const isAtEnd = ({ path }: PlanRoute) => Math.hypot(heist.graph!.x[path.at(-1)!] - player.x, heist.graph!.y[path.at(-1)!] + player.z) <= OUT_REACH;
    const end = heist.offer.out.path.at(-1)!;
    const wayAt = sideFrom(heist.offer.byOut?.from ?? { x: spot.x, y: spot.y, facing: spot.yaw }, { x: heist.graph!.x[end], y: heist.graph!.y[end] });
    const byOut = heist.offer.byOut = guideOn(guide, heist.offer.byOut, -1, heist.offer.out, outAct(heist.offer.outBy, wayAt, isAtEnd(heist.offer.out)), spot, seconds).state;
    heist.offer.byDeeper = guideOn(guide, heist.offer.byDeeper, -2, heist.offer.deeper, 'on', spot, seconds).state;
    const isOutside = room === undefined && !heist.castle.dressed.storeys.isInside(heist.castle.dressed.storeys.cellAt(player.x, -player.z));
    const taken = offerTaken({ ...heist.offer.byOut, isAtEnd: isAtEnd(heist.offer.out), isOutside }, { ...heist.offer.byDeeper, isAtEnd: isAtEnd(heist.offer.deeper) });
    if (taken === 'out') {
      leave(false, isOutside ? end : undefined);
      // Nobody has any way left to go: they get away from where they are.
      if (heist.clock.state === 'done') { getAway(Math.max(0, heist.clock.beat - 1), player); return true; }
    }
    else if (taken === 'deeper') goDeeper();
    else {
      const way = offerWay(heist.offer.byOut, heist.offer.byDeeper, heist.offer.outBy, heist.offer.deeperTo);
      heist.toSay = offered(way, byOut.still);
      hud.show(heist.plan, heist.clock, { words: heist.offer.words, mood: 'go', arrived: heist.arrived?.words, pieces: heist.arrived?.pieces, offer: { ...heist.offer.view, way } });
      return true;
    }
    return false;
  }

  /** The offer answered on the plan. Whether the change being played goes on: else another is to begin, at once. */
  function answer(way: Answer): boolean {
    if (!heist.offer || !heist.changing?.isOffer || !heist.seen) return true;
    const { beat, player } = heist.changing;
    if (way === 'out') {
      leave(false);
      // Nobody has any way left to go: they get away from where they are.
      if (heist.clock.state !== 'done') return faceTheWay();
      getAway(beat, player);
      return false;
    }
    goDeeper();
    const next = heist.plan!.beats[heist.clock.beat].who;
    if (!heist.hasOffered) {
      gather(heist.clock.beat, player);
      return faceTheWay();
    }
    heist.hasOffered = false;
    heist.changing = { beat, player, isOn: false, isSeen: true, isFlown: next === 'bat' && heist.flight !== undefined && heist.flown === 'not yet' };
    return false;
  }

  return { offerAfter, standsAtOffer, answer, leave, getAway, ranOut, ending, isRiding, scrambleOn, placeRide };
}

/** What is still to be had less what is held, a piece of a set for a piece: four candlesticks of six held leave two. */
export function notHeld(further: readonly ThingKind[], held: readonly ThingKind[]): ThingKind[] {
  const left = [...held];
  return further.filter((kind) => {
    const at = left.indexOf(kind);
    if (at < 0) return true;
    left.splice(at, 1);
    return false;
  });
}

export type Leaving = ReturnType<typeof createLeaving>;
