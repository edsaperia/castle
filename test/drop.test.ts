import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { NOTHING_DONE } from '../src/deeds/deed';
import { LET_GO, onRound, startDrop, type DropRun } from '../src/minigames/drop/drop';
import type { Drop } from '../src/minigames/drop/lay';
import { FALLING, GRACE, HELP, MARK, MEASURES, ringOf } from '../src/minigames/drop/measures';
import { hungIn, inPicture, isBehind, leaning } from '../src/minigames/drop/seat';
import { onOval } from '../src/minigames/drop/space';
import { INTRO, resultWords, saysNow, taskOf, theStick } from '../src/minigames/drop/words';
import { NOTHING_ASKED, ROUNDS, type Asked } from '../src/minigames/frame';
import { createMeshLevel } from '../src/player/meshLevel';
import { metres } from '../src/scale';
import { DROPPERS, dropper, heedless, idle, playOut, TICK } from './helpers/droppers';
import { dropOf, OVAL, thing, under } from './helpers/drops';

/** Let go at any moment, though its button should not be there: what comes of it is asked here. */
const stick = (right = 0, press = false): Asked => ({ ...NOTHING_ASKED, right, ...(press && { deeds: new Map([[LET_GO, { ...NOTHING_DONE, isPressed: true }]]) }) });
/** Goes on till it is so far along, and lets go there. */
function letGoAt(run: DropRun, s: number, right = 0) {
  while (run.s < s) run.tick(TICK, stick(right));
  run.tick(TICK, stick(right, true));
}
const wait = (run: DropRun, seconds: number) => { for (const until = run.time + seconds; run.time < until && !run.result;) run.tick(TICK, stick()); };
const kinds = ({ happenings }: DropRun) => happenings.map(({ kind }) => kind);

describe('something let go', () => {
  it('goes on as fast as the bat was going, and falls as things do', () => {
    const run = startDrop(dropOf());
    letGoAt(run, 10);
    const [{ x, y, z }] = run.loose;
    const { yaw } = onOval(OVAL, 10);
    const began = run.time;
    wait(run, 0.5);
    const [now, took] = [run.loose[0], run.time - began];
    // Her own speed for that long, and half of 9.81 by its square; in units of 2 m.
    expect(((now.x - x) * -Math.sin(yaw) + (now.z - z) * -Math.cos(yaw)) * 2).toBeCloseTo(MEASURES[1].speed * 2 * took, 1);
    expect((y - now.y) * 2).toBeCloseTo((9.81 / 2) * took ** 2, 1);
    expect(run.held).toBeUndefined();
  });

  it('comes down just where the mark was as it was let go, off to a side and across too', () => {
    for (const right of [0, 1, -0.6]) {
      const run = startDrop(dropOf());
      while (run.s < 9) run.tick(TICK, stick(right));
      const mark = run.mark!;
      run.tick(0, stick(right, true));
      wait(run, 1.2);
      expect(Math.hypot(run.loose[0].x - mark.x, run.loose[0].z - mark.z)).toBeLessThan(0.001);
    }
  });

  it('is stopped by a wall, and slides down it, and so is the mark', () => {
    // Over the far side she goes towards -x at z = 3: a wall across that way, a metre and a half on from where it is let go.
    const walled = createMeshLevel([new THREE.BoxGeometry(0.2, 8, 20).translate(-0.85, 2, 0)]);
    const run = startDrop(dropOf(), walled);
    while (run.at.x > 0 || run.at.z < 2) run.tick(TICK, stick());
    expect(run.mark!.x).toBeCloseTo(-0.75 + 0.12, 2);
    run.tick(0, stick(0, true));
    wait(run, 1.2);
    expect(run.loose[0].x).toBeCloseTo(-0.63, 2);
    expect(run.loose[0].y).toBeLessThan(0.1);
  });

  it('is told, for a near miss, as too soon or too late', () => {
    for (const [off, words] of [[-metres(2.6), 'Too soon. Round again.'], [metres(2.6), 'Too late. Round again.'], [10, 'Missed. Round again.']] as const) {
      const run = startDrop(dropOf());
      letGoAt(run, 4 + OVAL.length + off);
      wait(run, 1.2);
      expect(saysNow(run, 'our dog')).toBe(words);
    }
  });

  it('falls shorter for a rope than for a key', () => {
    const [rope, key] = [under(9, 'rope'), under(9, 'key')];
    const at = onOval(OVAL, 9);
    const far = ({ x, z }: { x: number; z: number }) => Math.hypot(x - at.x, z - at.z);
    expect(far(rope)).toBeLessThan(far(key) * 0.8);
  });
});

