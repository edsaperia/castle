// The plan's parts linked (src/heist/links.ts): a door one of the crew opens so that another can come through it. In real
// castles, the door is on both their ways, barred on the opener's side, gone through by nobody before the opener; and,
// walked as the player walks, it lets the opener up to it while it is shut and stops the other until it is open.
import { anyTurn } from './helpers/anyTurn';
import { metIn } from '../src/heist/play/links';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleSolids, DEMO_RECIPE, firstHeistPlan } from '../src/castle/createCastle';
import { roomsWithHoles } from '../src/castle/mouseholes';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { withShutWays } from '../src/castle/shutWays';
import { buildNavGraph, clearJoins, type NavGraph } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { heardAt } from '../src/heist/spoken';
import { canComeBefore, darkWords, doorLine, doorFact, doorWords, everyLinkLine, findDoorLink, isIn, keyWords, LINK_DARK, LINK_DOOR, LINK_KEY, madeLinks, passWords, windowWords, withDarkLink, withLinks } from '../src/heist/links';
import { withScenes } from '../src/heist/watches';
import type { Guide } from '../src/heist/guide';
import { toldOf } from './helpers/told';
import { clearOf, marksOf, nameRooms } from '../src/heist/places';
import type { Beat, LinkDoor, LinkKey, Plan, PlanRoute } from '../src/heist/plan';
import type { Level } from '../src/player/level';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, tick as step, type Player } from '../src/player/movement';
import type { RecipeRequest } from '../src/recipe/recipe';
import { flatGround } from './helpers/castleChecks';

const CASTLES: [string, RecipeRequest, number][] = [
  ['of the demo', DEMO_RECIPE, 3], ['whose furniture stood in the fox’s way', DEMO_RECIPE, 9],
  ['with a symmetric outline', { ...DEMO_RECIPE, symmetry: 'quarterTurn', magic: 2 }, 12],
  ['where two ways pass an open stairwell', { ...DEMO_RECIPE, pathsToTopRoom: 5 }, 18],
];

/** Where a crossing of the door's way is on a beat's path: the place before it and after it. */
function crossingOf(graph: NavGraph, path: readonly number[], door: LinkDoor): { from: string; to: string } | undefined {
  for (let k = 1; k < path.length - 1; k++) {
    const way = path[k];
    if (graph.kind[way] === 'way' && Math.hypot(graph.x[way] - door.at[0], graph.y[way] - door.at[1]) < 1e-3 && Math.abs(graph.height[way] - door.at[2]) < 0.5) return { from: graph.room[path[k - 1]], to: graph.room[path[k + 1]] };
  }
  return undefined;
}

/**
 * Walks a beat's path as the player walks, place by place, as far as it gets: to the place past the door if it goes
 * through it, or else on to the door from the end of the path. How near it came to the door, and whether it got through.
 */
function walk(level: Level, graph: NavGraph, { path: whole, stretches = [] }: PlanRoute, door: LinkDoor): { nearest: number; isThrough: boolean } {
  // A passage is gone along by its own minigame, and is before the door: on foot from where it comes out.
  const path = whole.slice(stretches.filter(({ passage }) => passage !== undefined).at(-1)?.to ?? 0);
  const at = (id: number) => ({ x: graph.x[id], z: -graph.y[id] });
  const height = (id: number) => (Number.isNaN(graph.height[id]) ? (graph.floor[id] - 1) * 2 : graph.height[id]);
  let player: Player = placePlayer(graph.x[path[0]], height(path[0]) + 0.02, -graph.y[path[0]], 0);
  let nearest = Infinity;
  const k = path.findIndex((id) => graph.kind[id] === 'way' && Math.hypot(graph.x[id] - door.at[0], graph.y[id] - door.at[1]) < 1e-3 && Math.abs(graph.height[id] - door.at[2]) < 0.5);
  const goals = k >= 0 ? path.slice(1, k + 2).map(at) : [...path.slice(1).map(at), { x: door.at[0], z: -door.at[1] }];
  for (const [n, to] of goals.entries()) {
    let ticks = 0;
    const isLast = k < 0 && n === goals.length - 1;
    while (Math.hypot(to.x - player.x, to.z - player.z) > 0.12) {
      if (++ticks > 60 * 20) return { nearest, isThrough: isLast };
      player = step(level, { ...player, yaw: Math.atan2(player.x - to.x, player.z - to.z) }, { right: 0, forward: 1, fast: false });
      nearest = Math.min(nearest, Math.hypot(player.x - door.at[0], -player.z - door.at[1]));
      if (isLast && nearest <= 0.3) break;
    }
  }
  return { nearest, isThrough: true };
}

