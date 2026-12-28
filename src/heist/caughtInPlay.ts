// Being caught in a heist, in play: who would come for one of the crew if a guard caught them, the guard leading them off,
// the one who comes up behind him (the bonk), and, if nobody comes or comes too late, the cell and the plan's second way
// to whoever springs them (#386: moved out of play.ts as it was). `createHeistPlay` gives it the heist as it is now.
import { setGuardsInPlay } from '../guards/live';
import type { GuardBody } from '../guards/guards';
import { pathLength } from '../guards/navigation';
import { bonking } from '../minigames/bonk/onPage';
import type { MinigamePlay } from '../minigames/play';
import type { CrewName } from './ask';
import { placesToTake, RESCUE, rescuedSeconds, rescueSeconds, seekRescue, shareOf, type CaptureView, type Rescue } from './capture';
import { HEIST } from './measures';
import { goesOnWith, loseTime, sceneStart } from './countdown';
import { HARDNESS, type HardnessChoice } from './hardness';
import type { HeistHud } from './hud';
import { barredNow, shutByLinks, type LinksNow } from './linksInPlay';
import { leastFor, seekLockedUp, springSeconds, withBackup, type LockedUp } from './lockedUp';
import type { Beat, PlanRoute } from './plan';
import type { HeistNow, Spot } from './play';
import { gatePlace, routeTo } from './route';
import type { Slips } from './slips';

/** How lit a guard who sleeps on the floor is: his lantern is by him. */
const SLEEPS_IN = 0.8;

/** What being caught needs of the rest of the heist's play, besides the heist itself. */
export interface CaughtTools {
  hardness: HardnessChoice;
  minigames: Pick<MinigamePlay, 'begin' | 'stop' | 'hold' | 'isHeld' | 'playing'>;
  hud: HeistHud;
  slips: Slips;
  /** The beats in which Mouse has gone up with the dinner. */
  ridden: Set<number>;
  whispered: Set<CrewName>;
  whereEach(): Map<CrewName, number>;
  wayFrom(who: CrewName, beat: number): number;
  spotAt(id: number, other: number, isTowards?: boolean): Spot;
  placeOf(player: { x: number; y: number; z: number }, room?: string): number | undefined;
  linksNow(): LinksNow;
}

