// Whether a heist goes to a vault that the mill's water stands before (docs/STRONGROOM.md): what Dog stops the mill for, and
// all that is said of it, hangs on this. Plain data.
import type { FloorPlan } from '../floorplan/floorPlan';
import type { Beat } from './plan';

export const goesBehindWater = (beats: readonly Pick<Beat, 'where'>[], { recipe, wetCellar, strongroom }: Pick<FloorPlan, 'recipe' | 'wetCellar' | 'strongroom'>): boolean =>
  recipe.strongroom === 'mill' && wetCellar !== undefined && strongroom !== undefined && beats.some(({ where }) => where.room === strongroom.room);
