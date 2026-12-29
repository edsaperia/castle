// The last scene of a castle that has a strongroom (#407, docs/STRONGROOM.md; a player reads *vault*): whoever goes in is to be
// at its great door as it opens. In Owlscar that is as the star clock strikes twelve, which Mouse has set going: it is put
// on so that it strikes about as they get there, and the door stands open for as long as it does. Too late, it strikes
// again soon after, though not for so long. In Bearbridge it is once Dog
// has stopped the mill, whose river stands before it (millStop.ts). The door itself is the castle's (`src/castle/strongroom.ts`).
import { putTogether, trainIn, trainOf } from '../castle/machines/clockTrain';
import { putLantern } from '../castle/doorLantern';
import { OPENS, strongroomIn } from '../castle/strongroom';
import type { DressedCastle } from '../castle/dressCastle';
import { hastenOn, strikeTwelveIn, untilItStrikes } from '../machines/clock';
import { machinesInPlay } from '../machines/live';
import { pathLength } from '../guards/navigation';
import { isVaultInHeists } from '../recipe/recipe';
import { HAND_WHEEL, millIn } from '../minigames/sluice/place';
import type { LinkKind } from './linksInPlay';
import type { HeistNow } from './play/now';
import { metres } from '../scale';
import { HEIST } from './measures';
import type { Beat, LinkDoor, Plan } from './plan';
import { VAULT_LINES, type VaultLines } from './vaultWords';

/** By this name an address asks for a heist that begins at its last scene, all the way of it: `?heist&try=vault`. */
export const VAULT_TRY = 'vault';

/** The strongroom's door in a plan's own terms, for the beat that goes in: opened by that beat itself, until a scene is put in that sets going what opens it. */
export function vaultDoor(dressed: DressedCastle, beats: readonly Beat[]): LinkDoor[] {
  const place = strongroomIn(dressed);
  const goesIn = place ? beats.findIndex(({ where, kind }) => kind !== 'out' && where.room === place.room) : -1;
  const opener = dressed.storeys.plan.recipe.strongroom;
  if (!place || goesIn < 0 || !isVaultInHeists(opener)) return [];
  const { at: [x, y, z], out: [ox, oy], half, high, thick, room, other } = place.door;
  return [{ at: [x, y, z], out: [ox, oy], half, high, thick, room, other, by: goesIn, for: goesIn, lock: 'strongroom', opener }];
}
export const isVault = ({ lock }: Pick<LinkDoor, 'lock'>): boolean => lock === 'strongroom';
export const vaultOf = (plan: Pick<Plan, 'doors'> | undefined): LinkDoor | undefined => plan?.doors?.find(isVault);

/** It strikes so many seconds after they would be there at a walk; and again so soon, for whoever missed it. */
export const STRIKES = { spare: 7, least: 9, again: 18 } as const;
/** What is said of it as the scene begins, before the way's own line, for so long. */
const TOLD = 5;

/** The scene as it goes: for how long, how soon it was last put on to strike, if it has been, and whether the first has been missed. */
let now: { heist: object; beat: number; seconds: number; within: number | undefined; isMissed: boolean } | undefined;

/** How far whoever is played still has to go on the way of a beat, in grid units: from the place of it that they are nearest to. */
function toGo({ plan, graph, seen }: Pick<HeistNow, 'plan' | 'graph' | 'seen'>, beat: number): number {
  const { path, length } = plan!.beats[beat].route;
  if (!graph || !seen) return length;
  const away = path.map((id) => Math.hypot(graph.x[id] - seen.x, graph.y[id] + seen.z) + (Math.abs((graph.floor[id] - 1) * 2 - seen.y) > 1.2 ? 100 : 0));
  return pathLength(graph, path.slice(away.indexOf(Math.min(...away))));
}

/** The first of the scenes that end at its door: the one that the others wait there for. */
export function comesToDoor({ beats, doors }: Pick<Plan, 'beats' | 'doors'>): number {
  const door = vaultOf({ doors })!;
  let first = door.for;
  while (first > 0 && beats[first - 1].where.room === door.room && beats[first - 1].round === beats[door.for].round && beats[first].who !== 'bat') first--;
  return first;
}

/** How near the great door what it waits for is told, in place of the way to it. */
const AT_DOOR = metres(4);
/** Before the great door, on its outside: by the door and not by the room, for some open off a stairwell, which is all one room over every floor, and others off a hall where it is far from the way in. */
export function isAtDoor({ at: [x, y, z], out: [ox, oy] }: Pick<LinkDoor, 'at' | 'out'>, player: { readonly x: number; readonly y: number; readonly z: number }): boolean {
  const [dx, dy] = [player.x - x, -player.z - y];
  return dx * ox + dy * oy > 0 && Math.hypot(dx, dy) < AT_DOOR && Math.abs(player.y - z) < metres(1.5);
}