describe('the drop', () => {
  it('puts it in the friend’s paws from the right moment, and is over', () => {
    const run = startDrop(dropOf());
    letGoAt(run, 4);
    wait(run, 5);
    expect(kinds(run)).toEqual(['lets go', 'caught']);
    expect(run.loose[0].isCaught).toBe(true);
    expect(run.result).toMatchObject({ clean: 1, mistakes: 0, noises: 0, grade: 'well' });
  });

  it('is beside the friend a little later: they have it, but it was heard', () => {
    const run = startDrop(dropOf());
    // A metre and a half on.
    letGoAt(run, 4 + metres(1.5));
    wait(run, 5);
    expect(kinds(run)).toEqual(['lets go', 'beside']);
    expect(run.result).toMatchObject({ clean: 0, mistakes: 1, noises: 1 });
  });

  it('is fetched after a miss, and she can try again', () => {
    const run = startDrop(dropOf());
    letGoAt(run, 14);
    wait(run, 1.2);
    expect(kinds(run)).toEqual(['lets go', 'missed']);
    expect(run.loose).toHaveLength(1);
    wait(run, FALLING.fetched);
    expect(run.held).toBe(thing('key'));
    expect(run.loose).toEqual([]);
    letGoAt(run, 4 + OVAL.length);
    wait(run, 5);
    expect(run.result).toMatchObject({ clean: 1, mistakes: 1 });
  });

  it('knocks a guard out with a hit on his head, who then lies where he was', () => {
    const at = under(8, 'ham', 2);
    const post = { from: { ...at, x: at.x - 0.7 }, to: { ...at, x: at.x + 0.7 }, phase: 0 };
    const run = startDrop(dropOf({ round: 2, friend: undefined, guards: [post], things: [thing('ham')] }));
    playOut(run, dropper(DROPPERS.practised, 1));
    expect(kinds(run).at(-1)).toBe('knocked');
    const { at: lies, downAt } = run.guards[0];
    expect(downAt).toBeGreaterThan(0);
    const before = { ...lies };
    wait(run, 1);
    expect(run.guards[0].at).toEqual(before);
  });

  it('has a guard near a miss stop and look up, and one far off hear nothing of it', () => {
    const [near, far] = [under(9.5, 'ham', 2), { x: -40, y: 0, z: 0 }].map((at) => ({ from: at, to: { ...at, x: at.x + 0.6 }, phase: 0 }));
    const run = startDrop(dropOf({ round: 2, friend: undefined, guards: [near, far], things: [thing('ham')] }));
    letGoAt(run, 8.2);
    wait(run, 1.1);
    expect(kinds(run)).toEqual(['lets go', 'missed', 'looks up']);
    expect(run.guards.map(({ speed }) => speed > 0)).toEqual([false, true]);
    wait(run, FALLING.looksUp + 0.1);
    expect(run.guards[0].speed).toBeGreaterThan(0);
  });

  it('keeps her within the air there is to each side, however long the stick is held', () => {
    const room = dropOf().room.map(() => ({ left: 0.3, right: 0.5 }));
    for (const [push, most] of [[1, 0.5], [-1, -0.3]]) {
      const run = startDrop(dropOf({ room }));
      for (let i = 0; i < 300; i++) run.tick(TICK, stick(push));
      expect(run.right).toBeCloseTo(most, 5);
    }
  });

  it('goes back to the middle of the way when the stick is let go', () => {
    const run = startDrop(dropOf());
    for (let i = 0; i < 120; i++) run.tick(TICK, stick(1));
    const off = run.right;
    expect(off).toBeGreaterThan(0.4);
    wait(run, 4);
    expect(Math.abs(run.right)).toBeLessThan(off * 0.15);
  });

  it('keeps her own speed outside a bend and inside it', () => {
    for (const push of [1, -1]) {
      const run = startDrop(dropOf());
      for (let i = 0; i < 120; i++) run.tick(TICK, stick(push));
      const [from, began] = [run.at, run.time];
      for (let i = 0; i < 12; i++) run.tick(TICK, stick(push));
      expect(Math.hypot(run.at.x - from.x, run.at.z - from.z) / (run.time - began)).toBeCloseTo(MEASURES[1].speed, 0);
    }
  });

  it('gets easier when it goes badly, and then goes on without, but not as if it had gone well', () => {
    const run = startDrop(dropOf({ round: 5 }));
    expect(run.plain).toBeLessThan(1);
    const plain: number[] = [];
    playOut(run, (own) => {
      plain[own.misses] = own.plain;
      return stick(0, own.held !== undefined && (own.s - 4) % OVAL.length > 8 && (own.s - 4) % OVAL.length < 12);
    });
    expect(kinds(run).filter((kind) => kind === 'missed')).toHaveLength(HELP.gives);
    expect(kinds(run).filter((kind) => kind !== 'draught').at(-1)).toBe('done without');
    expect(plain).toEqual(Array.from({ length: HELP.gives }, (_, misses) => (misses < HELP.after ? MEASURES[5].mark : 1)));
    expect(run.result!.grade).toBe('badly');
  });

  it('comes to an end by itself, though nobody does anything', () => {
    const run = playOut(startDrop(dropOf()), idle());
    expect(run.result).toMatchObject({ clean: 0, grade: 'badly' });
    expect(run.time).toBeLessThan((HELP.laps * OVAL.length) / MEASURES[1].speed + 5);
  });

  it('is the same again, played the same', () => {
    const [one, other] = [1, 2].map(() => playOut(startDrop(dropOf({ round: 4 })), dropper(DROPPERS.usual, 5)));
    expect(one.happenings).toEqual(other.happenings);
  });

  it('lets go of nothing twice: there is only what is in her feet', () => {
    const run = startDrop(dropOf());
    letGoAt(run, 2);
    run.tick(TICK, stick(0, true));
    expect(run.loose).toHaveLength(1);
  });
});

