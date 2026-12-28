import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, firstPlan } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { NOTHING_ASKED, ROUNDS, type Round } from '../src/minigames/frame';
import { cameraAt, rangeIn, type Mark, type Range } from '../src/minigames/shot/place';
import { turnTo } from '../src/sums';
import { startShot, type ShotRun } from '../src/minigames/shot/shot';
import { leftOf, resultWords, saysNow, taskOf, whyOf } from '../src/minigames/shot/words';
import { fits } from '../src/play/body';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { metres } from '../src/scale';
import { bareHall, hallRange, shooter, shootOut, TICK } from './helpers/shooters';

const M = metres(1);
const hall = bareHall();
/** One still lantern straight ahead, so far off, its middle 1.5 m up, as high as the bow. */
const ahead = (far: number, round: Round = 1, more: Partial<Mark> = {}): Range => ({
  round, seed: 1, feet: { x: -11 * M, y: 0, z: 0 }, yaw: -Math.PI / 2, pitch: 0, room: 'hall',
  marks: [{ kind: 'lantern', hook: { x: (far - 11) * M, y: 2.12 * M, z: 0 }, chain: 0.4 * M, out: { x: -1, y: 0, z: 0 }, swing: 0, phase: 0, ...more }],
});
const HOLD = { ...NOTHING_ASKED, press: false, isHeld: true };
const pass = (run: ShotRun, seconds: number, asked = NOTHING_ASKED) => { for (let i = 0; i < Math.round(seconds / TICK); i++) run.tick(TICK, asked); };
const kinds = (run: ShotRun) => run.happenings.map(({ kind }) => kind);
/** Turns the bow until it points a little over the first mark, steadies it, and looses. */
function shootAt(run: ShotRun, over = 0) {
  for (let i = 0; i < 240; i++) {
    const [at, from] = [run.middle(0), run.camera];
    const to = { x: at.x - from.x, y: at.y + over - from.y, z: at.z - from.z };
    const side = turnTo(run.yaw, Math.atan2(-to.x, -to.z));
    const up = Math.atan2(to.y, Math.hypot(to.x, to.z)) - run.pitch;
    // The stick towards it, all the way until it is near.
    const gap = Math.hypot(side, up) || 1;
    const push = Math.min(1, gap / 0.03);
    run.tick(TICK, { right: (-side / gap) * push, up: (up / gap) * push, press: false, isHeld: i > 190 });
  }
  run.tick(TICK, NOTHING_ASKED);
}

