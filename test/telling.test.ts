// What Fox tells of a scene before it is played (src/heist/telling/, #614): its rules, on plans that have only what each is
// about. That it is all so in the castles that are played is held in test/plannedHeists*.test.ts, for every one of them.
import { describe, expect, it } from 'vitest';
import type { CrewName } from '../src/heist/ask';
import { HEIST_GAMES } from '../src/heist/games/list';
import { createTold } from '../src/heist/telling/live';
import type { HeistNow } from '../src/heist/play/now';
import type { NamedRoom } from '../src/heist/places';
import type { Beat, Plan } from '../src/heist/plan';
import { isTold } from '../src/heist/telling/games';
import { everyTellingPiece } from '../src/heist/telling/every';
import { opensTheNext, scenesFrom } from '../src/heist/telling/telling';
import { keysFor } from '../src/narrator/pack';
import { keyOf, phrasesOf } from '../src/narrator/phrases';
import { toldOf } from './helpers/told';

const HERE = { x: 0, y: 0, z: 0 };
const NAMES = new Map(['great hall', 'cloister', 'library', 'dungeon', 'treasure room'].map((name) => [name, { room: name, name, short: name, isOnly: true, isNotable: true } as unknown as NamedRoom]));
const beat = (who: CrewName, room: string, more: object = {}, round = 1) => ({ kind: 'walk', who, round, hour: 20, where: { room, floor: 1 }, ...more }) as unknown as Beat;
const planOf = (beats: Beat[], more: object = {}) => ({ seed: 1, crew: ['fox', 'mouse', 'bat', 'dachshund'], beats: beats.map((one, i) => ({ ...one, hour: 20 + i / 10 })), ...more }) as unknown as Plan;
const door = (by: number, forBeat: number, more: object = {}) => ({ at: [1, 0, 0], room: 'library', other: 'cloister', by, for: forBeat, ...more });
const window = (by: number, forBeat: number) => ({ room: 'library', at: HERE, by, for: forBeat });
const told = (plan: Plan, i = 0) => toldOf(plan, i, NAMES).words;

