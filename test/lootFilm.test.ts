// What there is to take, as the briefing opens (#408): Fox's lines of it, and the film's shots (src/heist/scenes/lootWords.ts, lootShots.ts).
import { describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { LOOT } from '../src/heist/loot';
import type { NamedRoom } from '../src/heist/places';
import type { Beat } from '../src/heist/plan';
import { seenIn, shotOfThing } from '../src/heist/scenes/lootShots';
import { atStake, everyLootLine, MOST, PRIZES, toSee, WANTED } from '../src/heist/scenes/lootWords';
import type { ThingKind } from '../src/play/carry';
import { metres } from '../src/scale';
import { theJob } from '../src/tavern/briefing';
import { DEFAULT_RECIPE } from '../src/recipe/recipe';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

const names = new Map(['hall', 'chapel', 'study', 'bath room', 'library', 'games room', 'crown room'].map((name) => [name, { name, isOnly: name !== 'study', ...(name === 'crown room' && { kind: 'topRoom' }) } as NamedRoom]));
const THE_CROWN = 'And the crown, at the very top.';
const beat = (round: number, room: string, kind?: ThingKind) => ({ round, kind: 'pick up', where: { room, floor: 1 }, ...(kind && { item: { kind } }) }) as Beat;
const FEW = [beat(1, 'hall', 'Salt cellar'), beat(1, 'study'), beat(2, 'chapel', 'Reliquary'), beat(2, 'crown room', 'Crown')];
const MANY = [beat(1, 'hall', 'Silver ewer'), beat(1, 'library', 'Salt cellar'), beat(2, 'games room', 'Golden king'), beat(2, 'chapel', 'Reliquary'), beat(3, 'bath room', 'Scent bottle'), beat(3, 'study', 'Jewel casket'), beat(3, 'crown room', 'Crown')];
const words = (beats: Beat[], seed = 0) => toSee({ beats, seed }, names).map((one) => one.words);

describe('what there is to take, counted off', () => {
  it('is each thing with its room, in the order of the plan, and the crown last', () => {
    expect(words(FEW)).toEqual(['First up, a golden salt cellar, in the hall.', 'Second, a reliquary nobody has opened in years, in the chapel.', THE_CROWN]);
    // Another castle has other words; and a room that is not the only one of its name is "a" one.
    expect(words(FEW, 2)[0]).toBe('First up, a golden salt cellar, in the hall. It fits in a pocket.');
    expect(words(FEW, 1)[0]).toBe('First up, a golden salt cellar, in plain sight in the hall.');
    expect(words([beat(1, 'study', 'Astrolabe')])).toEqual(['First up, an astrolabe older than the castle, in a study.']);
  });

  it('is what is deepest in of each round, and the crown, where there is no time for all of it', () => {
    expect(toSee({ beats: MANY, seed: 0 }, names).map((one) => one.beat.item!.kind)).toEqual(['Salt cellar', 'Reliquary', 'Jewel casket', 'Crown']);
    expect(toSee({ beats: MANY.slice(2), seed: 0 }, names).length).toBe(MOST);
  });

  it('is at the offer what is deepest in of the round that would be next', () => {
    expect(atStake({ beats: MANY, seed: 0 }, 2, names)?.words).toBe('A reliquary nobody has opened in years, in the chapel.');
    expect(atStake({ beats: FEW, seed: 0 }, 2, names)?.words).toBe('The crown, at the very top.');
    expect(atStake({ beats: FEW, seed: 0 }, 4, names)).toBeUndefined();
  });

  it('has whoever is locked up in their place among it, as an old friend', () => {
    const cell = (round: number, who: string) => ({ ...beat(round, 'hall'), friend: { who } }) as Beat;
    expect(words([cell(1, 'mouse'), ...FEW])[0]).toBe('First, we check in on an old friend. They have Mouse in the dungeon.');
    expect(words([FEW[0], cell(1, 'bat'), FEW[2]])[1]).toBe('Second, an old friend. They have Bat in the dungeon.');
    // And never left out for want of time.
    expect(words([...MANY.slice(0, 2), cell(1, 'dachshund'), ...MANY.slice(2)])).toContain('Second, an old friend. They have Dog in the dungeon.');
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

describe.each(['mousehold', 'goosemere'])('the film in %s', (id) => {
  let own: HeistCastle;
  heistInHooks(9, (castle) => { own = castle; }, CASTLES.find((one) => one.id === id)!.recipe);

  it('has a shot of each thing, near it and in its own room, that is never still and has the thing in the middle', () => {
    const { dressed: { storeys }, level, plan } = own;
    const all = toSee(plan, own.names);
    expect(all.length).toBeGreaterThanOrEqual(3);
    all.forEach(({ beat: { item, where } }, i) => {
      if (!item) return;
      const thing = seenIn(storeys, item!.at, where.room);
      const shot = shotOfThing(level, thing, i, i === all.length - 1);
      for (const share of [0, 0.25, 0.5, 0.75, 1]) {
        const { x, y, z, yaw, pitch } = shot(share);
        const [dx, dy, dz] = [item!.at.x - x, item!.at.y + metres(0.1) - y, item!.at.z - z];
        const far = Math.hypot(dx, dy, dz);
        expect(thing.isIn!(x, z), `${item!.kind} at ${share}`).toBe(true);
        expect(far).toBeGreaterThan(metres(0.4));
        expect(far).toBeLessThan(metres(1.6));
        expect([yaw, pitch]).toEqual([expect.closeTo(Math.atan2(-dx, -dz), 5), expect.closeTo(Math.asin(dy / far), 5)]);
        expect(level.nearest(x, z, y - metres(0.1), y + metres(0.1), metres(0.1))).toBeUndefined();
      }
      const [from, to] = [shot(0), shot(1)];
      expect(Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z)).toBeGreaterThan(metres(0.12));
    });
  });
});
