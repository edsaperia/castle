// The crown on its hook in Foxhall's vault (#407): the wall, table and floor that its castle keeps for it, and the steady
// paw played there.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor, type OpenCastle } from '../src/castle/createCastle';
import { hungPrize } from '../src/castle/crown';
import { CROWN_UP, crownHookIn, crownPlace } from '../src/castle/crownHook';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { withShutWays, type ShutWay } from '../src/castle/shutWays';
import { openStrongroom, type Strongroom } from '../src/castle/strongroom';
import { settle } from '../src/castle/wish';
import type { FloorPlan } from '../src/floorplan/floorPlan';
import { shotOfHung } from '../src/heist/scenes/lootShots';
import { createMaterialLibrary } from '../src/materials/library';
import { asksForCrown } from '../src/minigames/names';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { CROWN_LINGERS, OUT, STIRS } from '../src/minigames/paw/measures';
import { paw } from '../src/minigames/paw/onPage';
import { canLeave, crownTable, feetAt, placeAt, type Table } from '../src/minigames/paw/place';
import { startPaw } from '../src/minigames/paw/paw';
import { CROWN_TASK, saysNow, TASK } from '../src/minigames/paw/words';
import { fits } from '../src/play/body';
import type { Level } from '../src/player/level';
import { metres } from '../src/scale';
import { paws, TICK } from './helpers/paws';
import { standOn } from './helpers/pagePlan';

const planOf = (id: string, seed: number): FloorPlan => planFor(settle(castleNamed(id)!.recipe, seed), seed, true).plan;