describe('what is told of a scene', () => {
  const thimble = { kind: 'pick up', item: { kind: 'Silver thimble', on: 'the long table' } };
  it('is who and where to, then what is in the way, then what they do, and then what it is for', () => {
    const plan = planOf([beat('fox', 'library'), beat('mouse', 'great hall', { ...thimble, game: { name: 'tug' } })]);
    expect(told(plan, 1)).toMatch(/^Then (?:the|our) mouse(?: friend)? will go (?:along|over) to the great hall\. There’s a grille down in there, and a guard on its chain\. She pulls harder\. .*the silver thimble/);
  });
  it('is of what is to come: with *will* as they set off, by one joining word, and Fox is “I”', () => {
    const plan = planOf([beat('mouse', 'library'), beat('fox', 'great hall'), beat('mouse', 'cloister'), beat('fox', 'treasure room', { kind: 'pick up', item: { kind: 'Crown' } })]);
    expect([0, 1, 2, 3].map((i) => told(plan, i).match(/^(First,|Then|Next,|Last of all,|And to finish,|And then, at last,) (?:(?:the|our) mouse(?: friend)? will|I’ll) /)?.[1])).toEqual(['First,', 'Then', 'Next,', expect.stringMatching(/last|finish/i)]);
  });
  it('names the rooms on the way that one will know, two at the most, in their order, and each once (Ed, 2026-12-29)', () => {
    const rooms = ['elsewhere', 'great hall', 'corridor', 'library', 'great hall', 'cloister', 'treasure room'];
    const graph = { x: rooms.map((_, i) => i * 4), y: rooms.map(() => 0), height: rooms.map(() => 0), floor: rooms.map(() => 1), room: rooms };
    const goes = (path: number[], where = 'treasure room') => toldOf({ seed: 1, crew: ['mouse'], beats: [{ kind: 'walk', who: 'mouse', round: 1, hour: 20, target: 5, where: { room: where, floor: 1 }, route: { path, length: 9, through: [] } }] } as unknown as Plan, 0, NAMES, graph).phrases[1];
    expect(goes([0, 1, 2, 3, 4, 6])).toMatchObject({ words: 'Through the great hall, and through the library.', shown: [{ is: 'room', room: 'great hall' }, { is: 'room', room: 'library' }] });
    // Neither where they begin, nor where they are going, nor one with no name.
    expect(goes([1, 2, 6])?.words ?? '').not.toMatch(/^Through/);
  });
  it('says no two sleepers’ hooks alike', () => {
    const paw = { game: { name: 'paw', laid: {} } };
    const plan = planOf([beat('fox', 'library', paw), beat('fox', 'cloister', paw), beat('fox', 'great hall', paw)]);
    const how = [0, 1, 2].map((i) => told(plan, i).match(/Off (?:they come|come his keys), ([^.]+)\./)![1]);
    expect(new Set(how).size).toBe(3);
  });
  it('says *Meanwhile* only where the plan has two begin at one hour', () => {
    const plan = planOf([beat('mouse', 'library'), beat('fox', 'great hall'), beat('mouse', 'cloister')]);
    expect(told(plan, 2)).toMatch(/^Next, /);
    const both = { ...plan, beats: plan.beats.map((one, i) => (i === 2 ? { ...one, hour: plan.beats[1].hour } : one)) };
    expect(told(both, 2)).toMatch(/^Meanwhile, /);
  });
  it('tells where it lets another do something later, and that one by what it was', () => {
    const plan = planOf([beat('mouse', 'library', { kind: 'unbar' }), beat('bat', 'cloister')], { doors: [door(0, 1)] });
    expect(told(plan)).toMatch(/ She takes the bar off a door, so that (?:the|our) bat(?: friend)? can come through\.$/);
    expect(told(plan, 1)).toMatch(/ by the door that (?:the|our) mouse(?: friend)? has opened\./);
    // But not where she never came to it.
    expect(toldOf(plan, 1, NAMES, undefined, { undone: new Set([0]) }).words).not.toMatch(/opened/);
  });
  it('is short: with much to tell, where a thing lies goes first, and what is met never does', () => {
    const plan = planOf([beat('mouse', 'great hall', thimble), beat('mouse', 'great hall', { ...thimble, game: { name: 'paw' } }, 2)], { doors: [door(1, 1, { lock: 'key' })] });
    expect(told(plan)).toMatch(/ (?:on|from) the long table\./);
    expect(told(plan, 1)).toMatch(/locked door.*asleep.*silver thimble\.$/);
  });
  it('says nothing of what is taken already', () => {
    const plan = planOf([beat('mouse', 'great hall', thimble)]);
    expect(toldOf(plan, 0, NAMES, undefined, { isTaken: () => true }).words).not.toMatch(/thimble/);
  });
  it('has the line, the page and the tokens with the words that they are of, and a token lies there under one name', () => {
    const plan = planOf([beat('mouse', 'library', { kind: 'unbar' }), beat('bat', 'cloister', thimble)], { doors: [door(0, 1)] });
    const [first, second] = [toldOf(plan, 0, NAMES), toldOf(plan, 1, NAMES)];
    expect(first.phrases[0].shown.map(({ is }) => is)).toEqual(['pawn', 'line', 'page']);
    const setUp = first.phrases[1].shown[0];
    expect(setUp).toMatchObject({ is: 'token', token: 'door', state: 'set up' });
    expect(second.phrases[0].shown).toContainEqual(expect.objectContaining({ is: 'token', id: 'id' in setUp ? setUp.id : '', state: 'used' }));
    expect(second.phrases.at(-1)!.shown.map(({ is }) => is)).toEqual(['token', 'ring']);
  });
});

describe('one scene that opens the next before our eyes', () => {
  const flies = beat('bat', 'cloister', { comesIn: { name: 'glide', round: 1, seed: 1 } });
  it('is told with it, for there is nothing between: a window, as Bat comes in at it', () => {
    const plan = planOf([beat('mouse', 'library', { kind: 'unlatch' }), flies], { windows: [window(0, 1)] });
    expect(opensTheNext(plan, 0)).toBe(true);
    expect(toldOf(plan, 0, NAMES)).toMatchObject({ beats: [0, 1], words: expect.stringMatching(/ She opens a window\. And in comes (?:the|our) bat(?: friend)?, and on to the cloister\.$/) });
  });
  it('but not where another has a scene between, or the offer is', () => {
    const between = planOf([beat('mouse', 'library', { kind: 'unlatch' }), beat('fox', 'great hall'), flies], { windows: [window(0, 2)] });
    expect(scenesFrom(between, 0)).toEqual([[0]]);
    expect(told(between)).toMatch(/ She opens a window, so that (?:the|our) bat(?: friend)? can come in\.$/);
    expect(told(between, 2)).toMatch(/ will come in at the open window\. And on to the cloister\.$/);
    expect(opensTheNext(planOf([beat('mouse', 'library', { kind: 'unlatch' }), { ...flies, round: 2 }], { windows: [window(0, 1)] }), 0)).toBe(false);
  });
});

