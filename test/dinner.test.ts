// The guard who waits for his dinner in Mousehold's hall (src/heist/dinner.ts, #263): he is to be got past while he is hungry,
// and once somebody has set the great spit going he has his back to whoever slips by.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { nameHouse } from '../src/houses';
import { castleNamed } from '../src/campaign/castles';
import { greatSpit } from '../src/castle/machines/spit';
import { castleSolids } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { piecesOf, withPieces } from '../src/castle/pieceLevel';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { cooksNow, hatchOf, isDinnerUp, keepDown, leverToThrow } from '../src/heist/dinner';
import { dinnerDoes } from '../src/heist/dinnerWords';
import { goingUp, TAKES as PARTS, WAITER_PAR, WAITER_WORDS } from '../src/heist/waiterScene';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { nameRooms } from '../src/heist/places';
import type { Beat, Plan } from '../src/heist/plan';
import { toldOf } from './helpers/told';
import { withScenes } from '../src/heist/watches';
import { createLevers, LEVER_REACH } from '../src/machines/levers';
import { startMachine } from '../src/machines/run';
import { startEvade, type EvadeRun } from '../src/minigames/evade/evade';
import { evading } from '../src/minigames/evade/onPage';
import { isClearIn } from '../src/minigames/evade/sight';
import { saysNow } from '../src/minigames/evade/words';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';
import { metres } from '../src/scale';
import { turnBetween, yawTowards } from '../src/guards/senses';
import { BODY_RADIUS } from '../src/player/measures';
import { firstCastleInHooks } from './helpers/firstCastle';
import { playEvade } from './helpers/playEvade';
import { dressedInHooks } from './helpers/castleInHooks';

/** Walks straight for the way out with no thought of him, as soon as the opening look is over. As he looks round, they stand still, though not at once, or step from side to side. */
function walkStraight(run: EvadeRun, asHeLooks: 'walks on' | 'stands' | 'dithers' = 'walks on'): EvadeRun {
  const { straight, exit, out } = run.watch;
  const way = [...straight, { ...exit, x: exit.x + out.x, z: exit.z + out.z }];
  for (let at = 0, looked = 0; !run.result && run.timesCaught === 0 && run.time < 90;) {
    looked = run.isLookingRound ? looked + 1 / 60 : 0;
    if (looked > 0.6 && asHeLooks !== 'walks on') {
      run.tick(1 / 60, { right: asHeLooks === 'stands' ? 0 : Math.sin(looked * 7) > 0 ? 1 : -1, up: 0, press: false, isHeld: false });
      continue;
    }
    const { x, z, yaw } = run.player;
    while (at < way.length - 1 && Math.hypot(way[at].x - x, way[at].z - z) < 0.2) at++;
    const [dx, dz] = [way[at].x - x, way[at].z - z];
    const far = Math.hypot(dx, dz) || 1;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    run.tick(1 / 60, run.isLooking ? { right: 0, up: 0, press: false, isHeld: false } : { right: (dx * cos - dz * sin) / far, up: (-dx * sin - dz * cos) / far, press: false, isHeld: false });
  }
  return run;
}

const levelOf = (dressed: DressedCastle): Level => withPieces(createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]), piecesOf(dressed));
function plannedIn(dressed: DressedCastle, level: Level): { plan: Plan; graph: NavGraph } {
  const graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  return { graph, plan: withScenes(planFromAnswer(dressed, graph, level)!.plan, dressed, level, nameRooms(dressed), graph) };
}
/** Whether somebody on that floor can walk to within `reach` of a place, round whatever stands there: a flood of steps of 10 cm. */
function comesWithin(level: Level, from: { x: number; y: number; z: number }, to: { x: number; z: number }, reach: number): boolean {
  const step = metres(0.1);
  const seen = new Set(['0 0']);
  const open: [number, number][] = [[0, 0]];
  for (let next = open.shift(); next && seen.size < 40_000; next = open.shift()) {
    const [i, k] = next;
    if (Math.hypot(from.x + i * step - to.x, from.z + k * step - to.z) < reach) return true;
    for (const [a, b] of [[i + 1, k], [i - 1, k], [i, k + 1], [i, k - 1]] as const) {
      if (seen.has(`${a} ${b}`)) continue;
      seen.add(`${a} ${b}`);
      if (!level.nearest(from.x + a * step, from.z + b * step, from.y + 0.15, from.y + 0.8, BODY_RADIUS)) open.push([a, b]);
    }
  }
  return false;
}
const isHis = ({ game }: Beat) => game?.fed !== undefined;