const found: string[] = [];
const keysFound: string[] = [];
const darksFound: string[] = [];
/** Each castle as made by the door's hooks, for the key's and the lamps' tests, which run after them. */
const built = new Map<string, { linked: Plan; graph: NavGraph; level: Level; key: LinkKey | undefined; locked: LinkDoor | undefined; dressed: DressedCastle; guide: Guide }>();
const EACH = CASTLES.flatMap(([name, recipe, seed]) => [true, false].map((hasMouse) => [`${name}, ${hasMouse ? 'with Mouse to send' : 'without her'}`, recipe, seed, hasMouse] as const));

// Mouse is sent wherever she can be, to her own door. With her left out of it, the others open doors as they did.
describe.each(EACH)('a link in a castle %s', (name, recipe, seed, hasMouse) => {
  let [dressed, graph, level, plan, linked, guide] = [] as unknown as [DressedCastle, NavGraph, Level, Plan, Plan, Guide];
  let door: LinkDoor | undefined;
  let isShared = false;
  beforeAll(() => {
    dressed = dressCastle(firstHeistPlan(recipe, seed));
    level = createMeshLevel([flatGround(dressed.storeys), ...castleSolids(dressed)]);
    graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
    plan = planFromAnswer(dressed, graph, level)!.plan;
    guide = { graph, storeys: dressed.storeys, names: nameRooms(dressed), marks: marksOf(dressed, plan.signs), holes: roomsWithHoles(dressed) };
    if (!hasMouse) plan = { ...plan, crew: plan.crew.filter((who) => who !== 'mouse') };
    linked = withLinks(plan, guide, dressed.doors, clearOf(dressed));
    // The link's own is the last that is barred: one that Fox's ledge goes round is in the plan already (test/ledgeWay.test.ts),
    // and the key's locked door comes after it.
    door = linked.doors?.filter(({ lock }) => lock !== 'key').at(-1);
    isShared = !door?.isMouses && findDoorLink(plan, graph, dressed.storeys.plan) !== undefined;
    if (door) found.push(`${name} (${isShared ? 'a door both go through' : `${linked.beats[door.by].who} sent to unbar it`})`);
    const key = linked.keys?.[0];
    built.set(name, { linked, graph, level, key, locked: key && linked.doors![key.door], dressed, guide });
    if (key) keysFound.push(`${name} (${key.hands.map(({ who }) => who).join(' to ')}, in ${guide.names.get(key.room)!.short})`);
  }, 60_000);

  it('is never Mouse’s where a mousehole would be taken for her door', () => {
    if (!door?.isMouses) return;
    const without = withLinks(plan, { ...guide, holes: new Set([door.other]) }, dressed.doors, clearOf(dressed));
    expect((without.doors ?? []).filter(({ isMouses, other }) => isMouses && other === door!.other)).toEqual([]);
  });

  it('is a door that another goes through later, from the side the opener does not: the opener comes to it from its barred side', () => {
    if (!door) return;
    const [opener, other] = [linked.beats[door.by], linked.beats[door.for]];
    expect(door.by).toBeLessThan(door.for);
    expect(opener.who).not.toBe(other.who);
    if (isShared) expect(crossingOf(graph, opener.route.path, door)).toEqual({ from: door.room, to: door.other });
    else {
      // Sent to it: a beat of its own, ending in the barred side's place next to it, by a way that does not go through it;
      // or, Mouse's, through her own door in it, from the side that the other comes to.
      expect(opener.kind).toBe('unbar');
      expect(door.isMouses === true).toBe(opener.who === 'mouse');
      // No mousehole where she looks for her door: strangers tried one that leads nowhere (#366).
      if (door.isMouses) expect(dressed.mouseholes.holes.map(({ room }) => room)).not.toContain(door.other);
      expect(crossingOf(graph, opener.route.path, door)).toEqual(door.isMouses ? { from: door.other, to: door.room } : undefined);
      expect(graph.room[opener.route.path.at(-1)!]).toBe(door.room);
      // From where their last beat left them, or where they came in.
      const last = linked.beats.slice(0, door.by).filter((beat) => beat.who === opener.who).at(-1);
      expect(opener.route.path[0]).toBe(last ? last.route.path.at(-1) : linked.starts!.find((start) => start.who === opener.who)!.node);
      // No further than so far, unless they come from a scene a link put in before, and walk on from there (links.ts `walkOn`).
      if (!last || !['key', 'pass'].includes(last.kind)) expect(opener.route.length).toBeLessThanOrEqual(LINK_DOOR.farthest);
      // Their next beat walks on from the door.
      const next = linked.beats.slice(door.by + 1).find((beat) => beat.who === opener.who);
      // In a later round, after somebody else's scene, they may begin further on: where the way becomes new to the player (goingOn.ts).
      if (next && next.route.path[0] !== opener.route.path.at(-1)) {
        const at = linked.beats.indexOf(next);
        expect(next.round).toBeGreaterThan(1);
        expect(linked.beats[at - 1].who).not.toBe(next.who);
        expect(linked.beats.slice(0, at).some(({ route }) => route.path.includes(next.route.path[0]))).toBe(true);
      }
    }
    expect(crossingOf(graph, other.route.path, door)).toEqual({ from: door.other, to: door.room });
    // Nobody goes through it before it is opened.
    for (const beat of linked.beats.slice(0, door.by)) expect(crossingOf(graph, beat.route.path, door)).toBeUndefined();
    // It faces into the barred side.
    const inside = graph.x.findIndex((_, id) => graph.kind[id] === 'cell' && graph.room[id] === door!.room && Math.hypot(graph.x[id] - door!.at[0], graph.y[id] - door!.at[1]) < 1.5);
    expect((graph.x[inside] - door.at[0]) * door.out[0] + (graph.y[inside] - door.at[1]) * door.out[1]).toBeGreaterThan(0);
  });

  it('lets the opener up to it while shut, and stops the other until it is open', () => {
    if (!door) return;
    const shut = withShutWays(level, [door]);
    // The opener comes within reach of it (0.6, as play.ts opens it) before it stops them.
    // Mouse goes in at her own from 0.85, and gets no further by walking.
    const opener = walk(shut, graph, linked.beats[door.by].route, door);
    expect(opener.nearest).toBeLessThanOrEqual(door.isMouses ? 0.85 : 0.6);
    if (door.isMouses) expect(opener.isThrough).toBe(false);
    // The other is stopped by it while it is shut, and goes through once it is open.
    expect(walk(shut, graph, linked.beats[door.for].route, door).isThrough).toBe(false);
    expect(walk(level, graph, linked.beats[door.for].route, door).isThrough).toBe(true);
  }, 30_000);

  it('leaves nobody walking out and back: no scene but a link’s own passes a place twice (#295, the gate’s builder)', () => {
    for (const [i, beat] of linked.beats.entries()) {
      if (beat.route.stretches || beat.hand !== undefined || ['unbar', 'key', 'pass', 'unlatch', 'mend'].includes(beat.kind)) continue;
      expect(new Set(beat.route.path).size, `beat ${i}, ${beat.who}'s ${beat.kind}`).toBe(beat.route.path.length);
    }
  });

  it('goes on the plan as a link and a fact, which the plan’s check finds in order', () => {
    if (!door) return;
    const fact = doorFact(door);
    expect(linked.beats[door.by].leaves).toContain(fact);
    expect(linked.beats[door.for].needs).toContain(fact);
    expect(linked.beats[door.for].slower[fact]).toBe(LINK_DOOR.slower);
    const [link] = linked.beats[door.by].links!.filter(({ kind }) => kind === 'door');
    expect(link).toMatchObject({ kind: 'door', for: linked.beats[door.for].who, beat: door.for });
    expect(link.words).toEqual(anyTurn((turn) => doorWords(linked.beats[door!.by].who, linked.beats[door!.for].who, turn)));
    expect(checkPlan(linked, dressed, graph, level).map(String)).toEqual([]);
    // Until its beat is done, the link is not on the plan handed on.
    expect(madeLinks(linked, door.by).beats[door.by].links).toBeUndefined();
    expect(madeLinks(linked, door.by + 1).beats[door.by].links).toContainEqual(link);
  });
});
describe.each(EACH)('a key in a castle %s', (name) => {
  // The castle, its plan and the key are those of the link's own castle above, made in its hooks.
  const of = () => built.get(name)!;

  it('is taken from its nail in a guard room or a kitchen, and comes in turn to each of its hands, through Bat where he is neither the first nor the last and it is no long walk', () => {
    const { linked, graph, key, locked } = of();
    if (!key || !locked) return;
    expect(locked.lock).toBe('key');
    const { hands } = key;
    expect(hands.length).toBeGreaterThanOrEqual(2);
    for (let k = 1; k < hands.length; k++) expect(hands[k].who).not.toBe(hands[k - 1].who);
    const [first, last] = [hands[0].who, hands.at(-1)!.who];
    expect(last).toBe(linked.beats[locked.for].who);
    // Bat carries it between, where Bat is in the crew and neither of them, and his walk with it is not a long one.
    if (hands.length === 3) expect(hands.map(({ who }) => who)).toEqual([first, 'bat', last]);
    else expect(hands).toHaveLength(2);
    // In turn, and all before the beat that needs it; the last comes to them just before it.
    for (let k = 1; k < hands.length; k++) expect(hands[k].beat).toBeGreaterThanOrEqual(hands[k - 1].beat);
    expect(hands.at(-1)!.beat).toBe(locked.for - 1);
    // Sent for it, the first walks to the place of its room nearest it, on that floor, a step from it (a place's middle is at
    // most 1.3 from its walls). A beat that went into that room already ends in it, where the line says to take it (play.ts).
    const take = linked.beats[hands[0].beat];
    const nearest = Math.min(...take.route.path.filter((id) => graph.kind[id] === 'cell' && graph.room[id] === key.room && Math.abs(graph.height[id] - (key.at.y - LINK_KEY.high)) < 0.5).map((id) => Math.hypot(graph.x[id] - key.at.x, graph.y[id] + key.at.z)));
    if (take.kind === 'key') expect(nearest).toBeLessThanOrEqual(1.3 + LINK_KEY.reach);
    else expect(take.where.room).toBe(key.room);
    // Where nothing stands in front of it: no furniture, nothing hung, no door's leaf laid back against the wall.
    const { dressed } = of();
    const [x, y] = [key.at.x + key.facing[0] * 0.2, -key.at.z + key.facing[1] * 0.2];
    expect(clearOf(dressed)(x, y, key.at.y - LINK_KEY.high)).toBe(true);
    // Each after the first comes from where the one before was left to where the next is: whoever has it walks up to the other.
    for (let k = 1; k < hands.length; k++) {
      const beat = linked.beats[hands[k].beat];
      const placeOf = (who: string) => linked.beats.slice(0, hands[k].beat).filter((own) => own.who === who).at(-1)?.route.path.at(-1) ?? linked.starts!.find((start) => start.who === who)!.node;
      if (beat.who === hands[k].who) expect(beat.route.path).toContain(placeOf(hands[k - 1].who));
      else expect(beat.who).toBe(hands[k - 1].who);
      if (k === hands.length - 1) expect(beat.route.path.at(-1)).toBe(linked.beats[locked.for].route.path[0]);
    }
  });

  it('has whoever it is brought to stand where they are met, wherever they were left', () => {
    const { linked, key, locked } = of();
    if (!key || !locked) return;
    const { hands } = key;
    const met = linked.beats.map((_, beat) => metIn(linked, [{ key, handed: 0 }], beat));
    const last = hands.at(-1)!;
    // Only in the beat that brings it to somebody else, and there where their own way begins.
    expect(met[last.beat]).toEqual({ who: last.who, place: linked.beats[locked.for].route.path[0] });
    expect(met.filter((one, beat) => one && !hands.some((hand) => hand.beat === beat))).toEqual([]);
    expect(met[locked.for]).toBeUndefined();
  });

  it('opens a door on the way of the last of them, that nobody goes through before, and the walks to it avoid', () => {
    const { linked, graph, key, locked } = of();
    if (!key || !locked) return;
    const need = linked.beats[locked.for];
    expect(crossingOf(graph, need.route.path, locked)).toEqual({ from: locked.room, to: locked.other });
    for (const beat of linked.beats.slice(0, locked.for)) expect(crossingOf(graph, beat.route.path, locked)).toBeUndefined();
    // The plan's doors are the one list of what is shut in it, whoever opens each and however (a bar, Mouse's door, the
    // ledge, the key): no doorway is in it twice.
    const at = linked.doors!.map(({ at: [x, y, z] }) => `${x.toFixed(2)} ${y.toFixed(2)} ${z}`);
    expect(new Set(at).size).toBe(at.length);
    // Nor do the key's own walks go through the other link's door before the scene that opens it.
    for (const { beat } of key.hands) for (const own of linked.doors!) if (own !== locked && own.by > beat) expect(crossingOf(graph, linked.beats[beat].route.path, own)).toBeUndefined();
  });

  it('stops the one it is for while the door is locked, and lets them through once it is open', () => {
    const { linked, graph, level, locked } = of();
    if (!locked) return;
    const path = linked.beats[locked.for].route;
    expect(walk(withShutWays(level, [locked]), graph, path, locked).isThrough).toBe(false);
    expect(walk(level, graph, path, locked).isThrough).toBe(true);
  }, 30_000);

  it('goes on the plan as links and a fact: who takes it, who brings it, and the scene that needs it', () => {
    const { linked, key, locked } = of();
    if (!key || !locked) return;
    const fact = `key ${doorFact(locked)}`;
    const need = linked.beats[locked.for];
    expect(linked.beats[locked.for - 1].leaves).toContain(fact);
    expect(need.needs).toContain(fact);
    expect(need.slower[fact]).toBe(LINK_KEY.slower);
    const { hands } = key;
    const said = linked.beats.flatMap(({ links = [] }) => links).filter(({ kind }) => kind === 'key');
    expect(said[0]).toMatchObject({ words: anyTurn((turn) => keyWords(hands[0].who, need.who, turn)), for: need.who, beat: locked.for });
    const bringer = linked.beats[locked.for - 1];
    if (bringer.kind === 'pass') expect(said.at(-1)).toMatchObject({ words: anyTurn((turn) => passWords(bringer.who, need.who, turn)), for: need.who, beat: locked.for });
    // No scene of it is a longer walk than an ordinary scene: 135 grid units, 270 m.
    for (const { beat } of hands) if (['key', 'pass'].includes(linked.beats[beat].kind)) expect(linked.beats[beat].route.length).toBeLessThanOrEqual(135);
    // Each beat it comes to somebody in is done only once it has.
    expect(linked.beats[hands[0].beat].hand).toBe(hands[0].beat === hands.at(-1)!.beat ? 2 : 1);
    expect(linked.beats[locked.for - 1].hand).toBe(hands.length);
  });
});

