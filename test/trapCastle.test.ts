import { beforeAll, describe, expect, it } from 'vitest';
import { trap as inHeist } from '../src/heist/games/trap';
import { placeRough } from '../src/heist/games';
import type { Beat, Plan } from '../src/heist/plan';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { crossByThought, isAcross } from '../src/minigames/trap/floor';
import { TRAP } from '../src/minigames/trap/measures';
import { crossing } from '../src/minigames/trap/onPage';
import { stoneAt, stoneOn, type TrapPlace } from '../src/minigames/trap/place';
import type { TrapFloor } from '../src/minigames/trap/floor';
import { chanceOf } from '../src/castle/chance';
import { floorOf } from '../src/castle/floorOf';
import { slabAt, slabMiddle } from '../src/castle/slabs';
import { metres } from '../src/scale';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

describe.each([4, 6, 9])('a trap floor in the heist of castle %i', (seed) => {
  let castle: HeistCastle;
  let plan: Plan | undefined;
  let found: { beat: Beat; laid: { place: TrapPlace; floor: TrapFloor } }[];
  heistInHooks(seed, (own) => { castle = own; });
  beforeAll(() => {
    const search = placeRough(castle.plan, castle.plan, castle.dressed, castle.level, castle.names, { games: [inHeist] });
    while (!plan) {
      const { done, value } = search.next();
      if (done) plan = value;
    }
    found = plan.beats.flatMap((beat) => (beat.game?.name === 'trap' ? [{ beat, laid: beat.game.laid as { place: TrapPlace; floor: TrapFloor } }] : []));
  });

  it('is Mouse’s, in the very room, with the plan’s time added to the beat', () => {
    expect(found).toHaveLength(1);
    const [{ beat, laid }] = found;
    expect([beat.who, beat.game!.isRough, laid.place.ground.room]).toEqual(['mouse', true, beat.game!.room]);
    expect(beat.target).toBe(castle.plan.beats[plan!.beats.indexOf(beat)].target + TRAP[beat.game!.round].par);
  });

  it('is played on the room’s own flagstones, each on one that the castle was laid with', () => {
    const { place: { ground }, floor } = found[0].laid;
    const { storeys, workRooms } = castle.dressed;
    const room = storeys.plan.rooms.find(({ id }) => id === ground.room)!;
    expect(floorOf(room, workRooms, chanceOf(storeys.plan.seed))).toBe('Slab floor');
    const taken = new Set<string>();
    floor.open.forEach((isOpen, stone) => {
      if (!isOpen) return;
      const at = stoneAt(ground, stone % floor.wide, Math.floor(stone / floor.wide));
      const slab = slabAt([at.x, -at.z]);
      const [x, y] = slabMiddle(...slab);
      expect(Math.hypot(at.x - x, -at.z - y)).toBeLessThan(1e-6);
      taken.add(slab.join());
    });
    expect(taken.size).toBe(floor.open.reduce((sum, one) => sum + one, 0));
  });

  it('has floor under every stone and nothing standing on it, and can be crossed by thought', () => {
    const { place, floor } = found[0].laid;
    for (const stone of floor.open.keys()) {
      if (!floor.open[stone]) continue;
      const at = stoneAt(place.ground, stone % floor.wide, Math.floor(stone / floor.wide));
      expect(stoneOn(place.ground, floor, at)).toBe(stone);
      // Nothing from a hand's breadth over the stone to over Mouse's head, to beyond its edges and nearly to its corners: no column's foot between four of them.
      expect(castle.level.nearest(at.x, at.z, at.y + metres(0.15), at.y + metres(1), metres(0.39))).toBeUndefined();
      expect(castle.level.surfaceBelow(at.x, at.z, at.y + metres(0.3), at.y - metres(0.3))).toBeCloseTo(at.y, 1);
    }
    expect(crossByThought(floor)).toBeDefined();
  });

  it('ends at the lever that is on the room’s own wall, and puts that over', () => {
    const { place, floor } = found[0].laid;
    const levers = castle.dressed.floorLevers.filter(({ room }) => room === place.ground.room);
    expect(levers).toEqual([place.lever]);
    // From a stone at the end of its row, or of one beside it, it is within reach.
    const ends = [...floor.open.keys()].filter((stone) => floor.open[stone] && isAcross(floor, stone)).map((stone) => stoneAt(place.ground, stone % floor.wide, Math.floor(stone / floor.wide)));
    expect(ends.length).toBeGreaterThan(0);
    for (const { x, z } of ends) expect(Math.hypot(x - levers[0].at.x, z - levers[0].at.z)).toBeLessThan(metres(2.4));
  });

  it('begins on its first stone, seen from over the floor, and hands Mouse back in the room by the lever', () => {
    const { place, floor } = found[0].laid;
    const playing = crossing(place, floor, castle.level);
    const begins = stoneAt(place.ground, 0, Math.floor(floor.start / floor.wide));
    expect(playing.body).toMatchObject({ x: begins.x, z: begins.z });
    for (let i = 0; i < 90; i++) playing.tick(1 / 60, NOTHING_ASKED);
    expect(playing.camera(0)).toBe(place.ground.camera);
    while (!playing.result) {
      const { run } = playing;
      // Whatever shines, until it is across: so without a thought, but slowly.
      if (run.shown === undefined || run.doing !== 'stands') { playing.tick(1 / 30, NOTHING_ASKED); continue; }
      const { cursor } = run;
      const [c, r] = [(cursor ?? floor.start) % floor.wide, Math.floor((cursor ?? floor.start) / floor.wide)];
      const [dc, dr] = [(run.shown % floor.wide) - c, Math.floor(run.shown / floor.wide) - r];
      playing.tick(1 / 30, { ...NOTHING_ASKED, right: Math.sign(dc), up: dc ? 0 : Math.sign(dr), press: dc === 0 && dr === 0 });
      playing.tick(1 / 30, NOTHING_ASKED);
      if (run.time > 2000) throw new Error('It does not end.');
    }
    const lever = stoneAt(place.ground, floor.wide - 1, floor.lever);
    expect(Math.hypot(playing.ends.x - lever.x, playing.ends.z - lever.z)).toBeLessThan(metres(1.1));
    expect(playing.leaves).toMatchObject({ room: place.ground.room, fact: 'floor safe' });
  });
});
