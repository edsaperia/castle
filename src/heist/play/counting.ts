// The countdown of a heist (../countdown.ts), in play: a scene's time added as it begins, its running down in each picture, its
// warnings for the music, what a noise costs, and the plan blown at zero.
import { beginScene, loseTime, runDown, shareBetween, warningBetween } from '../countdown';
import { HEIST } from '../measures';
import type { HeistMinigames, HeistNow } from './now';
import type { HeistHud } from '../hud';
import type { Scramble } from '../blown';
import type { Standings } from './standing';
import type { Leaving } from './leaving';
import type { Caught } from './caught';

/** What this needs of the rest of the heist's play, besides the heist itself. */
export interface CountingTools extends Pick<Standings, 'comeUp'>, Pick<Leaving, 'isRiding' | 'leave'>, Pick<Caught, 'setPhase'> {
  keptNow(): number;
  minigames: HeistMinigames;
  scramble: Scramble;
  hud: HeistHud;
}

export function createCounting(heist: HeistNow, { comeUp, keptNow, isRiding, minigames, setPhase, scramble, leave, hud }: CountingTools) {
  /** Says that the time left has come down from `was` to a warning, or before those to a half or a quarter of what the scene began with. */
  function warnOf(was: number) {
    const { left } = heist.countdown;
    const [warning, share] = [warningBetween(was, left), shareBetween(was, heist.countdown)];
    if (warning || share) globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { warning, share: warning ? undefined : share, left } }));
  }

  /**
   * The countdown, in a picture of play: a scene just begun adds its time, then the time passes. At zero the plan is blown,
   * and the scramble out begins; leaving already, the leaving becomes the scramble. Once blown, it stops.
   */
  function count(seconds: number) {
    if (!heist.plan || heist.clock.state !== 'running' || heist.leaving?.isBlown) return;
    comeUp();
    const before = heist.countdown.scenes.length;
    heist.countdown = beginScene(heist.countdown, heist.plan, heist.clock.beat, keptNow(), heist.jingling !== undefined);
    // For the music: the moment of each addition, and what is left then.
    if (heist.countdown.scenes.length > before && heist.countdown.added) globalThis.dispatchEvent?.(new CustomEvent('heist-countdown', { detail: { added: heist.countdown.added.seconds, left: heist.countdown.left } }));
    const was = heist.countdown.left;
    heist.countdown = runDown(heist.countdown, seconds);
    heist.isCounting = true;
    // The warnings, for the music and the sounds: half a minute left, and ten seconds.
    warnOf(was);
    if (heist.countdown.left > 0) return;
    // Dog's ride down is her run for it, and goes on.
    if (heist.game && !heist.game.isOver && !isRiding()) {
      minigames.stop();
      heist.game = undefined;
    }
    // Whoever a guard has gets loose in the uproar.
    if (heist.taken?.phase === 'locked up') {
      heist.prisoners.delete(heist.taken.caught);
      for (const { friend } of heist.plan.beats) if (friend?.who === heist.taken.caught) heist.castle?.dungeon?.cells[friend.cell].door.open(1);
    }
    if (heist.taken?.phase === 'led off' || heist.taken?.phase === 'locked up') setPhase(heist.taken, 'got loose');
    // Of those who are getting out already, too, only this one runs for it.
    if (heist.leaving) {
      heist.leaving.isBlown = true;
      heist.plan = { ...heist.plan, beats: heist.plan.beats.slice(0, heist.clock.beat + 1) };
      scramble.begin();
    }
    else leave(true);
  }

  /** The countdown on the screen: while the clock runs, but not at the offer, which says it itself, nor once it is out. */
  function showCountdown() {
    const isShown = heist.clock.state === 'running' && !heist.offer && !heist.leaving?.isBlown;
    hud.countdown(isShown ? { left: heist.countdown.left, added: heist.countdown.added, lost: heist.countdown.lost, isFirst: heist.countdown.scenes.length === 1 } : undefined);
  }

  function noise(): void {
    if (heist.clock.state !== 'running') return;
    heist.clock = { ...heist.clock, elapsed: heist.clock.elapsed + HEIST.hush };
    // Once the plan is blown there is no countdown to take it off.
    if (!heist.isCounting) return;
    const was = heist.countdown.left;
    heist.countdown = loseTime(heist.countdown, HEIST.hush);
    warnOf(was);
  }

  return { count, showCountdown, noise };
}

export type Counting = ReturnType<typeof createCounting>;