describe.each(EACH)('the lamps out in a castle %s', (name) => {
  let [scened, dark] = [undefined, undefined] as unknown as [Plan, Plan['darks']];
  beforeAll(() => {
    const { linked, graph, level, dressed, guide } = built.get(name)!;
    scened = withDarkLink(withScenes(linked, dressed, level, guide.names, graph), graph, dressed.lamps);
    dark = scened.darks;
    if (dark) darksFound.push(`${name} (${scened.beats[dark[0].by].who} for ${scened.beats[dark[0].for].who}, in ${guide.names.get(dark[0].room)!.short})`);
  }, 60_000);

  it('is a shot, in a room with lamps a bolt can put out, that a later beat of another goes through or into', () => {
    if (!dark) return;
    const { dressed } = built.get(name)!;
    const [{ room, by, for: need }] = dark;
    expect(scened.beats[by].game).toMatchObject({ name: 'shot', room });
    expect(need).toBeGreaterThan(by);
    expect(scened.beats[need].who).not.toBe(scened.beats[by].who);
    expect([...scened.beats[need].route.through, scened.beats[need].where.room]).toContain(room);
    expect(dressed.lamps.some((lamp) => lamp.room === room && lamp.kind !== 'Fireplace')).toBe(true);
  });

  it('goes on the plan as a link and a fact, which the plan’s check finds in order', () => {
    if (!dark) return;
    const { dressed, graph, level } = built.get(name)!;
    const [{ room, by, for: need }] = dark;
    const fact = `dark ${room}`;
    expect(scened.beats[by].leaves).toContain(fact);
    expect(scened.beats[need].needs).toContain(fact);
    expect(scened.beats[need].slower[fact]).toBe(LINK_DARK.slower);
    expect(scened.beats[by].links!.at(-1)).toMatchObject({ kind: 'dark', for: scened.beats[need].who, beat: need, words: anyTurn((turn) => darkWords(scened.beats[by].who, scened.beats[need].who, turn)) });
    expect(checkPlan(scened, dressed, graph, level).map(String)).toEqual([]);
  });
});


