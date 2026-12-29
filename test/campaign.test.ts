import { describe, expect, it } from 'vitest';
import { beastPath } from '../src/campaign/arms';
import { ANIMALS, CASTLES, castleNamed, crewOf, isCalled, learningTimes } from '../src/campaign/castles';
import { seedOf, triesKept } from '../src/campaign/onCastlePage';
import { createHardness } from '../src/heist/hardness';
import { drawMap, pawnSpots, roadPoints, roadTo, SHEET, spotOf, tavernSpot, farWords } from '../src/campaign/drawMap';
import { freePlay, mapFrom, onlyWalk, tavernOf } from '../src/campaign/links';
import { createRecord } from '../src/campaign/record';
import { NEXT_STAR, setOutOf, verdictOn, type SetOut } from '../src/campaign/verdict';
import { settle } from '../src/castle/wish';
import type { CrewName, HeistAsk } from '../src/heist/ask';
import { heistRecipe } from '../src/heist/writeAsk';
import type { EndKind, HeistEnd } from '../src/heist/rounds';
import { HOUSE_ARMS } from '../src/materials/houseArms';
import type { ThingKind } from '../src/play/carry';
import { readRecipe } from '../src/recipe/recipe';
import { SITES } from '../src/site/sites';

const [mousehold, belfry, houndsmoor, goosemere] = CASTLES;
const storeOf = (text?: string) => {
  const all = new Map(text === undefined ? [] : [['castle campaign', text]]);
  return { all, getItem: (key: string) => all.get(key) ?? null, setItem: (key: string, value: string) => { all.set(key, value); } };
};
const kept = (stars: Record<string, unknown>, more = {}) => storeOf(JSON.stringify({ version: 1, stars, ...more }));

describe('the campaign’s castles', () => {
  it('can all be asked for, at any seed, just as they are', () => {
    for (const castle of CASTLES) for (let seed = 1; seed <= 20; seed++) {
      const recipe = settle(castle.recipe, seed);
      expect(readRecipe(recipe), castle.id).toMatchObject({ ok: true });
      expect(recipe).toMatchObject(castle.recipe);
    }
  });

  it('have something to take in every round, at any seed', () => {
    for (const castle of CASTLES) for (let seed = 1; seed <= 200; seed++) {
      const { stops } = heistRecipe(settle(castle.recipe, seed), seed).criticalRoute as HeistAsk;
      for (let round = 1; round <= castle.recipe.rounds!; round++) expect(stops.some((stop) => stop.round === round && stop.thing), `${castle.id}, seed ${seed}, round ${round}`).toBe(true);
    }
  });

  it('have the ids that players’ stars are kept by: never change one', () => {
    expect(CASTLES.map(({ id }) => id).sort()).toEqual(['bearbridge', 'belfry-crag', 'foxhall', 'goosemere', 'houndsmoor', 'mousehold', 'owlscar']);
  });

  it('have a house each, whose arms are on the map', () => {
    expect(CASTLES.map(({ recipe }) => recipe.house)).toEqual(['crumb', 'dangle', 'drool', 'honk', 'scratch', 'hoot', 'swank']);
    const beasts = CASTLES.map(({ recipe }) => beastPath(recipe.house));
    expect(new Set(beasts).size).toBe(7);
    // As many dots as the arms themselves have.
    for (const [i, { recipe }] of CASTLES.entries()) {
      const dots = [...beasts[i].matchAll(/h(\d+)v/g)].reduce((sum, [, run]) => sum + Number(run), 0);
      expect(dots).toBe([...atob(HOUSE_ARMS[recipe.house].beast)].reduce((sum, one) => sum + one.charCodeAt(0).toString(2).replaceAll('0', '').length, 0));
    }
  });

  it('ask for more scenes past the guards the further along they are, and for none in the first', () => {
    expect(CASTLES.map(({ recipe }) => recipe.watches)).toEqual([0, 1, 1, 1, 2, 2, 3]);
    for (const { recipe } of CASTLES) expect(recipe.watches).toBeLessThanOrEqual(recipe.rounds!);
  });

  it('have no snow on their ground but on a crag or in winter', () => {
    for (const { id, recipe, sky } of CASTLES) expect(recipe.ground === 'green', id).toBe(recipe.siteKind !== 'crag' && sky.season !== 'winter');
  });

  it('grow along the road, and each of the crew is there from the castle after the one that frees them', () => {
    const sizes = CASTLES.map(({ recipe }) => recipe.size!);
    expect(sizes).toEqual([...sizes].sort((a, b) => a - b));
    let crew: CrewName[] = ['fox'];
    for (const castle of CASTLES) {
      expect(crewOf(castle), castle.id).toEqual(crew);
      if (castle.frees) crew = [...crew, castle.frees];
    }
    expect(crew).toHaveLength(4);
  });
});