// 7's was a sunken room, with a ledge along its walls. 16's is the smallest: it ends where Fox would stand.
describe.each([3, 7, 16])('the vault of Foxhall %i', (seed) => {
  let [plan, dressed, level, strong] = [] as unknown as [FloorPlan, DressedCastle, Level, Strongroom];
  let table: Table;
  const shut = new Set<ShutWay>();
  beforeAll(() => { plan = planOf('foxhall', seed); }, 60_000);
  beforeAll(() => { dressed = dressCastle(plan); }, 60_000);
  beforeAll(() => {
    strong = openStrongroom({ dressed }, shut)!;
    level = withShutWays(standOn(dressed).level, shut);
    table = crownTable(dressed.storeys, level, 3, seed)!;
  }, 60_000);

  it('has a wall for a table, a sleeper and his hook, with the floor before it clear', () => {
    expect(table).toMatchObject({ room: plan.strongroom!.room, takes: 'crown' });
    // Behind his chair, where the paw and the picture are, and Fox.
    expect(dressed.sleepers.asleep).toMatchObject([{ room: table.room, how: 'seated', isGuest: true }]);
    for (const far of [1.65, 2]) for (const side of [-0.45, 0, 0.45]) {
      const { x, y, z } = placeAt(table, metres(far), metres(side));
      expect(level.surfaceBelow(x, z, y + metres(0.3), y - metres(0.3))).toBeCloseTo(y, 1);
      expect(level.nearest(x, z, y + metres(0.08), y + metres(1.9), metres(0.3)), `${far} ${side}`).toBeUndefined();
    }
    const [eye, wall] = [placeAt(table, OUT.camera, 0, metres(1)), placeAt(table, 0, 0, metres(1))];
    expect(level.cast!(eye.x, eye.y, eye.z, (wall.x - eye.x) / OUT.camera, 0, (wall.z - eye.z) / OUT.camera, OUT.camera + 1)?.distance).toBeCloseTo(OUT.camera, 1);
  });

  it('has the crown recorded where it is drawn, in its own hook’s first dip', () => {
    const hook = crownHookIn(dressed.storeys)!;
    const prize = hungPrize(createMaterialLibrary(seed), hook, seed).getObjectByName('Great prize')!;
    prize.updateWorldMatrix(true, true);
    const drawn = new THREE.Box3().setFromObject(prize.children[1]).getCenter(new THREE.Vector3());
    const [x, y] = crownPlace(hook, seed);
    expect(Math.hypot(drawn.x - x, drawn.z + y)).toBeLessThan(metres(0.02));
  });

  it('has a last shot in the film, of the crown in the middle with him behind it', () => {
    const hook = crownHookIn(dressed.storeys)!;
    const [x, y] = crownPlace(hook, seed);
    const at = { x, y: hook.base + CROWN_UP, z: -y };
    const sleeper = dressed.sleepers.asleep[0];
    const shot = shotOfHung(level, { at }, Math.atan2(-hook.out[0], hook.out[1]))!;
    for (const share of [0, 0.5, 1]) {
      const eye = shot(share);
      const camera = new THREE.PerspectiveCamera(60, 844 / 390);
      camera.rotation.order = 'YXZ';
      camera.position.set(eye.x, eye.y, eye.z);
      camera.rotation.set(eye.pitch, eye.yaw, 0);
      camera.updateMatrixWorld();
      const on = ({ x, y, z }: { x: number; y: number; z: number }) => new THREE.Vector3(x, y, z).project(camera);
      expect(Math.abs(on(at).x), `${share}`).toBeLessThan(0.02);
      const him = on({ x: sleeper.at[0], y: hook.base + metres(0.9), z: -sleeper.at[1] });
      expect(Math.abs(him.x), `${share}`).toBeLessThan(0.5);
      expect(him.z, `${share}`).toBeGreaterThan(on(at).z);
    }
  });

  it('has Fox play for the crown there, with the great door open behind, and lets Fox out after', () => {
    const feet = feetAt(table, level);
    expect(fits(level, feet)).toBe(true);
    expect(canLeave(dressed.storeys, level, table.room, feet)).toBe(false);
    const game = paw.begin({ dressed, level, strongroom: strong } as unknown as OpenCastle, 3, seed)!;
    expect(game.says.task).toBe(CROWN_TASK);
    expect(strong.share).toBe(1);
    expect(game.ends).toMatchObject(feet);
    expect(canLeave(dressed.storeys, level, table.room, feet)).toBe(true);
    // In any other room it is the keys, as everywhere.
    const other = paw.begin({ dressed, level, strongroom: strong } as unknown as OpenCastle, 1, seed, plan.strongroom!.before);
    expect(other?.says.task ?? TASK).toBe(TASK);
  });
});

it('has him stir as the crown comes off, off the clock, and never wake', () => {
  const who = paws('practised', 1);
  const run = startPaw(3, 5, CROWN_LINGERS);
  while (!run.isFree) run.tick(TICK, who(run));
  const { took } = run;
  expect(saysNow(run, 'crown')).toMatch(/^He stirs/);
  for (let t = 0; t < STIRS + 0.1; t += TICK) run.tick(TICK, NOTHING_ASKED);
  expect([saysNow(run, 'crown'), run.result]).toEqual(['The crown.', undefined]);
  for (let t = 0; t < CROWN_LINGERS - STIRS; t += TICK) run.tick(TICK, NOTHING_ASKED);
  expect(run.result).toBeDefined();
  expect(run.took).toBe(took);
});

it('is in no castle whose vault is not the family’s', () => {
  const { storeys } = dressCastle(planOf('owlscar', 2));
  expect(storeys.plan.strongroom).toBeDefined();
  expect(crownHookIn(storeys)).toBeUndefined();
}, 60_000);

it('is asked for by the steady paw in such a castle', () => {
  const { recipe } = castleNamed('foxhall')!;
  expect(asksForCrown('?castle=foxhall&minigame=paw', recipe)).toBe(true);
  expect(asksForCrown('?castle=foxhall&minigame=bank', recipe)).toBe(false);
  expect(asksForCrown('?castle=owlscar&minigame=paw', castleNamed('owlscar')!.recipe)).toBe(false);
});
