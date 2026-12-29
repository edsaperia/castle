// The guard who goes up with the hoist (docs/MACHINES.md): where in a mill, that he goes up only as he hangs on its rope, and
// that he is left up there, with the mill stopped, by whoever lets go in time.
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import type { OpenCastle } from '../src/castle/createCastle';
import { setMachinesInPlay } from '../src/machines/live';
import { startMachine, type MachineRun } from '../src/machines/run';
import { NOTHING_ASKED, ROUNDS, type Round } from '../src/minigames/frame';
import { HAULS_FOR, HIGH, HOIST, startHoist, type HoistPhase } from '../src/minigames/hoist/hoist';
import { hoist } from '../src/minigames/hoist/onPage';
import { byRope, findHoistPlace, HIS, type HoistPlace } from '../src/minigames/hoist/place';
import { HAND_WHEEL } from '../src/minigames/sluice/place';
import { sightFrom } from '../src/minigames/tug/place';
import { metres } from '../src/scale';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

const STEP = 1 / 60;

for (const seed of [1, 4]) describe(`the guard and the hoist of Bearbridge, seed ${seed}`, () => {
  let castle: HeistCastle;
  let place: HoistPlace;
  heistInHooks(seed, (own) => { castle = own; }, castleNamed('bearbridge')!.recipe);
  beforeAll(() => {
    const search = findHoistPlace(castle);
    let step = search.next();
    while (!step.done) step = search.next();
    place = step.value!;
  });
  const mill = () => startMachine(castle.dressed.machines.find(({ name }) => name === 'mill')!);

  /** Played by whoever hauls or not by what they see, told of it so much later. */
  function played(round: Round, own: number, hauls: (seen: { readonly phase: HoistPhase; readonly high: number }, wasHigh: boolean) => boolean, late = 0) {
    const machine = mill();
    const game = startHoist(machine, round, own);
    const seen: { phase: HoistPhase; high: number }[] = [];
    const order: string[] = [];
    let wasHigh = false;
    for (let t = 0; t < 120 && !game.result; t += STEP) {
      seen.push({ phase: game.phase, high: game.high });
      if (game.phase !== order.at(-1)) order.push(game.phase);
      const now = seen[Math.max(0, seen.length - 1 - Math.round(late / STEP))];
      wasHigh = now.phase === 'rides' && (wasHigh || now.high > 0.7);
      game.tick(STEP, { isHeld: hauls(now, wasHigh) });
      machine.tick(STEP);
    }
    return { game, machine, order };
  }
  const watches: Parameters<typeof played>[2] = ({ phase }, wasHigh) => phase === 'hauls' || (phase === 'rides' && !wasHigh);

  it('has floor for him by the rope, and both of them in sight, he from the floor to the top', () => {
    const [by, isInSight] = [byRope(place), sightFrom(castle.level, place.camera)];
    for (const [inside, beside] of Object.values(HIS)) { const { x, y, z } = by(inside, beside); expect(castle.level.nearest(x, z, y + 0.1, y + 0.8, metres(0.2))).toBeUndefined(); }
    for (const up of [0.6, 1.5, place.rises * 2 + 1.2]) expect(isInSight(by(0.3, 0, up)), `${up}`).toBe(true);
    expect(place.after).toBeDefined();
  });

  it('leaves him up there, with the mill stopped, for whoever hauls as he hangs on it and lets go near the top', () => {
    for (const round of ROUNDS) for (const late of [0.2, 0.6]) for (let own = 1; own <= 4; own++) {
      const { game, machine, order } = played(round, own, watches, late);
      expect(game.result, `${round} ${late} ${own}`).toMatchObject({ mistakes: 0, clean: 1 });
      expect(order.slice(-3)).toEqual(['hauls', 'rides', 'stuck']);
      expect(game.high).toBeGreaterThan(HIGH);
      expect([machine.speedOf(HOIST), machine.speedOf('millstones'), machine.stateOf(HAND_WHEEL)]).toEqual([0, 0, 'shut']);
    }
  });

  it('has him kick for just as long as letting go would leave him up there, and hold tight before and after', () => {
    for (const round of ROUNDS) {
      const machine = mill();
      const game = startHoist(machine, round, 2);
      // Let go at every tenth of a second of the ride, each in a run of its own up to there.
      const rideTo = (seconds: number) => {
        const own = mill();
        const one = startHoist(own, round, 2);
        let [rode, isKicking] = [0, false];
        for (let t = 0; t < 60 && !one.result && one.phase !== 'drops off' && one.phase !== 'let down'; t += STEP) {
          if (one.phase === 'rides') rode += STEP;
          const isHeld = one.phase === 'hauls' || (one.phase === 'rides' && rode < seconds);
          if (isHeld) isKicking = one.isKicking;
          one.tick(STEP, { isHeld });
          own.tick(STEP);
        }
        return { isKicking, isLeft: one.phase === 'over' };
      };
      expect(game.isKicking).toBe(false);
      const tried = Array.from({ length: 34 }, (_, i) => rideTo(0.4 + i * 0.3));
      // Whoever lets go as he kicks has him; and it lasts long enough to be seen and answered.
      expect(tried.filter(({ isKicking, isLeft }) => isKicking && !isLeft).length, `${round}`).toBeLessThanOrEqual(1);
      expect(tried.filter(({ isKicking }) => isKicking).length * 0.3, `${round}`).toBeGreaterThan(1.4);
      expect(tried.some(({ isKicking }) => !isKicking)).toBe(true);
    }
  });

  it('has him on the rope within some five seconds the first time, and later in the later rounds', () => {
    const hangsAt = (round: Round, own: number) => { const machine = mill(); const game = startHoist(machine, round, own); while (game.phase !== 'takes hold' && game.seconds < 30) { game.tick(STEP, { isHeld: false }); machine.tick(STEP); } return game.seconds; };
    for (let own = 1; own <= 12; own++) expect(hangsAt(1, own)).toBeLessThan(5.6);
    expect(Math.max(...[1, 2, 3, 4, 5, 6].map((own) => hangsAt(2, own)))).toBeGreaterThan(6);
  });

  it('gives the river time to come while he hangs there, in every round, and to somebody slow', () => {
    for (const round of ROUNDS) for (const long of HAULS_FOR[round]) expect(long).toBeGreaterThan(2.6);
  });

  it('only goes again, for whoever hauls before he has hold of it', () => {
    let isFooled = false;
    const { game, order } = played(1, 2, (seen, wasHigh) => { if (seen.phase === 'it goes') isFooled = true; return isFooled ? watches(seen, wasHigh) : seen.phase === 'comes' || seen.phase === 'looks up' || seen.phase === 'looks round' || seen.phase === 'comes near'; });
    expect(order).toContain('it goes');
    expect(game.result).toMatchObject({ mistakes: 1, clean: 0 });
  });

  it('lets him down again for whoever never lets go, and he only falls off for whoever lets go too low', () => {
    const { game, order } = played(1, 2, ({ phase }) => phase === 'hauls' || phase === 'rides');
    expect(order).toContain('let down');
    expect([game.result, game.mistakes > 1]).toEqual([undefined, true]);
    let once = false;
    const low = played(1, 2, (seen, wasHigh) => { once ||= seen.phase === 'drops off'; return once ? watches(seen, wasHigh) : seen.phase === 'hauls'; });
    expect(low.order).toContain('drops off');
    expect(low.game.result).toMatchObject({ mistakes: 1 });
  });

  it('is never won by one who does nothing, or who only hauls', () => {
    expect(played(1, 1, () => false).order).toContain('gives up');
    expect(played(1, 1, () => true).order).toEqual(['works']);
  });

  it('plays on the page: his things lie on the floor, the sack is off its hook, and he hangs there after; left before, the mill goes on', () => {
    const run: MachineRun = mill();
    setMachinesInPlay(castle.dressed, [run]);
    const begin = () => hoist.beginLaid!(castle as unknown as OpenCastle, { place, round: 1, seed: 3, isBeforeVault: true })!;
    const doing = (own: object) => (own as { doing: HoistPhase }).doing;
    const left = begin();
    expect(run.isBare(HOIST)).toBe(true);
    for (let t = 0; t < 4; t += STEP) { left.tick(STEP, NOTHING_ASKED); run.tick(STEP); }
    left.dispose();
    expect([run.isBare(HOIST), run.faultOf(HAND_WHEEL), run.pace]).toEqual([false, undefined, 1]);

    const own = begin();
    let [most, last] = [0, own.others![0]];
    for (let t = 0; t < 60 && !own.result; t += STEP) {
      const isHeld = doing(own) === 'hauls' || (doing(own) === 'rides' && own.others![0].y - place.rope.y < 0.6);
      own.tick(STEP, { ...NOTHING_ASKED, isHeld });
      run.tick(STEP);
      const now = own.others![0];
      most = Math.max(most, Math.hypot(now.x - last.x, now.z - last.z) / STEP);
      if (doing(own) === 'rides') expect(now.laidFrom).toBeDefined();
      last = now;
    }
    expect(most).toBeLessThan(1.3);
    expect(own.leaves).toMatchObject({ fact: 'mill stopped' });
    expect(own.verdict).toBe('He went up to see.');
    expect(own.stays![0].y - place.rope.y).toBeGreaterThan(place.rises * HIGH);
    const { x, y, z } = own.ends;
    expect(castle.level.nearest(x, z, y + 0.06, y + 0.5, 0.12)).toBeUndefined();
    own.dispose();
    expect([run.isBare(HOIST), run.faultOf(HAND_WHEEL)]).toEqual([true, 'shut']);
    setMachinesInPlay(castle.dressed, undefined);
  });
});