describe('what a heist came to', () => {
  const LOOT: SetOut['loot'] = [
    { kind: 'Silver ewer', round: 1 }, { kind: 'Silver dog bowl', round: 1 }, { kind: 'Jewelled hat', round: 2 }, { kind: 'Jewelled book', round: 2 }, { kind: 'Telescope', round: 3 }, { kind: 'Crown', round: 3 },
  ];
  const setOut: SetOut = { crew: ['fox', 'mouse'], loot: LOOT };
  const end = (kind: EndKind, fox: ThingKind[] = [], mouse: ThingKind[] | undefined = []): HeistEnd => ({
    kind, escapes: [{ who: 'fox', by: 'gate', room: 'a', carrying: fox }, ...(mouse ? [{ who: 'mouse' as const, by: 'gate' as const, room: 'a', carrying: mouse }] : [])],
  });
  const stars = (one: HeistEnd) => verdictOn(setOut, one).stars;

  it('is won with one star by leaving at the first chance, even with nothing', () => {
    expect(verdictOn(setOut, end('left early', ['Silver ewer'], ['Silver dog bowl']))).toMatchObject({ isWon: true, stars: 1 });
    expect(verdictOn(setOut, end('left early'))).toMatchObject({ isWon: true, stars: 1 });
    // However much of it all the first round has.
    expect(verdictOn({ crew: ['fox', 'mouse'], loot: [LOOT[0], LOOT[5]] }, end('left early', ['Silver ewer']))).toMatchObject({ isWon: true, stars: 1 });
  });

  it('is not won with the plan blown, or somebody left behind, whatever was brought out', () => {
    expect(verdictOn(setOut, end('blown', ['Crown', 'Jewelled hat']))).toMatchObject({ isWon: false, stars: 0 });
    const alone: HeistEnd = { kind: 'prize', escapes: end('prize', ['Crown']).escapes.slice(0, 1) };
    expect(verdictOn(setOut, alone)).toMatchObject({ isWon: false, stars: 0 });
  });

  it('has two stars with anything from deeper than the first round, and three with everything there was', () => {
    expect(stars(end('left early', ['Silver ewer'], ['Silver dog bowl']))).toBe(1);
    expect(stars(end('left early', ['Jewelled hat']))).toBe(2);
    expect(stars(end('prize', ['Crown']))).toBe(2);
    expect(stars(end('prize', ['Crown', 'Jewelled hat', 'Jewelled book'], ['Telescope', 'Silver dog bowl']))).toBe(2);
    expect(stars(end('prize', ['Crown', 'Jewelled hat', 'Jewelled book'], ['Telescope', 'Silver dog bowl', 'Silver ewer']))).toBe(3);
    // Everything but the great prize is not everything.
    expect(stars(end('left early', ['Jewelled hat', 'Silver ewer'], ['Jewelled book', 'Silver dog bowl', 'Telescope']))).toBe(2);
  });

  it('says why a castle is not won, and of one that is says nothing: its stars are the map’s to tell', () => {
    expect(verdictOn(setOut, end('left early', ['Jewelled hat']))).toEqual({ isWon: true, stars: 2 });
    expect(verdictOn(setOut, end('blown')).why).toBe('Not this time. Get out before the time runs out, with anything at all, and it’s ours.');
    expect(Object.values(NEXT_STAR).every((words) => words.length < 50)).toBe(true);
  });

  it('is not won with the friend still behind bars, where the heist can tell', () => {
    const crown = end('prize', ['Crown']);
    expect(verdictOn(setOut, crown, false)).toMatchObject({ isWon: false, stars: 0 });
    expect([true, undefined].map((freed) => verdictOn(setOut, crown, freed).isWon)).toEqual([true, true]);
  });

  it('is judged by what the plan set out for', () => {
    const beat = (kind: ThingKind | undefined, round: number) => ({ round, item: kind && { kind } });
    expect(setOutOf({ crew: ['fox'], beats: [beat('Silver ewer', 1), beat(undefined, 1), beat('Crown', 2)] } as never)).toEqual({ crew: ['fox'], loot: [{ kind: 'Silver ewer', round: 1 }, { kind: 'Crown', round: 2 }] });
  });

  it('wants every piece of a set for three stars', () => {
    const plan = { crew: setOut.crew, beats: [{ round: 1, item: { kind: 'Silver ewer' } }], set: { kind: 'Silver frog', round: 2, pieces: [{}, {}, {}] } };
    const wanted = setOutOf(plan as never);
    expect(wanted.loot.map(({ kind }) => kind)).toEqual(['Silver ewer', 'Silver frog', 'Silver frog', 'Silver frog']);
    expect(verdictOn(wanted, end('left early', ['Silver ewer', 'Silver frog'], ['Silver frog'])).stars).toBe(2);
    expect(verdictOn(wanted, end('left early', ['Silver ewer', 'Silver frog'], ['Silver frog', 'Silver frog'])).stars).toBe(3);
  });
});