describe('every minigame', () => {
  it('that a heist can place has words of its own', () => {
    expect(HEIST_GAMES.map(({ name }) => name).filter((name) => !isTold(name))).toEqual([]);
  });
  const pieces = new Set(everyTellingPiece().flatMap(phrasesOf).map(keyOf));
  it('is told in no more than two breaths, of whoever has it, and in pieces that are recorded', () => {
    const LAID: Readonly<Record<string, readonly object[]>> = { balance: [{ kind: 'rope' }, { kind: 'beam' }, { kind: 'ledge' }, { kind: 'ledge', isBuilt: true }].map((one) => ({ stretches: [one] })), paw: [{}, { takes: 'crown' }, { takes: 'bell' }], ram: [{ shut: 'stones' }, { shut: 'door' }], cogs: [{}, { gate: {} }, { part: {} }] };
    for (const { name, who } of HEIST_GAMES) for (const one of who ? [who] : name === 'longshot' ? (['mouse', 'fox'] as const) : (['fox', 'mouse', 'bat', 'dachshund'] as const)) for (const laid of LAID[name] ?? [{}]) for (const task of ['Put out the lanterns.', 'Put out the lantern and ring the bell.', 'Ring the bell.', 'Cut the sack’s rope.']) {
      const bare = told(planOf([beat(one, 'great hall')]));
      const { words, phrases } = toldOf(planOf([beat(one, 'great hall', { game: { name, laid, task } })]), 0, NAMES);
      expect(words, name).not.toBe(bare);
      expect(phrases.length, words).toBeLessThanOrEqual(3);
      expect(phrasesOf(words).filter((phrase) => !keysFor(phrase, pieces)).map((phrase) => phrase.words), words).toEqual([]);
      expect(words).not.toMatch(/\byou\b|\{|undefined/i);
    }
  });
});

describe('the telling, as a heist is played', () => {
  const heistOf = (plan: Plan, more: object = {}) => {
    const beats = plan.beats.map((one) => ({ ...one, route: { path: [0, 1], length: 4, through: [] }, ...(one.item && { item: { ...one.item, at: HERE } }), ...(one.links && { links: one.links }) }));
    return { attempt: 1, plan: { ...plan, beats }, names: NAMES, graph: { x: [0, 4], y: [0, 0], height: [0, 0], floor: [1, 1], room: ['library', 'great hall'] }, clock: { beat: 0, state: 'running' }, playing: 'mouse', things: [], ...more } as unknown as HeistNow;
  };
  it('is told once: over the plan, or to whoever walks with none before it, and anew in another go', () => {
    const heist = heistOf(planOf([beat('mouse', 'great hall'), beat('mouse', 'cloister')]));
    const live = createTold(heist, new Set());
    expect(live.asTheyWalk().join(' ')).toMatch(/great hall/);
    expect(live.asTheyWalk()).toEqual([]);
    expect(live.before(1)?.words).toMatch(/^Then on to /);
    heist.clock = { ...heist.clock, beat: 1 };
    expect(live.asTheyWalk()).toEqual([]);
    heist.attempt++;
    heist.clock = { ...heist.clock, beat: 0 };
    expect(live.asTheyWalk()).not.toEqual([]);
  });
  it('is over the plan, where the same one goes on, only if there is more to tell than where to and what for', () => {
    const plan = planOf([beat('mouse', 'library'), beat('mouse', 'great hall', { kind: 'pick up', item: { kind: 'Silver thimble', on: 'the long table' } }), beat('mouse', 'cloister', { kind: 'unbar' }), beat('bat', 'library')], { doors: [door(2, 3)] });
    const live = createTold(heistOf(plan), new Set());
    expect([1, 2].map((i) => live.wantsThePlan(i))).toEqual([false, true]);
    expect(createTold(heistOf(plan, { leaving: {} }), new Set()).wantsThePlan(2)).toBe(false);
  });
});
