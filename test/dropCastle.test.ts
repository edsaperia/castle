import { describe, expect, it } from 'vitest';
import { throughs } from '../src/heist/watches';
import { findBringing, type Bringing } from '../src/heist/drops';
import { dropsIn, type Drop } from '../src/minigames/drop/lay';
import { HELP, MEASURES, STANDS } from '../src/minigames/drop/measures';
import { inPicture, leaning } from '../src/minigames/drop/seat';
import { LET_GO, startDrop } from '../src/minigames/drop/drop';
import { pressed } from '../src/minigames/pressed';
import { onOval } from '../src/minigames/drop/space';
import { dropping } from '../src/minigames/drop/onPage';
import type { Round } from '../src/minigames/frame';
import { metres } from '../src/scale';
import { dropper, DROPPERS, idle, knowing, playOut, TICK } from './helpers/droppers';
import { firstHeistInHooks, type HeistCastle } from './helpers/heistCastles';

const found = (castle: HeistCastle, round: Round, most: number): Drop[] => {
  const all: Drop[] = [];
  for (const drop of dropsIn(castle, round, 5)) {
    if (drop) all.push(drop);
    if (all.length >= most) break;
  }
  return all;
};

interface Dropped { castle: HeistCastle; easy: Drop[]; hard: Drop[] }

