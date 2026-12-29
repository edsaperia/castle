// The browser checks' climber (test/helpers/playClimb.ts) climbs as somebody practised does, whenever it takes over: hurried,
// it set out as the guard came, or tired on a stone, and was told that it did badly, one time in eight, which was no fault of the climb's.
import { describe, expect, it } from 'vitest';
import type { Castle } from '../src/castle/createCastle';
import { settle } from '../src/castle/wish';
import { startClimb } from '../src/minigames/climb/climb';
import { layHolds, type Climb } from '../src/minigames/climb/holds';
import { climbIn } from '../src/minigames/climb/onPage';
import { NOTHING_ASKED, ROUNDS, type MinigameResult } from '../src/minigames/frame';
import { castleInHooks } from './helpers/castleInHooks';
import { TICK } from './helpers/climbers';
import { flatWall } from './helpers/flatWall';
import { climber } from './helpers/playClimb';

/** A climb that a tap begins after `first` seconds, as the check does, and that it plays from `takes` on. */
function played(climb: Climb, first = 0, takes = 0): MinigameResult | undefined {
  const run = startClimb(climb);
  const asks = climber(run);
  const [a, b] = climb.holds;
  const far = Math.hypot(b.u - a.u, b.v - a.v);
  let isTapped = first === takes;
  for (let i = 0; i < 180 / TICK && !run.result; i++) {
    const isTap = !isTapped && run.time >= first;
    isTapped ||= isTap;
    run.tick(TICK, isTap ? { right: (b.u - a.u) / far, up: (b.v - a.v) / far, press: true, isHeld: true } : run.time < takes ? NOTHING_ASKED : asks());
  }
  return run.isHelped ? undefined : run.result;
}

describe('the climb that test/browser/minigames.ts plays', () => {
  let castle: Castle;
  castleInHooks(settle({}, 6), 6, (own) => { castle = own; });
  it('is never done badly, nor with a fall, whenever the climber takes over', () => {
    const climb = climbIn(castle, 3, 6)!;
    for (let first = 0.5; first < 9; first += 0.5) for (const more of [1, 1.7, 2.5]) {
      const result = played(climb, first, first + more);
      expect(result, `${first} s and ${more}`).toMatchObject({ mistakes: 0 });
      expect(result!.grade, `${first} s and ${more}`).not.toBe('badly');
    }
  });
});

describe('the climber of the browser checks', () => {
  // A hold beside the way can be the one that the ring goes to, over and over, on three walls in a thousand.
  it('gets up without help in every round, on 99 walls of 100 or more', () => {
    for (const round of ROUNDS) {
      const all = Array.from({ length: 100 }, (_, i) => layHolds(flatWall(), round, i + 1)).filter((climb) => climb !== undefined);
      expect(all.length).toBeGreaterThan(90);
      expect(all.filter((climb) => !played(climb)).length / all.length, `round ${round}`).toBeLessThanOrEqual(0.01);
    }
  });
});
