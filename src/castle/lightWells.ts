// Light wells (docs/UNDERGROUND.md): a square shaft from a court down through the vault of the room under it, with a kerb
// and iron railings round its mouth. What of the vault and the paving would be in the way is cut out.
import { RAILINGS } from '../doorFitting';
import type { LightWell } from '../floorplan/floorPlan';
import type { Point } from '../grid/grid';
import { metres } from '../scale';
import { modelKey, type Furnishing, type Furnishings, type Model } from './furnish';
import { OUTDOORS } from './doors';
import { bar, frameOf, panel } from './halfWall';
import { FLOOR, OVER_ROOM } from './measures';
import type { MeshMaker } from './meshData';
import { squareIn } from './pits';
import type { Storeys } from './storeys';

/** The kerb: how wide, and how high over the court. */
export const KERB = { wide: metres(0.24), high: metres(0.24) } as const;
/** The railings on it reach so high over the kerb: a tall person's chest. */
const RAILS_HIGH = metres(1.15);
/** The shaft's stone hangs so far below the crown of the vault, clear of its ribs where they are cut. */
const BELOW_CROWN = 0.36;
/** The top of a vault over the floor it stands on, near enough. */
const CROWN = FLOOR - 0.1;

export interface WellShape {
  well: LightWell;
  /** The corners of its opening, and of the outside of its kerb, anticlockwise. */
  mouth: Point[];
  kerb: Point[];
  /** Where the vault and the paving are cut: in the middle of the shaft's stone, so that no edge of theirs shows in it. */
  cut: Point[];
  /** The height of the shaft's lower edge, over the plan's ground. */
  foot: number;
}

export const wellsOf = ({ plan, cells }: Storeys): WellShape[] => (plan.underground?.lightWells ?? []).map((well) => {
  const { outline } = cells.get(well.cell)!.cell;
  return { well, mouth: squareIn(well.at, outline, well.half), kerb: squareIn(well.at, outline, well.half + KERB.wide), cut: squareIn(well.at, outline, well.half + KERB.wide / 2), foot: CROWN - FLOOR - BELOW_CROWN };
});

/** The shaft, from below the vault of the room under it to the ground, and the kerb round its mouth in the court. */
export function buildWell({ mouth, kerb, foot }: WellShape, room: MeshMaker, court: MeshMaker) {
  mouth.forEach((from, i) => {
    const to = mouth[(i + 1) % mouth.length];
    const [near, far] = [frameOf(from, to, 0), frameOf(kerb[(i + 1) % kerb.length], kerb[i], 0)];
    // Inside, in one piece, so that no light shows between two. It is the court's, for from there one can see into it from far off.
    panel(court, 'Ashlar wall', near, 0, near.length, 0, foot, KERB.high);
    // Outside, where it hangs below the vault, and its lower edge.
    panel(room, 'Carved stone', far, 0, far.length, 0, foot, CROWN - FLOOR);
    const [a, b, c, d] = [near.at(0, 0, foot), near.at(near.length, 0, foot), far.at(0, 0, foot), far.at(far.length, 0, foot)];
    room.face('Carved stone', [a, b, c, d]);
    panel(court, 'Carved stone', far, 0, far.length, 0, -OVER_ROOM, KERB.high);
    court.face('Carved stone', [near.at(near.length, 0, KERB.high), near.at(0, 0, KERB.high), far.at(far.length, 0, KERB.high), far.at(0, 0, KERB.high)]);
  });
  // A moulded lip round the lower edge, outside.
  kerb.forEach((from, i) => {
    const frame = frameOf(kerb[(i + 1) % kerb.length], from, 0);
    bar(room, 'Carved stone', frame, [-0.03, frame.length + 0.03], [0, 0.03], [foot, foot + 0.07], { under: true });
  });
}

/** The railings on the kerbs. */
export function railWells(wells: readonly WellShape[]): Furnishings {
  const models: Model[] = [];
  const numbers = new Map<string, number>();
  const pieces: Furnishing[] = [];
  for (const { mouth } of wells) {
    mouth.forEach((from, i) => {
      const to = mouth[(i + 1) % mouth.length];
      const { at, length } = frameOf(from, to, 0);
      // Along the middle of the kerb, and out to the next side's.
      const width = length + KERB.wide;
      const model: Model = { kind: 'Railings', width, length: RAILS_HIGH, version: 0, railing: { kind: 'railings', hasBase: false, way: null } };
      const key = modelKey(model);
      if (!numbers.has(key)) numbers.set(key, models.push(model) - 1);
      const [[x, y], [ox, oy]] = [at(length / 2, -KERB.wide / 2, 0), at(length / 2, 0, 0)];
      // Met from the ground up, and higher than anyone could climb over.
      pieces.push({ model: numbers.get(key)!, room: OUTDOORS, at: [x, y, KERB.high], facing: Math.atan2(y - oy, x - ox), block: { width, from: -RAILINGS.bar, to: RAILINGS.bar, height: RAILS_HIGH } });
    });
  }
  return { models, pieces };
}
