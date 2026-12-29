// Bat's ways down on his wings (docs/WAYS.md, *Over the edge*): found in the castle, flown, told and played.
import * as THREE from 'three';
import { NO_DEEDS } from '../src/deeds/deed';
import { describe, expect, it } from 'vitest';
import { isRoom } from '../src/castle/storeys';
import { findPathToAny } from '../src/guards/navigation';
import { checkPlan } from '../src/heist/checkPlan';
import { begunFrom } from '../src/heist/goingOn';
import { BACK_UP, fly, GLIDE, isToGoOver, placesBy, steerTo, withGlides, type GlideDown } from '../src/heist/glides';
import { guideOn, type Guide } from '../src/heist/guide';
import { marksOf } from '../src/heist/places';
import type { Beat, Plan } from '../src/heist/plan';
import { createGliding } from '../src/heist/play/gliding';
import type { HeistNow } from '../src/heist/play/now';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, STAND_STILL, tick, type Player, type Wish } from '../src/player/movement';
import { firstHeistInHooks, type HeistCastle } from './helpers/heistCastles';

const box = (x: number, y: number, z: number, [wide, high, deep]: readonly [number, number, number]) => new THREE.BoxGeometry(wide, high, deep).translate(x, y + high / 2, z);
/** A deck four units over the ground, along x, with something at its edge towards -z: its height, with a gap in it of so much every so often. */
const deckWith = (edge: number, gaps?: { sill: number; every: number; wide: number }) => createMeshLevel([
  new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), box(0, 3.8, 1, [8, 0.2, 2]),
  ...(gaps ? [box(0, 4, 0.05, [8, gaps.sill, 0.1]), ...Array.from({ length: Math.floor(8 / gaps.every) }, (_, i) => box(-4 + (i + 0.5) * gaps.every, 4, 0.05, [gaps.every - gaps.wide, edge, 0.1]))] : edge ? [box(0, 4, 0.05, [8, edge, 0.1])] : []),
]);
const place: Pick<GlideDown, 'at' | 'out' | 'clear'> = { at: { x: 0, y: 4, z: 0.35 }, out: [0, -1], clear: 0.5 };
const standing = (x: number, y: number, z: number, yaw = 0): Player => ({ ...placePlayer(x, y, z, yaw), standing: true });

describe('the leap at an edge', () => {
  it.each([['a balustrade', deckWith(0.5)], ['battlements', deckWith(0.65, { sill: 0.3, every: 0.55, wide: 0.22 })], ['nothing', deckWith(0)]] as const)('goes over %s, where a jump does not clear what stands there, and lands where he steers', (what, level) => {
    // From wherever along it he stands.
    for (const x of [-0.4, -0.13, 0, 0.2, 0.37]) {
      const down = fly(level, place, { x, z: 0.35 }, steerTo({ x: 2, z: -4 }))!;
      expect(down.y).toBeCloseTo(0, 1);
      expect(Math.hypot(down.x - 2, down.z + 4)).toBeLessThan(0.3);
    }
    if (what === 'nothing') return;
    let player = standing(0, 4, 0.35);
    for (let i = 0; i < 240; i++) player = tick(level, player, { right: 0, forward: 1, fast: true, jump: i % 60 === 0, wings: true });
    expect(player.y).toBeGreaterThan(3.9);
  });

  it('is only for one who stands by it, turned to it', () => {
    expect(isToGoOver(place, standing(0, 4, 0.35))).toBe(true);
    expect(isToGoOver(place, standing(0.4, 4, 0.5, 0.9))).toBe(true);
    expect(isToGoOver(place, standing(0, 4, 0.35, Math.PI))).toBe(false);
    expect(isToGoOver(place, standing(1.5, 4, 0.35))).toBe(false);
    expect(isToGoOver(place, standing(0, 0, 0.35))).toBe(false);
    expect(isToGoOver(place, { ...standing(0, 4, 0.35), standing: false })).toBe(false);
  });
});

interface Glided extends HeistCastle { walked: Plan; guide: Guide; i: number; beat: Beat; glide: GlideDown }
let own: Glided;
firstHeistInHooks({
  id: 'foxhall', what: 'an edge that Bat goes over',
  has: (castle): Glided | undefined => {
    const { dressed, level, graph, names, plan: walked } = castle;
    const guide: Guide = { graph, storeys: dressed.storeys, names, marks: marksOf(dressed, walked.signs) };
    const plan = withGlides(walked, guide, level);
    const i = plan.beats.findIndex(({ glide }) => glide);
    return i < 0 ? undefined : { ...castle, walked, plan, guide, i, beat: plan.beats[i], glide: plan.beats[i].glide! };
  },
}, (found) => { own = found; });

