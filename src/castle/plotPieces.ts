// What stands in the plots of the castle's grounds (docs/GROUNDS.md), as plain data: which piece, where and how high. They
// stand on the land as it lies, so they are placed where the land is made.
import { fitBench, fitHedge, fitRound, HEDGE, STATUE_FIGURES, type GardenModel, type RoundKind } from '../gardenFitting';
import type { Point } from '../grid/grid';
import { outOfFrame, type Entrance } from './entrances';
import type { GardenPiece } from './garden';
import { PATH_WIDTH, type Grounds, type Plot } from './grounds';

/** Each piece's stone goes this far on down into the ground, which leans. */
const FOOTING = 0.5;
/** A fountain stands only where the ground is this near to level under it. */
const LEVEL = 0.3;
/** A hedge follows the ground in lengths of about this. */
const HEDGE_LENGTH = 0.62;
const TURNS: readonly Point[] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/** `heightAt` gives the ground's height at a place in the front gate's frame, over the castle's own. */
export function layPlotPieces(front: Pick<Entrance, 'at' | 'along' | 'out'>, { plots }: Pick<Grounds, 'plots'>, heightAt: (along: number, out: number) => number, chance: (name: string) => number): GardenPiece[] {
  const pieces: GardenPiece[] = [];
  /** `ahead` is the way it faces, along the wall and out from it. */
  const stand = (model: GardenModel | undefined, [u, v]: Point, ahead: Point, height: number, footing = FOOTING) => {
    if (!model) return;
    const facing = Math.atan2(front.along[1] * ahead[0] + front.out[1] * ahead[1], front.along[0] * ahead[0] + front.out[0] * ahead[1]);
    pieces.push({ model, at: outOfFrame(front, u, v), facing, fall: -height, footing });
  };
  const levels = (u: number, v: number, reach: number) => [[0, 0], ...TURNS].map(([a, b]) => heightAt(u + a * reach, v + b * reach));

  /** One round piece in the middle, facing the gate. It stands as high as the highest ground under it. */
  const middlePiece = ({ at: [u, v] }: Plot, kind: RoundKind, width: number, name: string) => {
    const model = fitRound(kind, { width, height: 2 });
    if (!model) return;
    const design = kind === 'Statue' ? { design: STATUE_FIGURES[Math.floor(chance(`${name} figure`) * STATUE_FIGURES.length)] } : { version: Math.floor(chance(`${name} version`) * 3) };
    stand({ ...model, ...design }, [u, v], [0, -1], Math.max(...levels(u, v, model.width / 2)));
  };

  for (const plot of plots) {
    const { at: [u, v], half: [a, b], kind, isCrossed, beds } = plot;
    if (isCrossed || kind === 'maze') continue;
    // The same on both sides of the way in, as the plots themselves are.
    const name = `piece ${Math.abs(u).toFixed(1)} ${v.toFixed(1)}`;
    const roll = chance(name);
    if (kind === 'beds') middlePiece(plot, (['Statue', 'Urn', 'Sundial', 'Bird bath'] as const)[Math.floor(roll * 4)], 0.44, name);
    if (kind === 'lawn') {
      const ground = levels(u, v, 1);
      const isLevel = Math.max(...ground) - Math.min(...ground) < LEVEL;
      if (roll < 0.45 && isLevel) {
        middlePiece(plot, 'Basin fountain', 2, name);
        // Two benches that face it from either side.
        for (const side of [-1, 1]) stand(fitBench(1.2), [u + side * (a - 0.5), v], [-side, 0], Math.max(...levels(u + side * (a - 0.5), v, 0.5)));
      } else if (roll < 0.75) middlePiece(plot, 'Statue', 0.6, name);
      else for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const corner: Point = [u + x * (a - 0.45), v + y * (b - 0.45)];
        stand({ ...fitRound('Urn', { width: 0.36, height: 2 })!, version: Math.floor(roll * 97) % 3 }, corner, [0, -1], Math.max(...levels(...(corner as [number, number]), 0.18)));
      }
    }
    if (kind === 'knot garden') {
      middlePiece(plot, 'Planter', 0.5, name);
      // A low hedge round its bed, with a gap in the middle of each side to go in by.
      const { at: [bu, bv], half: [ba, bb] } = beds[0];
      for (const [x, y] of TURNS) {
        const [reach, off] = x !== 0 ? [bb, ba] : [ba, bb];
        for (const side of [-1, 1]) {
          const [from, to] = [PATH_WIDTH / 2, reach + HEDGE.depth / 2];
          const count = Math.round((to - from) / HEDGE_LENGTH);
          const long = (to - from) / count;
          for (let i = 0; i < count; i++) {
            const along = side * (from + (i + 0.5) * long);
            const place: Point = x !== 0 ? [bu + x * off, bv + along] : [bu + along, bv + y * off];
            const ends = [-0.5, 0.5].map((end) => (x !== 0 ? heightAt(place[0], place[1] + end * long) : heightAt(place[0] + end * long, place[1])));
            const low = Math.min(...ends) - 0.03;
            // As high over the higher end of its ground as any hedge is, for the tops to go up in small steps.
            stand(fitHedge(long, HEDGE.height + Math.max(...ends) - low), place, [x, y], low, 0);
          }
        }
      }
    }
  }
  return pieces;
}
