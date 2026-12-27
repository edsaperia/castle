import { describe, expect, it } from 'vitest';
import { NOTHING_ASKED, ROUNDS, type Asked, type Round } from '../src/minigames/frame';
import { startGlide, type GlideRun } from '../src/minigames/glide/glide';
import { beside, layGlide, wayAt, type Glide } from '../src/minigames/glide/hoops';
import { FLAP, FLYING, MEASURES } from '../src/minigames/glide/measures';
import { gliding } from '../src/minigames/glide/onPage';
import { createGlideEars } from '../src/minigames/glide/sounds';
import { resultWords, saysNow } from '../src/minigames/glide/words';
import { glideOf, openWay, still, WINDOW } from './helpers/openAir';
import { GLIDERS, glider, glideOut, IDLE, TICK, wild } from './helpers/gliders';

const pass = (run: GlideRun, seconds: number, asked: Partial<Asked> = {}) => { for (let i = 0; i < Math.round(seconds / TICK); i++) run.tick(TICK, { ...NOTHING_ASKED, ...asked, press: asked.press === true && i === 0 }); return run; };
const kinds = (run: GlideRun) => run.happenings.map(({ kind }) => kind);
/** A straight way with nothing on it. */
const bare = (more: Parameters<typeof openWay>[0] = {}) => startGlide(glideOf(openWay(more), []));
/** Runs until the hoop with this number is passed, and says what became of it, and how much speed it gave as a share of the usual. */
function through(hoops: Parameters<typeof glideOf>[1], last = 0) {
  const run = startGlide(glideOf(openWay(), hoops));
  for (;;) {
    const before = run.pace;
    run.tick(TICK, NOTHING_ASKED);
    if (run.passed.length > last) return { run, became: run.passed[last], gave: run.pace - before };
  }
}

describe('the bat in the air', () => {
  it('keeps its speed on the slope that it glides down, gains it in a dive and spends it going up', () => {
    // 0.19 is the sine of 10.95 degrees, whose tangent is 0.1935.
    const steady = pass(bare({ slope: 0.1935 }), 3).pace;
    expect(steady).toBeCloseTo(1, 2);
    expect(pass(bare({ slope: 0.1935 }), 1.5, { up: -1 }).pace).toBeGreaterThan(1.2);
    expect(pass(bare({ slope: 0.1935 }), 1.5, { up: 1 }).pace).toBeLessThan(0.8);
  });

  it('goes where the stick points: right is right and up is up, as it is seen from behind', () => {
    const run = pass(bare(), 1, { right: 0.6, up: 0.4 });
    expect(run.right).toBeGreaterThan(1);
    expect(run.up).toBeGreaterThan(0.5);
    // The way goes along -z, so to its right is +x.
    const way = wayAt(run.glide.course, run.s);
    expect(run.at.x - way.x).toBeCloseTo(run.right, 5);
    expect(run.at.y - way.y).toBeGreaterThan(0.5);
    // It leans into the turn, to the right, which is to the left by less than nothing.
    expect(pass(bare(), 0.3, { right: 1 }).lean).toBeLessThan(-0.2);
  });

  it('is carried to the outside of a bend by one who does nothing about it', () => {
    expect(pass(bare({ bend: 0.05 }), 2.5).right).toBeGreaterThan(0.3);
    expect(pass(bare({ bend: -0.05 }), 2.5).right).toBeLessThan(-0.3);
    expect(pass(bare(), 2.5).right).toBeCloseTo(0, 5);
  });

  it('never leaves the air by its way, however hard it is steered', () => {
    for (const asked of [{ right: 1 }, { right: -1, up: 1 }, { up: -1 }]) {
      const run = bare();
      for (let i = 0; i < 240; i++) {
        run.tick(TICK, { ...NOTHING_ASKED, ...asked });
        expect(Math.hypot(run.right, run.up)).toBeLessThanOrEqual(2.8 + 1e-6);
      }
    }
  });

  it('flaps for speed and height, as often as it has wingbeats', () => {
    const [flapped, not] = [pass(bare(), FLAP.takes, { press: true }), pass(bare(), FLAP.takes)];
    expect(flapped.up - not.up).toBeGreaterThan(0.6);
    expect(flapped.pace).toBeGreaterThan(not.pace + 0.1);
    expect(flapped.flaps).toBe(MEASURES[1].flaps - 1);
    const run = bare({ length: 120 });
    for (let i = 0; i < MEASURES[1].flaps + 1; i++) pass(run, 0.7, { press: true });
    expect(run.flaps).toBe(0);
    expect(kinds(run).filter((kind) => kind === 'flap')).toHaveLength(MEASURES[1].flaps);
    expect(kinds(run).at(-1)).toBe('no flap');
  });

  it('touches stone only by flying at it, and loses speed', () => {
    // 1.35 is close to stone; the way leaves 0.5 free to each side.
    const narrow = () => startGlide(glideOf(openWay({ air: 1.35 }), [], 0.5));
    const at = pass(narrow(), 1.2, { right: 1 });
    expect(at.brushes).toBe(1);
    expect(at.pace).toBeLessThan(pass(narrow(), 1.2).pace - 0.15);
    expect(pass(narrow(), 2, { right: 0.15 }).brushes).toBe(0);
    // Where the air is open, there is nothing to touch.
    expect(pass(bare(), 2, { right: 1 }).brushes).toBe(0);
  });
});

