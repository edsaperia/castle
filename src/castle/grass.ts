// Where blades of grass stand round the player, as plain data. The land is far too large to grow them all, so they are
// worked out one square of ground at a time, always the same for the same square.
import type { Point } from '../grid/grid';
import { hash01 } from '../materials/noise';
import { KERB, wellsOf } from './lightWells';
import { isPaved } from './paving';
import { isInPit, squareIn } from './pits';
import { isUnderEntrance } from './entrances';
import { fromLine, type Covered } from './garden';
import type { Land } from './land';
import type { Storeys } from './storeys';

/** The ground as the grass reads it: its height and its cover, at places in the plan. */
export interface Meadow {
  /** The height of the ground and the colour that grass has there, or nothing if none grows. `season` is as `seasonChange` gives it. */
  at(x: number, y: number): { height: number; colour: readonly [number, number, number] } | undefined;
}

/** What to add to the land's summer colours for each kind of grass, as red, green and blue in turn. */
export type SeasonChange = readonly number[];

/** No blade grows this near to the next cell's edge, where there is paving, or a wall and its piers. Blades lean out over their feet. */
const CLEAR_OF_STONE = 0.26;
const ALL_ROUND = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4) * CLEAR_OF_STONE, Math.sin((i * Math.PI) / 4) * CLEAR_OF_STONE] as const);
/** Nor this near to a gatehouse, a bridge or a barbican. */
const CLEAR_OF_ENTRANCE = 0.12;
/** It grows up to nearly the foot of what stands on it. */
const CLEAR_OF_PIECES = 0.09;
/** Less grass than this share of the ground, and it is too thin for blades. */
const THIN = 0.55;

/** No tuft stands nearer than this to the middle of a pier, which is 0.35 thick at its foot at most. */
const FROM_PIERS = 0.45;

/** The parts of the land's data that a meadow needs. */
export type Ground = Pick<Land, 'ground' | 'size' | 'spacing'>;

const valuesOf = ({ ground }: Ground, name: string) => ground.attributes.find((one) => one.name === name)!.numbers;

/**
 * `covered` is where things stand or lie on the grass. None grows against `piers`, or where the ground `isKept`, as on a
 * mown lawn. `toMap` takes a place in the plan to one on the map, both as x and y on the ground, and gives how high the
 * plan's zero is there.
 */
export function createMeadow(land: Ground, storeys: Storeys, covered: readonly Covered[], toMap: (x: number, y: number) => readonly [number, number], level: number, season: SeasonChange, piers: readonly Point[] = [], isKept: (x: number, y: number) => boolean = () => false): Meadow {
  const { size, spacing } = land;
  const [positions, colours, grasses] = ['position', 'color', 'grasses'].map((name) => valuesOf(land, name));
  /** Where a light well and its kerb are. */
  const wells = wellsOf(storeys).map(({ well: { cell, at, half } }) => squareIn(at, storeys.cells.get(cell)!.cell.outline, half + KERB.wide + CLEAR_OF_PIECES));
  /** Whether a cell is bare earth, by its number. */
  const bare = new Map<string, boolean>();
  const isBare = (x: number, y: number) => {
    if (isUnderEntrance(storeys.plan, x, y, CLEAR_OF_ENTRANCE) || isKept(x, y)) return false;
    const id = storeys.cellAt(x, y);
    if (id === undefined) return true;
    let known = bare.get(id);
    if (known === undefined) {
      const filling = storeys.at(1, id);
      bare.set(id, known = (filling === undefined || (typeof filling === 'object' && filling.kind === 'courtyard')) && !isPaved(storeys, id));
    }
    return known;
  };
  return {
    at(x, y) {
      if (!isBare(x, y) || covered.some((ground) => fromLine([x, y], ground) < ground.radius + CLEAR_OF_PIECES)) return undefined;
      if (wells.length > 0 && isInPit(wells, x, y)) return undefined;
      if (piers.some((pier) => Math.hypot(pier[0] - x, pier[1] - y) < FROM_PIERS)) return undefined;
      for (const [dx, dy] of ALL_ROUND) if (!isBare(x + dx, y + dy)) return undefined;
      const [mx, my] = toMap(x, y);
      const [u, v] = [mx / spacing + (size - 1) / 2, my / spacing + (size - 1) / 2];
      const [column, row] = [Math.floor(u), Math.floor(v)];
      if (column < 0 || row < 0 || column >= size - 1 || row >= size - 1) return undefined;
      const [s, t, i] = [u - column, v - row, row * size + column];
      const corners = [[i, (1 - s) * (1 - t)], [i + 1, s * (1 - t)], [i + size, (1 - s) * t], [i + size + 1, s * t]] as const;
      let height = -level;
      const [colour, kinds] = [[0, 0, 0], [0, 0, 0]] as [[number, number, number], number[]];
      for (const [corner, share] of corners) {
        const grown = grasses[corner * 3] + grasses[corner * 3 + 1] + grasses[corner * 3 + 2];
        // Water reaches part of the way to the next dry point.
        if (grown === 0) return undefined;
        height += positions[corner * 3 + 1] * share;
        for (let k = 0; k < 3; k++) {
          colour[k] += colours[corner * 3 + k] * share;
          kinds[k] += (grasses[corner * 3 + k] / 255) * share;
        }
      }
      if (kinds[0] + kinds[1] + kinds[2] < THIN) return undefined;
      for (let kind = 0; kind < 3; kind++) for (let k = 0; k < 3; k++) colour[k] += season[kind * 3 + k] * kinds[kind];
      return { height, colour };
    },
  };
}

/**
 * Numbers for each tuft: where its foot is (x, y up, z, in the plan's drawing), a number of its own from 0 to 1, and its
 * colour. The tuft's own number says how it stands and how tall it is, and also how soon it goes with distance.
 */
export const TUFT_NUMBERS = 7;

/** The tufts of one square of ground, 1 each way, about `apart` from each other. Those with the lowest numbers come first. */
export function tuftsOf(meadow: Meadow, column: number, row: number, apart: number): Float32Array {
  const across = Math.round(1 / apart);
  const tufts: number[][] = [];
  for (let k = 0; k < across * across; k++) {
    // Large whole numbers, so that no square is another's twin.
    const [one, other] = [column * 7919 + (k % across), row * 6151 + Math.floor(k / across)];
    const x = column + ((k % across) + hash01(one, other)) / across;
    const y = row + (Math.floor(k / across) + hash01(other, one + 1)) / across;
    const found = meadow.at(x, y);
    if (found) tufts.push([x, found.height, -y, hash01(one + 2, other + 3), ...found.colour]);
  }
  return Float32Array.from(tufts.sort((a, b) => a[3] - b[3]).flat());
}
