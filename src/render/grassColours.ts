import type { Season } from '../sky/settings';

/** Dry, plain and lush grass in each season. The land's own colours are the summer's. */
export const GRASSES: Record<Season, readonly [dry: number, plain: number, lush: number]> = {
  spring: [0x97a456, 0x739649, 0x517e3d],
  summer: [0x9c9a5a, 0x6f8a45, 0x4d7038],
  autumn: [0xb39c5f, 0x9a8c4c, 0x74783c],
  winter: [0x9f996e, 0x83865c, 0x67714b],
};

/** How a season changes the plants on the castle's ledges, whose picture is the summer's: shares of its red, green and blue light. */
export const PLANT_TINTS: Record<Season, readonly [number, number, number]> = {
  spring: [0.95, 1.08, 0.85], summer: [1, 1, 1], autumn: [1.35, 1, 0.7], winter: [0.95, 0.82, 0.85],
};

/** How high the grass stands in each season, against summer's. */
export const GRASS_HEIGHTS: Record<Season, number> = { spring: 0.8, summer: 1, autumn: 0.95, winter: 0.55 };
