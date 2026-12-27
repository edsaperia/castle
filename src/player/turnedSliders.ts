// Sliders on a page drawn sideways. A browser may judge a drag by the glass, not by the page as it is turned, and take one
// along a turned slider for a scroll: Chrome does. So there the stylesheet lets no touch reach a slider, and this moves it.
import type { DrawnPage } from './drawnPage';

/** Where along a slider a finger is, as its value: from the middle of its knob at one end to the middle at the other. */
export function sliderValue(x: number, { left, right }: { left: number; right: number }, knob: number, min: number, max: number): number {
  const share = (x - left - knob / 2) / (right - left - knob);
  return min + Math.min(1, Math.max(0, share)) * (max - min);
}

const KNOB = 16;

/** Moves the sliders in `area` by touch while the page is turned. A drag up or down over one still scrolls. */
export function setUpTurnedSliders(area: HTMLElement, page: DrawnPage): void {
  let held: { touch: number; slider: HTMLInputElement; from: string } | undefined;
  const ends = (slider: HTMLElement) => {
    const { left, right, top, bottom } = slider.getBoundingClientRect();
    const [a, b] = [page.placeOf({ clientX: right, clientY: top }), page.placeOf({ clientX: left, clientY: bottom })];
    return { left: a.x, right: b.x, top: a.y, bottom: b.y };
  };
  const tell = (slider: HTMLInputElement, kind: 'input' | 'change') => slider.dispatchEvent(new Event(kind, { bubbles: true }));
  const slide = (event: PointerEvent) => {
    if (held?.touch !== event.pointerId) return;
    const { slider } = held;
    // The slider itself rounds it to its steps.
    slider.valueAsNumber = sliderValue(page.placeOf(event).x, ends(slider), KNOB, Number(slider.min), Number(slider.max));
    tell(slider, 'input');
  };
  area.addEventListener('pointerdown', (event) => {
    // A touch that was never told to have ended does not keep the next one out.
    held = undefined;
    if (!page.isTurned) return;
    const { x, y } = page.placeOf(event);
    const slider = [...area.querySelectorAll<HTMLInputElement>('input[type="range"]')].find((one) => {
      const { left, right, top, bottom } = ends(one);
      return x >= left && x <= right && y >= top && y <= bottom;
    });
    if (!slider) return;
    held = { touch: event.pointerId, slider, from: slider.value };
    area.setPointerCapture(event.pointerId);
  });
  area.addEventListener('pointermove', slide);
  area.addEventListener('pointerup', (event) => {
    if (held?.touch !== event.pointerId) return;
    slide(event);
    tell(held.slider, 'change');
    held = undefined;
  });
  // It was a scroll after all.
  area.addEventListener('pointercancel', (event) => {
    if (held?.touch !== event.pointerId) return;
    held.slider.value = held.from;
    tell(held.slider, 'input');
    held = undefined;
  });
  // The place under the finger is another one now.
  page.onTurn(() => { held = undefined; });
}