describe('the drop in a castle built round its heist', () => {
  let { castle, easy, hard } = {} as Dropped;
  let three: readonly Dropped[];
  firstHeistInHooks({
    what: 'two rooms for a drop, in the easiest round and in the hardest', least: 3,
    has: (own): Dropped | undefined => {
      const one = found(own, 1, 2);
      const other = one.length === 2 ? found(own, 5, 2) : [];
      return other.length === 2 ? { castle: own, easy: one, hard: other } : undefined;
    },
  }, (first, _, all) => { ({ castle, easy, hard } = first); three = all; });
  let brings: { own: HeistCastle; bringing: Bringing };
  firstHeistInHooks({ what: 'a drop for a friend, in a room of their way', has: (own) => {
    const search = findBringing(own.plan, own, 1, 'key');
    let step = search.next();
    while (!step.done) step = search.next();
    return step.value && { own, bringing: step.value };
  } }, (one) => { brings = one; });

  /** How far it is to the nearest stone from a place in the air, along 26 straight lines: another way than the way round was found by. */
  function nearest({ x, y, z }: { x: number; y: number; z: number }, far: number): number {
    let least = far;
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
      const long = Math.hypot(dx, dy, dz);
      if (long > 0) least = Math.min(least, castle.level.cast!(x, y, z, dx / long, dy / long, dz / long, far)?.distance ?? far);
    }
    return least;
  }

  it('has courts for it in some castles, and great halls', () => {
    const kinds = new Set(three.flatMap(({ castle: { dressed }, easy: one, hard: other }) => [...one, ...other].map(({ oval }) => dressed.storeys.plan.rooms.find(({ id }) => id === oval.room)!.kind)));
    expect([...kinds]).toEqual(expect.arrayContaining(['courtyard', 'greatHall']));
  });

  it('has air all round Bat’s way, and wherever the stick can take them from it', () => {
    for (const { oval, room } of [...easy, ...hard]) for (let i = 0; i < room.length; i++) {
      const { x, z, yaw } = onOval(oval, (i / room.length) * oval.length);
      for (const right of [-room[i].left, 0, room[i].right]) expect(nearest({ x: x + Math.cos(yaw) * right, y: oval.y, z: z - Math.sin(yaw) * right }, 2), `${oval.room} ${i} ${right}`).toBeGreaterThan(metres(0.5));
    }
  });

  it('has everybody on clear floor, apart from each other, and clear floor for Bat to come down on', () => {
    for (const { friend, guards, ends } of [...easy, ...hard]) {
      const all = [...(friend ? [friend] : []), ...guards.map(({ from }) => from)];
      for (const at of [...all, ...guards.map(({ to }) => to), ends]) {
        expect(castle.level.surfaceBelow(at.x, at.z, at.y + 0.3, at.y - 0.3)! - at.y).toBeCloseTo(0, 1);
        expect(castle.level.nearest(at.x, at.z, at.y + 0.1, at.y + metres(1.2), metres(0.4))).toBeUndefined();
      }
      all.forEach((a, i) => all.slice(0, i).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(metres(1.5))));
      expect(Math.min(...all.map((at) => Math.hypot(at.x - ends.x, at.z - ends.z)))).toBeGreaterThan(metres(0.7));
    }
  });

  it('is seen from a seat that has whoever the thing is for in the picture all the way round, with nothing between', () => {
    for (const drop of [...easy, ...hard]) {
      const { friend, guards, seat, oval } = drop;
      for (const one of [...(friend ? [friend] : []), ...guards.flatMap(({ from, to }) => [from, to])]) {
        const head = { x: one.x, y: one.y + STANDS.height * 0.5, z: one.z };
        const [dx, dy, dz] = [head.x - seat.x, head.y - seat.y, head.z - seat.z];
        const far = Math.hypot(dx, dy, dz);
        expect(castle.level.cast!(seat.x, seat.y, seat.z, dx / far, dy / far, dz / far, far - 0.1)).toBeUndefined();
        for (let i = 0; i < 16; i++) {
          const { across, up } = inPicture(leaning(seat, drop, { ...onOval(oval, (i / 16) * oval.length), y: oval.y }, [one]), one);
          expect(Math.max(Math.abs(across), Math.abs(up)), `${oval.room} ${i}`).toBeLessThan(1);
        }
      }
    }
  });

  it('can be done without a miss: there is a place on the way from which each thing hits', () => {
    for (const drop of [...easy, ...hard]) {
      // Each thing with each of those it is for, by themselves: whoever has had one already is out of the way of the next.
      for (const thing of new Set(drop.things)) for (const guard of thing.for === 'guard' ? drop.guards : [undefined]) {
        const alone = { ...drop, things: [thing], guards: guard ? [guard] : [] };
        const [run, by] = [startDrop(alone, castle.level), knowing(alone, castle.level)];
        let isOn = false;
        // Five times round, by one who knows where from.
        while (!isOn && !run.result && run.time < (drop.oval.length / MEASURES[drop.round].speed) * 5) {
          run.tick(TICK, by(run));
          isOn = run.mark?.isOn ?? false;
        }
        expect(isOn, `${drop.oval.room} round ${drop.round}: ${thing.name}`).toBe(true);
      }
    }
  });

  it('needs no steering in the first round: letting go on green is enough', () => {
    for (const drop of easy) {
      const run = playOut(startDrop(drop, castle.level), ({ mark, deeds }) => ({ right: 0, up: 0, press: false, isHeld: false, ...(mark?.isOn && { deeds: pressed(deeds, LET_GO) }) }));
      expect([run.result!.clean, run.result!.mistakes], drop.oval.room).toEqual([drop.things.length, 0]);
    }
  });

  it('is played well by the practised in the first round', () => {
    for (const drop of easy) expect(playOut(startDrop(drop, castle.level), dropper(DROPPERS.practised, 1)).result!.clean).toBe(drop.things.length);
  });

  // A test for each, for all of them in one took over its five seconds on a slow machine.
  describe.each([['whoever is poor at it', () => dropper(DROPPERS.poor, 2)], ['whoever does nothing', idle]] as const)('for %s', (_, by) => {
    it.each([['easiest', () => easy], ['hardest', () => hard]] as const)('is over in the %s round', (_round, drops) => {
      expect(drops().length).toBeGreaterThan(0);
      for (const drop of drops()) expect(playOut(startDrop(drop, castle.level), by(), (HELP.laps + 1) * drop.things.length * (drop.oval.length / MEASURES[drop.round].speed) + 200).result).toBeDefined();
    });
  });

  it('brings the keys to one of the others, where their own way goes before the plan needs it, with the rest for guards', () => {
    const { own, bringing: { for: of, drop } } = brings;
    const beat = own.plan.beats[of];
    expect(of).toBeGreaterThan(0);
    expect(beat.who).not.toBe('bat');
    expect([...throughs(beat, own.graph).map(({ room }) => room), beat.where.room]).toContain(drop.oval.room);
    expect(drop.things.map(({ name }) => name).filter((name) => name === 'key')).toHaveLength(1);
    expect(drop.things[0].name).toBe('key');
    expect(drop.things.slice(1).every((thing) => thing.for === 'guard')).toBe(true);
    expect(drop.friend).toBeDefined();
  });

  it('is Bat’s, who is in the air until it is over, and then on the floor where it ends', () => {
    const playing = dropping(easy[0], castle.level);
    expect(playing.who).toBe('bat');
    playing.tick(TICK, { right: 0, up: 0, press: false, isHeld: false });
    expect(playing.body.standing).toBe(false);
    expect(playing.body.y).toBeGreaterThan(easy[0].oval.floor + metres(3));
    playOut(playing.run, dropper(DROPPERS.practised, 1));
    expect(playing.body).toMatchObject({ ...easy[0].ends, standing: true });
  });
});
