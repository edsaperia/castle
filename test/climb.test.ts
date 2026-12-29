import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { isRoom } from '../src/castle/storeys';
import { judge, ROUNDS, type Round } from '../src/minigames/frame';
import { startClimb, type ClimbRun } from '../src/minigames/climb/climb';
import { effort, layHolds, THINKS, type Climb, type Hold, type HoldKind } from '../src/minigames/climb/holds';
import { CLIMB, IVY_SLIDES, LEAP, OFFERED } from '../src/minigames/climb/measures';
import { buttonsOf, keysFor, pressedOf } from '../src/minigames/climb/buttons';
import { leapsLeft, offersFrom, seenAt } from '../src/minigames/climb/offers';
import { climbIn, climbStart, coversOf } from '../src/minigames/climb/onPage';
import { findWalls, isBare, placeOn, type ClimbWall, type Cover } from '../src/minigames/climb/wall';
import { saysNow } from '../src/minigames/climb/words';
import { askedFor, asksForCell, NAMED } from '../src/minigames/names';
import { MINIGAMES } from '../src/minigames/minigames';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { fits } from '../src/play/body';
import { metres } from '../src/scale';
import { askedOf, play, playerNamed, TICK } from './helpers/climbers';
import { flatWall } from './helpers/flatWall';

const M = metres(1);
/** A climb drawn by hand: holds in metres, with the top last. */
function drawn(holds: readonly (readonly [HoldKind, number, number])[], round: Round = 2): Climb {
  const wall = flatWall();
  const [, u, v] = holds.at(-1)!;
  return { wall, round, seed: 1, length: 1, starts: 0, top: { ...wall.tops[0], u: u * M, v: v * M }, holds: holds.map(([kind, u, v]): Hold => ({ kind, u: u * M, v: v * M, isOnWay: true })) };
}
/** Lets time pass with nothing pressed. */
const pass = (run: ClimbRun, seconds: number) => { for (let i = 0; i < Math.round(seconds / TICK); i++) run.tick(TICK); };
const press = (run: ClimbRun, hold: number) => run.tick(TICK, hold);
/** Until something is so, or five seconds have gone. */
function until(run: ClimbRun, isSo: () => boolean) {
  for (let i = 0; i < 300 && !isSo(); i++) run.tick(TICK);
  expect(isSo()).toBe(true);
}
const offered = (run: ClimbRun) => run.offers.map(({ hold }) => hold);
const isOn = (run: ClimbRun, hold: number) => run.doing.kind === 'holds' && run.doing.hold === hold;
const kinds = (run: ClimbRun) => run.happenings.map(({ kind }) => kind);