const linesOf = ({ plan }: Pick<HeistNow, 'plan'>): VaultLines => VAULT_LINES[vaultOf(plan)?.opener ?? 'clock'];

/** The strongroom's door, as a link of the plan's: what opens it, and what is said there. */
export const VAULT: LinkKind = {
  begin() { now = undefined; },
  clear() { now = undefined; },
  backTo(heist, i) {
    const door = vaultOf(heist.plan);
    // The family's is hauled open for good, by the beat that does it.
    if (door && i <= door.for) heist.castle?.strongroom?.put(door.opener === 'family' && door.by < i);
    if (door?.opener === 'family') putLantern(heist.castle!.dressed, i > comesToDoor(heist.plan!));
    now = undefined;
  },
  toBegin(heist, seconds) {
    const [door, strong] = [vaultOf(heist.plan), heist.castle?.strongroom];
    if (!door || !strong || heist.clock.state !== 'running') return;
    if (door.opener === 'family') {
      const first = comesToDoor(heist.plan!);
      // Set down by whoever comes to it first, for all who are there after.
      putLantern(heist.castle!.dressed, heist.clock.beat > first);
      if (heist.clock.beat === first && (now?.heist !== heist || now.beat !== first)) now = { heist, beat: first, seconds: 0, within: undefined, isMissed: false };
      if (now?.beat === heist.clock.beat) now.seconds += seconds;
      // Whoever goes in finds it open, though nobody could haul at it there, or did.
      if (heist.clock.beat >= door.for && !strong.isEntered) strong.swing();
      return;
    }
    if (heist.clock.beat !== door.for) return;
    const { dressed } = heist.castle!;
    // However the sluice went, or if it was left: the mill is stopped by now, for the plan always had that in it.
    if (door.opener === 'mill') {
      const mill = millIn(dressed);
      if (mill && !strong.isEntered && !mill.faultOf(HAND_WHEEL)) mill.fail(HAND_WHEEL, 'shut');
    }
    const clock = machinesInPlay(dressed).find(({ machine }) => machine.name === 'star clock');
    if (now?.heist !== heist || now.beat !== door.for) now = { heist, beat: door.for, seconds: 0, within: undefined, isMissed: false };
    now.seconds += seconds;
    if (door.opener !== 'clock' || !clock || strong.isEntered) return;
    if (now.within === undefined) {
      // Not while there is something to be played on the way, whose end nobody knows: but at the door it is time.
      const { game } = heist.plan!.beats[door.for];
      if (game && heist.game?.beat !== door.for && (!heist.seen || !isAtDoor(door, heist.seen) || game.room === heist.here)) return;
      // Left standing still, somebody has seen to it since: the plan always had that in it.
      const train = trainIn(dressed.machines);
      if (train && trainOf(train).isMissing) putTogether(train);
      now.within = Math.max(STRIKES.least, toGo(heist, door.for) / HEIST.pace + STRIKES.spare);
      strikeTwelveIn(clock, now.within);
      return;
    }
    if (strong.share > 0 || OPENS.clock(heist.castle!) || (untilItStrikes(clock) ?? 0) <= now.within + 1) return;
    [now.isMissed, now.within] = [true, STRIKES.again];
    hastenOn(clock, STRIKES.again);
  },
  // However the haul went, the door is open after it.
  ended(heist, beat) {
    const door = vaultOf(heist.plan);
    if (door?.opener === 'family' && beat === door.by && !heist.castle?.strongroom?.isEntered) heist.castle?.strongroom?.swing();
  },
  first(heist) {
    return now && now.heist === heist && heist.clock.beat === now.beat && now.seconds < TOLD && !heist.leaving ? linesOf(heist).told : undefined;
  },
  near(heist, _links, player, room) {
    const [door, strong] = [vaultOf(heist.plan), heist.castle?.strongroom];
    if (!door || !strong || heist.clock.state !== 'running' || heist.leaving || !(isAtDoor(door, player) || (door.opener === 'family' && room === door.room))) return undefined;
    const lines = linesOf(heist);
    if (door.opener === 'family') return heist.clock.beat === door.for ? lines.open : heist.clock.beat === comesToDoor(heist.plan!) ? lines.waits : undefined;
    if (heist.clock.beat !== door.for || strong.isEntered) return undefined;
    return strong.share > 0 ? lines.open : (now?.isMissed && lines.missed) || lines.waits;
  },
};
