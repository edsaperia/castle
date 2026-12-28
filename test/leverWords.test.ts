// What Fox says of a lever that is none of the scene's (#518), to whoever stops before it. Plain data.
import { describe, expect, it } from 'vitest';
import { WINCH } from '../src/castle/drawnBridges';
import type { Machine, Part } from '../src/machines/machine';
import { createLeverLooks, everyLeverLine, leverBefore, leverSays, LEVER_SAYS, STANDS } from '../src/heist/leverWords';
import type { Plan } from '../src/heist/plan';

const lever = (id: string, x: number, z: number) => ({ id, kind: 'lever', at: { x, y: 2.5, z } }) as unknown as Part;
const bridge = { name: 'high bridge 1', parts: [{ id: WINCH, kind: 'drum', at: { x: 0, y: 2, z: 0 } }, lever('near lever', 0, 0), lever('far lever', 10, 0)] } as unknown as Machine;
const spit = { name: 'spit', parts: [lever('damper', 20, 0)] } as unknown as Machine;
const castle = { machines: [spit, bridge], floorLevers: [lever('floor lever hall', 0, 20)] };
/** Before the near one, looking along -z at it, on its floor. */
const stands = { x: 0, y: 2, z: 0.5, yaw: 0, vx: 0, vz: 0 };

describe('a lever that they stop before', () => {
  it('is the bridge’s or the trap floor’s that is near, on their floor and looked at, and not one that a scene has', () => {
    expect(leverBefore(castle, stands)?.lever.id).toBe('near lever');
    expect(leverBefore(castle, { ...stands, z: 20.5 })?.lever.id).toBe('floor lever hall');
    for (const no of [{ yaw: Math.PI }, { z: 1 }, { y: 0 }, { y: 4 }, { vx: 0.5 }, { x: 20 }]) expect(leverBefore(castle, { ...stands, ...no }), JSON.stringify(no)).toBeUndefined();
  });

  it('is told of once for each stop, and not to one who goes by', () => {
    const [looks, at] = [createLeverLooks(), leverBefore(castle, stands)];
    const told = (before: typeof at, seconds: number) => Array.from({ length: Math.round(seconds / 0.1) }, () => looks.look(before, 0.1)).filter(Boolean).length;
    expect([told(at, STANDS.for - 0.2), told(undefined, 0.1), told(at, STANDS.for - 0.2)]).toEqual([0, 0, 0]);
    expect(told(at, 10)).toBe(1);
    expect([told(undefined, 0.1), told(at, 10)]).toEqual([0, 1]);
  });

  it('is the household’s, but for the one across the gap that is to be thrown once the rope is crossed', () => {
    const plan = { rope: { bridge: 'high bridge 1', lever: 'far lever', by: 1, for: 3 } } as unknown as Plan;
    const says = (beat: number, id: string, name = 'high bridge 1', own = plan) => leverSays(own, beat, { lever: { id }, machine: { name } });
    expect([says(0, 'far lever'), says(3, 'far lever')]).toEqual([LEVER_SAYS.ours, LEVER_SAYS.ours]);
    expect([says(4, 'far lever'), says(0, 'near lever'), says(0, 'far lever', 'high bridge 2'), says(0, 'far lever', 'high bridge 1', {} as Plan)]).toEqual(Array(4).fill(LEVER_SAYS.bridge));
    expect(leverSays(plan, 0, { lever: { id: 'floor lever hall' } })).toBe(LEVER_SAYS.floor);
    for (const line of everyLeverLine()) expect(line).not.toMatch(/\b(Mouse|Bat|Dog|Fox|you|your)\b/);
  });
});