describe('the holds that have a button', () => {
  it('are those in reach that lead on, and none further off', () => {
    // A stone up to the left, in reach; and one up to the right, too far off.
    const run = startClimb(drawn([['ledge', 5, 3], ['stone', 4, 3.9], ['stone', 7.6, 4.4], ['top', 4, 5.2]]));
    expect(run.offers).toEqual([{ hold: 1, needsSpring: false }]);
  });
  it('are those further off too for as long as a clean spring would get there, and are gone with the moment', () => {
    const run = startClimb(drawn([['ledge', 5, 3], ['stone', 4, 3.9], ['stone', 4, 4.8], ['stone', 4.4, 5.75], ['top', 4, 7]]));
    press(run, 1);
    expect(run.offers).toEqual([{ hold: 2, needsSpring: false }, { hold: 3, needsSpring: true }]);
    until(run, () => isOn(run, 1));
    expect(offered(run)).toEqual([2, 3]);
    pass(run, 0.6);
    expect(offered(run)).toEqual([2]);
  });
  it('are no clean spring from a paw that only reached, as one does who begins part of the way up', () => {
    const run = startClimb({ ...drawn([['ledge', 5, 3], ['stone', 5, 3.9], ['stone', 5, 4.9], ['top', 5, 6]], 1), starts: 1 });
    until(run, () => isOn(run, 1));
    expect(run.moment).toBeUndefined();
    press(run, 2);
    expect(run.clean).toBe(0);
  });
  it('are a few at the most, none under the same thumb as another, and always one that leads on, wherever one hangs', () => {
    let [several, all] = [0, 0];
    for (const round of ROUNDS) for (let seed = 1; seed <= 20; seed++) {
      const climb = layHolds(flatWall(), round, seed)!;
      const left = leapsLeft(climb);
      climb.holds.forEach(({ kind, isOnWay }, from) => {
        if (kind === 'top') return;
        if (isOnWay) expect(left[from], `round ${round}, seed ${seed}, hold ${from}`).toBeLessThan(Infinity);
        if (left[from] === Infinity) return;
        for (const isMoment of [false, true]) {
          const offers = offersFrom(climb, left, from, isMoment);
          expect(offers.length).toBeGreaterThan(0);
          expect(offers.length).toBeLessThanOrEqual(OFFERED.most);
          expect(left[offers[0].hold]).toBeLessThan(left[from]);
          offers.forEach((one, i) => offers.slice(0, i).forEach((other) => {
            const [a, b] = [seenAt(climb.holds[one.hold]), seenAt(climb.holds[other.hold])];
            expect(Math.hypot(a.u - b.u, a.v - b.v)).toBeGreaterThanOrEqual(OFFERED.apart);
          }));
        }
        all++;
        if (offersFrom(climb, left, from, true).length > 1) several++;
      });
    }
    // There is something to choose, most of the time.
    expect(several / all).toBeGreaterThan(0.6);
  });
  it('have a key each, that lies on the keyboard as the hold does from the paws', () => {
    expect(keysFor([{ u: 0, v: 1 }, { u: 1, v: 1 }, { u: -1, v: 0 }])).toEqual(['KeyW', 'KeyE', 'KeyA']);
    // Two the same way: the first has it, and the other the next to it.
    const [first, second] = keysFor([{ u: 0, v: 1 }, { u: 0.1, v: 2 }]);
    expect([first, second]).toEqual(['KeyW', 'KeyE']);
  });
  it('are offered to the page with the ring that closes, bright while a press is a clean spring, and heard by their ids', () => {
    const run = startClimb(drawn([['ledge', 2, 3], ['stone', 3.3, 3], ['stone', 4.6, 3], ['top', 5, 4]]));
    const buttons = () => buttonsOf(run, (hold) => ({ x: hold, y: 0, z: 0 }));
    expect(buttons()).toMatchObject([{ id: 'hold 1', word: 'Stone', key: 'KeyD', gesture: { kind: 'press' }, at: { x: 1 } }]);
    press(run, 1);
    const [early] = buttons();
    expect(early).toMatchObject({ id: 'hold 2', gesture: { kind: 'timed' } });
    expect(early.ring).toBeUndefined();
    until(run, () => run.moment?.isNow === true);
    expect(buttons()[0].ring).toEqual({ share: 1, is: 'fills' });
    expect([pressedOf(run, askedOf(2).deeds), pressedOf(run, askedOf(undefined).deeds), pressedOf(run, undefined)]).toEqual([2, undefined, undefined]);
  });
});

