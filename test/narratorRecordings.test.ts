// Fox has recorded what the heist can ask of him: the whole lines, and those for one who walks. The tests named
// `[to be recorded]` run by themselves (`npm run test:recorded`, and a check of their own on a pull request): new words come
// before their recordings, and until then they are shown and not said.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, planFor, type Planned } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { settle } from '../src/castle/wish';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { kindOf } from '../src/heist/beats';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { linesAlong, type Guide } from '../src/heist/guide';
import { EVERY_WORD, floorName, marksOf, nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { HOLE_SAYS } from '../src/heist/holeWords';
import { ON_A_LEVEL, THANKS, WHISPERS } from '../src/heist/friend';
import { LOOT, SET_KINDS } from '../src/heist/loot';
import { endingHeadline, everyOutAct, offerWords } from '../src/heist/rounds';
import { NEXT_DAY } from '../src/heist/scenes/inTheAir';
import { everyTellingPiece } from '../src/heist/telling/every';
import { tellingOf } from '../src/heist/telling/telling';
import { wholePlanSteps, type WholePlan } from '../src/heist/wholePlan';
import { planInHooks } from './helpers/castleInHooks';
import { everyLatchedLine } from '../src/heist/latchedWords';
import { everyLinkLine } from '../src/heist/links';
import { everyLastLine } from '../src/heist/scenes/words';
import { everySetSaying } from '../src/heist/sets';
import type { ThingKind } from '../src/play/carry';
import { everyTask } from '../src/minigames/bonk/words';
import { AT_HOME } from '../src/campaign/atHome';
import { CASTLES } from '../src/campaign/castles';
import { everyLootLine, toSee } from '../src/heist/scenes/lootWords';
import { everyLastWord } from '../tools/narrator/endings';
import { ALONE } from '../tools/narrator/always';
import { tellerAt } from '../src/heist/alone';
import { everyEnding, everyIntro } from '../tools/narrator/intros';
import { LEVER_LINE } from '../src/heist/dinnerWords';
import { FOR_US } from '../src/minigames/wheel/words';
import { AFTER_A_CRASH, DINNER, IN_THE_DARK, SOMEBODY } from '../src/minigames/evade/words';
import { aloud, forTheEar, meanwhile, WARNINGS } from '../src/heist/spoken';
import { overTheWall } from '../src/tavern/opening';
import { begins, CLOCK_LINE, everyWayIn, HER_OWN_DOOR, NO_TIME_LEFT, theJob, whoDoesWhat } from '../src/tavern/briefing';
import { BY_DAY, everyOwnLine, ownKey, quoted } from '../src/narrator/crew';
import { CREW_NAMES } from '../src/heist/ask';
import { our, the } from '../src/heist/crewNames';
import { joinPacks, readPack, recordingsFor } from '../src/narrator/pack';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';

const files = ['recordings', 'later', 'seldom', 'rare'].map((name) => readFileSync(`src/narrator/${name}.pack`));
const packs = files.map((file) => readPack(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer));
const pack = packs.reduce(joinPacks);
/** Whose door it is, in the dungeon: Fox tells it, and says "my". */
const THEIRS = CREW_NAMES.map((who) => (who === 'fox' ? 'my' : `${the(who)}’s`));
const unsaid = (lines: readonly string[]) => lines.filter((line) => line && !recordingsFor(line, pack));

describe('Fox’s recordings', () => {
  it('are every phrase chosen for him, each of them a sound', () => {
    const chosen = JSON.parse(readFileSync('tools/narrator/phrases.json', 'utf8')) as string[];
    expect(chosen.filter((key) => !pack.has(key))).toEqual([]);
    expect(pack.keys.filter((key) => pack.recording(key)!.byteLength < 1000)).toEqual([]);
  });
  it('have each of the crew’s own lines, in their own voice', () => {
    const toCome = new Set([...Object.values(BY_DAY), ...[...Object.values(ON_A_LEVEL), ...Object.values(HOLE_SAYS)].map((line) => quoted(line)!.line)]);
    for (const own of everyOwnLine()) if (!toCome.has(own.line)) expect(pack.has(ownKey(own)), ownKey(own)).toBe(true);
    for (const lines of [WHISPERS, THANKS]) for (const who of CREW_NAMES) {
      expect(quoted(lines[who])?.who, lines[who]).toBe(who);
      expect(recordingsFor(lines[who], pack)?.map(({ key }) => key.split(':')[0]), lines[who]).toEqual([who]);
    }
  });
  it('have what the crew say by day instead [to be recorded]', () => {
    const own = everyOwnLine().filter(({ line }) => Object.values(BY_DAY).includes(line));
    expect(own).toHaveLength(Object.keys(BY_DAY).length);
    expect(own.map(ownKey).filter((key) => !pack.has(key))).toEqual([]);
  });
  it('have what is whispered to one on a level with whoever is locked up [to be recorded]', () => {
    expect(Object.values(ON_A_LEVEL).map((line) => ownKey(quoted(line)!)).filter((key) => !pack.has(key))).toEqual([]);
  });
  it('have what the mouse says at a mousehole [to be recorded]', () => {
    expect(Object.values(HOLE_SAYS).map((line) => ownKey(quoted(line)!)).filter((key) => !pack.has(key))).toEqual([]);
  });
  it('have what Fox says while he is by himself [to be recorded]', () => {
    expect(unsaid([...ALONE, ...ALONE.map(forTheEar)])).toEqual([]);
  });
  it('are four files, each small enough for a phone’s first visit, with nothing in two of them', () => {
    for (const { byteLength } of files) expect(byteLength / 1e6).toBeLessThan(6);
    const keys = packs.flatMap((one) => one.keys);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('tell any way, to anything a room can be known by [to be recorded]', () => {
    const sides = ['straight ahead', 'on the left', 'on the right', 'ahead on the left', 'ahead on the right', 'behind us', 'at the far end'];
    const colours = ['red', 'blue', 'green', 'gold', 'white', 'black'];
    expect(unsaid([
      ...['door', 'arch', 'stair', 'spiral stair', 'way through'].flatMap((what) => sides.flatMap((side) => [`The ${what} ${side}.`, ...colours.map((colour) => `The ${what} by the ${colour} shield ${side}.`)])),
      ...EVERY_WORD.sights.flatMap((sight) => ['room', 'corridor'].map((what) => `The door straight ahead, into a ${what} with ${sight}.`)),
      ...EVERY_WORD.marks.map((mark) => `The door by ${mark}, on the left, into a dark room.`),
      ...EVERY_WORD.takes.map(({ kind, on }) => `The chapel: we take the ${LOOT[kind]!.name} from ${on}.`),
      ...EVERY_WORD.rooms.map(({ name }) => `The ${name}: the one with the altar.`),
      'The door on the left, into an open stairwell. After it, an open stairwell.', ...everyOutAct().map((act) => `The gate hall: ${act}.`),
      NO_TIME_LEFT,
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((floor) => `This is our floor, the ${floorName(floor)}.`),
      ...(['fox', 'mouse', 'bat', 'dachshund'] as const).map((who) => meanwhile(who).words), overTheWall(),
    ])).toEqual([]);
  });
});

it('tell every piece of what is told of a scene, and every last line of the plan, every offer, and how it went [to be recorded]', () => {
  const kinds = Object.keys(LOOT) as ThingKind[];
  const places = EVERY_WORD.rooms.map(({ name }) => `the ${name}`);
  expect(everyIntro().length).toBeGreaterThanOrEqual(11);
  const offers = kinds.flatMap((kind, i) => [offerWords([], [kind], 40), offerWords([kind], [kind], 270, 'mouse'), offerWords([kind], [kinds[(i + 1) % kinds.length], kind], -5), offerWords([], [kinds[(i + 2) % kinds.length], kind, kinds[(i + 1) % kinds.length]], 5)]);
  const ends = [false, true].flatMap((isBlown) => [[], [kinds[0]]].flatMap((out) => [1, 2, 3].map((round) => `${endingHeadline(out, isBlown, round, 3)} 1:05 to spare.`)));
  expect(offers.length).toBe(4 * kinds.length);
  const all = [...everyTellingPiece(), ...everyLatchedLine(), ...everyLastLine(), ...everyLootLine(places), ...CASTLES.flatMap(({ jobs }) => jobs), ...Object.values(AT_HOME).map(({ why }) => why), ...[...offers, ...ends, 'We have the crown. The time ran out.'].map(aloud), ...Object.values(WARNINGS), ...THEIRS.flatMap((their) => [`The dungeon: the keys first, and then ${their} door.`, `The dungeon: we have the keys. Now ${their} door.`]), ...CREW_NAMES.map((who) => `Out after round 2 of 3, with ${our(who)}.`), 'The dungeon: the one with the barred cells.', ...everyWayIn(), 'And, the door on the left.', 'Then, the arch on the right.', ...THEIRS.flatMap((their) => [`Our mouse picks the lock on ${their} door, behind us.`, `The bat flies for the keys, and then ${their} door.`]), ...everyTask(), ...everyIntro(), ...everyEnding(), ...everyLastWord(), CLOCK_LINE, HER_OWN_DOOR, NEXT_DAY, IN_THE_DARK, ...everyLinkLine(), ...everySetSaying(SET_KINDS), LEVER_LINE, FOR_US, ...Object.values(DINNER), ...Object.values(SOMEBODY), ...Object.values(AFTER_A_CRASH)];
  expect(unsaid(all)).toEqual([]);
  // He tells the plan, and speaks to nobody (Ed, 2026-12-27).
  expect(all.filter((words) => !quoted(words) && /\byour?\b/i.test(words))).toEqual([]);
});

describe.each([12, 31])('all that he is given to say in castle %i', (seed) => {
  let [floors, dressed, level, graph, plan, guide] = [] as unknown as [FloorPlan, DressedCastle, Level, NavGraph, Plan, Guide];
  beforeAll(() => { floors = planFor(settle({}, seed), seed, true).plan; });
  beforeAll(() => { dressed = dressCastle(floors); });
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); });
  beforeAll(() => {
    graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
  });
  beforeAll(() => {
    plan = planFromAnswer(dressed, graph, level)!.plan;
    guide = { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed, plan.signs) };
  });

  it('is recorded: its briefing, and each beat’s way, whole and for one who walks [to be recorded]', () => {
    const ways = plan.beats.flatMap(({ route, kind, where, item }) => linesAlong(guide, route, kindOf(kind).act(guide.names.get(where.room)!, item)).map(({ words }) => words));
    expect(ways.length).toBeGreaterThan(20);
    expect(unsaid([theJob(seed, floors), ...[...toSee(plan, guide.names), ...whoDoesWhat(plan)].map(({ words }) => words)])).toEqual([]);
    expect(unsaid([...ways, ...ways.map(forTheEar)])).toEqual([]);
  });
});