describe('links over the castles', () => {
  it('find a door to link in every one of them', () => {
    // Said, so that how often is known; the castles that have none are left as they were.
    console.log(`a door to link in ${found.length} of ${CASTLES.length * 2}: ${found.join('; ')}`);
    expect(found.length).toBe(CASTLES.length * 2);
    expect(found.filter((one) => one.includes('mouse sent')).length).toBeGreaterThan(0);
  });

  it('find a room to leave dark in some of them, wherever a shot can be put in a room another crosses later', () => {
    // Said, so that how often is known: a shot needs a long room or a court, and lamps in it.
    console.log(`the lamps out in ${darksFound.length} of ${EACH.length}: ${darksFound.join('; ')}`);
    expect(darksFound.length).toBeGreaterThanOrEqual(1);
  });

  it('find a key to hand on in every one of them', () => {
    console.log(`a key in ${keysFound.length} of ${EACH.length}: ${keysFound.join('; ')}`);
    expect(keysFound.length).toBe(EACH.length);
  });
});

describe('the words of a link', () => {
  it('say which door is to be unbarred, by the room it opens into (#366)', () => {
    const hall = { room: 'greatHall-1', name: 'great hall on the third floor', isOnly: true, short: 'great hall', isOnlyShort: true } as unknown as Parameters<typeof doorLine>[0];
    expect(doorLine(hall)).toMatch(/^We unbar the door to the great hall\.$/);
    expect(doorLine(undefined)).toBe('We unbar the door.');
    // Fox has only that recorded, and says it of any door.
    expect(heardAt(doorLine(hall))).toBe('We unbar the door.');
    expect(heardAt('We take the key.')).toBe('We take the key.');
  });

  it('are short, for they are said aloud, and Fox, who tells it, is "I"', () => {
    expect(doorWords('dachshund', 'mouse')).toBe('The dog unbars a door, so that our mouse can come through.');
    expect(doorWords('dachshund', 'mouse', 1)).toBe('Our dog unbars a door, so that the mouse can come through.');
    expect(doorWords('fox', 'dachshund')).toBe('I unbar a door, so that the dog can come through.');
    expect(doorWords('bat', 'fox')).toBe('The bat unbars a door, so that I can come through.');
  });

  it('say who takes a key, who brings it, and who shoots out the lamps, as short', () => {
    expect(keyWords('mouse', 'dachshund')).toBe('The mouse takes a key, so that our dog can open a door.');
    expect(keyWords('fox', 'bat')).toBe('I take a key, so that the bat can open a door.');
    expect(passWords('bat', 'dachshund')).toBe('The bat brings our dog the key.');
    expect(passWords('bat', 'fox')).toBe('The bat brings me the key.');
    expect(passWords('fox', 'mouse')).toBe('I bring the mouse the key.');
    expect(darkWords('fox', 'bat')).toBe('I shoot out the lamps, so that the bat can cross unseen.');
    expect(darkWords('mouse', 'fox')).toBe('The mouse shoots out the lamps, so that I can cross unseen.');
    expect(windowWords('dachshund', 'bat')).toBe('The dog opens a window, so that our bat can come in.');
    expect(windowWords('fox', 'bat')).toBe('I open a window, so that the bat can come in.');
  });

  it('are all listed for whoever records them: each of the crew for each other, and the lines near a door or a key', () => {
    const lines = everyLinkLine();
    // Four kinds of link sentence, each of the four for each other three; the window's three tellings, each of the other three for Bat; then the lines told near them, with where a key hangs, to each of six sides; and Dog's, who
    // shifts the sacks for Mouse or Bat, breaks through a wall or a door for each of the other three, and has been here.
    // Every sentence in each of the three ways that it can speak of the crew. And what is told where a link is used
    // (usedWords.ts): five kinds, each as Fox says it of himself and of each of the other three; and the guard’s cup, which only Mouse sees to.
    expect(new Set(lines).size).toBe(lines.length);
    expect(lines).toHaveLength(3 * (4 * 4 * 3 + 3 * 3 + 2 + 2 * 3) + 2 + 1 + 4 + 1 + 1 + 1 + 6 + 5 * (1 + 3 * 3) + 3);
    expect(lines.at(-1)).toBe('The dog has been here.');
    expect(lines).toContain('Our mouse friend unbars a door, so that the bat can come through.');
    expect(lines).toContain('Our bat brings me the key.');
    expect(lines).toContain('The key hangs on the wall, behind us.');
    expect(lines).toContain('Our dog opens a window, so that the bat can come in.');
    expect(lines.slice(lines.indexOf('We unbar the door.')).slice(0, 9)).toEqual(['We unbar the door.', 'In at the tiny door in the big one.', 'We take the key.', 'So the key comes over to me, just here.', 'So the key goes over to our mouse, just here.', 'So the key goes over to our bat, just here.', 'So the key goes over to our dog, just here.', 'We unlock the door.', 'We open the window.']);
  });
});