describe('what helps whoever climbs for the first time', () => {
  it('one press far too soon costs little, and each more in a row costs more', () => {
    const run = startClimb(drawn([['ledge', 5, 3], ['stone', 4, 3.9], ['stone', 5, 4.8], ['stone', 4, 5.7], ['stone', 5, 6.6], ['top', 4, 7.5]], 1));
    /** The seconds from landing until the paws can leap again, for the first and the second fumble. */
    const waits: number[] = [];
    press(run, 1);
    for (let k = 0; k < 2; k++) {
      expect(run.doing.kind).toBe('leaps');
      pass(run, 0.12);
      press(run, k + 2);
      until(run, () => run.doing.kind === 'holds');
      const [landed, grip] = [run.time, run.grip];
      press(run, k + 2);
      until(run, () => run.doing.kind === 'leaps');
      waits.push(run.time - landed);
      expect(grip).toBeLessThan(1);
    }
    expect(waits[0]).toBeLessThan(0.55);
    expect(waits[1]).toBeGreaterThan(waits[0] * 1.7);
  });
  it('what comes after ivy on the way is in reach even once the ivy has slid', () => {
    let ivies = 0;
    for (const round of [1, 2, 3, 4, 5] as const) for (let seed = 1; seed < 30; seed++) {
      const way = layHolds(flatWall(), round, seed)?.holds.filter(({ isOnWay }) => isOnWay) ?? [];
      way.slice(0, -1).forEach((one, i) => {
        if (one.kind !== 'ivy') return;
        ivies++;
        expect(effort(way[i + 1].u - one.u, way[i + 1].v - (one.v - THINKS * CLIMB[round].ivyHolds * IVY_SLIDES)), `round ${round}, seed ${seed}`).toBeLessThanOrEqual(LEAP);
      });
    }
    expect(ivies).toBeGreaterThan(20);
  });
  it('a fall is told with what it came of', () => {
    const run = startClimb(drawn([['ledge', 5, 3], ['stone', 4, 3.9], ['top', 4, 5.2]]));
    press(run, 1);
    for (let i = 0; i < 60 * 60 && run.doing.kind !== 'lies'; i++) run.tick(TICK);
    expect(saysNow(run)).toBe('The grip ran out. Up you get.');
  });
  it('nothing is explained to one who presses, and to one who does nothing it is said what to do', () => {
    const run = startClimb(drawn([['ledge', 5, 3], ['stone', 4, 3.9], ['top', 4, 5.2]], 1));
    expect([saysNow(run), saysNow(run, 6)]).toEqual([undefined, 'Press a hold.']);
    press(run, 1);
    expect(saysNow(run)).toBeUndefined();
  });
});

describe('what every minigame shares', () => {
  it('says how well one went', () => {
    const plain = { par: 20, noises: 0, mistakes: 0, clean: 0 };
    expect(judge({ ...plain, seconds: 10 })).toMatchObject({ quality: 0.75 + 0.25, grade: 'well' });
    expect(judge({ ...plain, seconds: 20 })).toMatchObject({ quality: 0.75, grade: 'well' });
    expect(judge({ ...plain, seconds: 30 })).toMatchObject({ quality: 0.5, grade: 'slowly' });
    expect(judge({ ...plain, seconds: 50 })).toMatchObject({ quality: 0, grade: 'badly' });
    // A fall and a noise cost more than their time.
    expect(judge({ ...plain, seconds: 20, mistakes: 1, noises: 1 }).quality).toBeCloseTo(0.63);
    // Helped, it is never better than badly.
    expect(judge({ ...plain, seconds: 10 }, true).grade).toBe('badly');
  });

  it('is asked for by the address, and otherwise not at all', () => {
    expect(askedFor('?seed=3')).toBeUndefined();
    expect(askedFor('?minigame=climb')).toEqual({ name: 'climb', round: 1, turn: 0 });
    expect(askedFor('?minigame=climb&round=4&turn=2')).toEqual({ name: 'climb', round: 4, turn: 2 });
    expect(askedFor('?minigame=climb&round=9&turn=-3')).toEqual({ name: 'climb', round: 1, turn: 0 });
    expect(['?minigame=fit&cell', '?minigame=snatch', '?minigame=fit', '?minigame=climb&cell', '?cell'].map(asksForCell)).toEqual([true, true, false, false, false]);
  });

  it('is listed by the page that chooses one', () => {
    expect(NAMED.map(({ name, label }) => ({ name, label }))).toEqual(MINIGAMES.map(({ name, label }) => ({ name, label })));
  });
});

