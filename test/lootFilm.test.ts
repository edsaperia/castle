// What there is to take, as the briefing opens (#408): Fox's lines of it, and the film's shots (src/heist/scenes/lootWords.ts, lootShots.ts).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import type { Level } from '../src/player/level';
import { LOOT } from '../src/heist/loot';
import type { NamedRoom } from '../src/heist/places';
import type { Beat } from '../src/heist/plan';
import { seenIn, shareSeen, shotOfThing } from '../src/heist/scenes/lootShots';
import { atStake, everyLootLine, MOST, PRIZES, toSee, WANTED } from '../src/heist/scenes/lootWords';
import { GREAT_PRIZES, THING_SIZES, type ThingKind } from '../src/play/carry';
import { metres } from '../src/scale';
import { theJob } from '../src/tavern/briefing';
import { DEFAULT_RECIPE } from '../src/recipe/recipe';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

const names = new Map(['hall', 'chapel', 'study', 'bath room', 'library', 'games room', 'best bedchamber', 'crown room'].map((name) => [name, { name, isOnly: name !== 'study', ...(name === 'crown room' && { kind: 'topRoom' }) } as NamedRoom]));
const THE_CROWN = 'And the crown, at the very top.';
const beat = (round: number, room: string, kind?: ThingKind) => ({ round, kind: 'pick up', where: { room, floor: 1 }, ...(kind && { item: { kind } }) }) as Beat;
const FEW = [beat(1, 'hall', 'Silver spoon'), beat(1, 'study'), beat(2, 'chapel', 'Jewelled hat'), beat(2, 'crown room', 'Crown')];
const MANY = [beat(1, 'hall', 'Silver ewer'), beat(1, 'library', 'Silver spoon'), beat(2, 'games room', 'Marble king'), beat(2, 'chapel', 'Jewelled hat'), beat(3, 'bath room', 'Scent bottle'), beat(3, 'study', 'Jewel box'), beat(3, 'crown room', 'Crown')];
const words = (beats: Beat[], seed = 0) => toSee({ beats, seed }, names).map((one) => one.words);

