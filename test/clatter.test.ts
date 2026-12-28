import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createClatter, type Clatter, type ClatterEvent } from '../src/clatter/clatter';
import { FALLS, type FallKind } from '../src/clatter/kinds';
import { heardOf } from '../src/clatter/sounds';
import { breakagesTold } from '../src/clatter/words';
import { BODY_RADIUS } from '../src/player/measures';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer, STAND_STILL, tick, type Player, type Wish } from '../src/player/movement';

const KINDS = Object.keys(FALLS) as FallKind[];
const TICK = 1 / 60;
/** A bare floor, with a wall across it at z = -3. */
const level = createMeshLevel([new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.BoxGeometry(20, 4, 0.2).translate(0, 2, -3.1)]);
const AHEAD: Wish = { right: 0, forward: 1, fast: false };
const RUN = { ...AHEAD, fast: true };
const CREEP = { ...AHEAD, crouch: true } as Wish;

interface Walked { player: Player; clatter: Clatter; events: ClatterEvent[]; seen: Player[] }
/** Walks from 1.5 short of a thing at the origin, so far to its side, for so long, and then stands for so long. */
function walkAt(kind: FallKind, wish: Wish, aside: number, seconds: number, stands = 0): Walked {
  const clatter = createClatter([{ kind, at: { x: 0, y: 0, z: 0 }, turn: 0 }], level, 1);
  let player = placePlayer(aside, 0.01, 1.5);
  const [events, seen]: [ClatterEvent[], Player[]] = [[], []];
  for (let i = 0; i < (seconds + stands) / TICK; i++) {
    player = clatter.settle(player, tick(level, player, i < seconds / TICK ? wish : STAND_STILL));
    clatter.tick(TICK);
    events.push(...clatter.heard());
    seen.push(player);
  }
  return { player, clatter, events, seen };
}
const isOver = ({ clatter }: Walked) => clatter.things[0].isOver;
const count = ({ events }: Walked, kind: ClatterEvent['kind']) => events.filter((one) => one.kind === kind).length;

describe('a thing that can fall', () => {
  it.each(KINDS)('%s goes over when it is run into, once', (kind) => {
    const run = walkAt(kind, RUN, 0, 2);
    expect(isOver(run)).toBe(true);
    expect(count(run, 'goes over')).toBe(1);
    // At the first touch: it has no time to rock.
    expect(count(run, 'rocks')).toBe(0);
    expect(run.clatter.broken).toBe(1);
  });

  it.each(KINDS)('%s only rocks when it is brushed at a walk, and stands still again', (kind) => {
    // Past its side: into it by a third of the reach.
    const brushed = walkAt(kind, AHEAD, (FALLS[kind].radius + BODY_RADIUS) * 0.8, 4, 6);
    expect(count(brushed, 'rocks')).toBeGreaterThan(0);
    expect(isOver(brushed)).toBe(false);
    expect(brushed.clatter.things[0].lean).toBe(0);
    // And the way past it was not barred.
    expect(brushed.player.z).toBeLessThan(-0.5);
  });

  it.each(KINDS)('%s goes over when somebody goes on leaning on it, and not at the first touch', (kind) => {
    const touched = walkAt(kind, AHEAD, 0, 2.2, 5);
    expect(count(touched, 'rocks')).toBe(1);
    expect(isOver(touched)).toBe(false);
    expect(isOver(walkAt(kind, AHEAD, 0, 5))).toBe(true);
  });

  it.each(KINDS)('%s is never touched off by one who creeps, however long they push', (kind) => {
    for (const aside of [0, 0.1, 0.2]) expect(walkAt(kind, CREEP, aside, 12).events).toEqual([]);
  });

  it.each(KINDS)('%s holds up whoever walks into it, and nobody is ever inside it', (kind) => {
    for (const wish of [AHEAD, CREEP]) for (const { x, z } of walkAt(kind, wish, 0.02, 1.9).seen) expect(Math.hypot(x, z)).toBeGreaterThan(FALLS[kind].radius + BODY_RADIUS - 0.01);
  });

  it('is nothing to somebody who passes clear of it, who walks as if it were not there', () => {
    for (const wish of [AHEAD, RUN]) {
      const aside = FALLS.armour.radius + BODY_RADIUS + 0.01;
      const past = walkAt('armour', wish, aside, 2);
      expect(past.events).toEqual([]);
      let alone = placePlayer(aside, 0.01, 1.5);
      for (const seen of past.seen) expect(seen).toEqual(alone = tick(level, alone, wish));
    }
  });

  it('steers nobody round it at a run, nor into it: until the touch they run just as they would without it', () => {
    for (const aside of [-0.25, -0.1, 0, 0.1, 0.25]) {
      let alone = placePlayer(aside, 0.01, 1.5);
      for (const seen of walkAt('armour', RUN, aside, 2).seen) {
        alone = tick(level, alone, RUN);
        if (Math.hypot(alone.x, alone.z) < FALLS.armour.radius + BODY_RADIUS) break;
        expect(seen).toEqual(alone);
      }
    }
  });
});

