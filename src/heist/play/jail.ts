// Whoever is behind bars in a heist, in play, and springing them: what they do and whisper as somebody comes, how their
// cell is opened (Mouse at its lock, Bat with the ring in the air, Fox at the gaoler's hook, or the keys), and being let out.
import { metres } from '../../scale';
import type { Player } from '../../player/movement';
import { runDown } from '../countdown';
import { gaolersHook } from '../../castle/gaolersHook';
import { OUT } from '../../minigames/paw/measures';
import { pawing } from '../../minigames/paw/onPage';
import { placeAt } from '../../minigames/paw/place';
import { canTakeOff } from '../../minigames/snatch/lay';
import { snatching } from '../../minigames/snatch/onPage';
import { HEIST } from '../measures';
import { cue, sideFrom } from '../guide';
import type { Doing } from '../../crew/acts';
import type { CrewName } from '../ask';
import { comingOut, isAtDoor, letOut, ON_A_LEVEL, WHISPERS, type Friend } from '../friend';
import type { Beat } from '../plan';
import { our } from '../crewNames';
import { takeDeed, unlockDeed } from '../walkDeeds';
import type { HeistMinigames, HeistNow } from './now';
import type { HeistHud } from '../hud';

/** Somebody behind bars sees so far, 12 m, and past their own door; and waves for so long, in every so many seconds. */
const [SEES, THROUGH] = [6, 0.7];
/** Who stands so much over somebody locked up is still on the stairs down to them. */
const ON_ANOTHER = metres(1);
/** The steady paw begins with the player so near to where Fox stands for it, or to the keys. */
const PAW_FROM = 0.55;
const WAVES = { for: 1.8, every: 4.6 } as const;

/** What this needs of the rest of the heist's play, besides the heist itself. */
export interface JailTools {
  speak(who: CrewName, words: string, isUrgent?: boolean): void;
  minigames: HeistMinigames;
  hud: HeistHud;
}

