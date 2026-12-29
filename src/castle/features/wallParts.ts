// What the weather and the years have put on the outside walls: rain's streaks, ivy, wisteria and climbing roses
// (docs/WEATHERING.md). The stone's own weathering is in its shader, which this tells where north is.
import type { Point } from '../../grid/grid';
import { plantOf } from '../../materials/housePlants';
import { isBeforeClimb } from '../climbWindow';
import { entrancesOf, isUnderEntrance } from '../entrances';
import { FLOOR } from '../measures';
import { feature, type Building } from '../feature';
import { createOnWallsView } from '../onWallsView';
import { growHousePlant } from '../housePlants';
import { isOnGround, outerWalls, type OuterWall } from '../outerWalls';
import { streakWalls } from '../rainStreaks';
import { isRoom } from '../storeys';
import { growIvy, growRoses, growWisteria, overBanner, PartMaker, type OnWalls } from '../wallPlants';

declare module '../feature' {
  interface Made { wallParts: OnWalls }
}

/** The smallest court that the sun gets down into. */
const SUNNY_COURT = 4;

/** Under the decks of balconies there are brackets, and nothing grows up among them. */
const underBalconies = ({ plan }: Building) => plan.walkways.filter(({ kind }) => kind === 'balcony').flatMap(({ floor, sides }) => sides.flatMap(({ edge: [[px, py], [qx, qy]] }) =>
  [0, 0.25, 0.5, 0.75, 1].map((share) => ({ at: [px + (qx - px) * share, py + (qy - py) * share, (floor - 1) * FLOOR - 0.2] as const, radius: 0.65 }))));

function grow(castle: Building): OnWalls {
  const { storeys, plan, roofs, chance, onWalls, climbTo, made: { lamps, cloths } } = castle;
  const walls = outerWalls(castle);
  const into = new PartMaker();
  streakWalls(walls, chance, into);
  const about = {
    walls, chance, isOverBanner: overBanner(cloths.hung),
    mayStart: (wall: OuterWall) => wall.holes.every(({ low }) => low > 0.5) && isOnGround(wall, { storeys }),
    clear: [
      ...underBalconies(castle),
      ...lamps.filter(({ room }) => room === null).map(({ at }) => ({ at, radius: 0.55 })),
      // The slits for archers.
      ...onWalls.filter(({ from, to }) => Math.hypot(to[0] - from[0], to[1] - from[1]) < 0.5).map(({ from, to, low, high }) => ({ at: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (low + high) / 2] as const, radius: (high - low) / 2 + 0.2 })),
    ],
  };
  const plant = plantOf(plan.recipe.house);
  if (plant) {
    const { edge: [p, q], inward } = plan.gates[0];
    const gate: Point = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    growHousePlant(plant, {
      ...about, gate,
      // The lantern under a vine is close to its leaves.
      clear: plant === 'vine' ? about.clear.map((one) => (lamps.some(({ kind, at }) => kind === 'Lantern' && at === one.at) ? { ...one, radius: 0.32 } : one)) : about.clear,
      // On every wall in the open, and in some of the courts that the sun gets down into.
      likes(wall) {
        const here = storeys.at(1, wall.cell);
        return !isRoom(here) ? 1 : here.cells.length < SUNNY_COURT ? 0 : 0.5;
      },
      isOverBanner: (at, reach) => about.isOverBanner(at, reach) || climbTo !== undefined && isBeforeClimb(climbTo, [at[0], at[1]], [at[0], at[1]], at[2] - reach, at[2] + reach),
      isInWay([x, y]) {
        const [dx, dy] = [x - gate[0], y - gate[1]];
        const isBeforeGate = Math.abs(dx * inward[1] - dy * inward[0]) < 1.3 && dx * inward[0] + dy * inward[1] < 0.5;
        return isBeforeGate || isUnderEntrance(plan, x, y, 0.2);
      },
    }, into);
    return into.finish();
  }
  const ruined = new Set([...roofs.values()].filter(({ kind }) => kind === 'broken').map(({ cell }) => cell));
  const ivy = growIvy({ ...about, isRuined: ({ cell, side }) => ruined.has(storeys.cells.get(cell)!.sides[side].beyond ?? '') }, into);
  /** One of three chances: for a wall in the open, for one in a court, and for one of those with a door. */
  const sunny = (open: number, court: number, door: number) => (wall: OuterWall) => {
    if (!isOnGround(wall, { storeys })) return 0;
    const here = storeys.at(1, wall.cell);
    if (!isRoom(here)) return open;
    return here.cells.length < SUNNY_COURT ? 0 : wall.holes.some(({ low }) => low < 0.1) ? door : court;
  };
  const wisteria = growWisteria({ ...about, ivy, likes: sunny(0.25, 0.6, 0.6) }, into);
  // More outside on a palace, which has a porch.
  growRoses({ ...about, ivy: [...ivy, ...wisteria], likes: sunny(entrancesOf(plan)[0].kind === 'porch' ? 0.16 : 0.06, 0.3, 0.6) }, into);
  return into.finish();
}

export const wallParts = feature({
  name: 'wallParts',

  make: grow,
  meshes: ({ meshes }) => meshes,

  view: ({ materials, camera }) => ({ castle: { plan, dressed, turn } }) => {
    /** The way to the north in the castle's own plan, which is turned on its land. */
    const north: Point = [Math.sin(turn), Math.cos(turn)];
    const view = createOnWallsView(dressed.wallParts, materials, north);
    let isWeathered = false;
    return {
      outside: view.object,
      showFor: ({ sees }) => view.hide((ball) => sees(null, ball)),
      move() {
        // Not before, for the last castle is still shown while this one is made ready.
        if (!isWeathered) materials.weather.set(north, plan.seed);
        isWeathered = true;
        view.showFor(camera);
      },
      showAll: view.showAll,
      dispose: view.dispose,
    };
  },
});