describe('the climb', () => {
  const near = () => drawn([['ledge', 2, 3], ['stone', 3.3, 3], ['stone', 4.6, 3], ['stone', 6.6, 3], ['top', 9, 8.6]]);

  it('leaps to the hold that is pressed, and hangs there', () => {
    const run = startClimb(near());
    press(run, 1);
    until(run, () => isOn(run, 1));
    expect(run.spot).toEqual({ u: 3.3 * M, v: 3 * M });
    expect(kinds(run)).toEqual(['leap', 'catch']);
  });

  it('goes further and faster on a hold pressed just as the paws land', () => {
    const run = startClimb(near());
    press(run, 1);
    until(run, () => isOn(run, 1));
    // 1.3 m, at the plain pace of 2.3 m/s.
    expect(run.time).toBeCloseTo(1.3 / 2.3, 1);
    press(run, 2);
    const from = run.time;
    until(run, () => isOn(run, 2));
    expect(run.clean).toBe(1);
    expect(run.time - from).toBeLessThan(0.5);
    // The next is 2 m on: only a clean spring reaches it.
    press(run, 3);
    until(run, () => isOn(run, 3));
    expect(run.clean).toBe(2);
    expect(run.falls).toBe(0);
  });

  it('is a fumble to press far too soon, which holds the paws up and is no clean spring', () => {
    const run = startClimb(near());
    press(run, 1);
    pass(run, 0.2);
    press(run, 2);
    until(run, () => isOn(run, 1));
    expect(kinds(run)).toContain('fumble');
    press(run, 2);
    expect(isOn(run, 1)).toBe(true);
    // The press waits until they are ready.
    pass(run, 0.3);
    expect(isOn(run, 1)).toBe(true);
    until(run, () => run.doing.kind === 'leaps');
    expect(run.clean).toBe(0);
  });

  it('holds on when only a clean spring would get there and the moment has gone, at the cost of a moment and some grip', () => {
    const run = startClimb(near());
    for (const hold of [1, 2]) {
      press(run, hold);
      until(run, () => isOn(run, hold));
      pass(run, 0.6);
    }
    const { grip } = run;
    press(run, 3);
    expect(kinds(run)).toContain('too far');
    pass(run, 1);
    expect(isOn(run, 2)).toBe(true);
    expect(run.falls).toBe(0);
    expect(grip - run.grip).toBeGreaterThan(0.05 + 0.9 / 13);
  });

  it('ends a fall on the nearest ledge below, though it was leapt past', () => {
    const run = startClimb(drawn([['ledge', 2, 3], ['stone', 2.9, 4.1], ['ledge', 3.8, 4.4], ['loose', 4.6, 5.2], ['top', 9, 8.6]]));
    press(run, 1);
    until(run, () => isOn(run, 1));
    press(run, 3);
    until(run, () => isOn(run, 3));
    until(run, () => isOn(run, 2));
    expect(run.falls).toBe(1);
  });

  it('goes over any low place in the battlements that is near enough', () => {
    const run = startClimb(drawn([['ledge', 6.8, 7.4], ['top', 7, 8.6], ['top', 9, 8.6]]));
    press(run, 1);
    until(run, () => run.result !== undefined);
    expect(run.doing).toMatchObject({ kind: 'done', top: { u: 7 * M } });
  });

  it('takes a press made while still lying on the ledge', () => {
    const run = startClimb(drawn([['ledge', 2, 3], ['loose', 3.3, 3], ['top', 9, 8.6]]));
    press(run, 1);
    until(run, () => run.doing.kind === 'lies');
    press(run, 1);
    until(run, () => run.doing.kind === 'leaps');
  });

  it('says in the air when to press: the ring closes as the paws land, and is in time for a little before and after', () => {
    const run = startClimb(drawn([['ledge', 2, 3], ['stone', 3.3, 3], ['stone', 4.6, 3], ['top', 5, 4]]));
    press(run, 1);
    pass(run, 0.2);
    expect(offered(run)[0]).toBe(2);
    expect(run.moment!.in).toBeCloseTo(1.3 / 2.3 - 0.2, 1);
    expect(run.moment!.isNow).toBe(false);
    until(run, () => run.moment?.isNow === true);
    expect(run.doing.kind).toBe('leaps');
    until(run, () => isOn(run, 1));
    expect(run.moment).toEqual({ in: 0, isNow: true });
    pass(run, 0.4);
    expect(run.moment).toBeUndefined();
  });

  it('drops who stays on a loose stone, and the hole it leaves then holds', () => {
    const run = startClimb(drawn([['ledge', 2, 3], ['loose', 3.3, 3.5], ['top', 9, 8.6]]));
    press(run, 1);
    until(run, () => isOn(run, 1));
    pass(run, 1.6);
    expect(isOn(run, 1)).toBe(true);
    expect(run.wear(1)).toBeGreaterThan(0.9);
    until(run, () => isOn(run, 0));
    expect(run.isGone(1)).toBe(true);
    press(run, 1);
    until(run, () => isOn(run, 1));
    pass(run, 3);
    expect(isOn(run, 1)).toBe(true);
  });

  it('slides down with the ivy, which then tears', () => {
    const run = startClimb(drawn([['ledge', 2, 3], ['ivy', 3.3, 3.5], ['top', 9, 8.6]]));
    press(run, 1);
    until(run, () => isOn(run, 1));
    pass(run, 1);
    // 30 cm in a second.
    expect(run.spot.v / M).toBeCloseTo(3.2, 1);
    until(run, () => run.falls === 1);
    expect(kinds(run)).toContain('tears');
  });

  it('tires the paws on a stone, and rests them on a ledge', () => {
    const run = startClimb(drawn([['ledge', 2, 3], ['stone', 3.3, 3], ['ledge', 4.6, 3], ['top', 9, 8.6]]));
    press(run, 1);
    until(run, () => isOn(run, 1));
    pass(run, 6);
    // 6 s of the round's 13, and a leap.
    expect(run.grip).toBeCloseTo(1 - 6.57 / 13 - 0.05, 1);
    press(run, 2);
    until(run, () => isOn(run, 2));
    pass(run, 1.2);
    expect(run.grip).toBe(1);
  });

  it('lets go when the paws are worn out', () => {
    const run = startClimb(drawn([['ledge', 2, 3], ['stone', 3.3, 3], ['top', 9, 8.6]], 5));
    press(run, 1);
    until(run, () => isOn(run, 1));
    pass(run, 8);
    expect(run.falls).toBe(1);
  });

  const roped = () => {
    const run = startClimb(drawn([['ledge', 3, 3], ['beam', 4.75, 4.7], ['stone', 6.5, 3.25], ['top', 7, 4]]));
    expect(offered(run)).toEqual([1]);
    press(run, 1);
    until(run, () => run.doing.kind === 'swings');
    return run;
  };
  it('swings on the hook under a beam that is pressed, and flies on to the far hold when that is pressed in time', () => {
    const run = roped();
    expect(offered(run)).toEqual([2]);
    // The ring closes on it as the swing comes there.
    until(run, () => run.moment !== undefined && !run.moment.isNow);
    const [at, left] = [run.time, run.moment!.in];
    until(run, () => run.moment?.isNow === true);
    expect(run.time - at).toBeCloseTo(left, 1);
    press(run, 2);
    until(run, () => isOn(run, 2));
    expect(run.falls).toBe(0);
  });

  it('keeps the rope when the far hold is pressed at the wrong time, which costs a fumble', () => {
    const run = roped();
    until(run, () => run.moment?.isNow !== true);
    press(run, 2);
    expect(run.doing.kind).toBe('swings');
    expect(kinds(run).at(-1)).toBe('fumble');
    pass(run, 0.5);
    until(run, () => run.moment?.isNow === true);
    press(run, 2);
    until(run, () => isOn(run, 2));
    expect(run.falls).toBe(0);
  });

  it('goes on swinging for as long as the paws hold, and never comes to rest', () => {
    const run = roped();
    let furthest = 0;
    pass(run, 5);
    for (let i = 0; i < 240; i++) {
      run.tick(TICK);
      furthest = Math.max(furthest, run.spot.u / M);
    }
    expect(furthest).toBeGreaterThan(6);
  });

  /** Waits on a stone until the guard is right below. */
  const underTheGuard = () => {
    const run = startClimb(drawn([['ledge', 6, 3], ['ledge', 7.2, 3], ['ledge', 8.4, 3], ['top', 9, 8.6]], 3));
    for (let i = 0; i < 40 * 60 && !(run.guard && Math.abs(run.guard.u - run.spot.u) < 0.1 * M); i++) run.tick(TICK);
    expect(run.guard).toBeDefined();
    return run;
  };
  it('is heard by the guard below for a leap over his head', () => {
    const run = underTheGuard();
    press(run, 1);
    pass(run, 0.1);
    expect(kinds(run)).toContain('heard');
    expect(run.guard?.isLooking).toBe(true);
  });
  it('is not heard by him hanging still', () => {
    const run = underTheGuard();
    until(run, () => !run.guard || Math.abs(run.guard.u - run.spot.u) > 3 * M);
    expect(kinds(run)).not.toContain('heard');
  });

  it('always ends: a rope comes down for one who does nothing at all', () => {
    const run = play(layHolds(flatWall(), 1, 1)!, () => undefined);
    expect(run.isHelped).toBe(true);
    expect(run.result?.grade).toBe('badly');
  });

  it('gives the same run for the same presses', () => {
    const climb = layHolds(flatWall(), 4, 7)!;
    const [one, other] = [1, 2].map(() => play(climb, playerNamed('careful', climb, 3)));
    expect(one.result).toEqual(other.result);
    expect(one.result).toBeDefined();
  });
});

