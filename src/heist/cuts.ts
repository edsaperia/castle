// Cast and cuts (issue #94, system 3): when the next beat is another of the crew's, the picture cuts to them, full screen,
// with a film's transition of about a second (Ed, 2026-12-27: "Once we have multiple character models we can cut between
// them (full screen, with a film-like transition)"). Which transition, by what the moment is (Ed: "Make all three, we can
// have variety based on scene / character"). Plain data: the page draws them (cutView.ts).
import type { CrewName } from './ask';

/** A wipe pushes the last picture off; an iris closes on the last face and opens on the next; a straight cut is at once. */
export type CutKind = 'wipe' | 'iris' | 'straight';
export const CUT_KINDS: readonly CutKind[] = ['wipe', 'iris', 'straight'];
export const CUT_NAMES: Record<CutKind, string> = { wipe: 'wipe', iris: 'iris', straight: 'straight cut' };

/** How long each takes, in seconds. The clock and the controls wait for it. */
export const CUT_SECONDS: Record<CutKind, number> = { wipe: 0.8, iris: 1.4, straight: 0.3 };

/** Each of the crew's own leaning, which settles a tie: the mouse the iris, the bat the straight cut, the rest the wipe. */
export const LEANING: Record<CrewName, CutKind> = { fox: 'wipe', mouse: 'iris', bat: 'straight', dachshund: 'wipe' };

/** So many seconds behind the plan, a cut is straight: there is no time for anything else. */
export const LATE = 10;

/** What the moment of a cut is. */
export interface CutMoment {
  /** Whom the picture cuts to. */
  to: CrewName;
  /** Whether this is the first time they are seen in this heist. */
  isFirstMeeting: boolean;
  /** How far behind the plan, in seconds (negative ahead). */
  behind: number;
  /** Whether the beat just done ended on a sudden act: a thing snatched up. */
  isSudden: boolean;
}

/**
 * The transition for a moment, by Ed's rule (issue #94): an iris the first time each of the crew is met; a straight cut
 * when the plan is running late or the beat ended on a sudden act; otherwise a wipe. When two fit, the leaning of whoever
 * is cut to settles it, and failing that the first meeting wins. The same moment always gives the same cut.
 */
export function chooseCut({ to, isFirstMeeting, behind, isSudden }: CutMoment): CutKind {
  const fits: CutKind[] = [];
  if (isFirstMeeting) fits.push('iris');
  if (behind > LATE || isSudden) fits.push('straight');
  if (!fits.length) return 'wipe';
  return fits.includes(LEANING[to]) ? LEANING[to] : fits[0];
}

/** Which transitions the player has asked to see: by the moment, or always one of them (`?cut=iris`, or the cog). */
export type CutChoice = CutKind | 'moment';
export const CUT_CHOICES: readonly CutChoice[] = ['moment', ...CUT_KINDS];

/** The choice in an address, if it names one. */
export function cutFromAddress(search: string): CutChoice | undefined {
  const asked = new URLSearchParams(search).get('cut');
  return CUT_CHOICES.find((one) => one === asked);
}

/**
 * For a wipe, the side the next picture comes in from: the side the next of the crew will set off to, by where the first
 * step of their way lies as they face. `bearing` is that step's angle from straight ahead, turning left being positive.
 */
export const wipeFrom = (bearing: number): 'left' | 'right' => (bearing > 0 ? 'left' : 'right');
