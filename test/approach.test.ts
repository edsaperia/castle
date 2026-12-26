import { beforeAll, describe, expect, it } from 'vitest';
import { carryOn, flights, grade, layApproach, LONGEST_ROAD, onRoad, type Lie } from '../src/castle/approach';
import { DEMO_RECIPE, firstPlan } from '../src/castle/createCastle';
import { entrancesOf, inFrame, outOfFrame } from '../src/castle/entrances';
import type { FloorPlan } from '../src/floorplan/floorPlan';

let plans: Record<'gatehouse' | 'moat' | 'barbican' | 'porch' | 'plain', FloorPlan>;
beforeAll(() => {
  const own = firstPlan({ ...DEMO_RECIPE, entrance: 'plain' }, 1);
  const as = (entrance: keyof typeof plans) => ({ ...own, recipe: { ...own.recipe, entrance } });
  plans = { gatehouse: as('gatehouse'), moat: as('moat'), barbican: as('barbican'), porch: as('porch'), plain: own };
});
/** Land by its height for each place in the gate's frame. */
const land = (plan: FloorPlan, height: (u: number, v: number) => number, isWet: (u: number, v: number) => boolean = () => false): Lie => {
  const [entrance] = entrancesOf(plan);
  return { heightAt: (x, y) => height(...inFrame(entrance, x, y) as [number, number]), isWet: (x, y) => isWet(...inFrame(entrance, x, y) as [number, number]) };
};
const lineOf = (plan: FloorPlan, lie: Lie) => layApproach(plan, lie)!.path.map(({ at: [x, y], height }) => { const [u, v] = inFrame(entrancesOf(plan)[0], x, y); return { u, v, height }; });

describe('how a road climbs', () => {
  it('is level on level land, and goes no faster than a step of 0.165 for each tread', () => {
    expect(grade([0, 0, 0, 0, 0, 0], 0)).toEqual([0, 0, 0, 0, 0, 0]);
    // A cliff of 5: it can only go down 0.165 each time, after two level treads.
    const down = grade(Array.from({ length: 12 }, (_, i) => (i < 2 ? 0 : -5)), 0);
    expect(down.slice(0, 3)).toEqual([0, 0, 0]);
    down.slice(3).forEach((height, i) => expect(height).toBeCloseTo(-0.165 * (i + 1), 9));
  });

  it('has steps where it is steeper than 1 in 5, in flights of three or more', () => {
    // Falls of 0.05 a tread are a slope; of 0.15, steps.
    const heights = (falls: readonly number[]) => falls.reduce<number[]>((all, fall) => [...all, all.at(-1)! - fall], [0]);
    expect(flights(heights([0.05, 0.05, 0.05]))).toEqual([false, false, false]);
    expect(flights(heights([0.05, 0.15, 0.15, 0.15, 0.05]))).toEqual([false, true, true, true, false]);
    // One steep piece alone is let be, and a level tread within a flight is a step like the rest.
    expect(flights(heights([0.05, 0.05, 0.05, 0.15, 0.05, 0.05, 0.05]))).toEqual(Array(7).fill(false));
    expect(flights(heights([0.15, 0.15, 0.02, 0.15, 0.15]))).toEqual(Array(5).fill(true));
  });
});

describe('the approach', () => {
  it('is there before every kind of entrance but a plain gate', () => {
    const flat = (plan: FloorPlan) => layApproach(plan, land(plan, () => 0));
    expect(flat(plans.plain)).toBeNull();
    for (const kind of ['gatehouse', 'moat', 'barbican', 'porch'] as const) expect(flat(plans[kind])).not.toBeNull();
  });

  it('comes to the gate at an angle on open land: its foot is well to one side', () => {
    for (const kind of ['gatehouse', 'moat', 'porch'] as const) {
      const path = lineOf(plans[kind], land(plans[kind], () => (kind === 'porch' ? -1.6 : 0)));
      const [first, foot] = [path[0], path.at(-1)!];
      // It leaves the gate straight, and goes 15 on, at more than 40 degrees to the side.
      expect(first.u).toBeCloseTo(0, 6);
      expect(Math.hypot(foot.u - first.u, foot.v - first.v)).toBeGreaterThan(14);
      expect(Math.abs(foot.u - first.u) / (foot.v - first.v)).toBeGreaterThan(0.8);
      expect(path.every(({ height }) => Math.abs(height - first.height) < 1e-9)).toBe(true);
    }
  });

  it('leaves a barbican by the gate in its side, and goes round its corner tower', () => {
    const plan = plans.barbican;
    const { barbican } = entrancesOf(plan)[0];
    const { side, halfWidth, to, turrets, gateOut } = barbican!;
    const path = lineOf(plan, land(plan, () => 0));
    expect(path[0].v).toBeCloseTo(gateOut, 6);
    expect(path[0].u * side).toBeGreaterThan(halfWidth);
    for (const { u, v } of path) expect(Math.hypot(u - side * halfWidth, v - to)).toBeGreaterThan(turrets.foot + 1.2);
    expect(path.at(-1)!.v).toBeGreaterThan(to + 5);
  });

  it('keeps to a narrow ridge, as on a crag: it bends less rather than go over the edge', () => {
    // A ridge 9 either way with a fall of 1 in 3 along it, and cliffs beside it.
    const plan = plans.gatehouse;
    const ridge = (u: number, v: number) => -Math.max(0, v - 14) * 0.33 - (Math.abs(u) > 9 ? (Math.abs(u) - 9) * 3 : 0);
    const path = lineOf(plan, land(plan, ridge));
    for (const { u, height, v } of path) {
      expect(Math.abs(u)).toBeLessThan(9.5);
      expect(Math.abs(height - ridge(u, v))).toBeLessThan(0.8);
    }
    const { isStep, path: whole } = layApproach(plan, land(plan, ridge))!;
    expect(isStep.filter(Boolean).length).toBeGreaterThanOrEqual(3);
    // The player can take a step of 0.2.
    whole.slice(1).forEach(({ height }, i) => expect(Math.abs(height - whole[i].height)).toBeLessThan(0.166));
  });

  it('keeps out of water', () => {
    // A lake to the right of the gate, from 5 to the side.
    const plan = plans.moat;
    const path = lineOf(plan, land(plan, () => 0, (u, v) => u > 5 && v > 10));
    expect(path.some(({ u, v }) => u > 5 && v > 10)).toBe(false);
    expect(path.at(-1)!.u).toBeLessThan(-8);
  });

  it('knows how near a place is to it, and its height there', () => {
    const road = { halfWidth: 1, posts: 1, start: 1, isStep: [false], path: [{ at: [0, 0] as const, height: 0 }, { at: [4, 0] as const, height: -2 }] };
    expect(onRoad(road, 1, 3)).toEqual({ away: 3, height: -0.5, along: 0.25 });
    expect(onRoad(road, 7, 4)).toEqual({ away: 5, height: -2, along: 1 });
  });
});