describe('the holds of a climb', () => {
  const effortOf = ([a, b]: readonly [Hold, Hold]) => Math.hypot(b.u - a.u, (b.v - a.v) * (b.v > a.v ? 1.15 : 0.8)) / M;

  it.each(ROUNDS)('are a way up in round %i that plain leaps and the hook can always climb', (round) => {
    for (let seed = 1; seed <= 12; seed++) {
      const climb = layHolds(flatWall(), round, seed)!;
      const way = climb.holds.filter(({ isOnWay }) => isOnWay);
      expect(way[0].kind).toBe('ledge');
      expect(way.at(-1)!.kind).toBe('top');
      way.slice(1).forEach((to, i) => {
        const from = way[i];
        // A leap goes 1.65 m, and the hook is thrown 3 m.
        if (to.kind === 'beam') expect(Math.hypot(to.u - from.u, to.v - from.v) / M).toBeLessThan(3);
        else if (from.kind === 'beam') expect(way[i - 1].kind).toBe('ledge');
        else expect(effortOf([from, to])).toBeLessThanOrEqual(1.65);
      });
      // Every hold is a thing of its own on the wall.
      const own = climb.holds.filter(({ kind }) => kind !== 'top');
      own.forEach((one, i) => own.slice(0, i).forEach((other) => expect(Math.hypot(one.u - other.u, one.v - other.v) / M).toBeGreaterThan(0.5)));
    }
  });

  it('are harder round by round: longer gaps, more that gives, and a guard from the third', () => {
    const about = ROUNDS.map((round) => {
      const climbs = Array.from({ length: 40 }, (_, seed) => layHolds(flatWall(), round, seed)!);
      const all = climbs.flatMap(({ holds }) => holds.filter(({ kind }) => kind !== 'top'));
      const gaps = climbs.flatMap(({ holds }) => holds.filter(({ isOnWay }) => isOnWay)).flatMap((to, i, way) => (i && way[i - 1].kind !== 'top' && to.kind !== 'beam' && way[i - 1].kind !== 'beam' ? [effortOf([way[i - 1], to])] : []));
      return { gap: gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length, soft: all.filter(({ kind }) => kind === 'loose' || kind === 'ivy').length / all.length };
    });
    for (let i = 1; i < 5; i++) {
      expect(about[i].gap).toBeGreaterThan(about[i - 1].gap);
      expect(about[i].soft).toBeGreaterThan(about[i - 1].soft);
    }
  });

  it('are the same for the same wall, round and seed, and others for another', () => {
    const [one, same, other] = [5, 5, 6].map((seed) => layHolds(flatWall(), 3, seed)!.holds);
    expect(one).toEqual(same);
    expect(one).not.toEqual(other);
  });
});