describe('the shot', () => {
  it('looses a bolt when the held button is let go, and hits what the ring is on', () => {
    const run = startShot(ahead(7), hall);
    // At 7 m a bolt falls 8 cm.
    shootAt(run, 0.08 * M);
    expect(kinds(run)).toContain('loosed');
    pass(run, 0.5);
    expect(run.hitAt[0]).toBeDefined();
    expect(run.misses).toBe(0);
    // The last hit is seen for 1.9 s before it is over.
    pass(run, 2);
    expect(run.result?.grade).toBe('well');
  });

  it('drops the bolt as it flies: straight at a far mark falls low, and over it hits', () => {
    // At 16 m, 55 m/s: 0.29 s, in which it falls 41 cm.
    const straight = startShot(ahead(16, 5), hall);
    shootAt(straight);
    pass(straight, 0.6);
    expect(straight.hitAt[0]).toBeUndefined();
    expect(straight.misses).toBe(1);
    expect(straight.lastMiss!.up).toBeLessThan(0);
    const over = startShot(ahead(16, 5), hall);
    shootAt(over, 0.41 * M);
    pass(over, 0.6);
    expect(over.hitAt[0]).toBeDefined();
  });

  it('sways, steadies while the breath is held, and shakes when it runs out', () => {
    const run = startShot(ahead(7, 5), hall);
    const spread = (seconds: number, asked = NOTHING_ASKED) => {
      const seen: number[] = [];
      for (let i = 0; i < seconds / TICK; i++) {
        run.tick(TICK, asked);
        seen.push(run.yaw);
      }
      return Math.max(...seen) - Math.min(...seen);
    };
    const loose = spread(1.4);
    pass(run, 0.4, HOLD);
    const held = spread(1.2, HOLD);
    expect(held).toBeLessThan(loose * 0.3);
    // The round's breath is 1.8 s.
    pass(run, 0.4, HOLD);
    expect(kinds(run)).toContain('gasps');
    expect(run.steady).toBeLessThan(1);
  });

  it('looses nothing while the bow is being wound', () => {
    // Pointed well away from the lantern, or the first bolt would end it.
    const run = startShot({ ...ahead(7), yaw: -Math.PI / 2 - 0.6 }, hall);
    // Held long enough each time for the eye to come to the sight: 0.35 s of its 0.4 s is past 0.7 of the way.
    for (let i = 0; i < 2; i++) {
      pass(run, 0.35, HOLD);
      run.tick(TICK, NOTHING_ASKED);
    }
    expect(run.bolts).toBe(3);
    pass(run, 1.5);
    pass(run, 0.35, HOLD);
    run.tick(TICK, NOTHING_ASKED);
    expect(run.bolts).toBe(2);
  });

  it('looses nothing for a tap or a swipe to look round: only once the eye has come to the sight', () => {
    // Pointed away from the lantern, so that a bolt would only miss.
    const run = startShot({ ...ahead(7), yaw: -Math.PI / 2 - 0.6 }, hall);
    // A swipe: a finger down for a fifth of a second, turning the bow as it goes, and up. The eye is half way to the sight.
    pass(run, 0.2, { ...HOLD, turnLeft: 0.02 });
    expect(run.sight).toBeCloseTo(0.5, 1);
    run.tick(TICK, NOTHING_ASKED);
    expect([run.bolts, kinds(run).includes('loosed')]).toEqual([4, false]);
    // A tap does no more.
    pass(run, 0.05, HOLD);
    run.tick(TICK, NOTHING_ASKED);
    expect(run.bolts).toBe(4);
    // Held 0.3 s, past 0.7 of the way, letting go looses one.
    pass(run, 1);
    pass(run, 0.3, HOLD);
    run.tick(TICK, NOTHING_ASKED);
    expect(run.bolts).toBe(3);
  });

  /** Points the bow over the lantern by its fall, held from `holds` on, until it is on and, if held, steady at the sight. */
  function onIt(run: ShotRun, holds: number) {
    for (let i = 0; i < 300 && !(run.isOn && i > holds + 40); i++) {
      const [at, from] = [run.middle(0), run.camera];
      const to = { x: at.x - from.x, y: at.y + 0.08 * M - from.y, z: at.z - from.z };
      const [side, up] = [turnTo(run.yaw, Math.atan2(-to.x, -to.z)), Math.atan2(to.y, Math.hypot(to.x, to.z)) - run.pitch];
      run.tick(TICK, { right: Math.max(-1, Math.min(1, -side / 0.03)), up: Math.max(-1, Math.min(1, up / 0.03)), press: false, isHeld: i > holds });
    }
    expect(run.isOn).toBe(true);
  }
  /** How far, in radians, the lantern is from the middle of the picture as it is drawn. */
  const offMiddle = (run: ShotRun) => {
    const { x, y, z, yaw, pitch } = run.seen;
    const to = { x: run.middle(0).x - x, y: run.middle(0).y + 0.08 * M - y, z: run.middle(0).z - z };
    return Math.hypot(turnTo(yaw, Math.atan2(-to.x, -to.z)), Math.atan2(to.y, Math.hypot(to.x, to.z)) - pitch);
  };

  it('comes to the sight as it is held, with what is aimed at still in the middle of the picture', () => {
    const run = startShot(ahead(7), hall);
    onIt(run, 9999);
    const shoulder = run.seen;
    expect(offMiddle(run)).toBeLessThan(0.01);
    // Held for half a second: the eye is at the sight, 0.35 m ahead of the bow at 1.5 m up, some 0.9 m from the shoulder,
    // and the body is no longer drawn; and the lantern is in the middle still.
    pass(run, 0.5, HOLD);
    const at = run.seen;
    const bow = { x: -11 * M + 0.35 * M * -Math.sin(run.yaw), y: 1.5 * M, z: 0.35 * M * -Math.cos(run.yaw) };
    expect(Math.hypot(at.x - bow.x, at.z - bow.z)).toBeLessThan(0.05 * M);
    expect(Math.hypot(shoulder.x - at.x, shoulder.z - at.z)).toBeGreaterThan(0.6 * M);
    expect(offMiddle(run)).toBeLessThan(0.01);
  });

  it('turns by half as much at the sight as over the shoulder, for a thumb to settle it, and no less', () => {
    // Two alike, held to the sight; one swiped by 0.1 in one tick: 0.4 of a swipe, and half that at the sight, 0.02 rad.
    const [swiped, still] = [startShot(ahead(7), hall), startShot(ahead(7), hall)];
    for (const run of [swiped, still]) pass(run, 0.6, HOLD);
    expect(swiped.sight).toBe(1);
    swiped.tick(TICK, { ...HOLD, turnLeft: 0.1 });
    still.tick(TICK, HOLD);
    expect(turnTo(still.yaw, swiped.yaw)).toBeCloseTo(0.4 * 0.5 * 0.1, 6);
  });

  it('lets go just after the ring was gold, and the bolt goes where it was gold; later, where it points', () => {
    const fired = (late: number) => {
      const run = startShot(ahead(7), hall);
      onIt(run, 60);
      // A swipe throws it off, still held: at the sight 0.4 × 0.5 of 0.3, 0.06 rad, which is 42 cm at 7 m, past the
      // lantern's 22 cm.
      run.tick(TICK, { ...HOLD, turnLeft: 0.3 });
      pass(run, late, HOLD);
      expect(run.isOn).toBe(false);
      run.tick(TICK, NOTHING_ASKED);
      pass(run, 0.5);
      return run.hitAt[0] !== undefined;
    };
    // Within a quarter of a second of gold, for a hand is no quicker: it hits. Half a second on, it is where it points.
    expect(fired(0.1)).toBe(true);
    expect(fired(0.5)).toBe(false);
  });

  it('looses nothing when the finger that held begins to swipe: it is looking round, and its letting go is none', () => {
    const run = startShot({ ...ahead(7), yaw: -Math.PI / 2 - 0.6 }, hall);
    // Held long enough for the eye to be at the sight, and then the finger swipes: the page says so, and it holds no more.
    pass(run, 0.5, HOLD);
    run.tick(TICK, { ...NOTHING_ASKED, isLook: true, turnLeft: 0.05 });
    pass(run, 0.3, { ...NOTHING_ASKED, turnLeft: 0.02 });
    expect([run.bolts, kinds(run).includes('loosed')]).toEqual([4, false]);
    // The same let go without a swipe looses one.
    pass(run, 0.5, HOLD);
    run.tick(TICK, NOTHING_ASKED);
    expect(run.bolts).toBe(3);
  });

  it('says it is out of time when it is, and not that the bolts are gone', () => {
    const run = startShot(ahead(7), hall);
    // Nobody shoots: it ends at three times its par, 21 s for one mark, with four bolts left.
    pass(run, 21.2);
    expect(run.bolts).toBe(4);
    expect(saysNow(run)).toBe('Out of time.');
  });

  it('says how many bolts are left, and in the last third of its time how many seconds, for it ends when they are gone', () => {
    // Par 7 s for one mark: it ends at 21 s, and from 14 s the seconds are said.
    const run = startShot(ahead(7), hall);
    pass(run, 10);
    expect(leftOf(run)).toBe('4 bolts');
    pass(run, 6);
    expect(leftOf(run)).toBe('4 bolts · 5 s left');
  });

  it('is turned by a swipe as well as by the stick, and only so far', () => {
    const run = startShot(ahead(7), hall);
    run.tick(TICK, { ...NOTHING_ASKED, turnLeft: 0.5, turnUp: 0 });
    expect(turnTo(-Math.PI / 2, run.yaw)).toBeCloseTo(0.2, 1);
    pass(run, 5, { ...NOTHING_ASKED, right: 1 });
    expect(turnTo(-Math.PI / 2, run.yaw)).toBeGreaterThan(-1.15);
  });

  it('cuts a rope anywhere along it, but not beside it', () => {
    const rope: Partial<Mark> = { kind: 'rope', chain: 1.3 * M, hook: { x: -4 * M, y: 2.15 * M, z: 0 } };
    for (const over of [-0.55, 0, 0.55]) {
      const run = startShot(ahead(7, 1, rope), hall);
      shootAt(run, (0.08 + over) * M);
      pass(run, 0.5);
      expect(run.hitAt[0]).toBeDefined();
    }
  });

  it('says how a rope was missed from the nearest part of it', () => {
    const run = startShot(ahead(7, 1, { kind: 'rope', chain: 1.3 * M, hook: { x: -4 * M, y: 2.15 * M, z: 0 } }), hall);
    // Over the top of it by 25 cm, and 90 cm from its middle.
    shootAt(run, 0.98 * M);
    pass(run, 0.6);
    expect(run.lastMiss!.up * 7).toBeCloseTo(0.3, 0);
    expect(run.lastMiss!.up * 7).toBeLessThan(0.45);
  });

  it('turns slower near a mark, but no slower for a gentle push', () => {
    const turned = (yaw: number, push: number) => {
      const run = startShot({ ...ahead(7), yaw }, hall);
      const from = run.yaw;
      pass(run, 0.05, { ...NOTHING_ASKED, right: push });
      const still = startShot({ ...ahead(7), yaw }, hall);
      pass(still, 0.05);
      return Math.abs(turnTo(from, run.yaw) - turnTo(from, still.yaw));
    };
    // The camera is to the right of the bow, and so points a little left at what is straight ahead.
    const [on, off] = [-Math.PI / 2 + 0.1, -Math.PI / 2 - 0.6];
    expect(turned(on, 1)).toBeCloseTo(turned(off, 1) / 2, 4);
    expect(turned(on, 0.4)).toBeCloseTo(turned(off, 0.4), 4);
  });

  it('says what the gold ring means, what was hit, and what is left to do', () => {
    const run = startShot(ahead(7), hall);
    expect(saysNow(run)).toMatch(/^Point at a mark|^Gold/);
    pass(run, 0.6, { ...HOLD, right: 1 });
    expect(saysNow(run)).toBe('Bring the ring to a mark. Gold, and it will hit.');
    const good = startShot(ahead(7), hall);
    shootAt(good, 0.08 * M);
    pass(good, 0.5);
    expect(saysNow(good)).toMatch(/Out it goes\.$/);
    expect(taskOf(ahead(7), good.hitAt)).toBe('All done.');
    // From the fourth round there is no gold ring, and that is said.
    expect(saysNow(startShot(ahead(9, 4), hall))).toBe('No gold ring now. Trust your eye.');
    const took = good.took;
    pass(good, 0.4);
    expect(good.took).toBe(took);
  });

  it('says to aim higher, before a bolt is wasted, when it is steady on a mark and would fall short', () => {
    // At 12 m, 55 m/s: a bolt falls 23 cm, just past the edge of the lantern.
    const run = startShot(ahead(12, 3), hall);
    const said: (string | undefined)[] = [];
    for (let i = 0; i < 120; i++) {
      const [at, from] = [run.middle(0), run.camera];
      const to = { x: at.x - from.x, y: at.y - from.y, z: at.z - from.z };
      const [side, up] = [turnTo(run.yaw, Math.atan2(-to.x, -to.z)), Math.atan2(to.y, Math.hypot(to.x, to.z)) - run.pitch];
      run.tick(TICK, { right: Math.max(-1, Math.min(1, -side / 0.03)), up: Math.max(-1, Math.min(1, up / 0.03)), press: false, isHeld: i > 60 });
      said.push(saysNow(run));
    }
    expect(run.isOn).toBe(false);
    expect(said.at(-1)).toBe('A bolt falls as it flies. Aim a little higher.');
  });

  it('ends when the bolts are spent, at best badly', () => {
    const run = startShot(ahead(7), hall);
    for (let i = 0; i < 4; i++) {
      pass(run, 0.35, { ...HOLD, up: 1 });
      run.tick(TICK, NOTHING_ASKED);
      pass(run, 1.6);
    }
    expect(run.bolts).toBe(0);
    pass(run, 2);
    expect(run.result?.grade).toBe('badly');
    expect(run.result?.mistakes).toBe(4);
  });

  it('ends by itself for one who does nothing at all', () => {
    const run = shootOut(ahead(7), hall, () => NOTHING_ASKED);
    expect(run.result?.grade).toBe('badly');
  });

  it('says as it begins what is to be done and what for, in a breath (#161)', () => {
    const of = (kinds: Mark['kind'][]) => whyOf({ marks: kinds.map((kind) => ({ ...ahead(7).marks[0], kind })) });
    expect(of(['lantern', 'lantern'])).toBe('Put out the lanterns: we want the dark.');
    expect(of(['lantern', 'bell'])).toBe('Put out the lantern and ring the bell: we want the dark, and the others to hear it.');
    const all = of(['lantern', 'rope', 'bell']);
    expect(all).toBe('Put out the lantern, cut the sack’s rope and ring the bell: we want the dark, that sack, and the others to hear it.');
    expect(all.split(' ').length).toBeLessThanOrEqual(25);
  });

  it('is told in a line', () => {
    const marks = (kinds: Mark['kind'][]) => ({ ...ahead(7), marks: kinds.map((kind) => ({ ...ahead(7).marks[0], kind })) });
    expect(taskOf(marks(['lantern', 'lantern']))).toBe('Put out the lanterns.');
    expect(taskOf(marks(['lantern', 'rope', 'bell']))).toBe('Put out the lantern, cut the sack’s rope and ring the bell.');
    const result = { quality: 1, grade: 'well' as const, seconds: 5, par: 9, noises: 0, mistakes: 0, clean: 1 };
    // As it is over, what came of it, mark by mark (#161).
    const kinds = (all: Mark['kind'][]) => all.map((kind) => ({ kind }));
    expect(resultWords(result, kinds(['lantern', 'bell']), [1, 2])).toBe('Out goes the light, and the bell rings out.');
    expect(resultWords(result, kinds(['lantern', 'bell']), [1, undefined])).toBe('Out goes the light, but the bell never rang. It will have to do.');
    expect(resultWords(result, kinds(['lantern', 'lantern', 'rope']), [1, undefined, 3])).toBe('Out goes the light, and down comes the sack, but that light still burns. It will have to do.');
    expect(resultWords(result, kinds(['lantern', 'bell']), [undefined, undefined])).toBe('Not one. We’ll think of something.');
  });
});