describe('a way of Bat’s with an edge that he goes over', () => {
  it('is his, passes the plan’s checks as well as the walk does, and begins and ends as it did', () => {
    const { plan, walked, dressed, graph, level, i, beat } = own;
    expect(beat.who).toBe('bat');
    expect(checkPlan(plan, dressed, graph, level)).toEqual(checkPlan(walked, dressed, graph, level));
    const { path } = walked.beats[i].route;
    expect([beat.route.path[0], beat.route.path.at(-1)]).toEqual([path[0], path.at(-1)]);
    expect(plan.beats.filter((_, k) => !plan.beats[k].glide)).toEqual(walked.beats.filter((_, k) => !plan.beats[k].glide));
  });

  it('is shorter than the walk, whose time it keeps', () => {
    const { walked, i, beat, glide } = own;
    expect(walked.beats[i].route.length - beat.route.length).toBeGreaterThan(0);
    expect(walked.beats[i].route.length - beat.route.length).toBeCloseTo(glide.spares, 0);
    expect(beat.target).toBe(walked.beats[i].target);
  });

  it('is the same when it is planned again, and puts no second passage in the graph', () => {
    const { walked, plan, guide, graph, level } = own;
    const many = graph.x.length;
    expect(withGlides(walked, guide, level)).toEqual(plan);
    expect(graph.x.length).toBe(many);
    // Joined to nothing, so that no guard and nobody else goes there.
    for (const { places, over } of graph.passages!) if (over) for (const id of places) expect(graph.next[id]).toEqual([]);
  });

  it('comes down in the room that it says, from beside the place as well, and there is a way on from there', () => {
    const { level, dressed: { storeys }, graph, glide, beat } = own;
    const down = fly(level, glide, glide.at, steerTo(glide.lands))!;
    const here = storeys.under(down.x, down.y, down.z);
    expect(isRoom(here) && here.id).toBe(glide.lands.room);
    const end = new Set([beat.route.path.at(-1)!]);
    for (const aside of [-0.3, 0, 0.3]) {
      const from = { x: glide.at.x - glide.out[1] * aside, z: glide.at.z + glide.out[0] * aside };
      if (level.surfaceBelow(from.x, from.z, glide.at.y + 0.1, glide.at.y - 0.1) === undefined) continue;
      const one = fly(level, glide, from, steerTo(glide.lands));
      expect(one && placesBy(graph, storeys, one).some((id) => findPathToAny(graph, id, end))).toBe(true);
    }
  });

  it('is told at the edge: over what, and into what', () => {
    const { beat } = own;
    const lines = beat.stages.filter(({ words }) => words.includes('our bat glides down'));
    expect(lines).toHaveLength(1);
    expect(lines[0].words).toMatch(/^(This is our floor, .*\. )?(Over the (rail|battlements|edge) .+|Out on the (balcony|gallery) .+, over the rail), and our bat glides down(, .+)?\.$/);
    expect(lines[0].room).toBe(own.glide.lands.room);
  });

  it('is told on foot to one who goes by the stairs, and again to one who comes back', () => {
    const { guide, beat, i, glide, graph, walked } = own;
    const spotOf = (id: number) => ({ room: graph.room[id], floor: graph.floor[id], x: graph.x[id], y: graph.y[id], yaw: 0, height: (graph.floor[id] - 1) * 2 });
    const isTold = (words: string) => words.includes('our bat glides down');
    const { path } = walked.beats[i].route;
    const at = path.indexOf(beat.route.path[beat.route.stretches!.find(({ passage }) => passage)!.from]);
    let { state } = guideOn(guide, undefined, i, beat.route, 'there', spotOf(path[at]), 0.1);
    expect(isTold(state.words)).toBe(true);
    // In the air he is in no room; down, he is told the way on from there.
    const { to } = beat.route.stretches!.find(({ passage }) => passage)!;
    const flying = guideOn(guide, state, i, beat.route, 'there', { ...spotOf(path[at]), room: undefined, floor: 2, height: 3 }, 0.1).state;
    expect(isTold(flying.words)).toBe(true);
    const down = guideOn(guide, flying, i, beat.route, 'there', spotOf(beat.route.path[to]), 0.1).state;
    expect(isTold(down.words)).toBe(false);
    expect(down.mood).not.toBe('wrong');
    expect(down.segments[down.at].room).toBe(glide.lands.room);
    // On by the walk, to the first room after it.
    const past = path.slice(at).find((id) => graph.kind[id] === 'cell' && graph.room[id] !== glide.room)!;
    ({ state } = guideOn(guide, state, i, beat.route, 'there', spotOf(past), 0.1));
    expect(state.segments.at(-1)!.room).toBe(beat.where.room);
    expect(isTold(state.words)).toBe(false);
    ({ state } = guideOn(guide, state, i, beat.route, 'there', spotOf(path[at]), 0.1));
    expect(isTold(state.words)).toBe(true);
  });

  it('is kept by whoever begins the scene somewhere else before it', () => {
    const { graph, beat, walked, i } = own;
    const from = walked.beats[i].route.path[1];
    const begun = begunFrom(graph, { ...beat, game: undefined }, from);
    expect(begun.route.path[0]).toBe(from);
    expect(begun.route.stretches?.some(({ passage }) => passage === beat.glide!.id)).toBe(true);
  });
});