export function createCaught(heist: HeistNow, { hardness, minigames, hud, slips, ridden, whispered, whereEach, wayFrom, spotAt, placeOf, linksNow }: CaughtTools) {
  /** Begins to work out who would come for `who`, if a guard caught them in the scene that begins now. */
  function lookForRescue(who: CrewName, round: Rescue['lead']['round'], seed: number) {
    [heist.seekingRescue, heist.rescue, heist.locked, heist.taken, heist.asleep] = [undefined, undefined, undefined, undefined, []];
    const each = whereEach();
    const from = each.get(who);
    if (!heist.graph || !heist.castle || from === undefined) return;
    // Whoever is still in the sky can't come, nor whoever is behind bars.
    for (const one of [who, ...heist.away, ...heist.prisoners.keys(), ...(heist.flight && heist.flown === 'not yet' ? ['bat' as const] : [])]) each.delete(one);
    const [own, { dressed, level }, broken] = [heist.graph, heist.castle, heist.plan!.beats[heist.clock.beat]];
    heist.seekingRescue = (function* () {
      heist.rescue = heist.isNobodyNear ? undefined : yield* seekRescue(own, level, { caught: who, from, to: placesToTake(own, heist.castle!.dungeon?.room, gatePlace(own, heist.castle!.plan.gate), seed), others: each, round, seed });
      // Too late, whoever came is the nearest to the cell as well.
      const others = heist.rescue ? new Map([[heist.rescue.rescuer, each.get(heist.rescue.rescuer)!]]) : each;
      heist.locked = yield* seekLockedUp({ graph: own, dressed, level, names: heist.names!, marks: heist.marks, caught: who, from, others, round, seed, full: new Set(heist.prisoners.values()), barred: new Set(barredNow(linksNow()).keys()), broken, times: HARDNESS[hardness.now].times });
    })();
  }

  function forgetCapture() {
    if (heist.taken) setGuardsInPlay(undefined);
    [heist.seekingRescue, heist.rescue, heist.locked, heist.taken, heist.asleep] = [undefined, undefined, undefined, undefined, []];
  }

  function setPhase(own: NonNullable<typeof heist.taken>, phase: CaptureView['phase']) {
    own.phase = phase;
    globalThis.dispatchEvent?.(new CustomEvent('heist-capture', { detail: captureView() }));
  }

  function captureView(): CaptureView | undefined {
    if (!heist.taken || !heist.graph) return undefined;
    const { caught, rescuer, route, phase, at } = heist.taken;
    const own = (heist.plan?.beats ?? []).flatMap((beat) => (beat.who === caught && beat.item && heist.things.some((one) => one.isTaken && one.at === beat.item!.at) ? [beat.item.kind] : []));
    return { who: caught, rescuer, room: heist.graph.room[route.path.at(-1)!], way: route.path, along: shareOf(heist.graph, route, at()), phase, carrying: own };
  }

  /** He holds them up still in the picture that is cut away from. */
  function holdStill() {
    const guards: readonly GuardBody[] = [...(minigames.playing?.others ?? [])];
    setGuardsInPlay({ dressed: heist.castle!.dressed, bodies: () => guards, lightOf: () => SLEEPS_IN });
  }

  /**
   * Whoever a guard has goes down to a cell, and the plan has its second way (lockedUp.ts): the picture goes over the plan
   * to whoever springs them, shortly before the jail, and the beat that was broken off goes on from there.
   */
  function lockUp(own: LockedUp) {
    if (!heist.castle?.dungeon || !heist.graph || !heist.plan || !heist.seen) return;
    const { dungeon } = heist.castle;
    const { caught, springer, route, cell, beat } = own;
    const [i, from] = [heist.clock.beat, route.path[0]];
    const isLedOff = heist.taken !== undefined;
    if (!isLedOff) heist.had = heist.countdown.left;
    const home = heist.taken ? heist.taken.home : heist.spots.get(springer);
    const broken = heist.plan.beats[i];
    const barred = barredNow(linksNow());
    const on = wayOnFrom(broken, beat.friend!.node, new Set(barred.keys())) ?? broken.route;
    heist.onward = Math.max(0, on.length - (wayOnFrom(broken, from)?.length ?? on.length));
    heist.plan = withBackup(heist.plan, i, beat, on);
    // The guard has been through with them: a barred door that there is no way round is left open. The rest are for later beats now.
    for (const id of [...beat.route.path, ...on.path]) {
      const one = barred.get(id);
      if (!one) continue;
      one.share = 1;
      heist.castle.shut.delete(one.door);
    }
    const doors = shutByLinks(heist.plan);
    heist.doors.forEach((one, k) => {
      const isShut = heist.castle!.shut.delete(one.door);
      one.door = doors[k];
      if (isShut) heist.castle!.shut.add(one.door);
    });
    heist.keys.forEach((one, k) => { one.key = heist.plan!.keys![k]; });
    heist.windows.forEach((one, k) => { one.window = heist.plan!.windows![k]; });
    // Whatever is kept of the beats by their number.
    const moved = (one: number) => (one >= i ? one + 1 : one);
    slips.putIn(i);
    const rides = [...ridden].map(moved);
    ridden.clear();
    for (const one of rides) ridden.add(one);
    heist.standing = new Map([...heist.standing].map(([one, own]) => [moved(one), own]));
    heist.openWays = undefined;
    // Both scenes have their time already, whoever played the one before: the one broken off had it as it began, and this one has only half of its own.
    heist.countdown = { ...heist.countdown, scenes: [...heist.countdown.scenes, sceneStart(heist.plan, i), i + 1] };
    give(Math.max(springSeconds(beat), leastFor(beat) - Math.floor(heist.countdown.left)));
    [heist.game, heist.guiding, heist.arrived] = [undefined, undefined, undefined];
    // The keys that shut them in are on their hook again, whoever had them before.
    dungeon.cells[cell].door.open(0);
    dungeon.keys.hang();
    heist.prisoners.set(caught, cell);
    heist.seenBy.delete(caught);
    whispered.delete(caught);
    const { door } = dungeon.cells[cell];
    heist.taken = { caught, rescuer: springer, route, phase: 'led off', home, at: () => door, isComing: false };
    if (!isLedOff) {
      holdStill();
      setPhase(heist.taken, 'led off');
    }
    setPhase(heist.taken, 'locked up');
    const [first, second = first] = beat.route.path;
    heist.changing = { beat: i - 1, player: { ...heist.seen, standing: true }, isOn: false, isSeen: true, locks: { own, from: { x: heist.graph.x[from], z: -heist.graph.y[from] }, begins: spotAt(first, second, true), nth: slips.now() } };
  }

  /** One of the crew is caught, and led off: the plan has another line for that, whose it is that comes for them, some way behind. */
  function ledAway(own: Rescue) {
    if (!heist.castle || !heist.graph || !heist.plan) return;
    heist.had = heist.countdown.left;
    const [first, second] = own.lead.way;
    const start = { ...first, yaw: Math.atan2(first.x - second.x, first.z - second.z) };
    heist.taken = { caught: own.caught, rescuer: own.rescuer, route: own.route, rescue: own, phase: 'led off', home: heist.spots.get(own.rescuer), at: () => first, isComing: true };
    heist.spots.set(own.rescuer, start);
    holdStill();
    if (heist.seen) heist.changing = { beat: heist.clock.beat, player: heist.seen, isOn: false, bend: { nth: slips.now(), rescue: own } };
    setPhase(heist.taken, 'led off');
  }

  function give(seconds: number) {
    if (seconds <= 0) return;
    heist.countdown = { ...heist.countdown, left: heist.countdown.left + seconds, added: { seconds, ago: 0 } };
    globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { added: seconds, left: heist.countdown.left } }));
  }

  /** Free again: `more` for it, within what `goesOnWith` allows, with so long a way still to go. */
  function goOnWith(more: number, way: number) {
    const { left } = heist.countdown;
    const next = goesOnWith(left + more, heist.had, way / HEIST.pace);
    if (next > left) give(Math.floor(next - left));
    else heist.countdown = { ...heist.countdown, left: next };
  }

  /** Whoever comes is played now. Until the cut to them is over all of it is held still, as it will begin. */
  function comeUpBehind(own: NonNullable<typeof heist.taken>) {
    const coming = own.rescue;
    if (!heist.castle || !heist.graph || !heist.plan || !coming) return;
    const { caught, lead } = coming;
    own.isComing = false;
    const hung = heist.spots.get(caught);
    if (hung) heist.spots.set(caught, { ...hung, y: heist.castle.level.surfaceBelow(hung.x, hung.z, hung.y, hung.y - 1) ?? hung.y });
    const scene = { beat: heist.clock.beat, isOver: false };
    heist.game = scene;
    hud.hide();
    let laid: ReturnType<typeof bonking> | undefined;
    const beat = heist.plan.beats[heist.clock.beat];
    const caughtAt = heist.spots.get(caught);
    /** How much further the beat's way is from a spot than from where they were caught. */
    const further = (at: { x: number; y: number; z: number }) => Math.max(0, (wayOn(beat, at)?.length ?? 0) - (wayOn(beat, caughtAt ?? at)?.length ?? 0));
    give(rescueSeconds(coming));
    minigames.hold((open) => {
      laid = bonking(open, lead, caught, coming.rescuer, () => heist.locked !== undefined);
      own.at = () => laid!.run.guard;
      return laid;
    }, ({ seconds: took }) => {
      scene.isOver = true;
      heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + took };
      const { isFreed, friend, guard } = laid!.run;
      if (!isFreed && heist.locked) return lockUp(heist.locked);
      if (!isFreed) heist.countdown = loseTime(heist.countdown, RESCUE.missed);
      goOnWith(isFreed ? rescuedSeconds(coming, took, further(friend)) : 0, wayOn(beat, friend)?.length ?? 0);
      backTo(own, { x: friend.x, y: heist.castle!.level.surfaceBelow(friend.x, friend.z, friend.y + 0.2, friend.y - 0.6) ?? guard.y, z: friend.z });
      // He sleeps where he fell. Whoever got loose has left theirs behind.
      const { dressed } = heist.castle!;
      heist.asleep = isFreed ? [guard] : [];
      if (isFreed) setGuardsInPlay({ dressed, bodies: () => [guard], lightOf: () => SLEEPS_IN });
      setPhase(own, isFreed ? 'freed on the way' : 'got loose');
    }, true);
    minigames.isHeld = true;
  }

  /** The way on for a beat from a spot: to where it ends, with the last steps to its thing, as before. */
  function wayOn(beat: Beat, at: { x: number; y: number; z: number }): PlanRoute | undefined {
    const from = placeOf(at);
    return from === undefined ? undefined : wayOnFrom(beat, from);
  }
  function wayOnFrom(beat: Beat, from: number, avoid?: ReadonlySet<number>): PlanRoute | undefined {
    const way = heist.graph ? routeTo(heist.graph, from, [beat.route.path.at(-1)!], avoid) : undefined;
    return way && { ...way, length: way.length + beat.route.length - pathLength(heist.graph!, beat.route.path) };
  }

  /** Free again, they go on with their own beat from there, and the picture cuts back to them. */
  function backTo({ caught }: NonNullable<typeof heist.taken>, at: { x: number; y: number; z: number }) {
    if (!heist.plan || !heist.graph) return;
    const beat = heist.plan.beats[heist.clock.beat];
    const route = wayOn(beat, at) ?? beat.route;
    heist.plan = { ...heist.plan, beats: heist.plan.beats.map((one, i) => (i === heist.clock.beat ? { ...one, route } : one)) };
    heist.spots.set(caught, { ...at, yaw: 0 });
    heist.spots.set(caught, { ...at, yaw: wayFrom(caught, heist.clock.beat) });
    heist.cut = { kind: heist.choice !== 'moment' ? heist.choice : 'straight', to: caught, from: heist.playing, side: 'right', isPlaying: false, isTry: false };
    heist.guiding = undefined;
  }

  return { lookForRescue, forgetCapture, setPhase, captureView, lockUp, ledAway, goOnWith, comeUpBehind };
}