/** How a kind of player does over a few climbs: the middle of what they get, from 0 to 1. */
function middling(name: Parameters<typeof playerNamed>[0], round: Round): number {
  const got = Array.from({ length: 9 }, (_, seed) => {
    const climb = layHolds(flatWall(), round, seed)!;
    const { result } = play(climb, playerNamed(name, climb, seed));
    // Whoever plays, it ends.
    expect(result).toBeDefined();
    return result!.quality;
  }).sort((a, b) => a - b);
  return got[4];
}

describe('the skill of it', () => {
  it('lets anybody up the first round who presses with care', () => expect(middling('careful', 1)).toBeGreaterThan(0.7));
  it('is worth getting better at', () => {
    const [master, careful, poor] = (['master', 'careful', 'poor'] as const).map((name) => middling(name, 3));
    expect(master).toBeGreaterThan(careful + 0.1);
    expect(careful).toBeGreaterThan(poor + 0.1);
  });
  it('takes a master to go up the last round well', () => {
    expect(middling('master', 5)).toBeGreaterThan(0.7);
    expect(middling('careful', 5)).toBeLessThan(0.7);
  });
  it('is no use pressing wildly, with two thumbs or on the best of them', () => {
    expect(middling('masher', 2)).toBeLessThan(0.35);
    expect(middling('hammerer', 2)).toBeLessThan(0.35);
  });
  // No button is a wrong way up, so whoever taps any of them at their ease gets there; but later than who looks, and hardly once the holds give.
  it('is worth looking which one presses, and when', () => {
    expect(middling('random', 2)).toBeLessThan(middling('careful', 2) - 0.1);
    expect(middling('random', 4)).toBeLessThan(0.35);
  });
});