describe('what there is to take, counted off', () => {
  it('is each thing by what it is made of or whose it is, with its room, in the order of the plan, and the crown last', () => {
    expect(words(FEW)).toEqual(['First up, the baroness’s best spoon, and it’s silver, in the hall.', 'Second, the bishop’s best hat, with jewels all over it, in the chapel.', THE_CROWN]);
    // A room that is not the only one of its name is "a" one; and a dry word comes after the room.
    expect(words([beat(1, 'study', 'Telescope')])).toEqual(['First up, the astronomer’s own telescope, in a study.']);
    expect(WANTED['Ruby collar']).toEqual(['a dog collar set with rubies. Somebody was a good dog']);
    expect(words([beat(1, 'best bedchamber', 'Jewel box')])).toEqual(['First up, a jewel box belonging to the lady of the house, too full to shut, hidden in the best bedchamber.']);
  });

  it('has a dry word for one thing in a heist at the most', () => {
    expect(Object.values(WANTED).flat().filter((one) => one.includes('. '))).toHaveLength(2);
  });

  it('is what is deepest in of each round, and the crown, where there is no time for all of it', () => {
    expect(toSee({ beats: MANY, seed: 0 }, names).map((one) => one.kind)).toEqual(['Silver spoon', 'Jewelled hat', 'Jewel box', 'Crown']);
    expect(toSee({ beats: MANY.slice(2), seed: 0 }, names).length).toBe(MOST);
  });

  it('has a set, counted, as one of them, with a few of its pieces to be seen', () => {
    const set = { kind: 'Gold candlestick' as const, round: 3, pieces: Array.from({ length: 6 }, (_, i) => ({ at: { x: i, y: 0, z: 0 }, turn: 0, room: `room ${i}`, floor: 7 })) };
    const all = toSee({ beats: MANY, seed: 0, set }, names);
    expect(all.at(-2)!.words).toBe('Then six candlesticks made from solid gold, spread throughout the sixth floor.');
    expect(all.at(-2)!.shown.map(({ room }) => room)).toEqual(['room 0', 'room 2', 'room 4']);
    expect(all.length).toBeLessThanOrEqual(MOST);
    expect(all.at(-1)!.words).toBe(THE_CROWN);
  });

  it('is told of before anything else where the castle opens with it', () => {
    const set = { kind: 'Gold candlestick' as const, round: 3, pieces: Array.from({ length: 6 }, (_, i) => ({ at: { x: i, y: 0, z: 0 }, turn: 0, room: `room ${i}`, floor: 7 })) };
    const [last, first] = [toSee({ beats: MANY, seed: 0, set }, names), toSee({ beats: MANY, seed: 0, set }, names, CASTLES.find(({ id }) => id === 'foxhall')!.opensWithSet)];
    expect(first[0].words).toBe('First up, six candlesticks made from solid gold, spread throughout the sixth floor.');
    expect(first[1].words).toMatch(/^Second, /);
    expect(first.map(({ kind }) => kind)).toEqual([last.at(-2)!.kind, ...last.slice(0, -2).map(({ kind }) => kind), last.at(-1)!.kind]);
    expect(CASTLES.filter(({ opensWithSet }) => opensWithSet).map(({ id }) => id)).toEqual(['foxhall']);
  });

  it('is at the offer what is deepest in of the round that would be next', () => {
    expect(atStake({ beats: MANY, seed: 0 }, 2, names)?.words).toBe('The bishop’s best hat, with jewels all over it, in the chapel.');
    expect(atStake({ beats: FEW, seed: 0 }, 2, names)?.words).toBe('The crown, at the very top.');
    expect(atStake({ beats: FEW, seed: 0 }, 4, names)).toBeUndefined();
  });

  it('has whoever is locked up in their place among it, as an old friend', () => {
    const cell = (round: number, who: string) => ({ ...beat(round, 'hall'), friend: { who } }) as Beat;
    expect(words([cell(1, 'mouse'), ...FEW])[0]).toBe('First, we check in on an old friend. They have our mouse in the dungeon, and we need her: she does the locks.');
    expect(words([FEW[0], cell(1, 'bat'), FEW[2]])[1]).toBe('Second, an old friend. They have our bat in the dungeon, and we need him: he flies where nobody walks.');
    // And never left out for want of time.
    expect(words([...MANY.slice(0, 2), cell(1, 'dachshund'), ...MANY.slice(2)])).toContain('Second, an old friend. They have our dog in the dungeon, and we need her: she breaks through walls.');
  });

  it('has words for all the loot there is, none longer than a breath, and orders nobody', () => {
    expect(Object.keys(LOOT).filter((kind) => !(kind in WANTED) && !(kind in PRIZES))).toEqual([]);
    for (const line of everyLootLine(['the best bedchamber on the first floor'])) {
      expect(line.split(' ').length, line).toBeLessThanOrEqual(25);
      expect(line).not.toMatch(/undefined|\byour?\b/i);
      // Ed, 2026-12-28: "I don't think the number value of loot should be in the game".
      expect(line).not.toMatch(/\d|coin|\b(worth|for) (ten|fifteen|twenty|thirty|forty|fifty|sixty|eighty|a hundred)\b/i);
    }
  });
});

describe('what sort of job it is', () => {
  it('has two or three ways of its own in each castle of the campaign, all with its name', () => {
    for (const { name, jobs } of CASTLES) {
      expect(new Set(jobs).size).toBeGreaterThanOrEqual(2);
      for (const job of jobs) {
        expect(job).toContain(name);
        expect(job.split(' ').length, job).toBeLessThanOrEqual(12);
      }
      expect(new Set([0, 1, 2].map((seed) => theJob(seed, { recipe: DEFAULT_RECIPE }, jobs)))).toEqual(new Set(jobs));
    }
  });

  it('is where it stands, of a castle with no name', () => {
    expect(theJob(5, { recipe: { ...DEFAULT_RECIPE, siteKind: 'crag' } })).toBe('Tonight, this castle, up on its crag.');
  });
});

