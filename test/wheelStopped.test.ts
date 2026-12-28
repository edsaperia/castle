// The guard who goes to see why his wheel has stopped (docs/MACHINES.md): his bridge comes down by his own running, whenever she
// lets go as he pushes his hardest, and at no other time.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import type { OpenCastle } from '../src/castle/createCastle';
import { isWheelLeft } from '../src/guards/live';
import { setMachinesInPlay } from '../src/machines/live';
import { startMachine, type MachineRun } from '../src/machines/run';
import { NOTHING_ASKED, ROUNDS, type Round } from '../src/minigames/frame';
import type { Playing } from '../src/minigames/minigame';
import { hasRoom, stopped } from '../src/minigames/stopped/onPage';
import { HEAVES, startStopped, type StoppedRun } from '../src/minigames/stopped/stopped';
import { wheelIn } from '../src/minigames/wheel/onPage';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

const STEP = 1 / 60;

for (const seed of [3, 5]) describe(`the wheel that stopped, in Houndsmoor, seed ${seed}`, () => {
  let castle: HeistCastle;
  let run: MachineRun;
  heistInHooks(seed, (own) => { castle = own; }, castleNamed('houndsmoor')!.recipe);
  beforeAll(() => setMachinesInPlay(castle.dressed, [(run = startMachine(castle.dressed.machines[0]))]));
  afterAll(() => setMachinesInPlay(castle.dressed, undefined));
  const laid = () => wheelIn(castle.dressed)!;

  /** Played by whoever holds or not by what they see, told of it so much later. */
  function played(round: Round, own: number, holds: (seen: StoppedRun['phase'], through: number, time: number) => boolean, late = 0) {
    const machine = startMachine(castle.dressed.machines[0]);
    machine.standWith(laid().wheel, 'missing');
    const game = startStopped(machine, laid().wheel, round, own);
    const seen: [StoppedRun['phase'], number][] = [];
    const told = () => [...new Set(game.happenings.map(({ kind }) => kind))];
    let last = '';
    const order: string[] = [];
    for (let t = 0; t < 90 && !game.result; t += STEP) {
      seen.push([game.phase, game.through]);
      if (game.phase !== last) order.push(last = game.phase);
      const [phase, through] = seen[Math.max(0, seen.length - 1 - Math.round(late / STEP))];
      game.tick(STEP, { isHeld: t > 0.5 && holds(phase, through, t) });
      machine.tick(STEP);
    }
    return { game, machine, order, told: told() };
  }
  const watches = (phase: StoppedRun['phase']) => phase !== 'heaves';

  it('has him let the bridge down himself, for whoever lets go within half a second of his pushing', () => {
    for (const round of ROUNDS) for (const late of [0.2, 0.5]) for (let own = 1; own <= 6; own++) {
      const { game, machine, order } = played(round, own, watches, late);
      expect(game.result).toMatchObject({ mistakes: 0, clean: 1 });
      expect(['drawbridge', 'portcullis', 'front portcullis'].map(machine.movedOf)).toEqual([1, 1, 1]);
      expect(order.slice(-5)).toEqual(['heaves', 'whips', 'runs', 'lands', 'dizzy']);
      expect(game.seconds).toBeLessThan(26);
    }
  });

  it('is held by a button that was down before it began, and need not be let go first', () => {
    const machine = startMachine(castle.dressed.machines[0]);
    machine.standWith(laid().wheel, 'missing');
    const game = startStopped(machine, laid().wheel, 1, 1);
    for (let t = 0; t < 3; t += STEP) game.tick(STEP, { isHeld: true });
    expect(game.isHeld).toBe(true);
    expect(game.phase).not.toBe('winds');
  });

  it('is slow the first time, and quicker each round', () => {
    expect(HEAVES[1][0]).toBeGreaterThan(3);
    for (const round of [2, 3, 4, 5] as const) expect(HEAVES[round][0]).toBeLessThan(HEAVES[(round - 1) as Round][0]);
    expect(HEAVES[5][1]).toBeGreaterThan(1);
  });

  it('shows him nothing but a turn of it, whoever lets go too soon; and he is slower to leave it after', () => {
    let isFooled = false;
    const { game, machine, order } = played(1, 2, (phase, _, time) => { if (phase === 'it goes') isFooled = true; return isFooled ? phase !== 'heaves' : time < 5; });
    expect(order).toContain('it goes');
    expect(game.result).toMatchObject({ mistakes: 1, clean: 0 });
    expect(machine.movedOf('drawbridge')).toBe(1);
  });

  it('goes on for ever for one who only holds: he gives it up, looks again, and pushes again', () => {
    const { game, machine, order } = played(1, 3, () => true);
    expect(game.result).toBeUndefined();
    expect(order.filter((one) => one === 'gives up').length).toBeGreaterThan(3);
    expect(machine.movedOf('drawbridge')).toBeLessThan(0.41);
    // What he does before it is not the same each time.
    const turns = order.join(', ').split('gives up').map((one) => one.split('lays down')[0].replace(/.*gets out, /, ''));
    expect(new Set(turns).size).toBeGreaterThan(2);
  });

  it('only tries it first, now and then, once they have met it; and whoever lets go then is too soon', () => {
    const tries = (round: Round) => [1, 2, 3, 4, 5, 6, 7, 8].map((own) => played(round, own, watches).order.filter((one) => one === 'tries').length);
    expect(new Set(tries(1))).toEqual(new Set([0]));
    expect(new Set(tries(2))).toEqual(new Set([0, 1]));
    expect(new Set(tries(3))).toEqual(new Set([0, 1, 2]));
    const own = [1, 2, 3, 4, 5, 6, 7, 8].find((one) => played(3, one, watches).order.includes('tries'))!;
    let was = false;
    expect(played(3, own, (phase) => { const now = phase === 'tries' && !was; was ||= phase === 'it goes'; return !now && phase !== 'heaves'; }).game.result).toMatchObject({ mistakes: 1 });
  });

  it('winds the bridge up for one who never holds, and costs nothing', () => {
    const { game, machine } = played(1, 1, () => false);
    expect([game.phase, game.mistakes, machine.movedOf('drawbridge')]).toEqual(['winds', 0, 0]);
  });

  it('cannot be had by pressing at random', () => {
    let quick = 0;
    for (let own = 1; own <= 40; own++) if (played(2, own, (_phase, _through, time) => Math.floor(time / (0.7 + (own % 5) * 0.3)) % 2 === 0).game.result?.mistakes === 0) quick++;
    expect(quick).toBeLessThan(6);
  });

  describe('as the page has it', () => {
    let own: Playing;
    const pass = (until: () => boolean, isHeld: () => boolean, each: () => void = () => {}) => { for (let t = 0; t < 60 && !until(); t += STEP) { own.tick(STEP, { ...NOTHING_ASKED, isHeld: isHeld() }); run.tick(STEP); each(); } };
    const him = () => own.others![0];

    it('has room for her behind the wheel, and begins with him winding', () => {
      expect(hasRoom(castle as unknown as OpenCastle, laid())).toBe(true);
      own = stopped.beginLaid!(castle as unknown as OpenCastle, { ...laid(), round: 1, seed } as never)!;
      expect(own.button).toBe('Hold');
      const before = run.movedOf('drawbridge');
      pass(() => own.seconds > 1, () => false);
      expect(run.movedOf('drawbridge')).toBeLessThan(before);
    });

    it('has his lantern and halberd lie where he put them, while he climbs in and pushes', () => {
      const doing = () => (own as Playing & { doing: string }).doing;
      pass(() => doing() === 'climbs in', () => true);
      const { laidFrom } = him();
      expect(laidFrom).toBeDefined();
      expect(castle.level.nearest(laidFrom!.x, laidFrom!.z, laidFrom!.y + 0.1, laidFrom!.y + 0.6, 0.1)).toBeUndefined();
      pass(() => doing() === 'heaves', () => true);
      expect(him()).toMatchObject({ laidFrom, act: { clip: 'heaves' } });
      expect(own.button).toBe('Let go');
      // He never steps further in a moment than he could.
      let [last, most] = [him(), 0];
      pass(() => own.result !== undefined, () => false, () => { const now = him(); most = Math.max(most, Math.hypot(now.x - last.x, now.z - last.z) / STEP); last = now; });
      expect(most).toBeLessThan(1.35);
      expect(own.verdict).toBe('He let it down himself.');
      expect(own.stays).toEqual([expect.objectContaining({ down: 1 })]);
      expect(own.leaves).toMatchObject({ fact: 'way clear' });
      const { x, y, z } = own.ends;
      expect(castle.level.nearest(x, z, y + 0.06, y + 0.5, 0.12)).toBeUndefined();
      own.dispose();
      expect([run.pace, run.movedOf('drawbridge')]).toEqual([1, 1]);
    });

    it('left before he has, the gate stands shut, as it was found', () => {
      own = stopped.begin(castle as unknown as OpenCastle, 1, seed)!;
      pass(() => own.seconds > 3, () => true);
      own.dispose();
      expect([run.pace, isWheelLeft(castle.dressed)]).toEqual([1, true]);
      expect(run.movedOf('drawbridge')).toBe(0);
    });
  });
});