describe('a wall to climb on a real castle', () => {
  let dressed: DressedCastle;
  let level: Level;
  let climb: Climb;
  beforeAll(() => {
    dressed = dressCastle(firstPlan({ floors: 3, pathsToTopRoom: 2, otherDestinationRooms: 3, symmetry: 'none', entrance: 'any' }, 3));
    level = createMeshLevel(castleSolids(dressed));
    climb = climbIn({ dressed, level }, 3, 1)!;
  });

  it('has its holds on bare stone, within reach of the paws', () => {
    expect(climb).toBeDefined();
    for (const { kind, u, v } of climb.holds) {
      if (kind === 'top') continue;
      expect(isBare(climb.wall, u, v, metres(0.2))).toBe(true);
      const { x, y, z, yaw } = placeOn(climb.wall, u, v, metres(0.5));
      // Straight ahead of one who faces the wall there is stone, half a metre off.
      expect(level.cast!(x, y, z, -Math.sin(yaw), 0, -Math.cos(yaw), 4)!.distance / M).toBeCloseTo(0.5, 0);
    }
  });

  it('has no place for a hold where a banner hangs', () => {
    const { u, v } = climb.holds[1];
    const { x, z } = placeOn(climb.wall, u, v, 0);
    // A banner a metre wide and two long, hung with its middle on one of the holds.
    const banner = { at: [x, -z, v + M] as const, width: M, height: 2 * M };
    const wallsWith = (covers: readonly Cover[]) => [...findWalls(dressed.storeys, level, { covers, leaves: new Set() })];
    const isSame = (wall: ClimbWall) => wall.pieces[0].from[0] === climb.wall.pieces[0].from[0] && wall.pieces[0].from[1] === climb.wall.pieces[0].from[1];
    expect(isBare(wallsWith([]).find(isSame)!, u, v, metres(0.2))).toBe(true);
    expect(isBare(wallsWith([banner]).find(isSame)!, u, v, metres(0.2))).toBe(false);
    // The castle's own are all told of.
    expect(coversOf(dressed).filter(({ width }) => width > M).length).toBe(dressed.cloths.hung.filter(({ room, width }) => room === null && width > M).length);
  });

  it('comes over the top on to the wall-walk, with room to stand', () => {
    const { arrival: { x, y, z } } = climb.top;
    const here = dressed.storeys.at(Math.floor(y / 2 + 0.2) + 1, dressed.storeys.cellAt(x, -z));
    expect(isRoom(here) && here.kind).toBe('wallWalk');
    expect(fits(level, { x, y, z })).toBe(true);
    expect(level.surfaceBelow(x, z, y + 0.1, y - 0.1)).toBeCloseTo(y, 2);
  });

  it('says where it begins, for a camera to come to: in the open, looking at the climber', () => {
    const { body, camera } = climbStart(climb);
    const [dx, dz] = [body.x - camera.x, body.z - camera.z];
    const far = Math.hypot(dx, dz);
    expect(far / M).toBeGreaterThan(3);
    // The way it looks, by its yaw, is the way to the climber.
    expect((-Math.sin(camera.yaw) * dx - Math.cos(camera.yaw) * dz) / far).toBeGreaterThan(0.9);
    expect(level.cast!(camera.x, camera.y, camera.z, dx / far, 0, dz / far, far - 0.4)).toBeUndefined();
  });
});
