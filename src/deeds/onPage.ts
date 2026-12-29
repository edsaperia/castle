// The buttons on the page: thumbs, the mouse and the keys told to the board (`board.ts`), and what it gives drawn (`view.ts`).
// A press on a button is heard by nothing else on the page; one beside it goes on to the picture too, and may be a swipe.
import type { DrawnPage } from '../player/drawnPage';
import { createBoard, type Board, type Frame } from './board';
import { boxOf } from './boxes';
import type { Deeds } from './deed';
import { createDeedsView } from './view';
import type { Box } from './settle';

/** What the page has besides, which no button is ever over. */
const KEPT_CLEAR = ['#move-stick', '#cog', '#controls', '#heist-countdown', '#heist:not(.faded)', '#minigame', '#minigame-now.shown', '#minigame-meter.shown', '#minigame-actions', '#jump', '#crouch', '#play-buttons'] as const;
/** Fox's words are in the middle of a shade as wide as the page: so much of that is empty, over them and to either side. */
const SAYS = { over: 40, aside: 110 } as const;

export interface DeedsOnPage extends Deeds {
  /** A picture has been worked out: what was offered in it is drawn, as it is seen from there. `isClear` says whether nothing of the castle is between the eye and a place. */
  picture(seen: Pick<Frame, 'view' | 'zoom' | 'isClear'>, seconds: number): void;
  /** The page has drawn, or not: with nothing said of the buttons since this was last called, there are none. */
  after(): void;
  /** For the checks. */
  readonly offered: Board['offered'];
}

/** Which touch the page's own stick has, and how the look is made to let go of one. */
export interface Thumbs { readonly moveStick: { readonly touch: number | undefined }; yields(touch: number): void }

export function createDeedsOnPage(surface: HTMLElement, page: DrawnPage, thumbs: Thumbs, body: HTMLElement = document.body): DeedsOnPage {
  const layer = document.createElement('div');
  layer.id = 'deeds';
  const room = document.createElement('div');
  room.className = 'deeds-room';
  layer.append(room);
  body.append(layer);
  const view = createDeedsView(layer);
  const board = createBoard();
  let isDrawn = false;

  const isCaught = () => document.pointerLockElement === surface;
  window.addEventListener('pointerdown', (event) => {
    const { target, pointerId, pointerType, button } = event;
    if (button > 0) return;
    const onto = view.of(target);
    if (onto === undefined && target !== surface) return;
    const by = String(pointerId);
    // A mouse with a pointer presses what it is on; one that is caught, what it looks at.
    const isIts = pointerType === 'mouse' && onto === undefined ? isCaught() && board.pressMiddle(by) : board.press(by, page.placeOf(event), onto) === 'its own';
    if (onto !== undefined || isIts) event.stopPropagation();
    if (onto !== undefined) event.preventDefault();
  }, { capture: true });
  window.addEventListener('pointermove', (event) => board.move(String(event.pointerId), page.placeOf(event)), { capture: true });
  for (const end of ['pointerup', 'pointercancel'] as const) {
    window.addEventListener(end, ({ pointerId }) => {
      if (thumbs.moveStick.touch === pointerId) board.forget(String(pointerId));
      board.letGo(String(pointerId), end === 'pointercancel');
    }, { capture: true });
  }
  // It never has the page's keys to itself: Space is a jump, and not another press of it.
  layer.addEventListener('mousedown', (event) => event.preventDefault());
  // A click on one is what the browser makes of a press that has been heard; from the keyboard, or by a reader of the page, it is the press itself.
  layer.addEventListener('click', (event) => {
    event.preventDefault();
    const onto = view.of(event.target);
    if (onto === undefined || event.detail !== 0) return;
    board.press('click', { x: -1, y: -1 }, onto);
    board.letGo('click');
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    // As with a thumb, nothing else on the page hears of it.
    if (!board.key(event.code, true)) return;
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true });
  window.addEventListener('keyup', ({ code }) => board.key(code, false));
  // What is let go while the page is not looking is never heard of; and as the phone turns its page a thumb is all at once somewhere else on it.
  window.addEventListener('blur', () => board.clear());
  page.onTurn(() => board.clear());
  // A browser may never say that a touch has ended (src/player/controls.ts): with no finger on the glass, none is on a button.
  for (const end of ['touchend', 'touchcancel'] as const) window.addEventListener(end, (event) => { if (event.touches.length === 0) board.liftAll(); }, { passive: true });

  function boxes(): Box[] {
    const kept = KEPT_CLEAR.flatMap((selector) => { const one = document.querySelector<HTMLElement>(selector); return (one && boxOf(one)) ?? []; });
    const says = document.querySelector<HTMLElement>('#heist-says');
    const box = says?.textContent ? boxOf(says) : undefined;
    return box ? [...kept, { left: box.left + SAYS.aside, right: box.right - SAYS.aside, top: box.top + SAYS.over, bottom: box.bottom }] : kept;
  }

  return {
    offer: (deed) => board.offer(deed),
    picture(seen, seconds) {
      isDrawn = true;
      // The stick had it, and the button beside it was not what the thumb was after.
      if (thumbs.moveStick.touch !== undefined) board.forget(String(thumbs.moveStick.touch));
      // The page is not measured where nothing can be done.
      const isNeeded = board.offered.length > 0;
      const buttons = board.picture({ ...seen, wide: surface.clientWidth, high: surface.clientHeight, page: (isNeeded && boxOf(room)) || { left: 0, top: 0, right: surface.clientWidth, bottom: surface.clientHeight }, boxes: isNeeded ? boxes() : [] }, seconds);
      for (const by of board.taken()) thumbs.yields(Number(by));
      view.show(buttons);
    },
    after() {
      if (!isDrawn) {
        board.clear();
        view.show([]);
      }
      isDrawn = false;
    },
    get offered() { return board.offered; },
  };
}