describe('a thing run into straight on', () => {
  it.each(KINDS)('throws the runner back, and %s goes over to the open side, out from behind them', (kind) => {
    const { seen, clatter } = walkAt(kind, RUN, 0, 1.6);
    const thrown = seen.findIndex(({ vz }) => vz > 0.3);
    expect(thrown).toBeGreaterThan(0);
    // Back from it, and for a moment no further.
    expect(seen[thrown + 4].z).toBeGreaterThan(seen[thrown].z);
    // Half a second's flinch, and then on.
    expect(Math.max(...seen.slice(thrown + 6, thrown + 28).map(({ vx, vz }) => Math.hypot(vx, vz)))).toBeLessThan(0.4);
    // To the right, where the camera behind the shoulder looks past them.
    expect(clatter.things[0].away[0]).toBeGreaterThan(0.5);
    expect(clatter.things[0].away[1]).toBeLessThan(-0.5);
  });

  it('lets the runner run again after it', () => {
    expect(walkAt('vase', RUN, 0, 2.6).seen.at(-1)!.vz).toBeLessThan(-1.6);
  });

  it('goes to the left if there is a wall on its right', () => {
    const walled = createMeshLevel([new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.BoxGeometry(0.2, 4, 20).translate(0.45, 2, 0)]);
    const clatter = createClatter([{ kind: 'vase', at: { x: 0, y: 0, z: 0 }, turn: 0 }], walled, 1);
    let player = placePlayer(0, 0.01, 1.5);
    for (let i = 0; i < 90; i++) player = clatter.settle(player, tick(walled, player, RUN));
    expect(clatter.things[0].isOver).toBe(true);
    expect(clatter.things[0].away[0]).toBeLessThan(-0.5);
  });
});

describe('what has fallen', () => {
  it.each(KINDS)('%s comes to lie on the floor, this side of the wall, and stays as it lies', (kind) => {
    const { clatter } = walkAt(kind, RUN, 0.1, 1.2, 8);
    const { pieces } = clatter.things[0];
    for (const { y, z, shape } of pieces) {
      expect(y, shape).toBeGreaterThan(-0.001);
      expect(y, shape).toBeLessThan(0.35);
      expect(z, shape).toBeGreaterThan(-3);
    }
    const lying = JSON.stringify(pieces);
    for (let i = 0; i < 120; i++) clatter.tick(TICK);
    expect(JSON.stringify(clatter.things[0].pieces)).toBe(lying);
    expect(clatter.heard()).toEqual([]);
  });

  it('has the helmet of a suit of armour as the last of it to be heard', () => {
    const landed = walkAt('armour', RUN, 0, 1.2, 8).events.filter(({ kind }) => kind === 'lands');
    expect(landed.length).toBeGreaterThan(7);
    expect(landed.at(-1)).toMatchObject({ shape: 'helmet' });
  });

  it('rolls on past whoever ran into it, and ahead: the helmet, some metres of it', () => {
    const { clatter } = walkAt('armour', RUN, 0, 1, 8);
    // The wall is 3 behind it.
    const helmet = clatter.things[0].pieces.find(({ shape }) => shape === 'helmet')!;
    expect(helmet.z).toBeLessThan(-1.2);
    expect(Math.abs(helmet.x)).toBeLessThan(1.2);
  });

  it('is in nobody’s way, and makes no more noise when walked through', () => {
    const { clatter, player } = walkAt('armour', RUN, 0, 1.2, 8);
    let back: Player = { ...player, x: 0, z: -1.5, yaw: Math.PI };
    for (let i = 0; i < 240; i++) {
      const next = tick(level, back, AHEAD);
      expect(clatter.settle(back, next)).toBe(next);
      back = next;
    }
    expect(back.z).toBeGreaterThan(0.5);
    expect(clatter.heard()).toEqual([]);
  });

  it('leaves the rest when some are cleared away, for good, and what has fallen lies', () => {
    const all = [0, 3, 6].map((x) => ({ kind: 'vase' as const, at: { x, y: 0, z: 0 }, turn: 0 }));
    const clatter = createClatter(all, level, 1);
    let player = placePlayer(0, 0.01, 1.5);
    for (let i = 0; i < 90; i++) player = clatter.settle(player, tick(level, player, RUN));
    clatter.clear(({ x }) => x < 4);
    expect(clatter.things.map(({ placed, isOver }) => [placed.at.x, isOver])).toEqual([[0, true], [6, false]]);
    clatter.reset();
    expect(clatter.things.map(({ placed }) => placed.at.x)).toEqual([6]);
  });

  it('stands again when the heist begins again', () => {
    const { clatter } = walkAt('vase', RUN, 0, 2);
    clatter.reset();
    expect(clatter.broken).toBe(0);
    expect(clatter.things[0]).toMatchObject({ isOver: false, lean: 0 });
  });
});

describe('what is told of them', () => {
  it('says at home who knocked over what', () => {
    expect(breakagesTold([])).toEqual(['Nobody knocked anything over.']);
    expect(breakagesTold([{ who: 'fox', kind: 'vase' }])).toEqual(['Old fox knocked over a vase.']);
    expect(breakagesTold([{ who: 'bat', kind: 'armour' }, { who: 'fox', kind: 'vase' }, { who: 'bat', kind: 'vase' }, { who: 'bat', kind: 'armour' }, { who: 'bat', kind: 'pans' }]))
      .toEqual(['Our bat knocked over two suits of armour, a vase and a stack of pans.', 'Old fox knocked over a vase.']);
  });

  it.each(KINDS)('is heard: a clink for a brush, and more, and louder, for the whole fall of %s', (kind) => {
    const heard = (walked: Walked) => walked.events.flatMap((event) => heardOf(event, kind));
    const [brushed, fallen] = [heard(walkAt(kind, AHEAD, (FALLS[kind].radius + BODY_RADIUS) * 0.8, 4, 6)), heard(walkAt(kind, RUN, 0, 1.2, 8))];
    expect(brushed).toHaveLength(1);
    expect(brushed[0].name).toBe(['vase', 'flowers', 'statue', 'beast'].includes(kind) ? 'vase chinks' : 'armour clinks');
    expect(fallen.length).toBeGreaterThan(3);
    // Never so many that they are one long noise, nor any louder than its sound is.
    expect(fallen.length).toBeLessThan(40);
    for (const { loud } of fallen) expect(loud).toBeLessThanOrEqual(1);
  });
});
