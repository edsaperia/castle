// Sizes the dressing shares, in grid units (2 m). Heights are over the floor they stand on.
import { RAILINGS } from '../doorFitting';
import { FLOOR_HEIGHT, WALL_THICKNESS } from '../architecture/measures';
import type { WayKind } from './storeys';

export const FLOOR = FLOOR_HEIGHT;
/** A shared wall is split half into each cell (Ed's ruling A3): this is one half. An outside wall has one half outside. */
export const HALF_WALL = WALL_THICKNESS;
/** The shaft or pier round every corner where walls meet. It covers their ends, and carries the vault's ribs. */
export const PIER = 0.19;
/** A column standing free, where a room's cells are open to each other all round. */
export const COLUMN = 0.125;
/** The top of the vaults and the underside of timber ceilings, under the floor above. */
export const VAULT_TOP = 1.9;
export const TIMBER_CEILING = 1.86;
export const PARAPET = 0.5;
/** The moulded ledge along the top of an outside wall, and the one inside at the foot of a hall's upper storey. */
export const LEDGE = { proud: 0.05, deep: 0.15 } as const;
export const INNER_LEDGE = { proud: 0.06, deep: 0.1 } as const;
/** How far outside walls go into the ground, which is not quite level. */
export const FOOTING = 0.6;
/** And over a room below the ground, whose vault is close under it. */
export const OVER_ROOM = 0.06;

/**
 * A way or a window through a wall: an arch over upright sides. Both halves of a wall take it from its edge's length
 * and what it is, so that they always agree.
 */
export interface Hole {
  readonly width: number;
  /** Where the arch starts to curve, and its point. With no arch in this storey, both are the storey's top. */
  readonly springing: number;
  readonly top: number;
  /** The height of its foot: 0 for a way through. */
  readonly sill: number;
  /** It goes on into the storey below, or above. */
  readonly opensBelow?: boolean;
  readonly opensAbove?: boolean;
}

const pointed = (width: number) => (width * Math.sqrt(3)) / 2;

export function wayThrough(kind: WayKind, length: number): Hole {
  if (kind === 'gate' || kind === 'greatGrille') return { width: 1.24, springing: 0.82, top: 1.72, sill: 0 };
  if (kind === 'arcade') return { width: length - 2 * PIER - 0.02, springing: 0.95, top: length < 1.5 ? 1.5 : 1.66, sill: 0 };
  if (kind === 'railing' || kind === 'railingOnBase') {
    // A little narrower than an arcade: from a court one would see behind the wide foot of the corridor's shafts.
    return { ...wayThrough('arcade', length), width: length - 2 * PIER - 0.12, sill: kind === 'railing' ? 0 : RAILINGS.base };
  }
  // Its sill is a low wall to sit on, too high to step over: 60 cm.
  if (kind === 'cloisterArch') return { ...wayThrough('arcade', length), sill: 0.3 };
  if (kind === 'narrowArcade') return { width: length - 0.68, springing: 0.95, top: 1.6, sill: 0 };
  const width = length < 1.5 ? 0.56 : 0.86;
  return { width, springing: 0.82, top: 0.82 + pointed(width), sill: 0 };
}

/** The heights of a vault in the top storey of a room `floorsHigh` floors high. */
export function vaultHeights(floorsHigh: number): { springing: number; edge: number; crown: number } {
  return floorsHigh > 1 ? { springing: 0.5, edge: 1.72, crown: VAULT_TOP } : { springing: 1.02, edge: 1.76, crown: VAULT_TOP };
}
