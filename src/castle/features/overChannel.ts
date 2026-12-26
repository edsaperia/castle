// What stands over a river or a gorge: the vaults that carry it, their piers in the channel, and the walls of the banks.
import { feature } from '../feature';
import { HALF_BAND } from '../greatVaults';
import { frameOf, panel, pier, shaft } from '../halfWall';
import { FOOTING, HALF_WALL } from '../measures';
import { BED_FOOTING, depthsOf, spansOver, type Span } from '../overChannel';
import { isBuilt, pointKey, type Storeys } from '../storeys';
import { buildUnderside } from '../undersides';

/** How far down the walls along the banks go. */
const BANK_WALL = 3.4;

/** They are asked for twice, and an underside is known by its facets. */
const known = new WeakMap<Storeys, Span[]>();
function spansOf(storeys: Storeys): Span[] {
  if (!known.has(storeys)) known.set(storeys, spansOver(storeys));
  return known.get(storeys)!;
}

export const overChannel = feature({
  name: 'over a channel',

  vaults: ({ storeys }) => spansOf(storeys).map(({ cells, facets }) => ({ floor: storeys.plan.channel!.lowest - 1, cells, facets })),

  make(castle) {
    const { storeys } = castle;
    const { plan } = storeys;
    const spans = spansOf(storeys);
    const { channel } = plan;
    if (!channel) return;
    const { water, bed } = depthsOf(channel.kind);
    const done = new Set<string>();
    for (const { cells, facets, piers, springing } of spans) {
      if (channel.lowest === 1) for (const id of cells) buildUnderside(castle, storeys.cells.get(id)!, 0, facets);
      for (const at of piers) {
        if (done.has(pointKey(at))) continue;
        done.add(pointKey(at));
        // On a broad foot that stands out of the water.
        const foot = channel.kind === 'river' ? 0.3 - water : 1.4 - bed;
        const profile = [[HALF_BAND + 0.18, -bed - BED_FOOTING], [HALF_BAND + 0.18, foot - 0.12], [HALF_BAND, foot], ...shaft(HALF_BAND, foot, springing + 0.02).slice(3)] as [number, number][];
        pier(castle.outsideAt(at), 'Carved stone', { at, from: 0, to: 2 * Math.PI }, 0, profile);
      }
    }
    for (const id of channel.cells) {
      for (const { from, to, beyond, length } of storeys.cells.get(id)!.sides) {
        if (storeys.isOverChannel(beyond) || !storeys.isInside(beyond)) continue;
        const isWalled = !isBuilt(storeys.at(1, id)) && isBuilt(storeys.at(1, beyond));
        panel(castle.outsideAt(from), 'Ashlar wall', frameOf(from, to, 0), 0, length, isWalled ? HALF_WALL : 0, -BANK_WALL, isWalled ? -FOOTING : 0);
      }
    }
  },
});