describe('the road beyond its first bend', () => {
  /** Trees 2 apart over a square of land from `from` to `to` in the gate's frame. */
  const woods = (plan: FloorPlan, [u0, v0]: readonly [number, number], [u1, v1]: readonly [number, number]) => {
    const all: (readonly [number, number])[] = [];
    for (let u = u0; u <= u1; u += 2) for (let v = v0; v <= v1; v += 2) all.push(outOfFrame(entrancesOf(plan)[0], u, v) as [number, number]);
    return all;
  };
  const whole = (height: (u: number, v: number) => number, wet: (u: number, v: number) => boolean, wood: readonly [readonly [number, number], readonly [number, number]]) => {
    const plan = plans.moat;
    const lie = land(plan, height, wet);
    const [entrance] = entrancesOf(plan);
    // The castle itself is behind the gate.
    const road = carryOn(layApproach(plan, lie)!, { ...lie, isOpen: (x, y) => inFrame(entrance, x, y)[1] > 11, trees: woods(plan, ...wood) });
    return { road, line: road.path.map(({ at: [x, y] }) => inFrame(entrance, x, y)) };
  };

  it('goes on into the wood, no further than it must, and the player starts among the trees', () => {
    const { road, line } = whole(() => 0, () => false, [[-60, 36], [60, 90]]);
    const [, out] = line[road.start];
    expect(out).toBeGreaterThan(34);
    expect(out).toBeLessThan(44);
    expect(line.at(-1)![1]).toBeGreaterThan(out);
    expect(road.path.length * 0.45).toBeLessThan(LONGEST_ROAD + 1);
  });

  it('has its places one tread apart, and never turns sharply', () => {
    const { line } = whole((u, v) => Math.sin(u / 9) * 2 + Math.cos(v / 11) * 2, () => false, [[-60, 40], [60, 90]]);
    line.slice(1).forEach(([u, v], i) => expect(Math.hypot(u - line[i][0], v - line[i][1])).toBeLessThan(0.51));
    line.slice(2).forEach(([u, v], i) => {
      const [[a, b], [c, d]] = [line[i], line[i + 1]];
      const turn = Math.atan2(v - d, u - c) - Math.atan2(d - b, c - a);
      // 20 degrees in 0.9 m.
      expect(Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))), `place ${i}`).toBeLessThan(0.35);
    });
  });

  it('goes round a lake and round a hill rather than through them', () => {
    const isLake = (u: number, v: number) => Math.abs(u) < 30 && v > 30 && v < 34 && !(u > 8 && u < 14);
    const { line } = whole(() => 0, isLake, [[-60, 38], [60, 90]]);
    expect(line.some(([u, v]) => isLake(u, v))).toBe(false);
    expect(line.at(-1)![1]).toBeGreaterThan(35);
    const hill = (u: number, v: number) => 9 * Math.exp(-(((u + 12) / 6) ** 2) - ((v - 32) / 5) ** 2);
    const { road } = whole(hill, () => false, [[-60, 42], [60, 90]]);
    expect(Math.max(...road.path.map(({ height }) => height))).toBeLessThan(4);
  });

  it('goes as far as it may where there is no wood', () => {
    const { road } = whole(() => 0, () => false, [[-90, 200], [-88, 202]]);
    expect(road.path.length * 0.45).toBeGreaterThan(40);
  });
});
