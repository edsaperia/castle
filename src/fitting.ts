/**
 * How many whole repeats of a furnishing fit a space, and the size it then is. Plain numbers in grid units (2 m),
 * so that a floor plan can ask without drawing anything. Each answer is nothing when even the smallest does not fit.
 * The sizes are explained in docs/FURNISHINGS.md.
 */

export interface Wall { width: number; height: number }
export interface Floor { width: number; length: number }

/** A row of equal units between two ends. `ends` is the length of both together. */
export interface Row { ends: number; unit: number; fewest?: number; most?: number }

/** Room for a rounding error, so that a repeat that fits exactly is counted. */
const HAIR = 1e-6;

export function fitRow(space: number, { ends, unit, fewest = 1, most = Infinity }: Row): { repeats: number; size: number } | undefined {
  const repeats = Math.min(most, Math.floor((space - ends) / unit + HAIR));
  return repeats >= fewest ? { repeats, size: ends + repeats * unit } : undefined;
}

/** The height of a pointed light's curved head over its width: each side is an arc about the foot of the other. */
export const HEAD = Math.sqrt(3) / 2;
/** A glazing panel's height over its width. A light is glazed with whole panels, the top one cut to its head. */
export const PANEL_TALL = 1.5;

/** Each light of a lancet row, the stone between two, and the stone frame round them all. */
export const LANCET = { light: 0.32, mullion: 0.08, frame: 0.08 } as const;
export interface LancetRowFit extends Wall { lights: number; panels: number }

/** A row of tall pointed lights in a square-headed stone frame. */
export function fitLancetRow(wall: Wall): LancetRowFit | undefined {
  const { light, mullion, frame } = LANCET;
  const across = fitRow(wall.width, { ends: frame * 2 - mullion, unit: light + mullion });
  const up = fitRow(wall.height, { ends: frame * 2, unit: light * PANEL_TALL, fewest: 2 });
  return across && up && { lights: across.repeats, panels: up.repeats, width: across.size, height: up.size };
}

/** Each light of a great window, the bars of its tracery, and its stone surround. */
export const GREAT = { light: 0.42, bar: 0.08, surround: 0.12, most: 12 } as const;
export const GREAT_PITCH = GREAT.light + GREAT.bar;
export interface GreatWindowFit extends Wall { lights: number; panels: number }

/** How high the lights' heads and the great arch spring, above the foot of the window. */
export const greatWindowSpring = (panels: number): number => GREAT.surround + panels * GREAT.light * PANEL_TALL - GREAT.light * HEAD;

/** A window under one pointed arch. As many lights as fit, so long as the arch over them, and lights in proportion, fit too. */
export function fitGreatWindow(wall: Wall): GreatWindowFit | undefined {
  for (let lights = GREAT.most; lights >= 2; lights--) {
    const inside = lights * GREAT_PITCH;
    const width = inside + GREAT.surround * 2;
    if (width > wall.width + HAIR) continue;
    // The surround runs level with the arch, so its point is where two larger arcs meet.
    const arch = Math.sqrt((inside + GREAT.surround) ** 2 - (inside / 2) ** 2);
    const up = fitRow(wall.height, { ends: greatWindowSpring(0) + arch, unit: GREAT.light * PANEL_TALL, fewest: Math.max(1, Math.round(lights / 3)) });
    if (up) return { lights, panels: up.repeats, width, height: up.size };
  }
  return undefined;
}

export const ROSE = { smallest: 0.6, largest: 6 } as const;
export interface RoseWindowFit extends Wall { /** In its outermost ring; each ring inside has half as many. */ petals: number; rings: number }

/** A round window as wide as fits, with enough petals that each is about as wide as a lancet. */
export function fitRoseWindow(wall: Wall): RoseWindowFit | undefined {
  const diameter = Math.min(wall.width, wall.height, ROSE.largest);
  if (diameter < ROSE.smallest) return undefined;
  const petals = Math.min(32, Math.max(8, Math.round((Math.PI * diameter * 0.75) / 0.4 / 4) * 4));
  return { petals, rings: diameter < 1.6 ? 1 : diameter < 3.2 ? 2 : 3, width: diameter, height: diameter };
}

export type CarpetKind = 'Large rug' | 'Runner';
/** One repeat of a carpet's field, square, and the width of its border. Two border units run along each field unit. */
export const CARPET_FIELD = 0.4;
export const CARPET_BORDER: Record<CarpetKind, number> = { 'Large rug': 0.15, Runner: 0.1 };
export interface CarpetFit extends Floor { kind: CarpetKind; across: number; along: number }

export function fitCarpet(floor: Floor, kind: CarpetKind = 'Large rug'): CarpetFit | undefined {
  const row = { ends: CARPET_BORDER[kind] * 2, unit: CARPET_FIELD };
  const across = fitRow(floor.width, { ...row, most: kind === 'Runner' ? 1 : Infinity });
  const along = fitRow(floor.length, row);
  return across && along && { kind, across: across.repeats, along: along.repeats, width: across.size, length: along.size };
}

export type TableKind = 'Trestle table' | 'Feasting table';
export const TABLE_WIDTH: Record<TableKind, number> = { 'Trestle table': 0.4, 'Feasting table': 0.65 };
/** The end units and the repeating middle unit of every table. A middle unit seats two on each side. */
export const TABLE = { end: 0.3, middle: 0.6, /** To sit and to climb in, at each side. */ beside: 0.45, /** To walk round each end. */ beyond: 0.4 } as const;
/** Benches have the same middle units as the table they stand at, and shorter ends. */
export const BENCH = { end: 0.2, width: 0.15, /** From the table's edge to the bench's. */ gap: 0.04 } as const;
export interface BanquetTableFit extends Floor { kind: TableKind; middles: number }

/** The longest table that leaves room to sit along both sides and to walk round its ends. Its own size, without the benches. */
export function fitBanquetTable(floor: Floor, kind: TableKind = 'Trestle table'): BanquetTableFit | undefined {
  const width = TABLE_WIDTH[kind];
  if (floor.width < width + TABLE.beside * 2 - HAIR) return undefined;
  const along = fitRow(floor.length - TABLE.beyond * 2, { ends: TABLE.end * 2, unit: TABLE.middle, fewest: 0 });
  return along && { kind, middles: along.repeats, width, length: along.size };
}

/** The dais reaches this far past its table at each end, and is this deep. */
export const DAIS = { beyond: 0.3, depth: 1.4 } as const;
export interface HighTableFit extends Floor { middles: number; /** The table's own length. */ table: number }

/** A table across the head of a hall on a dais, `width` along the wall and `length` out into the hall. */
export function fitHighTable(floor: Floor): HighTableFit | undefined {
  if (floor.length < DAIS.depth - HAIR) return undefined;
  const along = fitRow(floor.width, { ends: (TABLE.end + DAIS.beyond) * 2, unit: TABLE.middle, fewest: 0 });
  return along && { middles: along.repeats, table: along.size - DAIS.beyond * 2, width: along.size, length: DAIS.depth };
}

export const BOOKSHELF = { bay: 0.6, shelf: 0.2 } as const;
export interface BookshelfFit extends Wall { bays: number; shelves: number }

export function fitBookshelf(wall: Wall): BookshelfFit | undefined {
  const across = fitRow(wall.width, { ends: 0, unit: BOOKSHELF.bay });
  const up = fitRow(wall.height, { ends: 0, unit: BOOKSHELF.shelf });
  return across && up && { bays: across.repeats, shelves: up.repeats, width: across.size, height: up.size };
}