describe('a ring', () => {
  it('gives most through its middle, some inside it, and takes speed when missed', () => {
    // Its radius is 1.2: the middle is within 0.6, and 0.125 of wing may brush its edge.
    const [middle, inside, missed] = [0.5, 0.9, 1.6].map((right) => through([still(15, { right })]));
    expect([middle.became, inside.became, missed.became]).toEqual(['middle', 'through', 'missed']);
    expect(middle.gave).toBeCloseTo(FLYING.middle, 2);
    expect(inside.gave).toBeCloseTo(FLYING.inside, 2);
    expect(missed.gave).toBeCloseTo(-FLYING.missed, 2);
  });

  it('gives a little more with each middle in a row, and the third gives a wingbeat back', () => {
    const three = [still(12), still(22), still(32)];
    expect(through(three, 1).gave - through(three, 0).gave).toBeCloseTo(FLYING.inARow, 2);
    const run = startGlide(glideOf(openWay(), three));
    run.tick(TICK, { ...NOTHING_ASKED, press: true });
    // The wingbeat lifts it a little: back to the way.
    while (run.passed.length < 3) run.tick(TICK, { ...NOTHING_ASKED, up: Math.max(-1, -run.up) });
    expect(run.passed).toEqual(['middle', 'middle', 'middle']);
    expect(run.flaps).toBe(MEASURES[1].flaps);
    expect(kinds(run)).toContain('flap back');
  });

  it('shows where the bat will cross it: straight on when let go, and to the side it is steered', () => {
    const run = pass(startGlide(glideOf(openWay(), [still(20)])), 0.5);
    expect(run.aim).toMatchObject({ isMiddle: true });
    expect(run.aim!.right).toBeCloseTo(0, 5);
    pass(run, 0.5, { right: 1 });
    expect(run.aim!.right).toBeGreaterThan(1.2);
    expect(run.aim!.isMiddle).toBe(false);
    // Let go, it is where it said it would be, within half a unit.
    pass(run, 0.8);
    const { right } = run.aim!;
    while (run.passed.length < 1) run.tick(TICK, NOTHING_ASKED);
    expect(Math.abs(run.right - right)).toBeLessThan(0.5);
    expect(run.aim).toBeUndefined();
  });

  it('that moves is where it has moved to when the bat gets there', () => {
    // A quarter through its swing it is all the way over; three quarters through, the other way.
    const run = through([still(15)]).run;
    const [took, moves] = [run.time, 2];
    expect(through([still(15, { right: -2, moves, takes: 8, phase: 0.25 - took / 8 })]).became).toBe('middle');
    expect(through([still(15, { right: -2, moves, takes: 8, phase: 0.75 - took / 8 })]).became).toBe('missed');
  });
});

describe('a lantern’s light', () => {
  const lit = (moves: number): Glide => ({ ...glideOf(openWay({ round: 4 }), []), beams: [{ s: 20, from: { x: 0, y: 0, z: 0 }, moves, takes: 1e9, phase: 0.25 }] });
  it('tells on whoever flies through it, once, and not on one who goes round', () => {
    // The wind of the fourth round is much less than the light's width in so short a time.
    expect(pass(startGlide(lit(0)), 6).noises).toBe(1);
    expect(pass(startGlide(lit(4)), 6).noises).toBe(0);
  });
});

