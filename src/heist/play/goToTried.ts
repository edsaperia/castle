// What `?try=` in the address goes to (../tried.ts): the heist as it would be at the beat with the minigame that is asked
// for, with who is where, what is taken and what is open by then.
import type { Tried } from '../tried';
import { RIDE_NAME, RIDER } from '../ride';
import { isPrizes, type Table } from '../../minigames/paw/place';
import { LINK_KINDS } from './links';
import { WAITER_TRY } from '../waiterScene';
import { hatchOf } from '../dinner';
import { machinesInPlay } from '../../machines/live';
import { MOUSE_DOOR_TRY } from '../mouseDoor';
import { comesToDoor, VAULT_TRY, vaultOf } from '../vault';
import type { CrewName } from '../ask';
import { gamesIn } from '../friend';
import { shortOf } from '../goingOn';
import type { Spot, HeistNow } from './now';
import type { Where } from './where';
import type { Standings } from './standing';
import type { Begins } from './begins';
import type { Machines } from './machines';
import type { Leaving } from './leaving';

/** In the address, `try=bell`: the beat that lifts Belfry Crag's (bellHook.ts), and not an earlier one with the same game. */
const BELL_TRY = 'bell';
/** `?try=draught`: at the guard who has it in his cup. */
const DRAUGHT_TRY = 'draught';
/** `?try=edge`: Bat, a little before an edge that he goes over on his wings (glides.ts). */
const EDGE_TRY = 'edge';

/** What this needs of the rest of the heist's play, besides the heist itself. */
export interface GoToTriedTools extends Pick<Where, 'spotAt'>, Pick<Standings, 'standThings'>, Pick<Begins, 'flyIn'>, Pick<Machines, 'levers'>, Pick<Leaving, 'leave'> {
  tried: Tried;
  playAs(who?: CrewName, spot?: Spot): void;
}