describe('its button', () => {
  it('comes up on whom it is for before the mark is over them, its ring closing till then, and goes once they are passed', () => {
    const run = startDrop(dropOf());
    const { x, z } = run.drop.friend!;
    const seen: { in: number; off: number }[] = [];
    while (run.s < 4 + OVAL.length * 0.6) {
      run.tick(TICK, stick());
      const [one] = run.deeds;
      if (!one) continue;
      expect(one).toMatchObject({ id: LET_GO, word: 'Let go', at: { x, z } });
      expect(one.isIdle).toBeUndefined();
      seen.push({ in: (one.gesture as { in: number }).in, off: Math.hypot(run.mark!.x - x, run.mark!.z - z) });
    }
    expect(seen[0].in).toBeGreaterThan(1);
    seen.slice(1).forEach((now, i) => expect(now.in).toBeLessThanOrEqual(seen[i].in + 0.021));
    // Closed just as the mark is nearest to them.
    const closed = seen.find((now) => now.in < 0.02)!;
    expect(closed.off).toBeLessThan(Math.min(...seen.map(({ off }) => off)) + 0.1);
    expect(seen.at(-1)!.in).toBe(0);
    // It was there for the moment before and after, and not for the rest of the way round.
    expect(run.deeds).toEqual([]);
  });
  it('is faint where she would pass them by, until she is steered to them', () => {
    const at = under(8, 'ham', 2);
    // Two metres to one side of where it falls from the middle of her way.
    const { yaw } = onOval(OVAL, 8);
    const aside = { ...at, x: at.x + Math.cos(yaw) * 0.9, z: at.z - Math.sin(yaw) * 0.9 };
    const make = () => startDrop(dropOf({ round: 1, friend: undefined, guards: [{ from: aside, to: aside, phase: 0 }], things: [thing('ham')] }));
    for (const [right, isFaint] of [[0, true], [1, undefined]] as const) {
      const run = make();
      while (run.s < 7.5) run.tick(TICK, stick(right));
      expect(run.deeds.map(({ isIdle }) => isIdle)).toEqual([isFaint]);
    }
  });
});

describe('a guard’s round', () => {
  it('goes from one end to the other and back, at an even pace', () => {
    const post = { from: { x: 0, y: 0, z: 0 }, to: { x: 2, y: 0, z: 0 }, phase: 0 };
    expect([0, 1, 2, 3, 4, 5].map((walked) => onRound(post, walked)).map(({ x, way }) => [x, way])).toEqual([[0, 1], [1, 1], [2, -1], [1, -1], [0, 1], [1, 1]]);
    expect(onRound({ ...post, to: post.from }, 7)).toMatchObject({ x: 0, z: 0 });
  });
});

describe('the ring', () => {
  it('is touched by the mark just when it would be a hit, and is wider when near enough is near enough', () => {
    const run = startDrop(dropOf());
    const { x, z } = run.drop.friend!;
    const touches = () => Math.hypot(run.mark!.x - x, run.mark!.z - z) < ringOf(run.reach.friend) + MARK;
    let seen = 0;
    const look = () => {
      for (let i = 0; i < 500; i++) {
        run.tick(TICK, stick());
        if (!run.mark) continue;
        expect(run.mark.isOn).toBe(touches());
        if (run.mark.isOn) seen++;
      }
    };
    look();
    const before = [seen, run.reach.friend];
    for (let i = 0; i < HELP.after; i++) {
      letGoAt(run, 10 + run.drop.oval.length * (i + 2));
      wait(run, 4);
    }
    expect(run.misses).toBe(HELP.after);
    expect(run.reach.friend).toBeCloseTo(before[1] * HELP.wider, 9);
    [seen] = [0];
    look();
    expect(seen).toBeGreaterThan(before[0]);
  });
});