describe('a shot of a thing, by what is in sight of it', () => {
  /** Bare ground with nothing on it. */
  const open: Level = { surfaceBelow: () => 0, nearest: () => undefined, cast: () => undefined };
  const at = { x: 0, y: 0.4, z: 0 };
  /** A board that stands on edge, `off` from the thing by a way round it, as high as a goblet or more. */
  const board = (round: number, off: number, wide: number, high: number) => {
    const [x, z, u, v] = [-Math.sin(round) * off, -Math.cos(round) * off, (Math.cos(round) * wide) / 2, (-Math.sin(round) * wide) / 2];
    const [a, b, c, d] = [[x - u, 0.4, z - v], [x + u, 0.4, z + v], [x + u, 0.4 + high, z + v], [x - u, 0.4 + high, z - v]];
    return [...a, ...b, ...c, ...a, ...c, ...d];
  };
  const farOff = ({ x, y, z }: { x: number; y: number; z: number }) => Math.hypot(x - at.x, y - at.y, z - at.z);
  const roundOf = ({ x, z }: { x: number; z: number }) => Math.atan2(at.x - x, at.z - z);

  it('is nearer the smaller it is, and never nearer than half a metre or so', () => {
    const [frog, ewer] = [{ wide: 0.05, deep: 0.05, high: 0.047, turn: 0 }, { wide: 0.12, deep: 0.08, high: 0.15, turn: 0 }].map((size) => farOff(shotOfThing(open, { at, size })(0.5)));
    expect(frog).toBeLessThan(ewer * 0.6);
    expect(frog).toBeGreaterThan(metres(0.4));
    // With nothing known of it, as far as any.
    expect(farOff(shotOfThing(open, { at })(0.5))).toBeGreaterThan(ewer * 0.9);
  });

  it('has all of a great prize in the picture from the first moment, however tall it is', () => {
    for (const kind of GREAT_PRIZES) {
      const { height: high, radius } = THING_SIZES[kind];
      const shot = shotOfThing(open, { at, size: { wide: radius * 2, deep: radius * 2, high, turn: 0 } }, 4, true);
      for (const share of [0, 0.5, 1]) {
        const eye = shot(share);
        const camera = new THREE.PerspectiveCamera(60, 844 / 390);
        camera.zoom = eye.zoom!;
        camera.updateProjectionMatrix();
        camera.position.set(eye.x, eye.y, eye.z);
        camera.rotation.set(eye.pitch, eye.yaw, 0, 'YXZ');
        camera.updateMatrixWorld();
        for (const y of [at.y, at.y + high]) expect(Math.abs(new THREE.Vector3(at.x, y, at.z).project(camera).y), `${kind} at ${share}`).toBeLessThan(0.95);
      }
    }
  });

  it('has a longer lens where it cannot come near enough', () => {
    // Nothing nearer than a metre is free, as over a desk with books on it.
    const kept: Level = { ...open, nearest: (x, z) => (Math.hypot(x, z) < metres(0.75) ? { distance: 0 } as ReturnType<Level['nearest']> : undefined) };
    const size = { wide: 0.05, deep: 0.05, high: 0.047, turn: 0 };
    const [free, desk] = [open, kept].map((level) => shotOfThing(level, { at, size })(0.5));
    const large = (view: typeof free) => view.zoom! / farOff(view);
    expect(farOff(desk)).toBeGreaterThan(farOff(free) * 1.3);
    expect(large(desk) / large(free)).toBeGreaterThan(0.85);
  });

  it('is of its broad side, however it is turned: a fan from its edge is a stick', () => {
    for (const turn of [0, 0.7, 2, -1.3]) for (const nth of [0, 1, 2, 3]) {
      const shot = shotOfThing(open, { at, size: { wide: 0.14, deep: 0.02, high: 0.095, turn } }, nth);
      for (const share of [0, 0.5, 1]) expect(Math.abs(Math.cos(roundOf(shot(share)) - turn)), `turned ${turn}`).toBeGreaterThan(0.85);
    }
  });

  it('is from before a thing that has a front, however it is turned: a music box from behind is its lid', () => {
    for (const turn of [0, 0.7, 2, -1.3]) for (const nth of [0, 1, 2, 3]) {
      const shot = shotOfThing(open, { at, size: { wide: 0.12, deep: 0.09, high: 0.09, turn, isFaced: true } }, nth);
      for (const share of [0, 0.5, 1]) expect(-Math.cos(roundOf(shot(share)) - turn), `turned ${turn}`).toBeGreaterThan(0.7);
    }
  });

  it('is from where nothing on the table hides it, or from over that', () => {
    const size = { wide: 0.06, deep: 0.06, high: 0.07, turn: 0 };
    // Tall things on all sides but one.
    const sides = Array.from({ length: 12 }, (_, i) => (i / 12) * 2 * Math.PI);
    const around = new Float32Array(sides.filter((round) => Math.abs(round - 2) > 0.9).flatMap((round) => board(round, 0.12, 0.09, 0.3)));
    const seen = { at, size, around };
    const shot = shotOfThing(open, seen);
    expect(Math.min(...[0, 0.5, 1].map((share) => shareSeen(seen, shot(share))))).toBeGreaterThan(0.85);
    expect(Math.cos(roundOf(shot(0.5)) - 2)).toBeGreaterThan(0.6);
    // Low ones all the way round: it goes up, and sees in over them.
    const low = { at, size, around: new Float32Array(sides.flatMap((round) => board(round, 0.1, 0.09, 0.09))) };
    const [over, level] = [shotOfThing(open, low), shotOfThing(open, { at, size })];
    expect(over(0.5).y).toBeGreaterThan(level(0.5).y + 0.03);
    expect(shareSeen(low, over(0.5))).toBeGreaterThan(shareSeen(low, level(0.5)));
  });
});

