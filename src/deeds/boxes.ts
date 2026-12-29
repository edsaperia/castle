// Where things stand on the page as it is drawn, by its layout: an upright phone turns the whole of it.
import type { Box } from './settle';

/** Where an element is drawn, by its layout and its own move (a translation), and not as the screen turns the page. Undefined for one that is not there. */
export function boxOf(element: HTMLElement): Box | undefined {
  if (!element.offsetWidth && !element.offsetHeight) return undefined;
  let [left, top] = [0, 0];
  for (let at: HTMLElement | null = element; at; at = at.offsetParent as HTMLElement | null) [left, top] = [left + at.offsetLeft, top + at.offsetTop];
  const { transform } = getComputedStyle(element);
  const moved = new DOMMatrixReadOnly(transform === 'none' ? undefined : transform);
  [left, top] = [left + moved.m41, top + moved.m42];
  return { left, top, right: left + element.offsetWidth, bottom: top + element.offsetHeight };
}