/** A seed that none of the gathered castles has (tools/narrator/lines.gather.ts): the campaign rolls a new one at every try. */
const FRESH = 7;
/** How many steps the whole plan is made in, and one more (`wholePlanSteps`). */
const PLAN_STEPS = 9;
// The castles that everybody plays. All the gathered ones were free play's, and he was silent at the first direction of a heist.
describe.each(CASTLES.map(({ id }) => id))('all that he is given to say in the campaign’s %s', (id) => {
  const castle = CASTLES.find((one) => one.id === id)!;
  let [planned, dressed, level, graph, whole] = [] as unknown as [Planned, DressedCastle, Level, NavGraph, WholePlan];
  planInHooks(settle(castle.recipe, FRESH), FRESH, true, (own) => { planned = own; });
  beforeAll(() => { dressed = planned.dressed ?? dressCastle(planned.plan); });
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); });
  beforeAll(() => { graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000)); });
  let steps: ReturnType<typeof wholePlanSteps> | undefined;
  for (let i = 0; i < PLAN_STEPS; i++) beforeAll(() => {
    if (whole) return;
    const next = (steps ??= wholePlanSteps(dressed, level, graph)).next();
    if (next.done) whole = next.value!;
  });

  it('is recorded: its briefing, each beat’s way from its first direction on, and the plan between scenes [to be recorded]', () => {
    const { plan, names } = whole;
    const guide = { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, plan.signs) };
    // As each is told by then: by Fox alone, till whoever is locked up is out.
    const ways = plan.beats.flatMap(({ route, kind, where, item, friend }, i) => linesAlong(guide, route, kindOf(kind).act(names.get(where.room)!, item, friend)).map(({ words }) => words).flatMap((words) => [words, forTheEar(words)]).map(tellerAt(plan, i)));
    expect(ways.length).toBeGreaterThan(plan.beats.length);
    const between = plan.beats.flatMap(({ links }, i) => [tellingOf(plan, i, names, graph).words, ...(links?.map(({ words }) => words) ?? [])].map(tellerAt(plan, i)));
    expect(unsaid([...begins(FRESH, planned.plan, castle.jobs), ...[...toSee(plan, names, castle.opensWithSet), ...whoDoesWhat(plan)].map(({ words }) => words)])).toEqual([]);
    expect(unsaid([...ways, ...between])).toEqual([]);
  });
});
