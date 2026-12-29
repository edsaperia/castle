// Every number of the steady paw, in one place for tuning. Lengths are in grid units (`metres` makes them), times in
// seconds. Ed has ruled none of them.
import { metres } from '../../scale';
import type { Round } from '../frame';

/** Where things are, out from the wall his table stands against: where he would stand (his stool is before it), the hook, and the picture. */
export const OUT = { guard: metres(1.32), hook: metres(1.26), camera: metres(1.98), feet: metres(2.6) } as const;
/** One who stands asleep, where no house's guard can sit: he has no table. */
export const STANDS = metres(0.62);
/** So wide is his table. */
export const TABLE = metres(1.3);
export const HOOK_UP = metres(0.86);
/** The crown as it hangs, by the ring over its cross; its middle is so far behind the wire, which it hides none of. */
export const CROWN_HUNG = { diameter: metres(0.26), height: metres(0.24), link: metres(0.012), behind: metres(0.15) } as const;
export const CAMERA_UP = metres(1.02);
/** The hook's wire is so thick, and goes from here to there across the picture. */
export const WIRE = metres(0.011);
export const ACROSS = { from: metres(-0.42), to: metres(0.44) } as const;

/** The stick moves the paw this fast at a full push. */
export const PAW_SPEED = metres(0.27);
/** Taken up, the ring is brought off the wire in this long; let go, it hangs on it at once. */
export const LIFTS = 0.14;
/** On a slope steeper than this the ring slides back when it is let go: rise over run. */
export const HOLDS = 0.3;
export const SLIDES = { pull: metres(2.2), most: metres(0.9) } as const;

/** What a clink rouses him by, and scraping on, each second; what he forgets in a second; and what is left once he has stirred. */
export const ROUSES = { clink: 0.3, scrape: 0.4, forgets: 0.045, after: 0.3 } as const;
/** No two clinks are nearer in time than this. */
export const CLINKS = 0.35;
/** He stirs for this long, as his movement of that name does. */
export const STIRS = 2.4;
/** His breath comes in over so long, stays, and goes out. The wire reddens for so long before it comes. */
export const BREATH = { in: 0.4, holds: 0.3, out: 0.5, warns: 0.8 } as const;
/** Let go on a new dip this short a time before his breath comes in is by a whisker. */
export const WHISKER = { within: 0.5, gives: 1, slow: 0.35, lasts: 0.5 } as const;
/** After each stirring the ring is so much wider. */
export const HELPS = { by: 1.14, most: 1.5 } as const;
export const LINGERS = 1.5;
/** In a heist it can be left after so long: sooner than other games, for it stopped a new player who had not found that it takes both thumbs (#429). */
export const LEAVE_AFTER = 12;
/** The crown stays longer in the picture: just as it is free the cousin stirs, for `STIRS`, and Fox keeps still; then it is held up in the light. */
export const CROWN_LINGERS = 4.4;

export interface PawRound {
  /** The dips on the way where the ring can be left, besides the one it begins on. */
  readonly dips: number;
  /** How high the bends between them go. */
  readonly rises: readonly [number, number];
  /** How far a bend leans over, as a share of the way between two dips. */
  readonly leans: number;
  /** How near the ring's middle can be to the wire before they touch. */
  readonly gap: number;
  /** How long he is still between two breaths, and how far each heaves the hook. */
  readonly still: number;
  readonly heaves: number;
}
export const PAW: Readonly<Record<Round, PawRound>> = {
  1: { dips: 2, rises: [metres(0.13), metres(0.17)], leans: 0, gap: metres(0.046), still: 3.4, heaves: metres(0.06) },
  2: { dips: 3, rises: [metres(0.14), metres(0.2)], leans: 0.1, gap: metres(0.04), still: 3.1, heaves: metres(0.065) },
  3: { dips: 3, rises: [metres(0.18), metres(0.24)], leans: 0.22, gap: metres(0.034), still: 2.9, heaves: metres(0.07) },
  4: { dips: 4, rises: [metres(0.18), metres(0.25)], leans: 0.28, gap: metres(0.03), still: 2.7, heaves: metres(0.075) },
  5: { dips: 4, rises: [metres(0.2), metres(0.28)], leans: 0.38, gap: metres(0.026), still: 2.6, heaves: metres(0.08) },
};
