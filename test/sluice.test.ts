// Dog stops the mill (docs/minigames/sluice.md): where in a castle, how it goes, and what it leaves.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { CASTLES } from '../src/campaign/castles';
import { castleSolids, planFor, type OpenCastle } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { piecesOf, withPieces } from '../src/castle/pieceLevel';
import { settle } from '../src/castle/wish';
import { setMachinesInPlay } from '../src/machines/live';
import { startMachine, type MachineRun } from '../src/machines/run';
import { goesBehindWater } from '../src/heist/behindWater';
import { sluice as heistSluice } from '../src/heist/games/sluice';
import type { Beat, Plan } from '../src/heist/plan';
import { toldOf } from './helpers/told';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { sluice } from '../src/minigames/sluice/onPage';
import { findSluicePlace, HAULS, type SluicePlace } from '../src/minigames/sluice/place';
import { inFrom } from '../src/minigames/doorway';
import { sightFrom } from '../src/minigames/tug/place';
import type { TugRun } from '../src/minigames/tug/tug';
import { createMeshLevel } from '../src/player/meshLevel';
import type { Level } from '../src/player/level';
import { metres } from '../src/scale';

const bearbridge = CASTLES.find(({ id }) => id === 'bearbridge')!.recipe;

describe.each([5, 6, 7, 9, 10, 11, 14, 16])('the sluice of Bearbridge, seed %i', (seed) => {
  let plan: ReturnType<typeof planFor>['plan'];
  let [dressed, level] = [] as unknown as [DressedCastle, Level];
  let place: SluicePlace | undefined;
  let run: MachineRun;
  beforeAll(() => { plan = planFor(settle(bearbridge, seed), seed, true).plan; });
  beforeAll(() => { dressed = dressCastle(plan); });
  beforeAll(() => { level = withPieces(createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]), piecesOf(dressed)); });
  beforeAll(() => {
    const search = findSluicePlace({ dressed, level });
    let step = search.next();
    while (!step.done) step = search.next();
    place = step.value;
    run = startMachine(dressed.machines[0]);
    setMachinesInPlay(dressed, [run]);
  });

  it('has floor for her at the hand wheel, and all of it in sight, and the stones after', () => {
    expect(place).toBeDefined();
    const { camera, after, wheel, at } = place!;
    const isInSight = sightFrom(level, camera);
    for (const by of [-1, 0, 1]) {
      const { x, y, z } = inFrom(place!, HAULS.from + by * HAULS.shifts);
      expect(level.nearest(x, z, y + metres(0.1), y + metres(0.8), metres(0.25)), `${by}`).toBeUndefined();
      expect(isInSight({ x, y: y + metres(0.75), z }), `${by}`).toBe(true);
    }
    expect(isInSight({ ...at, y: wheel.y + metres(0.7) })).toBe(true);
    expect(after).toBeDefined();
  });

  it('is asked of Dog only in a heist that goes to the vault behind its water, and then says so', () => {
    const { mill, vault } = { mill: run.machine.parts.find(({ id }) => id === 'hand wheel')!.room!, vault: plan.strongroom?.room };
    const beatIn = (room: string) => ({ who: 'dachshund', where: { room, floor: 1 }, item: { kind: 'Silver trout' } }) as unknown as Beat;
    const placed = (beats: Beat[]) => { const search = heistSluice.place({ dressed, level }, { room: mill, round: 1, seed: 5, beat: beats[0], beats }); let step = search.next(); while (!step.done) step = search.next(); return step.value; };
    expect(placed([beatIn(mill)])).toBeUndefined();
    expect(goesBehindWater([beatIn(mill)], plan)).toBe(false);
    if (vault === undefined) return;
    const { laid } = placed([beatIn(mill), beatIn(vault)])!;
    const playing = sluice.beginLaid!({ dressed, level } as OpenCastle, laid)!;
    expect(playing.says.task).toMatch(/^The river stands before the vault\./);
    const beat = { ...beatIn(mill), game: { name: 'sluice', laid } } as unknown as Beat;
    expect(toldOf({ seed: 1, beats: [beat, beat] } as unknown as Plan, 1).words).toMatch(/ She stops the mill, and the river runs off from before the vault\. /);
    playing.dispose?.();
  });

  it('shows how far the sluice has come, with its words clear of the red spots, and by itself promises nothing', () => {
    const playing = sluice.begin({ dressed, level } as OpenCastle, 1, 5)!;
    expect(playing).toMatchObject({ saysLow: true, meter: 0.5, meterName: 'Sluice' });
    expect(playing.says.task).toBe('Haul the sluice off its catch.');
    playing.dispose?.();
  });

  it('is stopped by one who holds as the river pulls and heaves as it rests, and leaves it so', () => {
    const playing = sluice.begin({ dressed, level } as OpenCastle, 1, 5)!;
    const tug = (playing as unknown as { run: TugRun }).run;
    let isHeld = false;
    for (let t = 0; t < 90 && !playing.result; t += 1 / 60) {
      isHeld = tug.phase === 'heaves all' ? tug.through < 0.2 : tug.phase !== 'rests' || !(isHeld && tug.charge > 0.8);
      if (tug.flungAt === undefined) expect(run.stateOf('sluice')).toBe('going');
      playing.tick(1 / 60, { ...NOTHING_ASKED, isHeld });
      run.tick(1 / 60);
    }
    expect(playing.result?.grade).toBe('well');
    expect(playing.leaves?.fact).toBe('mill stopped');
    expect(run.movedOf('sluice')).toBe(0);
    expect(run.speedOf('millstones')).toBe(0);
    // Played again, it goes again.
    sluice.begin({ dressed, level } as OpenCastle, 1, 5);
    run.tick(8);
    expect(run.speedOf('millstones')).toBe(1);
  });
});

it('is nowhere in a castle with no mill', () => {
  expect(findSluicePlace({ dressed: { machines: [] }, level: {} as Level }).next()).toEqual({ done: true, value: undefined });
});