interface Served { dressed: DressedCastle; level: Level; plan: Plan; graph: NavGraph }
let served: readonly Served[];
firstCastleInHooks({ what: 'a guard who waits for his dinner', id: 'mousehold', least: 6, among: 30, has: ({ plan: made, dressed: own }): Served | undefined => {
  const dressed = own ?? dressCastle(made);
  if (!hatchOf(dressed)) return undefined;
  const level = levelOf(dressed);
  const { plan, graph } = plannedIn(dressed, level);
  return plan.beats.some(isHis) ? { dressed, level, plan, graph } : undefined;
} }, (_, __, all) => { served = all; });

/** Of 24 who walk straight through, how many he notices while he is hungry, in each of them. */
const minded: number[] = [];
/** Where their way comes near him once he has his dinner: whether whoever walks on as he looks round is noticed, and whoever dithers is caught. */
const underHisEyes: [boolean, boolean][] = [];

describe.each([0, 1, 2, 3, 4, 5])('the guard who waits for his dinner, in Mousehold, the castle %i after the first that has him', (nth) => {
  let [dressed, level, plan, graph] = [] as unknown as [DressedCastle, Level, Plan, NavGraph];
  beforeAll(() => { ({ dressed, level, plan, graph } = served[nth]); });

  it('is in the hall once, after the first round, with somebody in the kitchen before him in the same one', () => {
    const at = plan.beats.findIndex(isHis);
    const by = plan.beats.findIndex(({ dinner }) => dinner !== undefined);
    expect(plan.beats.filter(isHis)).toHaveLength(1);
    expect(plan.beats.filter(({ game }) => game?.watch)).toHaveLength(1);
    const { game, round, who } = plan.beats[at];
    expect(game!.room).toBe(hatchOf(dressed)!.part.room);
    expect(by).toBeGreaterThanOrEqual(0);
    expect(by).toBeLessThan(at);
    expect([round! > 1, plan.beats[by].round, plan.beats[by].dinner]).toEqual([true, round, { for: who, ...(plan.beats[by].who === 'mouse' && { rides: true }) }]);
    const [{ words }, after] = [by, at].map((i) => toldOf(plan, i, nameRooms(dressed), graph));
    expect(words).toMatch(plan.beats[by].who === 'mouse' ? / She pulls the lever by the spit, and goes up with the guard’s dinner, so that .* can slip by behind him\./ : / pulls? the lever by the spit, and up goes the guard’s dinner, so that .* can slip by behind him\./);
    expect(after.words).toMatch(/The guard in (?:the|a) great hall is at his dinner, and .* by behind him\./);
    // Told on the plan as a link where one does it for another.
    expect(plan.beats[by].links?.filter(({ kind }) => kind === 'dinner').map(({ beat }) => beat) ?? []).toEqual(plan.beats[by].who === who ? [] : [at]);
  });

  it('can be got past while he is hungry, as one would', () => {
    const { watch } = plan.beats.find(isHis)!.game!;
    const crept = playEvade(startEvade(watch!, level));
    expect([crept.result !== undefined, crept.wentRound, crept.timesCaught]).toEqual([true, false, 0]);
    // From many moments of his round. (Eight were too few: which they were decided it.)
    const noticed = Array.from({ length: 24 }, (_, k) => walkStraight(startEvade({ ...watch!, begins: watch!.begins + (k / 24) * watch!.period }, level)).happenings.some(({ kind }) => kind === 'unsure'));
    minded.push(noticed.filter(Boolean).length);
  });

  it('has his back to whoever walks through once he has it, and half turns once, seeing only who moves', () => {
    const { fed } = plan.beats.find(isHis)!.game!;
    const said = [plan.beats.find(isHis)!.game!.watch!, fed!].map((one) => { const run = startEvade(one, level); while (run.isLooking) run.tick(1 / 60, { right: 0, up: 0, press: false, isHeld: false }); return saysNow(run); });
    expect(said).toEqual(['He’s waiting for his dinner. It’s late.', 'He has his dinner. We slip by behind him. If he looks round, we’re furniture.']);
    const run = walkStraight(startEvade(fed!, level), 'stands');
    const [he] = fed!.guards[0].posts;
    const nearest = Math.min(...fed!.straight.map(({ x, z }) => Math.hypot(x - he.x, z - he.z)));
    // Where their way comes nowhere near him he may never have cause to.
    const looks = run.happenings.filter(({ kind }) => kind === 'looks round').length;
    expect(looks).toBeLessThanOrEqual(1);
    if (nearest < metres(5)) expect(looks).toBe(1);
    expect([run.result !== undefined, run.wentRound, run.happenings.filter(({ kind }) => kind === 'unsure' || kind === 'caught')]).toEqual([true, false, []]);
    expect(run.took).toBeLessThan(run.par);
    // Whoever walks on under his eyes is noticed, and whoever dithers there is caught.
    if (nearest >= metres(5)) return;
    const does = (how?: 'dithers') => walkStraight(startEvade(fed!, level), how).happenings.map(({ kind }) => kind);
    underHisEyes.push([does().includes('unsure'), does('dithers').includes('caught')]);
  });

  it('has floor beside the hatch, where Mouse climbs out behind him, clear of where he stands', () => {
    const hatch = hatchOf(dressed)!;
    const scene = goingUp(hatch, startMachine(hatch.machine), level, { x: 0, y: 0, z: 0 }, 1);
    // And in the hall there is room for the camera: never his head and nothing else.
    for (let t = 0; t < 20 && scene.doing !== 'looks'; t += 1 / 30) scene.tick(1 / 30, NOTHING_ASKED);
    const [eye, he] = [scene.camera(0), scene.others[0]];
    expect(Math.hypot(eye.x - he.x, eye.z - he.z)).toBeGreaterThan(metres(1.15));
    const { x, y, z } = scene.ends;
    expect(level.nearest(x, z, y + 0.15, y + 0.8, BODY_RADIUS)).toBeUndefined();
    expect(level.surfaceBelow(x, z, y + 0.2, y - 0.2)).toBeCloseTo(hatch.part.at.y, 1);
    expect(Math.hypot(x - hatch.part.at.x, z - hatch.part.at.z)).toBeGreaterThan(0.55);
  });

  it('is come upon with a view of him, or of the way, and never of a wall', () => {
    const run = startEvade(plan.beats.find(isHis)!.game!.fed!, level);
    const { x, y, z, yaw } = run.player;
    const [dx, dz] = [-Math.sin(yaw), -Math.cos(yaw)];
    const he = run.guards[0];
    const isSeen = Math.abs(turnBetween(yaw, yawTowards(run.player, he))) < 0.01;
    const free = level.cast!(x, y + 0.7, z, dx, 0, dz, 20)?.distance ?? 20;
    // As far as he is, but for his own width; or else some 2 m of it at the least.
    expect(free).toBeGreaterThan(isSeen ? Math.hypot(he.x - x, he.z - z) - 0.3 : metres(2));
  });

  it('is looked at where he eats as it opens, and not where he used to walk', () => {
    const fed = plan.beats.find(isHis)!.game!.fed!;
    const { glance, guards: [{ posts: [he] }] } = fed;
    const clear = isClearIn(level);
    const isInSight = clear(glance, { x: he.x, y: he.y + metres(1.2), z: he.z });
    // In a castle with nowhere to see both from, the way out alone, and nobody is said to be there.
    expect(glance.from === undefined || isInSight && Math.abs(turnBetween(glance.from, yawTowards(glance, he))) < 0.01).toBe(true);
    expect(clear(glance, { x: fed.exit.x, y: fed.exit.y + metres(1.3), z: fed.exit.z })).toBe(true);
  });

  it('has a napkin on both ways, and eats only once he has it', () => {
    const { watch, fed } = plan.beats.find(isHis)!.game!;
    nameHouse(dressed.plan.seed, 'crumb');
    const castle = { dressed, level, plan: dressed.plan, onLand: {} } as unknown as Parameters<typeof evading>[0];
    expect([watch!, fed!].map((one) => evading(castle, one).others.map(({ hasNapkin, hasCheese, act }) => [hasNapkin, hasCheese, act?.clip]))).toEqual([[[true, undefined, undefined]], [[true, true, 'habit begins']]]);
  });

  it('is come in on without a sound, but not just after a crash (#429)', () => {
    const { watch } = plan.beats.find(isHis)!.game!;
    const castle = { dressed, level, plan: dressed.plan, onLand: {} } as unknown as Parameters<typeof evading>[0];
    expect([false, true].map((isLoud) => evading(castle, watch!, { who: 'fox', canCome: () => false, isLoud }).intro)).toEqual(['There’s a guard in there. And past him, without a sound.', 'There’s a guard in there.']);
  });

  it('has no table laid across the hatch, but only what stands on its ledge', () => {
    const { room, at } = hatchOf(dressed)!.part;
    const { models, pieces } = dressed.furnishings;
    const tables = pieces.filter((piece) => piece.room === room && models[piece.model].kind === 'Trestle table');
    // A cell is 1.7 units across, and a table lies along the middle of one.
    for (const { at: [x, y] } of tables) expect(Math.hypot(x - at.x, y + at.z)).toBeGreaterThan(1);
  });
});

