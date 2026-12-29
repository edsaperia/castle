// Somebody comes to look at what fell (src/minigames/wheel/visit.ts): keep still till he has gone.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { castleSolids } from '../src/castle/createCastle';
import { type DressedCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { byTheScarf, ledOff } from '../src/minigames/evade/caught';
import { wayToLook } from '../src/minigames/wheel/comesBy';
import { wheelIn } from '../src/minigames/wheel/onPage';
import { startVisit, type Visit } from '../src/minigames/wheel/visit';
import { startWheelWalk } from '../src/minigames/wheel/wheel';
import { byWheel } from '../src/machines/wheels';
import type { Player } from '../src/player/movement';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';
import { dressedInHooks } from './helpers/castleInHooks';

const at = (x: number, z: number) => ({ x, y: 0, z });
const her = { ...at(3, 0), yaw: 0, pitch: 0, vx: 0, vz: 0, vy: 0, standing: true } as Player;
const visitOf = (caught = byTheScarf): Visit => startVisit({ way: [at(0, 6), at(0, 2), at(1.5, 0)], bridge: at(3, -6), wheel: her }, caught);
const pass = (visit: Visit, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) visit.tick(1 / 60); };
/** Till he is at something else, and how long that took. */
const till = (visit: Visit, phase: Visit['phase']) => { let t = 0; for (; visit.phase !== phase && t < 60; t += 1 / 60) visit.tick(1 / 60); expect(visit.phase).toBe(phase); return t; };

describe('whoever comes to look at the wheel', () => {
  it('comes, looks and goes, where nothing stirs', () => {
    const visit = visitOf();
    const phases: string[] = [];
    for (let t = 0; t < 60; t += 1 / 60) { if (phases.at(-1) !== visit.phase) phases.push(visit.phase); visit.tick(1 / 60); }
    expect(phases).toEqual(['comes', 'looks', 'goes', 'gone']);
    expect(visit.heard).toBe(0);
  });
  it('looks for longer at the first creak, and has her at the second', () => {
    const quiet = visitOf();
    till(quiet, 'looks');
    const short = till(quiet, 'goes');
    const visit = visitOf();
    till(visit, 'looks');
    pass(visit, 1);
    visit.creaks(her);
    expect(visit.phase).toBe('looks');
    expect(till(visit, 'goes') + 1).toBeGreaterThan(short);
    visit.creaks(her);
    expect(visit.phase).toBe('has her');
  });
  it('turns to the wheel at a creak, and not before', () => {
    const visit = visitOf();
    pass(visit, 1);
    const before = visit.body.yaw;
    visit.creaks(her);
    const { x, z, yaw } = visit.body;
    expect(yaw).not.toBeCloseTo(before);
    expect(yaw).toBeCloseTo(Math.atan2(x - her.x, z - her.z));
  });
});

/** The gate's machine, as far as she needs it: a bridge that comes down as the wheel goes round. */
function works() {
  let [moved, missing] = [0, true];
  const run = { machine: { parts: [{ id: 'bridge', kind: 'works', ends: true }] }, movedOf: () => moved, faultOf: () => (missing ? 'missing' : undefined), mend: () => { missing = false; }, fail: () => { missing = true; }, pace: 1 };
  return { run: run as unknown as Parameters<typeof startWheelWalk>[0], turn: (seconds: number) => { if (!missing) moved = Math.min(1, moved + seconds * 0.09 * run.pace); } };
}
/** Held all the way down it runs away with her; then `asks` says what she does. */
function crash(caught = byTheScarf, asks: (still: number) => boolean = () => false, isVisited = true) {
  const { run, turn } = works();
  const walk = startWheelWalk(run, 'wheel', 1, () => (isVisited ? visitOf(caught) : undefined), () => her);
  let still = 0;
  for (let t = 0; t < 120 && !walk.result; t += 1 / 60) {
    if (walk.phase === 'keeps still') still += 1 / 60;
    walk.tick(1 / 60, { right: 0, up: 0, press: false, isHeld: walk.phase === 'keeps still' ? asks(still) : true });
    turn(1 / 60);
  }
  return walk;
}

describe('a crash at the great wheel', () => {
  it('costs her the time he takes, where she keeps still, with the button held down all the while from before too', () => {
    const [kept, alone] = [crash(), crash(byTheScarf, () => false, false)];
    expect([kept.landed, kept.visit!.heard, kept.result!.isTaken]).toEqual(['with a bang', 0, undefined]);
    expect(kept.seconds).toBeGreaterThan(alone.seconds + 3);
    expect(crash(byTheScarf, () => true).visit!.heard).toBe(0);
  });
  it('has her caught at the second creak: led off where somebody can come for her, and else held up and let go', () => {
    const twice = (still: number) => (still > 1 && still < 1.2) || (still > 2 && still < 2.2);
    expect(crash(ledOff, twice).result!.isTaken).toBe(true);
    const held = crash(byTheScarf, twice);
    expect(held.result!.isTaken).toBeUndefined();
    expect(held.result!.lost).toBeGreaterThan(0);
  });
});

describe.each([1, 5, 9])('in Houndsmoor %i', (seed) => {
  let [dressed, level] = [] as unknown as [DressedCastle, Level];
  dressedInHooks(settle(castleNamed('houndsmoor')!.recipe, seed), seed, true, (own) => { dressed = own; });
  beforeAll(() => { level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]); }, 60_000);
  it('he has a way in to the wheel, on the hall’s floor', () => {
    const laid = wheelIn(dressed)!;
    const wheel = dressed.machines.flatMap(({ parts }) => parts).find(({ id }) => id === laid.wheel)!;
    const { by } = byWheel(wheel as Parameters<typeof byWheel>[0]);
    const way = wayToLook(dressed.storeys, level, laid.room, [by(-1.9, 1.5), by(-2.2, 0.6), by(-0.9, 1.98), by(-1.9, -1.5)]);
    expect(way).toBeDefined();
    for (const { x, y, z } of way!) expect(Math.abs((level.surfaceBelow(x, z, y + 0.3, y - 0.3) ?? Infinity) - y)).toBeLessThan(0.1);
  });
});