describe('what is kept', () => {
  it('begins with the first castle alone, and a win opens the next', () => {
    const store = storeOf();
    const record = createRecord(store);
    expect(CASTLES.filter(record.isOpen)).toEqual([mousehold]);
    expect(record.won('mousehold', 0)).toBeUndefined();
    expect(store.all.size).toBe(0);
    expect(record.won('mousehold', 1)).toBe(belfry);
    expect([CASTLES.filter(record.isOpen), record.furthest]).toEqual([[mousehold, belfry], belfry]);
    // At the next visit too.
    expect(createRecord(store).starsOf('mousehold')).toBe(1);
  });

  it('keeps the best, and opens nothing twice', () => {
    const record = createRecord(kept({ mousehold: 2 }));
    expect([record.won('mousehold', 1), record.starsOf('mousehold')]).toEqual([undefined, 2]);
    expect([record.won('mousehold', 3), record.starsOf('mousehold')]).toEqual([undefined, 3]);
  });

  it('leaves alone what another version of the game has written', () => {
    const store = kept({ mousehold: 1, 'castle-of-later': 3 }, { version: 2, outfits: ['velvet'] });
    createRecord(store).won('belfry-crag', 2);
    expect(JSON.parse(store.all.get('castle campaign')!)).toEqual({ version: 2, outfits: ['velvet'], stars: { mousehold: 1, 'castle-of-later': 3, 'belfry-crag': 2 } });
  });

  it('opens a castle that a new version puts in before one already won', () => {
    const record = createRecord(kept({ mousehold: 1, houndsmoor: 1 }));
    expect(CASTLES.filter(record.isOpen)).toEqual([mousehold, belfry, houndsmoor, goosemere]);
  });

  it('knows a castle’s stars by an id that it had before, and leaves them where they are', () => {
    const renamed = CASTLES.map((castle) => (castle === belfry ? { ...castle, id: 'bell-rock', was: ['belfry-crag'] } : castle));
    const store = kept({ mousehold: 1, 'belfry-crag': 2 });
    const record = createRecord(store, renamed);
    expect([record.starsOf('bell-rock'), record.furthest.id]).toEqual([2, 'houndsmoor']);
    expect([record.won('bell-rock', 1), record.starsOf('bell-rock')]).toEqual([undefined, 2]);
    record.won('bell-rock', 3);
    expect(record.starsOf('bell-rock')).toBe(3);
    expect(JSON.parse(store.all.get('castle campaign')!).stars).toEqual({ mousehold: 1, 'belfry-crag': 2, 'bell-rock': 3 });
    expect(['bell-rock', 'belfry-crag', 'mousehold'].map((id) => isCalled(renamed[1], id))).toEqual([true, true, false]);
  });

  it('sets aside what it cannot read, and begins again', () => {
    for (const text of ['{"version":1,"stars', '[]', '7', '{"version":1}', '{"stars":[3]}']) {
      const store = storeOf(text);
      const record = createRecord(store);
      expect(CASTLES.filter(record.isOpen), text).toEqual([mousehold]);
      record.won('mousehold', 1);
      expect(record.starsOf('mousehold')).toBe(1);
      expect(store.all.get('castle campaign unread')).toBe(text);
    }
  });

  it('keeps the stars that a castle won under the name it had before', () => {
    const [bearbridge, owlscar] = CASTLES.slice(4, 6);
    expect([castleNamed('peacock-bridge'), castleNamed('bearbridge'), castleNamed(null)]).toEqual([bearbridge, bearbridge, undefined]);
    const store = kept({ mousehold: 1, 'peacock-bridge': 2 });
    const record = createRecord(store);
    expect([record.starsOf('bearbridge'), record.furthest]).toEqual([2, owlscar]);
    // Fewer are not taken, and more are kept under its name now; the old ones stay for an older version.
    expect([record.won('bearbridge', 1), record.starsOf('bearbridge')]).toEqual([undefined, 2]);
    expect([record.won('bearbridge', 3), record.starsOf('bearbridge')]).toEqual([undefined, 3]);
    expect(JSON.parse(store.getItem('castle campaign')!).stars).toEqual({ mousehold: 1, 'peacock-bridge': 2, bearbridge: 3 });
    const ids = CASTLES.flatMap(({ id, was = [] }) => [id, ...was]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('reads nothing but whole stars from none to three', () => {
    const record = createRecord(kept({ mousehold: 7, 'belfry-crag': -1, houndsmoor: '3', goosemere: 1.5 }));
    expect(['mousehold', 'belfry-crag', 'houndsmoor', 'goosemere', 'toString'].map(record.starsOf)).toEqual([3, 0, 0, 0, 0]);
  });

  it('holds for the visit in a browser that keeps nothing', () => {
    const refuses = { getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } };
    for (const store of [undefined, refuses]) {
      const record = createRecord(store);
      expect(record.won('mousehold', 1)).toBe(belfry);
      expect(record.isOpen(belfry)).toBe(true);
    }
  });
});

describe('the map', () => {
  const draw = (stars: Record<string, number>) => drawMap({ record: createRecord(kept(stars)), link: (castle) => tavernOf(castle, SITES.heist) });
  const links = (map: string) => [...map.matchAll(/<a [^>]*href="([^"]*)"/g)].map((match) => match[1]);

  it('has a way to the tavern of each castle that is open, and says nothing of the others', () => {
    expect(links(draw({}))).toEqual(['./?castle=mousehold']);
    const map = draw({ mousehold: 3, 'belfry-crag': 1 });
    expect(links(map)).toEqual(['./?castle=mousehold', './?castle=belfry-crag', './?castle=houndsmoor']);
    expect(map).toContain('aria-label="Mousehold, in a meadow in a wood. The house of the mice. Won, with 3 of 3 stars. Everybody is home, and everything is out."');
    expect(map.match(/star is-won/g)).toHaveLength(4);
    for (const { name } of CASTLES.slice(3)) expect(map).not.toContain(name);
  });

  it('has all the land, the road, and every castle and tavern from the first visit', () => {
    const [first, last] = [draw({}), draw(Object.fromEntries(CASTLES.map(({ id }) => [id, 1])))];
    const many = (map: string, what: RegExp) => map.match(what)!.length;
    for (const what of [/class="walls"/g, /class="tavern"/g, /class="wood"/g, /class="(?:rock|snow)"/g, /class="grass"/g, /class="road(?: is-far)?"/g, /class="road is-lane"/g, /class="stone"/g]) expect(many(first, what), String(what)).toBe(many(last, what));
    expect(first).not.toContain('data-at');
  });

  it('gives a castle that is not open a “?” for its arms, and nothing of whose it is', () => {
    const map = draw({ mousehold: 1 });
    const far = [...map.matchAll(/<g class="castle is-plain" data-far="([^"]+)"[^>]*aria-label="([^"]*)"[\s\S]*?<g class="unknown"[^>]*>.*?<text[^>]*>(.)<\/text>/g)];
    expect(far.map(([, id, , sign]) => [id, sign])).toEqual(CASTLES.slice(2).map(({ id }) => [id, '?']));
    for (const [all, id, said] of far) {
      const { name, recipe } = castleNamed(id)!;
      expect(said).not.toMatch(new RegExp(`${name}|${ANIMALS[recipe.house]}|fox`, 'i'));
      expect(all, id).not.toContain('class="arms"');
      expect(all, id).not.toContain('class="star');
    }
    // The land's names come with the road too.
    expect([draw({}), draw({ mousehold: 1 })].map((map) => map.includes('The Flapping Heights'))).toEqual([false, true]);
  });

  it('has the next castle’s colours come along the road as the crew walk there', () => {
    const record = createRecord(kept({ mousehold: 1 }));
    const map = drawMap({ record, link: () => '#', isArriving: true });
    const at = [...map.matchAll(/data-at="([^"]+)"/g)].map(([, share]) => Number(share));
    expect(at.length).toBeGreaterThan(20);
    expect(at.every((share) => share >= 0 && share <= 1)).toBe(true);
    expect(new Set(at).size).toBeGreaterThan(10);
    expect(map).toMatch(/<a class="castle is-next is-plain" data-at="0.98" data-castle="belfry-crag"/);
    expect(map).toContain('mask="url(#walked)"');
  });

  it('has as many of the crew on the road as go to the furthest castle open', () => {
    expect(draw({}).match(/class="pawn"/g)).toHaveLength(1);
    expect(draw({ mousehold: 1, 'belfry-crag': 1, houndsmoor: 1 }).match(/class="pawn"/g)).toHaveLength(4);
  });

  it('has whoever is locked up behind bars until their castle is won', () => {
    const locked = (map: string) => [...map.matchAll(/data-locked="(\w+)"/g)].map((match) => match[1]);
    expect(locked(draw({}))).toEqual(['mouse', 'bat', 'dachshund']);
    expect(draw({})).toContain('Our mouse is locked up here.');
    expect(locked(draw({ mousehold: 1 }))).toEqual(['bat', 'dachshund']);
  });

  it('is the same at every visit, and all of it on the sheet', () => {
    const all = Object.fromEntries(CASTLES.map(({ id }) => [id, 1]));
    expect(draw(all)).toBe(draw(all));
    expect(draw(all)).not.toMatch(/NaN|undefined/);
    for (const [i, castle] of CASTLES.entries()) {
      for (const [x, y] of [...pawnSpots(castle), spotOf(castle), tavernSpot(castle), ...roadPoints(i)]) {
        expect(x > 12 && x < SHEET.wide - 12 && y > 10 && y < SHEET.high - 24, castle.id).toBe(true);
      }
      expect(roadTo(i)).toMatch(/^M[\d.]+ [\d.]+C/);
    }
  });
});

describe('the campaign’s addresses', () => {
  it('stay in the site they are on', () => {
    expect([tavernOf(mousehold, SITES.heist), tavernOf(mousehold, SITES.castle)]).toEqual(['./?castle=mousehold', './?castle=mousehold&heist=']);
    expect([freePlay(SITES.heist), freePlay(SITES.castle)]).toEqual(['./?free', './?heist']);
    expect([onlyWalk(SITES.heist), onlyWalk(SITES.castle)]).toEqual([undefined, './?free']);
    expect([mapFrom(), mapFrom(mousehold), mapFrom(mousehold, 2)]).toEqual(['map.html', 'map.html?from=mousehold&had=0', 'map.html?from=mousehold&had=2']);
    expect([castleNamed('mousehold'), castleNamed('nowhere'), castleNamed(null)]).toEqual([mousehold, undefined, undefined]);
  });
});

it('a castle that is not open yet can be pressed on the map, and says who is in it and which comes first', () => {
  const [first, second] = CASTLES;
  const map = drawMap({ record: { starsOf: () => 0, isOpen: (castle) => castle === first, furthest: first }, link: () => '#' });
  for (const { id } of CASTLES.slice(1)) expect(map).toMatch(new RegExp(`data-far="${id}"[\\s\\S]*?class="press"`));
  expect(map).not.toContain(`data-far="${first.id}"`);
  expect(farWords(second, first)).toBe('Our bat is in there somewhere. Mousehold first.');
  expect(farWords(CASTLES.at(-1)!, second)).toBe('Not yet. Belfry Crag first.');
  for (const castle of CASTLES.slice(1)) expect(farWords(castle, first)).not.toMatch(new RegExp(`${castle.name}|${ANIMALS[castle.recipe.house]}|fox`, 'i'));
});

describe('where the game is learnt (#161)', () => {
  it('is Mousehold alone', () => {
    expect(CASTLES.filter(({ isLearnt }) => isLearnt).map(({ id }) => id)).toEqual(['mousehold']);
  });

  it('gives twice as much for each scene the first time, half as much again after each blown try, and no more after three', () => {
    // 2, 2 × 1.5 = 3, 3 × 1.5 = 4.5, 4.5 × 1.5 = 6.75, and 6.75 after that.
    expect([0, 1, 2, 3, 4, 9].map((blown) => learningTimes(mousehold, blown))).toEqual([2, 3, 4.5, 6.75, 6.75, 6.75]);
    expect([0, 3].map((blown) => learningTimes(belfry, blown))).toEqual([1, 1]);
  });

  it('times the heist by its hardness and that together: Mousehold is easy, 1.35, so 2.7 the first time and 4.05 after one blown', () => {
    const store = storeOf();
    const record = createRecord(store);
    const hardness = createHardness(undefined, () => learningTimes(mousehold, record.blownIn('mousehold')));
    hardness.set(mousehold.hardness);
    expect(hardness.times).toBeCloseTo(2.7, 9);
    record.tried('mousehold', 7, true);
    expect(hardness.times).toBeCloseTo(4.05, 9);
    // Belfry Crag's is its own.
    const elsewhere = createHardness(undefined, () => learningTimes(belfry, record.blownIn('belfry-crag')));
    elsewhere.set(belfry.hardness);
    expect(elsewhere.times).toBeCloseTo(1.35, 9);
  });

  it('keeps the blown tries, on the device, and a win takes none of them away; nothing else in the entry is lost', () => {
    const store = kept({ mousehold: 0 }, { later: 'kept' });
    const record = createRecord(store);
    expect(record.blownIn('mousehold')).toBe(0);
    record.tried('mousehold', 7, true);
    record.tried('mousehold', 8, false);
    record.tried('mousehold', 9, true);
    expect(createRecord(store).blownIn('mousehold')).toBe(2);
    // The last of them, at its seed.
    expect(createRecord(store).lastAt('mousehold')).toEqual({ seed: 9, isBlown: true });
    expect(createRecord(store).lastAt('belfry-crag')).toBeUndefined();
    createRecord(store).won('mousehold', 1);
    expect(createRecord(store).blownIn('mousehold')).toBe(2);
    expect(createRecord(store).starsOf('mousehold')).toBe(1);
    expect(JSON.parse(store.all.get('castle campaign')!).later).toBe('kept');
    // What cannot be read counts as none.
    expect(createRecord(kept({}, { blown: { mousehold: 'two', 'belfry-crag': -1 } })).blownIn('mousehold')).toBe(0);
  });

  it('keeps each try once, however often its end is asked of, at its seed, blown or not', () => {
    const store = storeOf();
    const record = createRecord(store);
    const keep = triesKept(record, 'mousehold');
    const [first, second] = [{ seed: 11 }, { seed: 12 }];
    keep(first, true);
    keep(first, true);
    keep(undefined, true);
    expect([record.blownIn('mousehold'), record.lastAt('mousehold')]).toEqual([1, { seed: 11, isBlown: true }]);
    keep(second, false);
    keep(second, true);
    expect([record.blownIn('mousehold'), record.lastAt('mousehold')]).toEqual([1, { seed: 12, isBlown: false }]);
    // What cannot be read is no try.
    expect(createRecord(kept({}, { last: { mousehold: { seed: 'x', isBlown: true }, 'belfry-crag': { seed: 3 } } })).lastAt('mousehold')).toBeUndefined();
  });

  it('is the same castle and plan again, at the last try’s seed, until it is won once; and the others are new each time', () => {
    const store = storeOf();
    const record = createRecord(store);
    expect(seedOf(mousehold, record, 41)).toBe(41);
    record.tried('mousehold', 7, true);
    expect(seedOf(mousehold, record, 42)).toBe(7);
    record.tried('belfry-crag', 9, true);
    expect(seedOf(belfry, record, 43)).toBe(43);
    // Won once, it is new each time.
    record.won('mousehold', 1);
    expect(seedOf(mousehold, record, 44)).toBe(44);
  });
});
