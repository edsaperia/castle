// The guard who looks after Goosemere's fountain (src/heist/fountain.ts, #263): Mouse has the pipes to turn, he is to be got
// past while it runs, and with it dry he has his back to whoever comes for what is on the desk.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import type { OpenCastle } from '../src/castle/createCastle';
import { isFountainOff, outletOf, pipesIn, pipeWallOf, tendPipes, turnBack } from '../src/castle/machines/pipeWall';
import { howLitIn } from '../src/guards/howLit';
import { turnBetween, yawTowards } from '../src/guards/senses';
import { isTurned } from '../src/minigames/evade/place';
import { saysNow, taskOf, wayOutOf } from '../src/minigames/evade/words';
import { startEvade, type EvadeRun } from '../src/minigames/evade/evade';
import type { LaidPipes } from '../src/minigames/pipes/onPage';
import { pipes } from '../src/minigames/pipes/onPage';
import type { PipesRun } from '../src/minigames/pipes/pipes';
import { onPanel, onSquares } from '../src/minigames/pipes/place';
import { squareOn } from '../src/minigames/pipes/turning';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { FIELD_OF_VIEW } from '../src/player/measures';
import { toldOf } from './helpers/told';
import type { Plan } from '../src/heist/plan';
import { withScenes } from '../src/heist/watches';
import { setMachinesInPlay } from '../src/machines/live';
import { startMachine, type MachineRun } from '../src/machines/run';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';
import { playEvade } from './helpers/playEvade';

const goosemere = castleNamed('goosemere')!.recipe;
const STILL = { right: 0, up: 0, press: false, isHeld: false };

/** Walks straight for it with no thought of him, as soon as the opening look is over. */
function walkStraight(run: EvadeRun): EvadeRun {
  const { straight, prize } = run.watch;
  const way = [...straight, prize!];
  for (let at = 0; !run.result && run.timesCaught === 0 && run.time < 90;) {
    const { x, z, yaw } = run.player;
    while (at < way.length - 1 && Math.hypot(way[at].x - x, way[at].z - z) < 0.2) at++;
    const [dx, dz] = [way[at].x - x, way[at].z - z];
    const far = Math.hypot(dx, dz) || 1;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    run.tick(1 / 60, run.isLooking ? STILL : { ...STILL, right: (dx * cos - dz * sin) / far, up: (-dx * sin - dz * cos) / far });
  }
  return run;
}

