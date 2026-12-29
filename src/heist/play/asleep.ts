// Whoever is asleep by the way in a heist, in play (docs/ASLEEP.md): the gaoler, those abed or in their chairs, and whoever
// nods off as a round begins. What each has heard and seen of whoever goes by, and what is said of it.
import type { Player } from '../../player/movement';
import { loseTime } from '../countdown';
import type { CrewName } from '../ask';
import type { Gaoler } from '../../guards/gaoler';
import { asleepIn, gaolerOf, setDozing } from '../../guards/live';
import { DOZING } from '../dozing';
import { createLightSleeper, SLEEPER, SLEEPER_SAYS, stirCurtains, type LightSleeper, type SleeperSays } from '../lightSleeper';
import type { HeistNow } from './now';

/** What this needs of the rest of the heist's play, besides the heist itself. */
export interface AsleepTools {
  speak(who: CrewName, words: string, isUrgent?: boolean): void;
}

export function createAsleep(heist: HeistNow, { speak }: AsleepTools) {
  /** Of each who can be woken, what they have heard and seen. */
  const sleepers = new Map<Gaoler, LightSleeper>();

  /** The round for which those who nod off have done so. */
  let dozedIn: number | undefined;

  /** Nobody has been told of whoever is asleep, nor has any of those heard or seen a thing. */
  function asleepAgain() {
    heist.warnedOf.clear();
    heist.warnedOfDozers = 0;
    heist.litAt.clear();
    sleepers.clear();
  }

  /** The rest of the house sleeps again too: some were woken, and one who sleeps soundly slept lightly by the end. */
  function settleHouse() {
    if (heist.castle) for (const { own } of asleepIn(heist.castle.dressed)) own.reset();
    if (heist.castle) setDozing(heist.castle.dressed, undefined);
    dozedIn = undefined;
  }

  /** Who has nodded off by now (dozing.ts): those of each round as it begins, but never in the room that somebody is played in. */
  function nodOff(room: string | undefined) {
    const { plan, castle, clock } = heist;
    const round = plan?.beats[clock.beat]?.round ?? 1;
    if (!plan?.dozers?.length || !castle || heist.placing || dozedIn === round) return;
    dozedIn = round;
    setDozing(castle.dressed, plan.dozers.filter((one) => one.round <= round && one.room !== room));
  }

  /** By the gaoler's table, and by whoever else is asleep in the castle (docs/ASLEEP.md): whoever runs there rouses them, and whoever they see then is had up, for so many seconds. */
  function pastSleepers(player: Player, room: string | undefined, seconds: number) {
    if (!heist.playing || !heist.castle) return;
    const { dressed, dungeon } = heist.castle;
    const gaoler = dungeon && gaolerOf(dressed);
    for (const { room: theirs, own, says, curtains, isInLight, ears } of [...(gaoler ? [{ room: dungeon.room, own: gaoler, says: undefined, curtains: undefined, isInLight: false, ears: undefined }] : []), ...asleepIn(dressed)]) if (own.canWake || says) {
      if (curtains) {
        const { light, isBrushed, isLit } = stirCurtains(curtains, player, seconds);
        if (light > 0) {
          own.hears(light);
          heist.litAt.set(own, heist.clock.elapsed);
        }
        if (isBrushed && !heist.isCurtainTold) speak(heist.playing, SLEEPER_SAYS.curtain, true);
        else if (isLit && !heist.isSunTold) speak(heist.playing, SLEEPER_SAYS.sun, true);
        heist.isCurtainTold ||= isBrushed;
        heist.isSunTold ||= isLit;
      }
      pastOne(own, theirs, player, room, seconds, says, curtains !== undefined, curtains?.some(({ sun }) => sun), isInLight, ears);
    }
  }

  function pastOne(asleep: Gaoler, theirs: string, player: Player, room: string | undefined, seconds: number, says: SleeperSays = SLEEPER_SAYS, isInBedroom = false, isInSun = false, isInLight = false, ears?: number) {
    const { x, y, z } = asleep.body;
    const isClear = () => {
      // In a sleeper's own room only one who crouches has anything to be hidden by: what stands there is counted as high as its highest.
      if (isInBedroom && room === theirs && !player.crouching) return true;
      const [dx, dy, dz] = [player.x - x, player.y + (player.crouching ? 0.3 : 0.55) - (y + 0.65), player.z - z];
      const far = Math.hypot(dx, dy, dz);
      return heist.castle!.level.cast?.(x, y + 0.65, z, dx / far, dy / far, dz / far, far - 0.1) === undefined;
    };
    if (!heist.warnedOf.has(asleep) && (room === theirs || (ears !== undefined && Math.abs(player.y - y) < 1 && Math.hypot(player.x - x, player.z - z) < DOZING.warns && isClear()))) {
      // One who has nodded off is told of as soon as he is in plain sight, in time to slow down.
      heist.warnedOf.add(asleep);
      // Of those who have nodded off, why the first of them is there.
      speak(heist.playing!, isInSun ? SLEEPER_SAYS.nearSun : ears !== undefined && ++heist.warnedOfDozers > 1 ? SLEEPER_SAYS.near : says.near);
    }
    if (!sleepers.has(asleep)) sleepers.set(asleep, createLightSleeper(ears));
    const tells = sleepers.get(asleep)!.tick(seconds, asleep, player, isClear, room === theirs, isInLight ? SLEEPER.seesInLight : SLEEPER.sees);
    if (!tells) return;
    const isByDay = tells === 'stirs' && heist.clock.elapsed - (heist.litAt.get(asleep) ?? -Infinity) < 1;
    speak(heist.playing!, isByDay ? SLEEPER_SAYS.stirsByDay : says[tells], true);
    if (tells !== 'sees') return;
    heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + SLEEPER.costs };
    heist.countdown = loseTime(heist.countdown, SLEEPER.costs);
    // Out with the great prize, it is a dream to him, and he is seen to think so.
    if (heist.jingling) asleep.settles();
  }

  return { asleepAgain, settleHouse, nodOff, pastSleepers };
}

export type Asleep = ReturnType<typeof createAsleep>;
