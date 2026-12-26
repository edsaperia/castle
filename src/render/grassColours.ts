import type { Season } from '../sky/settings';

/** Dry, plain and lush grass in each season. The land's own colours are the summer's. */
export const GRASSES: Record<Season, readonly [dry: number, plain: number, lush: number]> = {
  spring: [0x92a453, 0x6d9a42, 0x4b8036],
  summer: [0x9c9a5a, 0x6f8a45, 0x4d7038],
  autumn: [0xb39c5f, 0x9a8c4c, 0x74783c],
  winter: [0x99917a, 0x7f8063, 0x636c50],
};

/** How high the grass stands in each season, against summer's. */
export const GRASS_HEIGHTS: Record<Season, number> = { spring: 0.8, summer: 1, autumn: 0.95, winter: 0.55 };
