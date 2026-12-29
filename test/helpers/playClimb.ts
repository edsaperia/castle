// Plays the climb that is under way in the castle's page to its end, well, through what the stick and the button ask for:
// along the way up, waiting for the guard. For the browser checks, and tested by itself (test/playClimb.test.ts).
import type { ClimbRun } from '../../src/minigames/climb/climb';

interface Page { evaluate(act: string): Promise<unknown> }

/** What it asks for now, looking at the climb. It goes to the page as its own source, so it can use nothing from outside itself. */
export function climber(run: ClimbRun): () => { right: number; up: number; press: boolean; isHeld: boolean } {
  const { holds } = run.climb;
  const way = holds.map((_, i) => i).filter((i) => holds[i].isOnWay);
  /** The next hold of the way up; from one beside it, the nearest of the way that is higher. */
  const after = (hold: number): number => {
    if (holds[hold].isOnWay) return way[way.indexOf(hold) + 1] ?? hold;
    const far = (i: number) => Math.hypot(holds[i].u - holds[hold].u, holds[i].v - holds[hold].v);
    return way.filter((i) => holds[i].v > holds[hold].v + 0.05 && holds[i].kind !== 'beam').reduce((best, i) => (far(i) < far(best) ? i : best), way[way.length - 1]);
  };
  const isLedge = (hold: number) => holds[hold].kind === 'ledge' || holds[hold].kind === 'top';
  const isFirm = (hold: number) => isLedge(hold) || holds[hold].kind === 'stone';
  /** The guard goes 0.95 along the wall in a second and hears a move within 1 of him (GUARD in measures.ts); and so many seconds on to the next hold, and off a beam. */
  const [pace, hears, leaps, swings] = [0.95, 1, 1.1, 2.6];
  /**
   * Whether to set out. On a ledge the paws are rested first, and the guard is let go by if he would hear any of the way to
   * the next ledge. Hanging on a stone, he is waited for only while the paws last; and on what gives way, never.
   */
  const isTime = (hold: number) => {
    const { guard, spot } = run;
    if (isLedge(hold) && run.grip < 0.95) return false;
    if (!guard || !isFirm(hold) || (!isLedge(hold) && run.grip < 0.3)) return true;
    let takes = 0;
    let to = hold;
    let nearest = Infinity;
    do {
      takes += holds[to].kind === 'beam' ? swings : leaps;
      to = after(to);
      const u = holds[to].u;
      // Where he is as they come there, and whether he has gone by under them by then.
      const [was, is] = [guard.u - spot.u, guard.u + guard.way * pace * takes - u];
      nearest = Math.min(nearest, was * is < 0 ? 0 : Math.min(Math.abs(was), Math.abs(is)));
    } while (isLedge(hold) ? !isLedge(to) : !isFirm(to));
    return nearest > hears * 1.15;
  };
  let pressed = -1;
  return () => {
    const { doing } = run;
    const asked = { right: 0, up: 0, press: false, isHeld: false };
    if (doing.kind === 'swings') asked.press = run.aim?.hold === after(doing.beam);
    // It points on in the air already, to see where the ring goes.
    const hold = doing.kind === 'holds' ? doing.hold : doing.kind === 'leaps' ? doing.to : undefined;
    // As it waits the stick is let go too: pushed, it has the paws reach for the next hold, and that is heard.
    if (hold !== undefined && isTime(hold)) {
      const from = doing.kind === 'holds' ? run.spot : holds[hold];
      const next = holds[after(hold)];
      const angle = Math.atan2(next.v - from.v, next.u - from.u);
      // Just as the paws land, a clean spring, which is quick and tires nothing: if the ring is on the hold that is meant, for it may be on one beside the way.
      const isSpring = run.moment?.isNow === true && run.aim?.hold === after(hold) && run.time - pressed > 0.2;
      const isRested = doing.kind === 'holds' && run.time - doing.since > 0.3 && run.time - pressed > 0.4;
      Object.assign(asked, { right: Math.cos(angle), up: Math.sin(angle), press: isSpring || isRested });
      if (asked.press) pressed = run.time;
    }
    return asked;
  };
}

export const playClimbOut = async (page: Page): Promise<void> => {
  await page.evaluate(`(() => {
    const { playing } = window.castleChecks.minigames;
    const asks = (${climber})(playing.run);
    const tick = playing.tick;
    // It looks thirty times a second, however long a slow machine takes over a picture: with one press a second nobody gets up.
    playing.tick = (seconds) => {
      const looks = Math.max(1, Math.ceil(seconds * 30));
      for (let i = 0; i < looks; i++) tick.call(playing, seconds / looks, asks());
    };
  })()`);
};