export function createJail(heist: HeistNow, { speak, minigames, hud }: JailTools) {
  /** Who has whispered already. */
  const whispered = new Set<CrewName>();

  /** Nobody is locked up, or has lately been. A castle's cells go by number, and the next castle may have fewer. */
  function emptyCells() {
    [heist.prisoners, heist.freed, heist.lines, heist.lineLeft, heist.seenBy, heist.waved] = [new Map(), undefined, [], 0, new Set(), 0];
    whispered.clear();
    heist.isGameShut = false;
  }

  /** Whoever was locked up here, once they are out. */
  const sprung = (): CrewName | undefined => (heist.plan?.friend && heist.castle?.dungeon && !heist.prisoners.has(heist.plan.friend) ? heist.plan.friend : undefined);

  /** Whether whoever is locked up waits for the keys that Fox is still to have off the gaoler's hook. */
  const isWithHook = (who: CrewName): boolean => !heist.castle!.dungeon!.keys.isTaken && heist.plan?.beats.some(({ friend }) => friend?.who === who && isHooked(friend)) === true;

  /** Those behind bars who see the player come: they wave, and the first time, whisper. */
  function lookOut(player: Player, seconds: number) {
    heist.waved += seconds;
    for (const [who] of heist.prisoners) {
      const at = heist.spots.get(who);
      if (!at) continue;
      const [dx, dy, dz] = [player.x - at.x, player.y - at.y, player.z - at.z];
      const far = Math.hypot(dx, dz);
      if (Math.abs(dy) > 1.5 || far > SEES || far < 0.01) { heist.seenBy.delete(who); continue; }
      // Between the bars, over the door's own solid.
      const [ux, uz] = [dx / far, dz / far];
      const past = Math.min(far, THROUGH);
      const isHidden = far > past && heist.castle!.level.cast?.(at.x + ux * past, at.y + 0.6, at.z + uz * past, ux, 0, uz, far - past) !== undefined;
      if (isHidden) { heist.seenBy.delete(who); continue; }
      if (!heist.seenBy.has(who)) heist.waved = 0;
      heist.seenBy.add(who);
      // While Fox has the gaoler's keys to steal, nobody whispers over his chair: it is once they are had that it says where to go.
      if (isWithHook(who)) continue;
      if (!whispered.has(who)) speak(who, (dy < ON_ANOTHER ? ON_A_LEVEL[who] : undefined) ?? WHISPERS[who]);
      whispered.add(who);
    }
  }

  /** With the keys in hand, or for Mouse in the jail with no need of them, where the door is that is left to find, from the door they came in by: there may be other cells. */
  function doorFrom({ friend }: Beat, { x, z, yaw }: Player): string | undefined {
    const dungeon = heist.castle?.dungeon;
    if (!friend || !dungeon || !(isPlayed(friend) && friend.by === 'lock' ? heist.here === dungeon.room : dungeon.keys.isTaken)) return undefined;
    const { door } = dungeon.cells[friend.cell];
    return sideFrom(heist.guiding && heist.guiding.room === heist.here ? heist.guiding.from : { x, y: -z, facing: yaw }, { x: door.x, y: -door.z });
  }

  /** Whether a cell is opened by a minigame; if that cannot be played where it is, the keys do. */
  const isPlayed = ({ by }: Friend) => (by === 'lock' || by === 'snatch') && !heist.isGameShut;

  /** Whether the keys are still to be had off the gaoler's hook, by the steady paw. */
  const isHooked = ({ by }: Friend) => by === 'paw' && !heist.isGameShut && heist.castle?.dungeon?.keys.isTaken === false;
  const hookOf = () => { const { plan, dungeon } = heist.castle!.dressed; return dungeon ? gaolersHook(plan, dungeon.places) : undefined; };
  /** For the browser checks: where whoever is to spring somebody goes next. They are let out by the keys, and then at their door; Mouse goes to the door at once, for its lock. */
  function placeToSpring({ friend }: Beat): { x: number; y: number; z: number } | undefined {
    const dungeon = heist.castle?.dungeon;
    if (!friend || !dungeon) return undefined;
    const hook = isHooked(friend) ? hookOf() : undefined;
    if (hook) return placeAt(hook, OUT.feet);
    const [{ x, z, yaw }, far] = dungeon.keys.isTaken || (isPlayed(friend) && friend.by === 'lock') ? [dungeon.cells[friend.cell].door, 0.6] : [dungeon.keys, 0.4];
    return { x: x - Math.sin(yaw) * far, y: dungeon.cells[friend.cell].door.y, z: z - Math.cos(yaw) * far };
  }

  /** Whether somebody is at the lock of the friend's cell now. */
  const isPicking = () => heist.game !== undefined && !heist.game.isOver && heist.plan?.beats[heist.game.beat]?.friend?.by === 'lock';

  /** Whether the player is where that begins: Mouse at the door, and Bat in the jail with the ring in the air before him. */
  function isToBegin(friend: Friend, player: Player): boolean {
    if (friend.by === 'paw') {
      const hook = hookOf();
      return hook !== undefined && [placeAt(hook, OUT.feet), heist.castle!.dungeon!.keys].some(({ x, z }) => heist.here === hook.room && Math.hypot(player.x - x, player.z - z) < PAW_FROM);
    }
    if (friend.by === 'lock') return isAtDoor(heist.castle!.dungeon!, friend, player);
    if (heist.here !== heist.castle!.dungeon!.room) return false;
    return canTakeOff(friend.ring!, heist.castle!.level, player) || isAtDoor(heist.castle!.dungeon!, friend, player);
  }

  /** Mouse at the lock of whoever is locked up, or Bat on the wing for the keys: at its end the door stands open. Or Fox behind the gaoler, who has the keys then. */
  function beginOpening({ who, cell, by, game: asked, ring }: Friend): void {
    const own: { beat: number; isOver: boolean } = { beat: heist.clock.beat, isOver: false };
    heist.game = own;
    const { dungeon } = heist.castle!;
    const isBegun = minigames.begin(by === 'lock' ? 'fit' : by === 'paw' ? (from) => pawing(from, hookOf()!) : () => snatching(ring!, dungeon!, our(who)), asked!.round, asked!.seed, ({ seconds, noises }) => {
      own.isOver = true;
      if (by === 'paw') dungeon!.keys.take();
      heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + seconds + noises * HEIST.hush };
      heist.countdown = runDown(heist.countdown, noises * HEIST.hush);
      heist.guiding = undefined;
    }, dungeon!.cells[cell].room);
    if (isBegun) hud.hide();
    else [own.isOver, heist.isGameShut] = [true, true];
  }

  /** Whoever a beat is to spring, in a picture of it: whether they are out now; or undefined, once a minigame has begun that is all of the picture. */
  function springs({ friend }: Beat, player: Player, seconds: number): boolean | undefined {
    const dungeon = heist.castle?.dungeon;
    if (!friend || !dungeon) return false;
    const hadKeys = dungeon.keys.isTaken;
    const isOpen = dungeon.cells[friend.cell].door.share >= 1;
    if ((isPlayed(friend) || isHooked(friend)) && !isOpen && isToBegin(friend, player)) {
      beginOpening(friend);
      if (!heist.game!.isOver) return undefined;
    }
    const isFree = isPlayed(friend) ? isOpen : letOut(dungeon, friend, player, seconds, (what, far) => heist.deeds.offer(what === 'keys' ? takeDeed('the keys', dungeon.keys, far) : unlockDeed(`cell ${friend.cell}`, dungeon.cells[friend.cell].door, far)).isDone, isHooked(friend));
    if (dungeon.keys.isTaken && !hadKeys) cue('right');
    if (isFree) {
      heist.freed = comingOut(dungeon, friend, heist.castle!.level);
      heist.prisoners.delete(friend.who);
    }
    return isFree;
  }

  /** Holding on to the bars, until the door begins to go; and to whoever they see, waving through them. */
  function behindBars(who: CrewName): Doing {
    if (heist.castle!.dungeon!.cells[heist.prisoners.get(who)!].door.share > 0) return { feels: 'delighted' };
    if (!heist.seenBy.has(who)) return { play: 'behind bars' };
    return { feels: 'delighted', play: heist.waved % WAVES.every < WAVES.for ? 'waves through' : 'behind bars' };
  }

  function atTheirBars(): { x: number; y: number; z: number } | undefined {
    const [who] = heist.seenBy;
    const cell = who && heist.prisoners.get(who);
    if (cell === undefined) return undefined;
    const { door } = heist.castle!.dungeon!.cells[cell];
    return { x: door.x - Math.sin(door.yaw) * 0.03, y: door.y + 0.62, z: door.z - Math.cos(door.yaw) * 0.03 };
  }

  return { whispered, emptyCells, sprung, lookOut, doorFrom, placeToSpring, isPicking, springs, behindBars, atTheirBars };
}

export type Jail = ReturnType<typeof createJail>;