it('he minds who walks straight through in most of those halls: a sixth of them at the least', () => {
  expect(minded).toHaveLength(6);
  expect(minded.filter((one) => one >= 4).length, minded.join()).toBeGreaterThanOrEqual(4);
});

it('and as he looks round from his dinner, in most again: a table or a pillar may be between just there', () => {
  expect(underHisEyes.length).toBeGreaterThanOrEqual(3);
  for (const k of [0, 1]) expect(underHisEyes.filter((one) => one[k]).length, JSON.stringify(underHisEyes)).toBeGreaterThan(underHisEyes.length / 2);
});

describe('Mouse, up with the dinner', () => {
  const flat = { cast: () => undefined, surfaceBelow: (_x: number, _z: number, top: number) => top - 0.2, nearest: () => undefined } as unknown as Level;
  let hatch: NonNullable<ReturnType<typeof hatchOf>>;
  beforeAll(() => { hatch = hatchOf(served[0].dressed)!; });
  const begin = (seed = 1) => { const run = startMachine(hatch.machine); return { run, scene: goingUp(hatch, run, flat, { x: hatch.part.at.x, y: 0, z: hatch.part.at.z + 1 }, seed) }; };
  type Own = ReturnType<typeof begin>;
  /** Goes on until it is at one part of it, with the machine going too. */
  const goTo = ({ run, scene }: Own, part: keyof typeof PARTS | 'over', press = false) => {
    let time = 0;
    for (; time < 60 && (part === 'over' ? !scene.result : scene.doing !== part); time += 1 / 60) { scene.tick(1 / 60, { ...NOTHING_ASKED, press }); run.tick(1 / 60); }
    return time;
  };
  const wait = ({ scene }: Own, seconds: number, isHeld = false) => { for (let t = 0; t < seconds; t += 1 / 60) scene.tick(1 / 60, { ...NOTHING_ASKED, isHeld }); };
  /** Somebody who holds the button while his paw is out, and sees each change so many seconds late. */
  const byHisPaw = (own: Own, late: number) => {
    let [time, isHeld] = [0, false];
    const seen: { at: number; isOut: boolean }[] = [];
    while (!own.scene.result && time < 120) {
      const { act } = own.scene.others[0] ?? {};
      seen.push({ at: time, isOut: act?.clip === 'begs' && (act.at ?? 1) > 0.9 });
      while (seen.length > 1 && seen[1].at <= time - late) seen.shift();
      isHeld = seen[0].at <= time - late && seen[0].isOut;
      own.scene.tick(1 / 60, { ...NOTHING_ASKED, isHeld });
      own.run.tick(1 / 60);
      time += 1 / 60;
    }
    return own.scene.result;
  };

  it('is handed the cheese, and past him, by whoever goes by his paw', () => {
    const own = begin();
    goTo(own, 'rings');
    expect([own.run.movedOf('waiter in the hall'), own.run.rungAgo('dinner bell') < 0.1, own.scene.camera(0).distance]).toEqual([1, true, 0]);
    goTo(own, 'asks');
    // The button is there from the first, and nothing but his paw says when.
    expect([own.scene.isReady, own.scene.button, own.scene.says.now, own.scene.others[0].act?.clip]).toEqual([undefined, WAITER_WORDS.button, undefined, 'begs']);
    byHisPaw(own, 0.3);
    expect(own.scene.result!.mistakes).toBe(0);
    expect(own.scene.others[0].hasCheese).toBe(true);
    // He has turned from where she came out.
    const [{ yaw, x, z }] = own.scene.others;
    const { ends } = own.scene;
    expect(-Math.sin(yaw) * (ends.x - x) - Math.cos(yaw) * (ends.z - z)).toBeLessThan(0);
  });

  it('is clean for whoever sees his paw 0.3 s late, whatever he does, and never done at one go', () => {
    const all = Array.from({ length: 40 }, (_, seed) => { const own = begin(seed); let times = 0; let was = ''; const tick = own.scene.tick.bind(own.scene); own.scene.tick = (...asked) => { tick(...asked); if (own.scene.doing !== was) { was = own.scene.doing; if (was === 'asks') times++; } }; return { result: byHisPaw(own, 0.3)!, times }; });
    expect(all.map(({ result }) => result.mistakes)).toEqual(all.map(() => 0));
    for (const { result: { seconds }, times } of all) { expect(times).toBeGreaterThan(1); expect(seconds).toBeLessThan(WAITER_PAR * 1.6); }
    // As long as it is meant to take, about.
    const middle = all.map(({ result }) => result.seconds).sort((a, b) => a - b)[20];
    expect(Math.abs(middle - WAITER_PAR)).toBeLessThan(3);
  });

  it('gives him a start if the cheese moves as he looks: the cover goes on, and it is put back some of the way', () => {
    const own = begin();
    goTo(own, 'lifts');
    // Not for a button that was down already.
    wait(own, PARTS.lifts + 0.6, true);
    expect(own.scene.doing).toBe('looks');
    wait(own, 0.1);
    goTo(own, 'asks');
    for (let t = 0; t < 6 && own.scene.doing !== 'starts'; t += 1 / 60) own.scene.tick(1 / 60, { ...NOTHING_ASKED, isHeld: true });
    expect([own.scene.doing, own.scene.others[0].state, own.scene.says.now]).toEqual(['starts', 'chasing', WAITER_WORDS.soon]);
    expect(byHisPaw(own, 0.3)!.mistakes).toBe(1);
  });

  it('is passed in the end even by whoever sees it all half a second late', () => {
    for (let seed = 0; seed < 20; seed++) expect(byHisPaw(begin(seed), 0.5), `seed ${seed}`).toBeDefined();
  });

  it('has him look again, and again hold out his paw, if nothing comes; and find it nearer if it has', () => {
    const own = begin();
    goTo(own, 'asks');
    goTo(own, 'looks');
    expect(own.scene.says.now).toBeUndefined();
    goTo(own, 'asks');
    wait(own, 0.7, true);
    goTo(own, 'looks');
    expect(own.scene.says.now).toBe(WAITER_WORDS.nearer);
    expect(own.scene.result).toBeUndefined();
  });

  it('is never the same wait: from 1.3 to 2.9 seconds', () => {
    const waits = Array.from({ length: 12 }, (_, seed) => { const own = begin(seed); goTo(own, 'looks'); return goTo(own, 'asks'); });
    expect(Math.min(...waits)).toBeGreaterThan(1.25);
    expect(Math.max(...waits)).toBeLessThan(2.95);
    expect(Math.max(...waits) - Math.min(...waits)).toBeGreaterThan(0.6);
  });

  it('leaves the dinner up and its cover on, however it ends', () => {
    const own = begin();
    expect(own.run.isBare('waiter in the hall')).toBe(true);
    own.scene.dispose();
    own.run.tick(20);
    expect([own.run.movedOf('waiter in the hall'), own.run.isBare('waiter in the hall'), own.run.isBare('great spit')]).toEqual([1, false, true]);
    // And for another go the cheese is on the spit again.
    createLevers().come([own.run], { x: 99, y: 0, z: 99 }, false);
    expect(own.run.isBare('great spit')).toBe(false);
  });
});