describe('played', () => {
  const JUMP: Wish = { ...STAND_STILL, jump: true };
  function playing() {
    const said: string[] = [];
    let put: { x: number; y: number; z: number } | undefined;
    const heist = { castle: { dressed: own.dressed, level: own.level }, graph: own.graph, plan: own.plan, playing: 'bat', clock: { state: 'running', beat: own.i }, isWingsTold: false, deeds: NO_DEEDS } as unknown as HeistNow;
    const gliding = createGliding(heist, { speak: (_, words) => { said.push(words); }, playAs: (_, spot) => { put = spot; } });
    const { at, out } = own.glide;
    let player = standing(at.x, at.y, at.z, Math.atan2(-out[0], -out[1]));
    const play = (seconds: number, wish: (player: Player) => Wish, level = own.level) => {
      for (let i = 0; i < seconds * 60; i++) {
        player = tick(level, player, gliding.wish(player, wish(player)));
        gliding.advance(player, 1 / 60);
        if (i > 0 && !gliding.isFlying) return;
      }
    };
    return { heist, gliding, said, play, get put() { return put; }, get player() { return player; }, set player(next) { player = next; } };
  }

  it('one press takes him over and down, his wings told of once', () => {
    const own1 = playing();
    expect(own1.gliding.isAtEdge(own1.player)).toBe(true);
    let isPressed = false;
    own1.play(30, (player) => { const wish = isPressed ? steerTo(own.glide.lands)(player) : JUMP; isPressed = true; return wish; });
    expect(own1.player.y).toBeCloseTo(own.glide.lands.y, 0);
    expect(own1.said).toHaveLength(1);
    expect(own1.put).toBeUndefined();
  });

  it('is back at the edge where there is no way on', () => {
    const one = playing();
    let isPressed = false;
    // Out over the land, which goes on for ever here.
    one.play(40, () => { const wish = isPressed ? STAND_STILL : JUMP; isPressed = true; return wish; }, deckAt(own.glide));
    expect(one.said).toContain(BACK_UP);
    expect(one.put).toMatchObject(own.glide.at);
  });

  it('leaves a jump a jump anywhere else, and for anybody else', () => {
    const one = playing();
    const { x, y, z, yaw } = one.player;
    expect(one.gliding.wish(standing(x, y, z, yaw + Math.PI), JUMP)).toBe(JUMP);
    expect(one.gliding.wish(standing(x + GLIDE.within * 2, y, z, yaw), JUMP)).toBe(JUMP);
    one.heist.playing = 'fox';
    expect(one.gliding.wish(standing(x, y, z, yaw), JUMP)).toBe(JUMP);
    expect(one.gliding.isAtEdge(one.player)).toBe(false);
  });

  it('has him in no room while he is in the air, and by the balcony’s own on a balcony', () => {
    const one = playing();
    expect(one.gliding.roomFor(one.player, 'court')).toBe(own.glide.over === 'balcony' || own.glide.over === 'gallery' ? own.glide.room : 'court');
    one.play(0.5, () => JUMP);
    expect(one.gliding.roomFor(one.player, 'court')).toBeUndefined();
  });

  /** The deck he stands on, and nothing under it but a floor that is in no room of the castle: half a storey up. */
  const deckAt = ({ at: { x, y, z } }: GlideDown) => createMeshLevel([box(x, y - 0.2, z, [0.6, 0.2, 0.6]), new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(x, y - 2.9, z)]);
});
