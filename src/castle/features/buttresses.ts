// Buttresses against the outside walls, and flying buttresses over courts, walks, bridges and low roofs (docs/BUTTRESSES.md).
import { buildButtress, buildFlyingButtress, BUTTRESS_WIDTH, placeButtresses, type Buttresses } from '../buttresses';
import { feature } from '../feature';
import { OVER_ROOM } from '../measures';
import type { Point } from '../../grid/grid';

declare module '../feature' {
  interface Made { buttresses: Buttresses }
}

export const buttresses = feature({
  name: 'buttresses',

  make(castle) {
    const { outsideAt, takeWall, standOnGround, storeys } = castle;
    // So near a room below the ground, its footing would come through the vault.
    const footingAt = ([x, y]: Point) => (storeys.isOverRoom([x, y], 0.6) ? OVER_ROOM : undefined);
    const placed = placeButtresses(castle);
    /** Keeps what hangs on a wall clear of a stretch about a place, from its one end to its other as seen from the open side, on its left. */
    const take = ([x, y]: Point, [ox, oy]: Point, low: number, high: number) => {
      const half = BUTTRESS_WIDTH / 2 + 0.13;
      takeWall({ from: [x - oy * half, y + ox * half], to: [x + oy * half, y - ox * half], low, high });
    };
    for (const one of placed.plain) {
      const { at, out, foot, top } = one;
      buildButtress(outsideAt(at), one, footingAt(at));
      take(at, out, foot, top);
      if (foot === 0) standOnGround([at[0] + out[0] * 0.3, at[1] + out[1] * 0.3]);
    }
    for (const one of placed.flying) {
      const { at, out, span, flyers, pier } = one;
      const corner: Point = [at[0] + out[0] * span, at[1] + out[1] * span];
      buildFlyingButtress(outsideAt([at[0] + out[0] * span * 0.75, at[1] + out[1] * span * 0.75]), one, footingAt(corner));
      take(at, out, flyers[0].springing, flyers.at(-1)!.head);
      if (pier.kind === 'against') take(corner, out, pier.foot, pier.top);
      if (pier.kind !== 'on' && pier.foot === 0) standOnGround(pier.kind === 'free' ? corner : [corner[0] + out[0] * 0.3, corner[1] + out[1] * 0.3]);
    }
    return placed;
  },
});