describe('the moment to let go', () => {
  it('goes slower, so that green stays, and counts as the seconds it really takes', () => {
    for (const round of ROUNDS) {
      const run = startDrop(dropOf({ round, friend: { ...under(4, 'key', round), yaw: 0 } }));
      let [green, own, before] = [0, 0, 0];
      for (let i = 1; i < 240; i++) {
        before = run.time;
        run.tick(TICK, stick());
        expect(run.spent).toBeCloseTo(i * TICK, 6);
        if (run.mark!.isOn) [green, own] = [green + TICK, own + run.time - before];
      }
      // The draughts take it off its line in the later rounds: only that it is slower is to be told.
      if (green > 0) expect(own / green, `round ${round}`).toBeLessThan(MEASURES[round].slows + 0.12);
      if (round === 1) expect(green).toBeGreaterThan(0.75);
    }
  });

  it('is told apart, when it was missed to one side, from too soon and too late', () => {
    const wide = under(4, 'key');
    const { yaw } = onOval(OVAL, 4);
    const run = startDrop(dropOf({ friend: { x: wide.x + Math.cos(yaw) * 1.2, y: 0, z: wide.z - Math.sin(yaw) * 1.2, yaw: 0 } }));
    letGoAt(run, 4);
    wait(run, 1.5);
    expect(run.happenings.find(({ kind }) => kind === 'missed')!.was).toBe('wide');
    expect(saysNow(run, 'our dog')).toBe('Too wide. Round again.');
  });
});

/** Whether the mark was green a moment before. */
function lateBy(drop: Drop, ticks: number): boolean {
  const run = startDrop(drop);
  let [greenAt] = [-1];
  for (let i = 0; i < ticks; i++) {
    run.tick(TICK, stick());
    if (run.mark!.isOn) greenAt = run.spent;
  }
  return greenAt >= 0 && run.spent - greenAt < GRACE + 2 * TICK;
}

describe('a guard who walks', () => {
  it('forgives a thumb that is a moment late, but not one that is early, nor later than that', () => {
    const dropped = (after: number) => {
      const run = startDrop(dropOf());
      let was = false;
      // To the last tick that is green, or the last before the first.
      while (after > 0 ? !(was && !run.mark!.isOn) : !run.mark!.isOn) {
        was = run.mark!.isOn;
        run.tick(TICK, stick());
      }
      if (after < 0) {
        const again = startDrop(dropOf());
        while (again.spent < run.spent + after) again.tick(TICK, stick());
        again.tick(TICK, stick(0, true));
        wait(again, 1.5);
        return kinds(again).includes('caught');
      }
      for (let i = 0; i < Math.round(after / TICK) - 1; i++) run.tick(TICK, stick());
      run.tick(TICK, stick(0, true));
      wait(run, 1.5);
      return kinds(run).includes('caught');
    };
    expect([dropped(GRACE * 0.5), dropped(GRACE * 2.5), dropped(-GRACE * 0.8)]).toEqual([true, false, false]);
  });

  it('has the mark green just when letting go would hit him, wherever on his round he is', () => {
    const middle = under(10, 'ham', 3);
    const drop = dropOf({ round: 3, things: [thing('ham')], friend: undefined, guards: [{ from: { ...middle, x: middle.x - 0.9 }, to: { ...middle, x: middle.x + 0.9 }, phase: 0.3 }] });
    const told = { green: 0, white: 0 };
    for (let ticks = 60; ticks < 260; ticks += 2) {
      const run = startDrop(drop);
      for (let i = 0; i < ticks; i++) run.tick(TICK, stick());
      const { isOn } = run.mark!;
      // Just as it changes, a tick decides.
      const { mark, guards: [{ will }], reach } = run;
      if (Math.abs(Math.hypot(mark!.x - will.x, mark!.z - will.z) - reach.guard) < 0.06) continue;
      // Nor is it told of a moment late, which is forgiven.
      if (!isOn && lateBy(drop, ticks)) continue;
      run.tick(TICK, stick(0, true));
      wait(run, 1.4);
      const isHit = kinds(run).includes('knocked');
      expect(isHit, `let go after ${ticks} ticks`).toBe(isOn);
      told[isOn ? 'green' : 'white']++;
    }
    expect(told.green).toBeGreaterThan(3);
    expect(told.white).toBeGreaterThan(3);
  });
});

