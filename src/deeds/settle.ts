// Where the buttons stand on the page: each as near as may be to where it is wanted, but whole on the page, clear of what
// else is there, and apart from the others. Plain data.
import type { OnPage } from './deed';

/** A box on the page as it is drawn. */
export interface Box { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }

/** One of them: where its middle is wanted; where it runs to, from there, for one that is dragged; and whether it stays where it is, under a thumb. */
export interface Wanted extends OnPage { readonly runs?: OnPage; readonly isFixed?: boolean }

/** Half as wide as a button is with its rim, and the room that is left between two of them, or to anything else, in pixels. */
export const RADIUS = 34;
export const APART = 8;
/** It is gone over so often: each time what is still too near is moved. */
const TRIES = 16;

const within = (value: number, least: number, most: number) => (least > most ? (least + most) / 2 : Math.min(most, Math.max(least, value)));

/** `page` is where they may be, and `boxes` what they are to be clear of. */
export function settle(wanted: readonly Wanted[], page: Box, boxes: readonly Box[], radius = RADIUS): OnPage[] {
  const at = wanted.map(({ x, y }) => ({ x, y }));
  /** Whole on the page, with the place that it is dragged to. */
  const keep = (i: number) => {
    const { runs = { x: 0, y: 0 }, isFixed } = wanted[i];
    if (isFixed) return;
    at[i].x = within(at[i].x, page.left + radius - Math.min(0, runs.x), page.right - radius - Math.max(0, runs.x));
    at[i].y = within(at[i].y, page.top + radius - Math.min(0, runs.y), page.bottom - radius - Math.max(0, runs.y));
  };
  const isOnPage = ({ x, y }: OnPage) => x >= page.left + radius - 0.01 && x <= page.right - radius + 0.01 && y >= page.top + radius - 0.01 && y <= page.bottom - radius + 0.01;
  at.forEach((_, i) => keep(i));
  for (let tries = 0; tries < TRIES; tries++) {
    let isMoved = false;
    for (let i = 0; i < at.length; i++) {
      if (wanted[i].isFixed) continue;
      const own = at[i];
      for (const box of boxes) {
        const room = radius + APART;
        const [left, right, top, bottom] = [box.left - room, box.right + room, box.top - room, box.bottom + room];
        if (own.x <= left + 0.01 || own.x >= right - 0.01 || own.y <= top + 0.01 || own.y >= bottom - 0.01) continue;
        // Out by the nearest of its four sides that is on the page.
        const outs = [{ x: left, y: own.y }, { x: right, y: own.y }, { x: own.x, y: top }, { x: own.x, y: bottom }];
        const far = (to: OnPage) => Math.hypot(to.x - own.x, to.y - own.y) + (isOnPage(to) ? 0 : 1e4);
        const to = outs.reduce((best, one) => (far(one) < far(best) ? one : best));
        [own.x, own.y, isMoved] = [to.x, to.y, true];
      }
      for (let k = 0; k < i; k++) {
        const other = at[k];
        const [dx, dy] = [own.x - other.x, own.y - other.y];
        const [far, least] = [Math.hypot(dx, dy), radius * 2 + APART];
        if (far > least - 0.01) continue;
        // Of two at one place, the later goes to the right.
        const way = far < 0.01 ? { x: 1, y: 0 } : { x: dx / far, y: dy / far };
        const share = wanted[k].isFixed ? 1 : 0.5;
        const by = least - far;
        own.x += way.x * by * share;
        own.y += way.y * by * share;
        other.x -= way.x * by * (1 - share);
        other.y -= way.y * by * (1 - share);
        keep(k);
        isMoved = true;
      }
      keep(i);
    }
    if (!isMoved) break;
  }
  return at;
}