/** Ways drawn by hand, bent one way and the other, with hoops laid on them as on a castle's, with no stone about. */
const NO_STONE = { surfaceBelow: () => undefined, nearest: () => undefined, cast: () => undefined };
const laid = (round: Round, seed: number) => layGlide(openWay({ length: MEASURES[round].length, bend: seed % 2 ? 0.045 : -0.045, round, seed }), NO_STONE);
const SEEDS = [1, 2, 3, 4, 5, 6];
const quality = (round: Round, by: (seed: number) => ReturnType<typeof glider>) => SEEDS.reduce((sum, seed) => sum + glideOut(startGlide(laid(round, seed)), by(seed)).result!.quality, 0) / SEEDS.length;

describe('the rings of a way', () => {
  it('are smaller, further apart, and from the third round some of them move', () => {
    const all = ROUNDS.map((round) => SEEDS.map((seed) => laid(round, seed)));
    const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
    const radii = all.map((own) => mean(own.flatMap(({ hoops }) => hoops.map(({ radius }) => radius))));
    const gaps = all.map((own) => mean(own.flatMap(({ hoops }) => hoops.slice(1).map(({ s }, i) => s - hoops[i].s))));
    for (let i = 1; i < 5; i++) {
      expect(radii[i]).toBeLessThan(radii[i - 1]);
      expect(gaps[i]).toBeGreaterThan(gaps[i - 1]);
    }
    const moving = all.map((own) => own.flatMap(({ hoops }) => hoops).filter(({ moves }) => moves > 0).length);
    expect(moving.slice(0, 2)).toEqual([0, 0]);
    expect(Math.min(...moving.slice(2))).toBeGreaterThan(5);
  });

  it('are never out of the bat’s reach', () => {
    for (const round of ROUNDS) for (const seed of SEEDS) {
      const { hoops, tube } = laid(round, seed);
      expect(hoops.length).toBeGreaterThan(8);
      for (const { s, right, up, radius } of hoops) expect(Math.hypot(right, up) - radius * FLYING.heart).toBeLessThan(tube[Math.round(s * 2)]);
    }
  });

  it('are smaller where there is less room, and within reach where the way narrows', () => {
    // 1.2 of air: 1.05 of it for a ring, which is 1.3 in the open; and every so often only 0.9, near which the bat is let no further out.
    const way = openWay({ length: MEASURES[1].length });
    const [tight, pinched] = [{ ...way, air: way.air.map(() => 1.2) }, { ...way, round: 5 as Round, air: way.air.map((_, i) => (i % 8 === 0 ? 0.9 : 3.2)) }];
    for (const { radius } of layGlide(tight, NO_STONE).hoops) expect(radius).toBeCloseTo(1.05, 5);
    const { hoops, tube } = layGlide(pinched, NO_STONE);
    for (const { s, right, up } of hoops) expect(Math.hypot(right, up)).toBeLessThanOrEqual(tube[Math.round(s / 0.5)] + 1e-9);
  });

  it('come sooner where the next could not be seen', () => {
    // Nothing is seen further off than 6.
    const fog = { ...NO_STONE, cast: (...line: number[]) => (line[6] > 6 ? { distance: 6, nx: 0, ny: 0, nz: 1 } : undefined) };
    const way = openWay({ length: MEASURES[1].length });
    const gaps = (of: Glide) => of.hoops.slice(1).map(({ s }, i) => s - of.hoops[i].s);
    expect(Math.min(...gaps(layGlide(way, NO_STONE)))).toBeGreaterThan(6.5);
    // The place with most room may be two further on.
    expect(Math.max(...gaps(layGlide(way, fog)))).toBeLessThan(8.1);
  });

  it('are the same for the same way, and others for another seed', () => {
    expect(laid(3, 1)).toEqual(laid(3, 1));
    expect(laid(3, 1).hoops).not.toEqual(laid(3, 3).hoops);
  });
});

