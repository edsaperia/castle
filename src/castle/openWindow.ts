// The open window that a heist's climber comes in by, as more than one part of the castle reads it.
import type { CastleWindow } from './dressCastle';

/** The height that a window's arch springs from. */
export const springingOf = ({ width, top }: Pick<CastleWindow, 'width' | 'top'>): number => top - (width * Math.sqrt(3)) / 2;