describe('the seat', () => {
  it('has a banner in its way, but not beside it, over it or behind whoever is looked at', () => {
    // It faces +x, hangs from 4 to 1 high, and is 2 wide along the drawing's z.
    const [cloth] = hungIn({ cloths: { flown: [], hung: [{ room: 'hall', at: [1, -2, 4], facing: 0, width: 2, middles: 1, height: 3, cords: 0, house: 0 }, { room: 'other', at: [0, 0, 4], facing: 0, width: 2, middles: 1, height: 3, cords: 0, house: 0 }] } as never }, 'hall');
    const eye = { x: 3, y: 2, z: 2 };
    expect(isBehind(cloth, eye, { x: -1, y: 2, z: 2 })).toBe(true);
    expect(isBehind(cloth, eye, { x: -1, y: 2, z: 4.5 })).toBe(false);
    expect(isBehind(cloth, eye, { x: -1, y: -1, z: 2 })).toBe(false);
    expect(isBehind(cloth, eye, { x: 1.5, y: 2, z: 2 })).toBe(false);
  });

  it('leans after the bat, but never so far that whoever the thing is for is lost', () => {
    const drop = dropOf();
    const friend = { x: 0.6, y: 0, z: 2.85 };
    const far = { x: 0, y: OVAL.y, z: -OVAL.half[1] };
    const free = leaning(drop.seat, drop, far);
    expect(free.pitch).toBeGreaterThan(leaning(drop.seat, drop, OVAL).pitch);
    // As the picture goes, she would be below its foot.
    expect(inPicture(free, friend).up).toBeLessThan(-0.8);
    const kept = leaning(drop.seat, drop, far, [friend]);
    expect(inPicture(kept, friend).up).toBeGreaterThan(-0.8);
  });
});

describe('what is said', () => {
  it('names the thing and whom it is for, and tells of a hit', () => {
    const run = startDrop(dropOf({ things: [thing('key'), thing('ham')], guards: [{ from: under(14, 'ham'), to: under(14, 'ham'), phase: 0 }] }));
    expect(taskOf(run, 'our mouse')).toBe('Drop the keys into our mouse’s paws.');
    letGoAt(run, 4);
    wait(run, 1.2);
    expect(saysNow(run, 'our mouse')).toBe('Caught! Our mouse has the keys.');
    expect(taskOf(run, 'our mouse')).toBe('Drop the ham on a guard’s head.');
  });

  it('says how it goes, then what the stick does, and then nothing', () => {
    const run = startDrop(dropOf({ friend: { x: 0, y: 0, z: 0, yaw: 0 } }));
    const said = [1, 5, 10].map((at) => { wait(run, at - run.time); return saysNow(run, 'our dog'); });
    expect(said).toEqual([INTRO, theStick('our dog'), undefined]);
  });

  it('has a verdict for however it went', () => {
    const words = (['well', 'slowly', 'badly'] as const).map((grade) => resultWords({ grade, quality: 1, seconds: 1, par: 1, noises: 1, mistakes: 1, clean: 1 }));
    expect(new Set(words).size).toBe(3);
    // Slow, but without a miss: there was no clatter.
    for (const grade of ['slowly', 'badly'] as const) expect(resultWords({ grade, quality: 1, seconds: 60, par: 1, noises: 0, mistakes: 0, clean: 3 })).not.toMatch(/clatter|heard/);
  });
});

describe('the rounds', () => {
  it('grow harder: less of a mark, smaller to hit, faster and windier', () => {
    const all = ROUNDS.map((round) => MEASURES[round]);
    all.slice(1).forEach((now, i) => {
      const before = all[i];
      expect(now.mark).toBeLessThanOrEqual(before.mark);
      expect(now.head).toBeLessThan(before.head);
      expect(now.paws).toBeLessThan(before.paws);
      expect(now.speed).toBeGreaterThan(before.speed);
      expect(now.wind).toBeGreaterThanOrEqual(before.wind);
      expect(now.walks).toBeGreaterThan(before.walks);
    });
  });

  it('are played well by the practised, and not by whoever lets go at once', () => {
    const good = playOut(startDrop(dropOf()), dropper(DROPPERS.practised, 1));
    const wild = playOut(startDrop(dropOf()), heedless());
    expect(good.result!.quality).toBeGreaterThan(wild.result!.quality + 0.3);
  });
});