describe('a glide played out', () => {
  it.each(ROUNDS)('always ends inside, at round %i, whatever is done, within 65 s', (round) => {
    for (const by of [() => IDLE, wild, (seed: number) => glider(GLIDERS.poor, seed)]) for (const seed of SEEDS) {
      const run = glideOut(startGlide(laid(round, seed)), by(seed));
      expect(run.doing).toBe('done');
      expect(run.time).toBeLessThan(65);
      expect(Math.hypot(run.at.x - WINDOW.x, run.at.y - WINDOW.y, run.at.z - WINDOW.z)).toBeLessThan(0.7);
    }
  });

  it.each(ROUNDS)('is worth getting better at, at round %i', (round) => {
    const [master, practised, middling, poor] = (['master', 'practised', 'middling', 'poor'] as const).map((kind) => quality(round, (seed) => glider(GLIDERS[kind], seed)));
    expect(master).toBeGreaterThan(practised);
    expect(practised).toBeGreaterThan(middling + 0.1);
    expect(middling).toBeGreaterThan(poor + 0.1);
    expect(middling).toBeGreaterThan(quality(round, () => IDLE));
    expect(quality(round, wild)).toBeLessThan(0.2);
  });

  it('takes 18 to 40 s for one who flies it at all well', () => {
    for (const round of ROUNDS) for (const kind of ['master', 'practised', 'middling'] as const) {
      const { seconds } = glideOut(startGlide(laid(round, 2)), glider(GLIDERS[kind], 1)).result!;
      expect(seconds, `round ${round}, ${kind}`).toBeGreaterThan(18);
      expect(seconds, `round ${round}, ${kind}`).toBeLessThan(41);
    }
  });

  it('is the same for the same moves', () => {
    const play = () => glideOut(startGlide(laid(4, 2)), glider(GLIDERS.practised, 3));
    expect(play().happenings).toEqual(play().happenings);
  });
});

describe('the glide on the page', () => {
  /** Every picture of a flight: the body and the camera, 60 a second. */
  function filmed(isStill: boolean, by = wild(4)) {
    const playing = gliding(laid(5, 1), isStill);
    const seen = [];
    while (!playing.result) {
      playing.tick(TICK, by(playing.run));
      seen.push({ body: playing.body, camera: playing.camera(TICK), doing: playing.run.doing });
    }
    return { playing, seen };
  }
  const turn = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));

  it('turns the picture slowly and never with a jump, though the stick goes everywhere', () => {
    const { seen } = filmed(false);
    for (let i = 1; i < seen.length; i++) {
      const [a, b] = [seen[i - 1], seen[i]];
      if (b.doing !== 'flies') continue;
      // 75 degrees a second round, and 55 up or down, at most.
      expect(turn(a.camera.yaw, b.camera.yaw)).toBeLessThan((75 / 60) * (Math.PI / 180));
      expect(Math.abs(b.camera.pitch - a.camera.pitch)).toBeLessThan((55 / 60) * (Math.PI / 180));
      expect(Math.hypot(b.camera.x - a.camera.x, b.camera.y - a.camera.y, b.camera.z - a.camera.z)).toBeLessThan(0.3);
    }
    // It has no roll to give: a view is a place, a yaw and a pitch.
    expect(Object.keys(seen[0].camera).sort()).toEqual(['pitch', 'x', 'y', 'yaw', 'z']);
  });

  it('leans the bat less on a device set to less motion', () => {
    const most = (isStill: boolean) => Math.max(...filmed(isStill).seen.map(({ body }) => Math.abs(body.doing.flies?.left ?? 0)));
    expect(most(false)).toBeGreaterThan(0.4);
    expect(most(true)).toBeLessThan(most(false) * 0.5);
  });

  it('ends standing where the window leads, with the camera in after it', () => {
    const { playing, seen } = filmed(false);
    const last = seen.at(-1)!;
    expect(playing.who).toBe('bat');
    expect(playing.ends).toEqual(WINDOW.inside);
    expect(last.body.standing).toBe(true);
    expect(Math.hypot(last.body.x - WINDOW.inside.x, last.body.y - WINDOW.inside.y, last.body.z - WINDOW.inside.z)).toBeLessThan(1e-6);
    expect(last.camera.z).toBeLessThan(0);
    // Out before the light of the window, 0.14 from the middle of the wall, or in, and never between, in the glass.
    for (const { camera, doing } of seen) if (doing !== 'flies') expect(Math.abs(camera.z)).toBeGreaterThan(0.15);
  });

  it('is behind the bat and over it all the way, and looks where it goes', () => {
    for (const { body, camera, doing } of filmed(false, glider(GLIDERS.practised)).seen) {
      if (doing !== 'flies') continue;
      const [dx, dz] = [body.x - camera.x, body.z - camera.z];
      expect(camera.y).toBeGreaterThan(body.y);
      // Ahead of the camera, by the way that it looks.
      expect(-Math.sin(camera.yaw) * dx - Math.cos(camera.yaw) * dz).toBeGreaterThan(1);
    }
  });
});