// Small plans made by hand: only the beats' who, kind, round and way in matter to these.
const beat = (who: Beat['who'], round: number, kind = 'walk', comesIn?: string) => ({ who, round, kind, ...(comesIn && { comesIn: { name: comesIn } }) }) as unknown as Beat;

describe('what is told of a scene that takes a key on its way', () => {
  it('says so, and not only where it goes (#366: Dog’s walk to the guard room came to nothing)', () => {
    const walk = { kind: 'walk', who: 'dachshund', round: 1, where: { room: 'guard', floor: 1 }, route: { path: [0, 1], length: 5, through: [] }, needs: [], leaves: [], slower: {}, words: '', hour: 21, target: 10 };
    const link = { kind: 'key', for: 'fox', beat: 2, words: keyWords('dachshund', 'fox'), at: { x: 0, y: 0, z: 0 } };
    const plan = (more: object) => ({ seed: 1, crew: ['fox', 'dachshund'], beats: [{ ...walk, ...more }], ...('hand' in more && { keys: [{ room: 'guard', at: { x: 0, y: 0, z: 0 }, door: 0, hands: [{ who: 'dachshund', beat: 0 }, { who: 'fox', beat: 2 }] }] }) }) as unknown as Plan;
    const words = (more: object) => toldOf(plan(more), 0).words;
    expect(words({ hand: 1, links: [link] })).toMatch(/ She takes a key in there, for me\./);
    // Without the key it is only where it goes; with a thing to take there, that too.
    expect(words({})).not.toContain('key');
    expect(words({ hand: 1, links: [link], item: { kind: 'Crown', at: { x: 0, y: 0, z: 0 } } })).toMatch(/a key .* And there’s the crown\.$/);
  });
});