export function createGoToTried(heist: HeistNow, { tried, spotAt, playAs, standThings, flyIn, levers, leave }: GoToTriedTools) {
  /** The heist as it would be at the beat with a minigame in it: who is where, what is taken, and the player just short of its room. */
  function goToTried(name: string) {
    if (name === RIDE_NAME) return goToRide();
    if (name === WAITER_TRY) return goToWaiter();
    // Mouse's own door is no game of a beat's: it is on the way of hers that opens it. Nor is the vault's, which the last scene goes in by.
    const vault = name === VAULT_TRY ? vaultOf(heist.plan) : undefined;
    const mouses = vault ?? (name === MOUSE_DOOR_TRY ? heist.plan!.doors?.find(({ isMouses }) => isMouses) : undefined);
    const i = vault ? comesToDoor(heist.plan!) : mouses ? mouses.by : heist.plan!.beats.findIndex((beat) => name === BELL_TRY ? isPrizes(beat.game?.laid as Table | undefined) : name === DRAUGHT_TRY ? beat.game?.fed?.cup !== undefined : name === EDGE_TRY ? beat.glide !== undefined : gamesIn(beat).includes(name) || beat.comesIn?.name === name);
    const { game, who, route, comesIn, friend, where, glide } = heist.plan!.beats[i] ?? {};
    // One that its beat begins with, from before the way.
    const isFirst = !mouses && comesIn?.name === name;
    const own = mouses ?? (isFirst ? { room: heist.graph?.room[route?.path[0] ?? -1] } : name === EDGE_TRY ? glide : friend && where ? { room: where.room } : game);
    if (!own || !who || !route || !heist.graph) {
      heist.gone = tried.another() ? 'no place' : 'nowhere';
      return;
    }
    heist.gone = 'there';
    for (const { who: other, route: { path }, item } of heist.plan!.beats.slice(0, i)) {
      const end = path.at(-1)!;
      heist.spots.set(other, spotAt(end, path.at(-2) ?? end));
      const thing = item && heist.things.find(({ at }) => at === item.at);
      if (thing) thing.isTaken = true;
    }
    // And whatever those beats open is open: the links' doors, with their keys handed on, and what stood to be played with.
    for (const kind of LINK_KINDS) kind.backTo?.(heist, i);
    for (const [beat, own] of heist.standing) if (beat < i) own.open();
    heist.hasBrewed = heist.plan!.beats.slice(0, i).some(({ draught }) => draught !== undefined);
    // A few steps before the room, or where the beat begins if that is nearer, facing along the way.
    const into = route.path.findIndex((id) => heist.graph!.room[id] === own.room);
    const at = vault ? 0 : shortOf(heist.graph, route.path, into);
    heist.clock = { state: 'running', beat: i, elapsed: 0, took: heist.plan!.beats.slice(0, i).map(({ target }) => target) };
    if ((comesIn && !isFirst) || heist.plan!.beats.slice(0, i).some((beat) => beat.comesIn)) heist.flown = 'done';
    heist.playing = who;
    heist.met = new Set(heist.spots.keys());
    heist.spots.set(who, spotAt(route.path[at], route.path[Math.min(route.path.length - 1, at + 1)], true));
    playAs(who, heist.spots.get(who));
    // What the scenes before it are played with is done with, and shuts nobody's way.
    standThings();
    if (isFirst && heist.flight) flyIn(false);
  }

  /** The heist as it would be with Mouse in the kitchen, before what she came for, and the dinner going. */
  function goToWaiter() {
    const i = heist.plan!.beats.findIndex(({ dinner }) => dinner?.rides);
    const hatch = heist.castle && hatchOf(heist.castle.dressed);
    if (i < 0 || !hatch || !heist.castle) {
      heist.gone = tried.another() ? 'no place' : 'nowhere';
      return;
    }
    // The castle's machines go once it is drawn: looked for again in the next picture.
    if (!machinesInPlay(heist.castle.dressed).length) return;
    heist.gone = 'there';
    // What she came for is still to be taken.
    for (const [k, { who: other, route: { path }, item }] of heist.plan!.beats.slice(0, i + 1).entries()) {
      heist.spots.set(other, spotAt(path.at(-1)!, path.at(-2) ?? path.at(-1)!));
      const thing = k < i && item && heist.things.find(({ at }) => at === item.at);
      if (thing) thing.isTaken = true;
    }
    heist.clock = { state: 'running', beat: i, elapsed: 0, took: heist.plan!.beats.slice(0, i).map(({ target }) => target) };
    heist.flown = 'done';
    heist.game = { beat: i, isOver: true };
    const lever = hatch.machine.parts.find(({ kind }) => kind === 'lever');
    const found = lever && levers.come(machinesInPlay(heist.castle.dressed), lever.at, true);
    found?.throws();
    // All of it going, as it is once she has seen it go.
    found?.run.tick(5);
    heist.playing = 'mouse';
    heist.met = new Set(heist.spots.keys());
    playAs('mouse', heist.spots.get('mouse'));
  }

  /** The heist as it would be at its end, with everything taken and Dog the first to set off home. */
  function goToRide() {
    const own = heist.plan!.beats.some(({ who }) => who === RIDER);
    if (!own || !heist.graph) {
      heist.gone = tried.another() ? 'no place' : 'nowhere';
      return;
    }
    heist.gone = 'there';
    for (const { who, route: { path }, item } of heist.plan!.beats) {
      const end = path.at(-1)!;
      heist.spots.set(who, spotAt(end, path.at(-2) ?? end));
      const thing = item && heist.things.find(({ at }) => at === item.at);
      if (thing) thing.isTaken = true;
    }
    heist.clock = { state: 'running', beat: heist.plan!.beats.length, elapsed: 0, took: heist.plan!.beats.map(({ target }) => target) };
    heist.flown = 'done';
    heist.playing = RIDER;
    heist.met = new Set(heist.spots.keys());
    heist.seen = undefined;
    leave(false);
    const { route } = heist.plan!.beats.at(heist.clock.beat) ?? {};
    if (route && route.path.length > 1) heist.spots.set(RIDER, spotAt(route.path[0], route.path[1], true));
    playAs(RIDER, heist.spots.get(RIDER));
  }

  return { goToTried };
}

export type GoToTried = ReturnType<typeof createGoToTried>;