describe('what is said and heard of the glide', () => {
  it('begins with what to do, and says what matters as it happens', () => {
    const run = startGlide(glideOf(openWay(), [still(15), still(30, { right: 2.6 }), still(45)]));
    pass(run, 0.1);
    expect(saysNow(run)).toBe('Follow the fireflies. Keep the bright spot in the middle of each ring.');
    while (run.passed.length < 1) run.tick(TICK, NOTHING_ASKED);
    expect(saysNow(run)).toBe('The middle! That gives you speed.');
    while (run.passed.length < 2) run.tick(TICK, NOTHING_ASKED);
    expect(saysNow(run)).toBe('Missed. Make for the next.');
    while (run.passed.length < 3) run.tick(TICK, NOTHING_ASKED);
    expect(saysNow(run)).toBe('There’s the window. In you go.');
  });

  it('says which side a gust comes from, and tells of a lantern before its light', () => {
    const run = startGlide(glideOf(openWay({ length: 200, round: 5 }), []));
    while (run.happenings.at(-1)?.kind !== 'gust') run.tick(TICK, NOTHING_ASKED);
    const [{ from }, before] = [run.happenings.at(-1)!, run.right];
    pass(run, 0.3);
    expect(Math.sign(run.right - before)).toBe(from === 'left' ? 1 : -1);
    const lit = startGlide({ ...glideOf(openWay({ round: 4 }), [still(45)]), beams: [{ s: 30, from: { x: 0, y: 0, z: 0 }, moves: 0, takes: 9, phase: 0 }] });
    while (lit.s < 20) lit.tick(TICK, NOTHING_ASKED);
    expect(lit.noises).toBe(0);
    expect(saysNow(lit)).toBe('A lantern’s looking about. Keep out of its light.');
  });

  it('says how it went by its grade', () => {
    const result = { quality: 0, seconds: 20, par: 20, noises: 0, mistakes: 0, clean: 0 };
    const said = [{ grade: 'well' }, { grade: 'well', mistakes: 1 }, { grade: 'slowly' }, { grade: 'slowly', seconds: 30 }, { grade: 'badly' }, { grade: 'badly', noises: 3 }] as const;
    expect(new Set(said.map((more) => resultWords({ ...result, ...more }))).size).toBe(6);
  });

  it('rises with each ring in a row, and starts again after a miss', () => {
    const run = startGlide(glideOf(openWay(), [still(10), still(16), still(22), still(28, { right: 2.6 }), still(34)]));
    const hear = createGlideEars(run);
    const heard: { name: string; pitch: number }[] = [];
    while (run.passed.length < 5) {
      run.tick(TICK, NOTHING_ASKED);
      heard.push(...hear('bat'));
      // Asked again in the same moment, there is nothing new.
      expect(hear('bat')).toEqual([]);
    }
    const [a, b, c, again] = heard.filter(({ name }) => name === 'clean spring').map(({ pitch }) => pitch);
    expect(b).toBeGreaterThan(a * 1.08);
    expect(c).toBeGreaterThan(b * 1.06);
    expect(again).toBeCloseTo(a, 1);
    expect(heard.filter(({ name }) => name === 'leaves')).toHaveLength(1);
  });
});

it('puts a place beside the way where it says, over it and to its right', () => {
  const course = openWay({ slope: 0 });
  const at = beside(course, 20, 1.5, 0.5);
  const way = wayAt(course, 20);
  expect([at.x - way.x, at.y - way.y, at.z - way.z].map((v) => Math.round(v * 1e6) / 1e6 + 0)).toEqual([1.5, 0.5, 0]);
});
