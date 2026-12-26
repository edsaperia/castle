import type { RoomKind } from '../floorplan/floorPlan';

// Which stained glass goes in which window, and where its picture is on the one sheet that holds them all. One sheet
// means one material, so a room's windows are drawn at once, however many designs a castle has.

export interface GlassTile {
  /** Two lights under branching bars, for a wide window, or one tall light. */
  shape: 'great' | 'light';
  /** How many panels of glazing each light is high. */
  panels: number;
  /** Which of the castle's designs, from 0. */
  design: number;
  /** Which panels go where. */
  version: number;
}

export const DESIGNS_IN_A_CASTLE = 3;
/** Which of a castle's designs each kind of room has, from 0, the richest; any other kind has the plainest. */
export const GLASS_TIER: Partial<Record<RoomKind, number>> = { greatHall: 0, topRoom: 0, destinationRoom: 0, chamber: 1, towerRoom: 1, gateHall: 1 };
/** The chapel's own design, after the three tiers: figures in roundels, as for an altar window. */
export const CHAPEL_GLASS = DESIGNS_IN_A_CASTLE;
export const CHAPEL_DESIGN = 'Scene roundels';
export const VERSIONS = 2;

export const SHEET = { width: 2048, height: 2048, columns: 12, rows: 4, /** Clear round each picture, in pixels. */ gutter: 4 } as const;
export const MOST_TILES = SHEET.columns * SHEET.rows;
export const TILE = { width: Math.floor(SHEET.width / SHEET.columns) - 2 * SHEET.gutter, height: SHEET.height / SHEET.rows - 2 * SHEET.gutter } as const;

/** The height over the width of each shape's glass, for each number of panels. */
const TALL: Record<GlassTile['shape'], (panels: number) => number> = { great: (panels) => 0.52 + 0.63 * panels, light: (panels) => 1.5 * panels };
const MOST_PANELS = 6;

/** The glass for a window: the shape by its width, and the panels that come nearest to its own proportions. */
export function glassFor(width: number, height: number, design: number, version: number): GlassTile {
  const shape = width > 0.7 ? 'great' : 'light';
  const off = (panels: number) => Math.abs(Math.log(TALL[shape](panels) / (height / width)));
  let best = 1;
  for (let panels = 2; panels <= MOST_PANELS; panels++) if (off(panels) < off(best)) best = panels;
  return { shape, panels: best, design, version };
}

export const tileKey = ({ shape, panels, design, version }: GlassTile): string => `${shape} ${panels} ${design} ${version}`;

/** Where a tile's picture starts on the sheet, in pixels from its bottom left. */
export const tilePlace = (index: number): [number, number] => [
  (index % SHEET.columns) * Math.floor(SHEET.width / SHEET.columns) + SHEET.gutter,
  Math.floor(index / SHEET.columns) * (SHEET.height / SHEET.rows) + SHEET.gutter,
];

/** The sheet's texture coordinates for a place on a tile, from 0 to 1 across and up it. */
export function onSheet(index: number, across: number, up: number): [number, number] {
  const [x, y] = tilePlace(index);
  return [(x + across * TILE.width) / SHEET.width, (y + up * TILE.height) / SHEET.height];
}
