// The marks that rain leaves on the castle's outside walls, under its windows' sills and the ledges along their tops, as
// plain shapes a hair before the stone (docs/WEATHERING.md). They only darken what is behind them.
import type { Point } from '../grid/grid';
import { HALF_WALL } from './measures';
import { MeshMaker, type Place } from './meshData';
import type { OuterWall } from './outerWalls';
import type { PartMaker } from './wallPlants';

/** So far before the wall's face. */
const PROUD = 0.006;
/** The ledge along the top of a wall is this deep, and a sill's moulding this. */
const LEDGE = 0.16;
const SILL = 0.06;
/** Those near each other are drawn together, in squares of this size. */
const PATCH = 14;

/** Under each stretch of ledge of about this length there is one, where the seed says so. */
const EVERY = 0.42;
const SHARE = 0.62;

export function streakWalls(walls: ReadonlyMap<string, OuterWall>, chance: (name: string) => number, into: PartMaker): void {
  const makers = new Map<string, { maker: MeshMaker; out: Point }>();
  for (const wall of walls.values()) {
    const key = `${Math.floor(wall.from[0] / PATCH + 0.5)},${Math.floor(wall.from[1] / PATCH + 0.5)}`;
    if (!makers.has(key)) makers.set(key, { maker: new MeshMaker(), out: wall.out });
    const { maker } = makers.get(key)!;
    const roll = (what: string) => chance(`streak ${what} ${wall.floor} ${wall.cell} ${wall.side}`);
    /** One from under something down to where it has dried, or to a hole in the wall. */
    const streak = (along: number, wide: number, top: number, long: number, name: string) => {
      const [from, to] = [along - wide / 2, along + wide / 2];
      if (from < 0.03 || to > wall.length - 0.03) return;
      const blocked = Math.max(wall.low, ...wall.holes.filter((hole) => hole.from < to && hole.to > from && hole.low < top).map((hole) => hole.high));
      const foot = Math.max(top - long, blocked);
      if (top - foot < 0.18) return;
      const at = (l: number, z: number): Place => [wall.from[0] + wall.along[0] * l + wall.out[0] * (HALF_WALL + PROUD), wall.from[1] + wall.along[1] * l + wall.out[1] * (HALF_WALL + PROUD), z];
      // The whole part of `u` says which streak it is, and the rest is across it. `v` is 1 at the top.
      const number = Math.floor(roll(`number ${name}`) * 64);
      maker.picture('Rain streaks', [at(to, foot), at(from, foot), at(from, top), at(to, top)], (k) => [[number + 0.001, 0], [number + 0.999, 0], [number + 0.999, 1], [number + 0.001, 1]][k] as [number, number]);
    };
    if (wall.isTop) {
      const count = Math.round(wall.length / EVERY);
      // Some walls have hardly any.
      const share = SHARE * (0.35 + 0.9 * roll('share'));
      for (let i = 0; i < count; i++) {
        if (roll(`there ${i}`) > share) continue;
        const wide = 0.1 + 0.3 * roll(`wide ${i}`) ** 2;
        streak(((i + 0.2 + 0.6 * roll(`along ${i}`)) / count) * wall.length, wide, wall.high - LEDGE, 0.35 + 1.5 * roll(`long ${i}`) ** 2, String(i));
      }
    }
    for (const { at, width, height } of wall.sills) {
      // From both ends of a sill, where the water runs off, and now and then between.
      for (const [k, side] of [-0.46, 0.46, 0].entries()) {
        if (roll(`sill ${k} ${height}`) > (k < 2 ? 0.75 : 0.35)) continue;
        streak(at + side * width, 0.11 + 0.12 * roll(`sill wide ${k} ${height}`), height - SILL, 0.3 + 0.9 * roll(`sill long ${k} ${height}`), `sill ${k}`);
      }
    }
  }
  for (const { maker, out } of makers.values()) into.add({ kind: 'streaks', out, shade: [-Infinity, Infinity] }, maker);
}
