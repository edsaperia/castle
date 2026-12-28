/**
 * How doors, gates and portcullises fill an arched way through a wall. Plain numbers in grid units (2 m), so that the
 * castle can choose and place them without drawing anything. The sizes are explained in docs/DOORS.md.
 */
import { archHeight, POINTED_RISE } from './architecture/arches';
import type { Wall } from './fitting';
import { metres } from './scale';

/** An arch over upright sides, down to the floor. Its sides start to curve at `springing`, and meet at `top`. */
export interface ArchedWay { width: number; springing: number; top: number }

/** The way under an equal-sided pointed arch, which is pressed down if the wall is too low for it. */
export const archedWay = ({ width, height }: Wall): ArchedWay => ({ width, springing: height - Math.min(width * POINTED_RISE, height * 0.6), top: height });

/** How high the way is, `in` from either of its sides. */
export const heightIn = ({ width, springing, top }: ArchedWay, from: number): number =>
  springing + archHeight(Math.max(0, Math.min(from, width - from)), width / 2, top - springing);

export const DOOR = {
  /** Between a leaf and the stone, and between two leaves. */
  gap: metres(0.01),
  /** A plank is about this wide. */
  plank: metres(0.2),
  thick: metres(0.07),
  /** Leaves hang this far over the floor, to pass over a carpet. */
  foot: metres(0.03),
  /** The most a single leaf can fill; a wider way has two. */
  widestSingle: metres(1.9),
  narrowest: metres(0.6),
} as const;

/** The small door in a big one. It has at least `beside` of the big leaf left all round it, and a step to climb over. */
export const WICKET = { width: metres(0.72), height: metres(1.7), step: metres(0.12), beside: metres(0.14) } as const;

/** Mouse's own door, at the foot of an ordinary one (Ed, 2026-12-27: "a regular door with a mouse sized tiny door"). It has no step to speak of. */
export const MOUSE_DOOR = { width: metres(0.46), height: metres(0.62), step: metres(0.05), beside: metres(0.12) } as const;

/** Upright bars about this far apart, from middle to middle, and rails across them. */
export const IRON_GATE = { apart: metres(0.13), bar: metres(0.03), frame: metres(0.05) } as const;

export const PORTCULLIS = {
  apart: metres(0.34), bar: metres(0.07), spike: metres(0.15),
  /** Drawn up, its spikes hang at this share of the way's height, so that its foot shows under the arch, */
  raisedTo: 0.6,
  /** but never lower than this. */
  headRoom: metres(1.95),
  /** What has to show of it, at least. */
  shows: metres(0.5),
} as const;

export interface LeavesFit { leaves: 1 | 2; /** Of each leaf. */ width: number; planks: number }

/** One leaf, or two that meet in the middle: as asked, or as the width needs. */
export function fitLeaves({ width, top }: ArchedWay, leaves: 1 | 2 = width > DOOR.widestSingle ? 2 : 1): LeavesFit | undefined {
  const own = (width - DOOR.gap * (leaves + 1)) / leaves;
  if (width < DOOR.narrowest || top < DOOR.narrowest * 2 || (leaves === 2 && own < DOOR.narrowest / 2)) return undefined;
  return { leaves, width: own, planks: Math.max(2, Math.round(own / DOOR.plank)) };
}

export interface WicketFit extends Wall { /** From the leaf's hinged side to the wicket's nearer side. */ from: number; step: number }

/** A wicket in a leaf that hangs from the way's side: near the free side of one of two leaves, and in the middle of one alone. */
export function fitWicket(way: ArchedWay, { leaves, width }: LeavesFit): WicketFit | undefined {
  const spare = width - WICKET.width;
  if (spare < WICKET.beside * 2) return undefined;
  const from = leaves === 2 ? spare - WICKET.beside : spare / 2;
  const isHighEnough = heightIn(way, DOOR.gap + from) - DOOR.gap >= WICKET.step + WICKET.height + WICKET.beside;
  return isHighEnough ? { width: WICKET.width, height: WICKET.height, step: WICKET.step, from } : undefined;
}

/** A mouse door in a leaf: in the middle, if the leaf is wide enough. */
export function fitMouseDoor({ width }: LeavesFit): WicketFit | undefined {
  const spare = width - MOUSE_DOOR.width;
  return spare < MOUSE_DOOR.beside * 2 ? undefined : { width: MOUSE_DOOR.width, height: MOUSE_DOOR.height, step: MOUSE_DOOR.step, from: spare / 2 };
}

export interface IronGateFit { leaves: 1 | 2; width: number; /** Upright bars between the frame's two sides, in each leaf. */ bars: number }

export function fitIronGate(way: ArchedWay, leaves?: 1 | 2): IronGateFit | undefined {
  const fit = fitLeaves(way, leaves);
  return fit && { leaves: fit.leaves, width: fit.width, bars: Math.max(1, Math.round(fit.width / IRON_GATE.apart) - 1) };
}

export interface PortcullisFit { uprights: number; crossbars: number; /** The height of its spikes' points when it is raised. */ raised: number }

/** A grating as wide as the way. The spaces between its bars are square, or nearly. */
export function fitPortcullis({ width, top }: ArchedWay): PortcullisFit | undefined {
  const raised = Math.max(PORTCULLIS.headRoom, top * PORTCULLIS.raisedTo);
  if (width < PORTCULLIS.apart * 2 || top - raised < PORTCULLIS.shows) return undefined;
  const uprights = Math.round(width / PORTCULLIS.apart);
  return { uprights, crossbars: Math.floor((top - PORTCULLIS.spike) / (width / uprights)), raised };
}

/** What a leaf takes up, out from the line of its hinges: its ironwork in front, the timbers across its back, and the pins it turns on. */
export const LEAF = { front: DOOR.thick + metres(0.05), back: metres(0.05), pin: metres(0.022) } as const;

/** Where the hinges of an open leaf are, and the way it runs from them. `away` is along the wall from the side of the way. */
export interface OpenLeaf { hinge: { away: number; into: number }; run: { away: number; into: number } }

/**
 * A leaf that stands open, wholly beside its way: in the room, past the wall's `face`, and swung `lean` further than
 * straight in (in radians). `face` is how far in that is, from wherever `into` is counted.
 */
export function openLeaf(face: number, lean: number): OpenLeaf {
  const [sin, cos] = [Math.sin(lean), Math.cos(lean)];
  return {
    hinge: { away: DOOR.gap + LEAF.front * cos + LEAF.pin * sin, into: face + DOOR.gap + LEAF.back * sin + LEAF.pin * cos },
    run: { away: sin, into: cos },
  };
}

/** Tall iron railings, and the stone that goes with them. */
export const RAILINGS = {
  height: metres(3.4), apart: metres(0.15), bar: metres(0.03), rail: metres(0.05), spear: metres(0.16),
  /** The low wall that some stand on. */
  base: metres(0.8), baseThick: metres(0.3),
  post: metres(0.4), postHeight: metres(3.8),
} as const;

/** Upright bars across a bay, in the middles of equal spaces. */
export const fitRailings = (width: number): number => Math.max(1, Math.round(width / RAILINGS.apart));