describe('a castle with no waiter', () => {
  // A step in each hook.
  let [dressed, level, told] = [] as unknown as [DressedCastle, ReturnType<typeof levelOf>, ReturnType<typeof plannedIn>];
  dressedInHooks(settle({ ...castleNamed('mousehold')!.recipe, machine: 'none' }, 1), 1, true, (own) => { dressed = own; });
  beforeAll(() => { level = levelOf(dressed); });
  beforeAll(() => { told = plannedIn(dressed, level); });
  it('nobody waits for a dinner in a castle with no waiter', () => {
    expect(hatchOf(dressed)).toBeUndefined();
    expect(told.plan.beats.some(({ game, dinner }) => game?.watch || dinner)).toBe(false);
  });
});

it('dinner is up once the machine that brings it goes, and not while its flue is shut', () => {
  const run = startMachine(served[0].dressed.machines[0]);
  expect(isDinnerUp([run])).toBe(true);
  run.fail('flue', 'shut');
  run.tick(8);
  expect([isDinnerUp([run]), isDinnerUp([])]).toEqual([false, false]);
});

it('keeps whoever is in the kitchen at it until its lever is thrown, and tells of it no longer than that (#574)', () => {
  const beats = [{ who: 'fox' }, { who: 'fox', dinner: { for: 'fox' } }, { who: 'fox' }] as Beat[];
  expect(([[0, 'running'], [1, 'running'], [2, 'running'], [1, 'done']] as const).map(([beat, state]) => cooksNow({ beats }, { state, beat }) === beats[1])).toEqual([false, true, false, false]);
  for (const { dressed, level, plan } of served) {
    const run = startMachine(hatchOf(dressed)!.machine);
    // As it is found in a heist, by whoever is still far from it.
    createLevers().come([run], { x: 1e6, y: 0, z: 0 }, true);
    const lever = leverToThrow([run])!;
    // It is in the room that they are sent to, with somewhere to stand by it, and to be got to from there.
    const kitchen = plan.beats.find(({ dinner }) => dinner)!.where.room;
    expect([lever.kind, lever.room]).toEqual(['lever', kitchen]);
    const { graph } = plannedIn(dressed, level);
    const end = plan.beats.find(({ dinner }) => dinner)!.route.path.at(-1)!;
    const floor = hatchOf(dressed)!.part.at.y - hatchOf(dressed)!.part.reach!;
    expect(comesWithin(level, { x: graph.x[end], y: floor, z: -graph.y[end] }, lever.at, LEVER_REACH), `castle ${dressed.plan.seed}`).toBe(true);
    // One that is stuck keeps nobody there.
    run.fail(lever.id, 'jammed');
    expect(leverToThrow([run])).toBeUndefined();
    run.mend(lever.id);
    createLevers().come([run], { x: lever.at.x, y: lever.at.y - 0.7, z: lever.at.z }, true)!.throws();
    expect(leverToThrow([run])).toBeUndefined();
  }
});