describe.each([3, 7, 9, 12, 15, 19])('the fountain of Goosemere, seed %i', (seed) => {
  let castle: HeistCastle;
  let plan: Plan;
  let run: MachineRun;
  let tend: () => void;
  heistInHooks(seed, (own) => { castle = own; }, goosemere);
  beforeAll(() => {
    const { dressed, level, graph, names } = castle;
    plan = withScenes(castle.plan, dressed, level, names, graph);
    run = startMachine(dressed.machines[0]);
    tend = tendPipes(run);
    setMachinesInPlay(dressed, [run]);
  }, 60_000);
  afterAll(() => setMachinesInPlay(castle.dressed, undefined));
  const wait = (seconds: number) => { for (let t = 0; t < seconds; t += 0.05) { run.tick(0.05); tend(); } };
  const his = () => plan.beats.find(({ game }) => game?.fed)!;

  it('is Mouse’s to stop, for whoever comes after her for what is there', () => {
    const by = plan.beats.findIndex(({ game }) => game?.name === 'pipes');
    const at = plan.beats.indexOf(his());
    expect(by).toBeGreaterThanOrEqual(0);
    expect(at).toBeGreaterThan(by);
    expect(plan.beats[by].who).toBe('mouse');
    // With its walks to be short a round has as many of the rough ones as it has scenes, but none twice in a heist (docs/heist/short-walks.md).
    const rough = plan.beats.flatMap(({ game }) => (game?.isRough ? [game.name] : []));
    expect(rough).toContain('pipes');
    expect(new Set(rough).size).toBe(rough.length);
    expect(plan.beats[by].water).toEqual({ for: his().who });
    expect(his().item).toBeDefined();
    expect(toldOf(plan, by, castle.names, castle.graph).words).toMatch(/ She turns off the fountain, so that .* can slip past the guard\./);
    expect(toldOf(plan, at, castle.names, castle.graph).words).toMatch(/The guard .* is looking at his dry fountain, and /);
    expect(toldOf(plan, at, castle.names, castle.graph, { undone: new Set([by]) }).words).not.toMatch(/dry fountain/);
    expect(plan.beats[by].links?.filter(({ kind }) => kind === 'water').map(({ beat }) => beat)).toEqual([at]);
  });

  it('has him to be got past while it runs, and he sees whoever walks straight up', () => {
    const { watch } = his().game!;
    const howLit = howLitIn(castle);
    const crept = playEvade(startEvade(watch!, castle.level, undefined, howLit));
    expect([crept.result !== undefined, crept.wentRound, crept.timesCaught]).toEqual([true, false, 0]);
    const noticed = Array.from({ length: 8 }, (_, k) => walkStraight(startEvade({ ...watch!, begins: watch!.begins + (k / 8) * watch!.period }, castle.level, undefined, howLit)).happenings.some(({ kind }) => kind === 'unsure'));
    expect(noticed.filter(Boolean).length).toBeGreaterThanOrEqual(3);
  });

  it('has his back to whoever walks straight up once it is dry', () => {
    const { watch, fed } = his().game!;
    expect([watch!, fed!].map(isTurned)).toEqual([false, true]);
    // He looks at the basin, there where he stands and where each of his rounds begins.
    const { at: basin } = castle.dressed.machines.flatMap(({ parts }) => parts).find(({ what }) => what === 'fountain')!;
    for (const { guards: [{ posts: [at] }] } of [watch!, fed!]) expect(Math.abs(turnBetween(at.yaw, yawTowards(at, basin)))).toBeLessThan(0.05);
    const said = [watch!, fed!].map((one) => { const own = startEvade(one, castle.level); let looked = saysNow(own); while (own.isLooking) { looked = saysNow(own); own.tick(1 / 60, STILL); } return [looked, saysNow(own)]; });
    expect(said.map(([, now]) => now)).toEqual(['He looks after the fountain. He’s fond of it.', 'His fountain has stopped. Slip by behind him.']);
    expect(said[0][0]).toBe(`There’s the ${watch!.prize!.words}.`);
    // The opening look at the dry fountain begins at him, if he is in sight from there, and ends at what is to be taken.
    const { glance, prize, guards: [{ posts: [him] }] } = fed!;
    expect(Math.abs(turnBetween(glance.yaw, yawTowards(glance, prize!)))).toBeLessThan(0.01);
    expect(Math.abs(turnBetween(glance.from!, yawTowards(glance, him)))).toBeLessThan(0.01);
    expect(taskOf(fed!, undefined, 'straight ahead')).toBe(`Past the guard, unseen, to the ${fed!.prize!.words}, straight ahead.`);
    const walked = walkStraight(startEvade(fed!, castle.level, undefined, howLitIn(castle)));
    expect([walked.result !== undefined, walked.wentRound, walked.happenings.filter(({ kind }) => kind === 'unsure' || kind === 'caught')]).toEqual([true, false, []]);
  });

  it('stops as Mouse turns the pipes on its own wall, by touching them where they are seen', () => {
    const part = pipesIn(castle.dressed.machines)!;
    const { laid } = plan.beats.find(({ game }) => game?.name === 'pipes')!.game!;
    const { place } = laid as LaidPipes;
    const { close } = place;
    wait(2);
    expect([run.movedOf('fountain'), run.movedOf('goose'), isFountainOff(castle.dressed)]).toEqual([1, 0, false]);
    const playing = pipes.beginLaid!(castle as unknown as OpenCastle, laid)!;
    const own = (playing as unknown as { run: PipesRun }).run;
    for (let t = 0; t < 1.5; t += 1 / 60) playing.tick(1 / 60, NOTHING_ASKED);
    const tall = Math.tan((FIELD_OF_VIEW * Math.PI) / 360) / (close.zoom ?? 1);
    /** Where a pipe is on the picture. */
    const seen = (square: number) => {
      const { x, y, z } = onPanel(part, square, 0.095);
      const [dx, dy, dz] = [x - close.x, y - close.y, z - close.z];
      const far = -dx * Math.sin(close.yaw) - dz * Math.cos(close.yaw);
      return { x: (dx * Math.cos(close.yaw) - dz * Math.sin(close.yaw)) / (far * tall), y: dy / (far * tall) };
    };
    own.course.pieces.forEach((kind, square) => {
      if (!kind) return;
      const at = seen(square);
      expect(squareOn(onSquares(place, at)), `${square}`).toBe(square);
      // On an upright phone turned sideways, clear of the picture's foot, and under the words over its top.
      expect(Math.abs(at.x)).toBeLessThan(1.6);
      expect(at.y).toBeGreaterThan(-0.95);
      expect(at.y).toBeLessThan(0.64);
      while ((own.course.answer[square] - own.turns[square]) % (kind === 'bend' ? 4 : 2) !== 0 && !own.since) playing.tick(1 / 60, { ...NOTHING_ASKED, touches: (['down', 'up'] as const).map((kind) => ({ kind, id: 1, ...at, isFinger: true })) });
    });
    // The countdown waits from the moment the water is out at the goose, while the fountain is looked at.
    expect(playing.isSettled).toBe(false);
    for (let t = 0; t < 1.5; t += 1 / 60) playing.tick(1 / 60, NOTHING_ASKED);
    expect([playing.isSettled, playing.result]).toEqual([true, undefined]);
    for (let t = 0; t < 7; t += 1 / 60) playing.tick(1 / 60, NOTHING_ASKED);
    wait(5);
    expect(playing.leaves?.fact).toBe('fountain dry');
    expect([outletOf(part), run.movedOf('fountain'), run.movedOf('goose'), isFountainOff(castle.dressed)]).toEqual(['goose', 0, 1, true]);
    // By itself, another round's are laid on the same wall, over the same goose.
    const alone = pipes.begin(castle as unknown as OpenCastle, 4, 99, part.room!)!;
    const own4 = (alone as unknown as { run: PipesRun }).run.course;
    expect([own4.round, own4.seed, own4.outlets.goose]).toEqual([4, 99, own.course.outlets.goose]);
    expect(pipeWallOf(part).course).toBe(own4);
    // The heist beginning anew behind it turns back the castle's own: those that are played are on the wall all the same.
    turnBack(part);
    alone.tick(1 / 60, NOTHING_ASKED);
    expect(pipeWallOf(part).course).toBe(own4);
    // A heist that begins anew finds the castle's own, running.
    expect(turnBack(part).course).toEqual(own.course);
    wait(5);
    expect([run.movedOf('fountain'), run.movedOf('goose'), isFountainOff(castle.dressed)]).toEqual([1, 0, false]);
  });
});

