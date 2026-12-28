// The guards of the houses, from model files made by the scripts of art/guards/: each house has its own, fetched when one
// of its castles is drawn. A house without a file yet has the plain guards, in its arms.
import { modelSource, type ModelSource } from '../../crew/storybook/source';
import type { HouseName } from '../../houses';

export const GUARD_MODELS: Partial<Record<HouseName, ModelSource>> = {
  crumb: modelSource(new URL('./crumb.glb', import.meta.url).href),
  dangle: modelSource(new URL('./dangle.glb', import.meta.url).href),
  drool: modelSource(new URL('./drool.glb', import.meta.url).href),
  honk: modelSource(new URL('./honk.glb', import.meta.url).href),
  scratch: modelSource(new URL('./scratch.glb', import.meta.url).href),
  hoot: modelSource(new URL('./hoot.glb', import.meta.url).href),
  swank: modelSource(new URL('./swank.glb', import.meta.url).href),
};
