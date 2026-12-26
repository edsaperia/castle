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

/** A fireplace's two sides together, its repeating unit of carved frieze, and the frieze and shelf over its opening. */
export const FIREPLACE = { sides: 0.44, unit: 0.2, most: 12, mantel: 0.25, /** Of its wall, at most. */ share: 0.6 } as const;
export interface FireplaceFit extends Wall { units: number; opening: Wall }

/**
 * A fireplace in proportion to its wall: within 0.6 of its width, though never smaller than two units if the wall has
 * room for that. Its chimney breast goes on up to the top of the wall. In a wide hall its opening is high enough to walk into.
 */
export function fitFireplace(wall: Wall): FireplaceFit | undefined {
  const row = { ends: FIREPLACE.sides, unit: FIREPLACE.unit, fewest: 2, most: FIREPLACE.most };
  const found = fitRow(wall.width * FIREPLACE.share, row) ?? fitRow(wall.width, { ...row, most: 2 });
  for (let units = found?.repeats ?? 0; units >= 2; units--) {
    const across = units * FIREPLACE.unit;
    const opening = { width: across, height: Math.min(1.05, 0.25 + 0.45 * across) };
    if (opening.height + FIREPLACE.mantel <= wall.height * 0.75 + HAIR) return { units, width: across + FIREPLACE.sides, height: wall.height, opening };
  }
  return undefined;
}

/** The kerb of a fire-pit, or of a long hearth: each stone's length along it and how wide it is; and the room to pass round it. */
export const FIRE_PIT = { stone: 0.2, kerb: 0.12, beside: 0.6, fewest: 8, most: 20 } as const;
export interface FirePitFit extends Floor { stones: number }

/** A round fire-pit whose kerb is whole stones. */
export function fitFirePit(floor: Floor): FirePitFit | undefined {
  const space = Math.min(floor.width, floor.length) - FIRE_PIT.beside * 2;
  // The stones' lengths are measured along the middle of the kerb.
  const found = fitRow(space, { ends: FIRE_PIT.kerb, unit: FIRE_PIT.stone / Math.PI, fewest: FIRE_PIT.fewest, most: FIRE_PIT.most });
  return found && { stones: found.repeats, width: found.size, length: found.size };
}

export const LONG_HEARTH = { width: 0.6, end: 0.2, middle: 0.4, most: 8 } as const;
export interface LongHearthFit extends Floor { middles: number }

/** An oblong hearth down the middle of a long hall. */
export function fitLongHearth(floor: Floor): LongHearthFit | undefined {
  if (floor.width < LONG_HEARTH.width + FIRE_PIT.beside * 2 - HAIR) return undefined;
  const found = fitRow(floor.length - FIRE_PIT.beside * 2, { ends: LONG_HEARTH.end * 2, unit: LONG_HEARTH.middle, most: LONG_HEARTH.most });
  return found && { middles: found.repeats, width: LONG_HEARTH.width, length: found.size };
}

export interface BrazierFit extends Floor { bars: number }

/** An iron basket of fire on legs, from 0.2 to 0.45 across, with whole bars round it. */
export function fitBrazier(floor: Floor): BrazierFit | undefined {
  const across = Math.min(0.45, Math.min(floor.width, floor.length) - 0.8);
  if (across < 0.2 - HAIR) return undefined;
  return { bars: Math.round((Math.PI * across) / 0.08), width: across, length: across };
}

export const TAPESTRY_DESIGNS = ['Millefleur', 'Hunting scenes', 'Castle scenes', 'Heraldic', 'Gardens', 'Arms and supporters'] as const;
export type TapestryDesign = (typeof TAPESTRY_DESIGNS)[number];
/** One square repeat of each design: a whole scene, or a stretch of flowers or shields. */
export const TAPESTRY_UNIT: Record<TapestryDesign, number> = { Millefleur: 0.4, 'Hunting scenes': 0.8, 'Castle scenes': 0.8, Heraldic: 0.4, Gardens: 0.8, 'Arms and supporters': 0.8 };
/** A tapestry's border, how far its rod reaches past it at each side, and the rod and loops above it. */
export const TAPESTRY = { border: 0.1, rod: 0.05, above: 0.08 } as const;
export interface TapestryFit extends Wall { across: number; up: number }

export function fitTapestry(wall: Wall, design: TapestryDesign): TapestryFit | undefined {
  const unit = TAPESTRY_UNIT[design];
  const across = fitRow(wall.width, { ends: (TAPESTRY.border + TAPESTRY.rod) * 2, unit });
  const up = fitRow(wall.height, { ends: TAPESTRY.border * 2 + TAPESTRY.above, unit });
  return across && up && { across: across.repeats, up: up.repeats, width: across.size, height: up.size };
}

/** A banner's widths, the widest first, and the rod above it. Its head, its tail and each middle are as tall as it is wide. */
export const BANNER = { widths: [1.2, 1, 0.8, 0.6, 0.5, 0.4], above: 0.06 } as const;
export interface BannerFit extends Wall { middles: number }

/** A banner hung down a wall: the widest that fits with its head and tail whole, and as many middles as fit between them. */
export function fitBanner(wall: Wall): BannerFit | undefined {
  for (const width of BANNER.widths) {
    if (width > wall.width + HAIR) continue;
    const down = fitRow(wall.height, { ends: BANNER.above + width * 2, unit: width, fewest: 0 });
    if (down) return { width, middles: down.repeats, height: down.size };
  }
  return undefined;
}

/** A flag's length over its height, and its height over its pole's at most: with less pole, a limp flag would touch the ground. */
export const FLAG = { long: 1.5, ofPole: 0.4, shortest: 0.3 } as const;
/** A pennant's height at its pole over its length, how much of that is left at its end, and its length over its pole's at most. */
export const PENNANT = { high: 0.16, end: 1 / 8, ofPole: 1 / 1.1, shortest: 0.4 } as const;
/** Its own size, and its pole's height. */
export interface FlownFit extends Wall { pole: number }

/** The largest flag for a pole of a height, no longer than a width. */
export function fitFlag({ width, height: pole }: Wall): FlownFit | undefined {
  const height = Math.min(width / FLAG.long, pole * FLAG.ofPole);
  return height * FLAG.long < FLAG.shortest - HAIR ? undefined : { width: height * FLAG.long, height, pole };
}

export function fitPennant({ width, height: pole }: Wall): FlownFit | undefined {
  const long = Math.min(width, pole * PENNANT.ofPole);
  return long < PENNANT.shortest - HAIR ? undefined : { width: long, height: long * PENNANT.high, pole };
}

/** How high a pennant is at a share of the way along it. */
export const pennantHeight = (atPole: number, along: number): number => atPole * (1 - (1 - PENNANT.end) * along);

/** Pennants on poles in a row: each is this long, at most, with this much between its end and the next pole. */
export const STREAMERS = { long: 1, apart: 0.5 } as const;
/** `width` and `height` are of one pennant, and `row` is the length of them all. */
export interface StreamersFit extends FlownFit { repeats: number; row: number }

/** As many pennants in a row as fit a length, on poles of a height. */
export function fitStreamers({ width, height: pole }: Wall): StreamersFit | undefined {
  const one = fitPennant({ width: STREAMERS.long, height: pole });
  const row = one && fitRow(width + STREAMERS.apart, { ends: 0, unit: one.width + STREAMERS.apart });
  return row && { ...one, repeats: row.repeats, row: row.size - STREAMERS.apart };
}