describe('who can be sent before a beat', () => {
  it('is nobody whose first scene, later, is their way in: Bat before his flight', () => {
    // 0 Fox climbs in, 1 Mouse walks, 2 Bat flies in, 3 Dog walks.
    const beats = [beat('fox', 1, 'walk', 'climb'), beat('mouse', 1), beat('bat', 1, 'walk', 'glide'), beat('dachshund', 1)];
    // Bat is not in before beat 2, nor at it (a scene put before it would be before his flight); after it, he is.
    expect([1, 2, 3].map((at) => isIn({ beats }, 'bat', at))).toEqual([false, false, true]);
    // Fox came in by the first beat, so is in for any after it; Mouse and Dog came with no way in of their own.
    expect([1, 2, 3].map((at) => isIn({ beats }, 'fox', at))).toEqual([true, true, true]);
    expect(isIn({ beats }, 'dachshund', 1)).toBe(true);
    // Somebody with no beat at all is in wherever they are.
    expect(isIn({ beats: beats.slice(0, 2) }, 'bat', 1)).toBe(true);
  });
});

describe('where a link’s scene can be put', () => {
  it('is never before the first beat of a round after the first, which goes on from where the last ended, nor before a way out', () => {
    // Round 1: 0 Fox, 1 Mouse; round 2: 2 Dog, 3 Fox; then 4 Mouse gets out.
    const beats = [beat('fox', 1), beat('mouse', 1), beat('dachshund', 2), beat('fox', 2), beat('mouse', 2, 'out')];
    expect([0, 1, 2, 3, 4, 5].map((need) => canComeBefore({ beats }, need))).toEqual([false, true, false, true, false, false]);
    // The first beat of a round that begins with a way in (Bat's flight) starts from where he comes in, so a scene may go before it.
    const flown = [beat('fox', 1), beat('bat', 2, 'walk', 'glide')];
    expect(canComeBefore({ beats: flown }, 1)).toBe(true);
  });
});