describe.each(['mousehold', 'goosemere'])('the film in %s', (id) => {
  let own: HeistCastle;
  heistInHooks(9, (castle) => { own = castle; }, CASTLES.find((one) => one.id === id)!.recipe);

  it('has a shot of each thing, near it and in its own room, that is never still and has the thing in the middle', () => {
    const { dressed: { storeys }, level, plan } = own;
    const all = toSee(plan, own.names);
    expect(all.length).toBeGreaterThanOrEqual(3);
    all.flatMap(({ shown }) => shown).forEach(({ at, room, isPrize }, i) => {
      if (!at) return;
      const thing = seenIn(storeys, at, room);
      const shot = shotOfThing(level, thing, i, isPrize);
      for (const share of [0, 0.25, 0.5, 0.75, 1]) {
        const { x, y, z, yaw, pitch } = shot(share);
        const [dx, dy, dz] = [at.x - x, at.y + metres(0.1) - y, at.z - z];
        const far = Math.hypot(dx, dy, dz);
        expect(thing.isIn!(x, z), `${room} at ${share}`).toBe(true);
        expect(far).toBeGreaterThan(metres(0.4));
        expect(far).toBeLessThan(metres(1.6));
        expect([yaw, pitch]).toEqual([expect.closeTo(Math.atan2(-dx, -dz), 5), expect.closeTo(Math.asin(dy / far), 5)]);
        expect(level.nearest(x, z, y - metres(0.1), y + metres(0.1), metres(0.1))).toBeUndefined();
      }
      const [from, to] = [shot(0), shot(1)];
      expect(Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z)).toBeGreaterThan(metres(0.05));
    });
  });
});