/** The middle of what a kind of player gets over nine halls. */
function middling(name: Parameters<typeof shooter>[0], round: Round): number {
  return Array.from({ length: 9 }, (_, seed) => {
    const range = hallRange(round, seed);
    const { result } = shootOut(range, hall, shooter(name, range, seed));
    expect(result).toBeDefined();
    return result!.quality;
  }).sort((a, b) => a - b)[4];
}

describe('the skill of the shot', () => {
  it('is worth getting better at', () => {
    const [master, practised, careful] = (['master', 'practised', 'careful'] as const).map((name) => middling(name, 4));
    expect(master).toBeGreaterThan(practised + 0.1);
    expect(practised).toBeGreaterThan(careful + 0.1);
  });
  it('lets one who has played a few times do the first round well', () => expect(middling('practised', 1)).toBeGreaterThan(0.7));
  it('is no use shooting wildly', () => expect(middling('masher', 2)).toBeLessThan(0.35));
});

describe('a place to shoot in a real castle', () => {
  let dressed: DressedCastle;
  let level: Level;
  let ranges: Range[];
  beforeAll(() => {
    dressed = dressCastle(firstPlan({ floors: 3, pathsToTopRoom: 2, otherDestinationRooms: 3, symmetry: 'none', entrance: 'any' }, 3));
    level = createMeshLevel(castleSolids(dressed));
    ranges = ROUNDS.map((round) => rangeIn(dressed.storeys, level, round, 1)!);
  });

  it('is found for every round, with somewhere to stand', () => {
    for (const range of ranges) {
      expect(range).toBeDefined();
      expect(fits(level, range.feet)).toBe(true);
    }
  });

  it('has every mark in plain sight, as far off as the round says', () => {
    const FAR = [[6, 8], [6.5, 10], [7.5, 12], [8.5, 14], [10, 17]];
    ranges.forEach((range, i) => {
      const run = startShot(range, level);
      range.marks.forEach((mark, k) => {
        const [at, { x, y, z }] = [run.middle(k), range.feet];
        const [dx, dy, dz] = [at.x - x, at.y - (y + 1.5 * M), at.z - z];
        const far = Math.hypot(dx, dy, dz);
        expect(level.cast!(x, y + 1.5 * M, z, dx / far, dy / far, dz / far, far)).toBeUndefined();
        const level2d = Math.hypot(mark.hook.x - x, mark.hook.z - z) / M;
        expect(level2d).toBeGreaterThanOrEqual(FAR[i][0]);
        expect(level2d).toBeLessThanOrEqual(FAR[i][1]);
      });
    });
  });

  it('has nothing near the camera, whichever mark it is pointed at', () => {
    for (const range of ranges) {
      const run = startShot(range, level);
      const { x, y, z } = range.feet;
      range.marks.forEach((_, k) => {
        const at = run.middle(k);
        const yaw = Math.atan2(-(at.x - x), -(at.z - z));
        const from = cameraAt({ x, y: y + 1.5 * M, z }, yaw, 0);
        for (const aside of [-0.5, 0, 0.5]) expect(level.cast!(from.x, from.y, from.z, -Math.sin(yaw + aside), 0, -Math.cos(yaw + aside), 2 * M)).toBeUndefined();
      });
    }
  });

  it('is the same for the same castle, round and seed', () => expect(rangeIn(dressed.storeys, level, 3, 1)).toEqual(ranges[2]));

  it('can be shot out by one who shoots well', () => {
    const { hitAt } = shootOut(ranges[2], level, shooter('master', ranges[2], 1));
    expect(hitAt.every((one) => one !== undefined)).toBe(true);
  });
});