describe('where a thing is said to be', () => {
  // Three metres on, then to the left round a low wall's end, and back on the wall's far side.
  const spot = (x: number, z: number) => ({ x, y: 0, z });
  const straight = [spot(0, 0), spot(0, -1), spot(0, -2), spot(-1, -2), spot(-2, -2), spot(-2, -1), spot(-2, 0)];
  const watch = { straight, exit: straight.at(-1)!, prize: { x: -2.4, y: 0, z: 0, words: 'jewelled book', reach: 0.7 } };
  it('is where the way there goes, and not through a wall', () => {
    expect(wayOutOf(watch, { x: 0, z: 0, yaw: 0 })).toBe('straight ahead');
    expect(wayOutOf(watch, { x: 0, z: -2, yaw: 0 })).toBe('on your left');
    expect(wayOutOf(watch, { x: -2, z: -1.5, yaw: Math.PI })).toBe('straight ahead');
    // A way out through a doorway is told of as it always was.
    expect(wayOutOf({ ...watch, prize: undefined }, { x: 0, z: 0, yaw: 0 })).toBe('on your left');
  });
});

describe('the fountain of Goosemere, seed 11', () => {
  let plan: Plan, level: HeistCastle['level'];
  heistInHooks(11, (own) => { level = own.level; plan = withScenes(own.plan, own.dressed, level, own.names, own.graph); }, goosemere);
  it('has him all the same where he hardly ever looks at the way to it: for the story, and there is a way past him', () => {
    const his = plan.beats.find(({ game }) => game?.fed)!;
    expect(plan.beats.find(({ water }) => water)).toMatchObject({ who: 'mouse', water: { for: his.who }, game: { name: 'pipes' } });
    expect([his.game!.watch!, his.game!.fed!].map(isTurned)).toEqual([false, true]);
    const crept = playEvade(startEvade(his.game!.watch!, level));
    expect([crept.result !== undefined, crept.timesCaught]).toEqual([true, 0]);
  });
});