it('says who does it for whom', () => {
  expect([dinnerDoes('mouse', 'fox'), dinnerDoes('fox', 'fox'), dinnerDoes('fox', 'bat')]).toEqual([
    'gets the dinner going, so that I can slip by behind it', 'gets the dinner going, to slip by behind it', 'gets the dinner going, so that {bat} can slip by behind it',
  ]);
});

it('the waiter stays below for whoever is to get in, once it has come down, and goes up again when nobody is', () => {
  const machine = greatSpit({ kitchen: 'kitchen', hall: 'hall', hearth: { foot: { x: 0, y: 0, z: 0 }, yaw: 0 }, waiter: { foot: { x: 3, y: 0, z: 0 }, yaw: 0 }, storey: 2 });
  const run = startMachine(machine);
  const hatch = { machine, part: machine.parts.find(({ what }) => what === 'hall waiter')! };
  const [low, high] = ['dumb waiter', hatch.part.id];
  let [top, downAt] = [0, -1];
  for (let t = 0; t < 60; t += 0.1) {
    run.tick(0.1);
    top = Math.max(top, run.movedOf(low));
    // From when it is on its way down.
    if (top === 1) keepDown(run, hatch);
    if (top === 1 && downAt < 0 && run.movedOf(low) < 0.03) downAt = t;
    if (downAt >= 0) expect(Math.max(run.movedOf(low), run.movedOf(high))).toBeLessThan(0.05);
  }
  expect(downAt).toBeGreaterThan(5);
  expect([run.stateOf(low), run.stateOf(high)]).toEqual(['going', 'going']);
  for (let t = 0; t < 9; t += 0.1) run.tick(0.1);
  expect(run.movedOf(low)).toBeGreaterThan(0.9);
});
