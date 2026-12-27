import { describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { planFor } from '../src/castle/createCastle';
import { dressCastle } from '../src/castle/dressCastle';
import { entrancesOf, inFrame } from '../src/castle/entrances';
import { wheelSpotOf } from '../src/castle/machines/wheelPlace';
import { settle } from '../src/castle/wish';
import { machineRefusals } from '../src/machines/machine';
import { startMachine } from '../src/machines/run';
import { TREADWHEEL, TREADWHEEL_HIGH } from '../src/props/treadwheel';
import { metres } from '../src/scale';

const houndsmoor = castleNamed('houndsmoor')!.recipe;
const dressed = (seed: number) => dressCastle(planFor(settle({ ...houndsmoor, entrance: 'moat', machine: 'treadwheel' }, seed), seed, true).plan);

describe('the treadwheel in the gate hall', () => {
  it.each([3, 5, 9])('stands clear in castle %i, with nothing on it or hanging in its chains', (seed) => {
    const castle = dressed(seed);
    const [machine] = castle.machines;
    expect(machineRefusals(machine)).toEqual([]);
    const spot = wheelSpotOf(castle.storeys)!;
    const wheel = machine.parts.find(({ kind }) => kind === 'treadwheel')!;
    expect(wheel.at.y).toBeCloseTo((spot.floor - 1) * 2 + TREADWHEEL_HIGH);
    // No banner in its cell or before it, up to the wall over the gate.
    const entrance = entrancesOf(castle.storeys.plan)[0];
    for (const { room, at: [x, y] } of castle.cloths.hung) {
      if (room !== spot.room) continue;
      const [along, out] = inFrame(entrance, x, y);
      expect(along * spot.side > -0.3 && along * spot.side < 2 && out > spot.out - 0.3 && out < -0.5, `banner at ${along}, ${out}`).toBe(false);
    }
    // The chain is over everybody's heads wherever they walk by the wall, 2.4 m and more.
    const pulley = machine.parts.find(({ id }) => id === 'high pulley')!;
    const share = 0.5;
    expect(pulley.to!.y + (pulley.at.y - pulley.to!.y) * share).toBeGreaterThan(metres(2.4));
  });

  it('winds the bridge down and the portcullis up, one after another, once the wheel goes', () => {
    const run = startMachine(dressed(3).machines[0]);
    run.fail('wheel', 'jammed');
    for (let t = 0; t < 5; t += 0.05) run.tick(0.05);
    expect(run.stateOf('drum')).toBe('still');
    run.mend('wheel');
    const began = run.happenings.length;
    for (let t = 0; t < 5; t += 0.05) run.tick(0.05);
    expect(run.happenings.slice(began).filter(({ kind }) => kind === 'goes').map(({ part }) => part).slice(0, 3)).toEqual(['wheel', 'drum', 'high pulley']);
    expect(run.stateOf('drawbridge')).toBe('going');
  });

  it('is in none that does not ask for it', () => {
    expect(dressCastle(planFor(settle(houndsmoor, 3), 3, true).plan).machines).toEqual([]);
  });

  it('has room over the head of whoever walks in it', () => {
    expect(TREADWHEEL.floor * 2).toBeGreaterThan(2.4);
  });
});
