// How the page is drawn on the screen: as the browser has it, or turned a quarter, so that a phone held sideways shows it
// the right way up though its own page is upright. The stylesheet (src/walkPage.css) does the turning, by the same words.

/** A phone whose page is taller than it is wide. src/walkPage.css turns the page by exactly this. */
export const TURNED_WHERE = '(pointer: coarse) and (orientation: portrait)';

/** A place on the page as it is drawn, or a way across it: x to the right and y down, for whoever reads it. */
export interface Drawn { x: number; y: number }

export interface DrawnPage {
  readonly isTurned: boolean;
  /** How wide the page is as it is drawn. */
  readonly width: number;
  /** Where on the drawn page a touch is. */
  placeOf(touch: { clientX: number; clientY: number }): Drawn;
  /** Calls back whenever the phone turns its own page, one way or the other. */
  onTurn(act: () => void): void;
}

/**
 * A place on a page turned a quarter clockwise, whose turned page covers `sheet` of the screen: its top is along the
 * sheet's right edge, and its left side along the sheet's top.
 */
export const turnedPlace = ({ clientX, clientY }: { clientX: number; clientY: number }, sheet: { top: number; right: number }): Drawn => ({ x: clientY - sheet.top, y: sheet.right - clientX });

/** A page that is never turned. */
export const plainPage: DrawnPage = {
  isTurned: false,
  get width() { return window.innerWidth; },
  placeOf: ({ clientX: x, clientY: y }) => ({ x, y }),
  onTurn() {},
};

/** The page of a phone, turned while the phone's own is upright. */
export function phonePage(): DrawnPage {
  const upright = window.matchMedia(TURNED_WHERE);
  // Where the stylesheet has put it, so that what is touched is always what is drawn there.
  const sheet = () => document.body.getBoundingClientRect();
  return {
    get isTurned() { return upright.matches; },
    get width() { return upright.matches ? sheet().height : plainPage.width; },
    placeOf: (touch) => (upright.matches ? turnedPlace(touch, sheet()) : plainPage.placeOf(touch)),
    onTurn(act) { upright.addEventListener('change', act); },
  };
}
