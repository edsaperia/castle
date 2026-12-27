// The page that a phone held sideways is drawn, though its own page is upright (src/player/drawnPage.ts).
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TURNED_WHERE, turnedPlace, type DrawnPage } from '../src/player/drawnPage';
import { setUpTurnedSliders, sliderValue } from '../src/player/turnedSliders';

const read = (file: string) => readFileSync(file, 'utf8');
const sheetsOf = (page: string) => [...read(page).matchAll(/rel="stylesheet" href="\/([^"]+)"/g)].map(([, file]) => file);
const TURNED_PAGES = ['index.html', 'walk.html'];

describe('a page drawn sideways', () => {
  it('has its top left corner at the top right of the phone, and its bottom right at the bottom left', () => {
    const phone = { top: 0, right: 390 };
    expect(turnedPlace({ clientX: 390, clientY: 0 }, phone)).toEqual({ x: 0, y: 0 });
    expect(turnedPlace({ clientX: 0, clientY: 844 }, phone)).toEqual({ x: 844, y: 390 });
    expect(turnedPlace({ clientX: 290, clientY: 700 }, phone)).toEqual({ x: 700, y: 100 });
  });

  it('is turned by the stylesheet exactly where the controls think it is', () => {
    expect(read('src/walkPage.css')).toContain(`@media ${TURNED_WHERE} {`);
    expect(read('src/castlePage.css')).toContain(`@media ${TURNED_WHERE} {`);
    for (const page of TURNED_PAGES) expect(sheetsOf(page)).toContain('src/walkPage.css');
  });

  // Those are the phone's own, which are the wrong ones once the page is turned.
  it('is laid out by its own size and margins, never by the screen\'s', () => {
    const elsewhere = new Set(globSync('*.html').filter((page) => !TURNED_PAGES.includes(page)).flatMap(sheetsOf));
    const own = new Set(TURNED_PAGES.flatMap(sheetsOf));
    // Every stylesheet but those that only other pages have, so that a new part of the castle's page is looked at too.
    const sheets = globSync('src/**/*.css').filter((file) => own.has(file) || !elsewhere.has(file));
    expect(sheets).toEqual(expect.arrayContaining(['src/walkPage.css', 'src/castlePage.css', 'src/play/play.css', 'src/guards/guards.css']));
    // `style.css` is every page's, and what it says of margins is said again for these two in `walkPage.css`.
    const found = sheets.filter((file) => file !== 'src/style.css').flatMap((file) => read(file).split('\n')
      // Where they are named, once for each way up.
      .filter((line) => !/^ +--(safe|drawn)-\w+: /.test(line) && !/^\s*(\/\*|from the)/.test(line))
      .filter((line) => /env\(safe-area|\d[sld]?v(w|h|min|max)\b/.test(line)).map((line) => `${file}: ${line.trim()}`));
    expect(found).toEqual([]);
  });
});

describe('a slider on a page drawn sideways', () => {
  it('is at its ends when the finger is, or past them, and half way in the middle', () => {
    const slider = { left: 100, right: 216 };
    const at = (x: number) => sliderValue(x, slider, 16, 25, 300);
    expect([at(0), at(108), at(158), at(208), at(400)]).toEqual([25, 25, 162.5, 300, 300]);
  });

  /** One slider, drawn from 100 to 216 along the page and 20 to 56 down it, on a phone 390 wide. */
  function oneSlider() {
    const slider = new (class extends EventTarget {
      min = '0';
      max = '100';
      value = '50';
      set valueAsNumber(to: number) { this.value = String(to); }
      getBoundingClientRect = () => ({ left: 390 - 56, right: 390 - 20, top: 100, bottom: 216 });
    })();
    const area = Object.assign(new EventTarget(), { querySelectorAll: () => [slider], setPointerCapture() {} });
    const page: DrawnPage = { isTurned: true, width: 844, placeOf: (at) => turnedPlace(at, { top: 0, right: 390 }), onTurn() {} };
    setUpTurnedSliders(area as unknown as HTMLElement, page);
    return { slider, touch: (type: string, pointerId: number, x: number, y: number) => area.dispatchEvent(Object.assign(new Event(type), { pointerId, clientX: 390 - y, clientY: x })) };
  }

  it('goes where the finger goes along the drawn page, and back if it was a scroll', () => {
    const { slider, touch } = oneSlider();
    touch('pointerdown', -7, 150, 40);
    expect(slider.value).toBe('50');
    touch('pointermove', -7, 183, 90);
    expect(slider.value).toBe('75');
    touch('pointercancel', -7, 183, 90);
    expect(slider.value).toBe('50');
    // Beside it.
    touch('pointerdown', -7, 150, 60);
    touch('pointermove', -7, 208, 60);
    expect(slider.value).toBe('50');
  });

  it('heeds the next finger, after one whose lifting was never heard of', () => {
    const { slider, touch } = oneSlider();
    touch('pointerdown', -7, 150, 40);
    touch('pointerdown', -8, 150, 40);
    touch('pointermove', -8, 208, 40);
    touch('pointerup', -8, 208, 40);
    expect(slider.value).toBe('100');
  });
});
