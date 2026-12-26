import { createMaterialLibrary, type MaterialLibrary } from '../materials/library';
import { METRES_PER_UNIT } from '../scale';
import { KINDS } from './kinds';
import { createFurnishingView } from './view';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const controls = find<HTMLFormElement>('#controls');
const [kindMenu, designMenu] = [find<HTMLSelectElement>('#kind'), find<HTMLSelectElement>('#design')];
const [widthSlider, otherSlider] = [find<HTMLInputElement>('#width'), find<HTMLInputElement>('#other')];
const seedInput = find<HTMLInputElement>('#seed');
const view = createFurnishingView(find<HTMLCanvasElement>('#view'), () => window.innerHeight - controls.getBoundingClientRect().top);
// For measuring, from the browser's console or a script.
Object.assign(window, { furnishingView: view });

for (const { name } of KINDS) kindMenu.add(new Option(name));
const kindNow = () => KINDS[kindMenu.selectedIndex];
const inMetres = (units: number) => (units * METRES_PER_UNIT).toFixed(1);

/** The menus and sliders for a kind of furnishing. A design or size that it also has is kept. */
function setUp(design: string, sizes?: readonly number[]) {
  const { designs, first, most, place } = kindNow();
  designMenu.replaceChildren(...designs.map((name) => new Option(name)));
  designMenu.selectedIndex = Math.max(0, designs.indexOf(design));
  find('#other-name').textContent = place.startsWith('floor') ? 'Length' : 'Height';
  [widthSlider, otherSlider].forEach((slider, k) => {
    slider.max = String(most[k] * METRES_PER_UNIT);
    slider.value = String(sizes?.[k] || first[k] * METRES_PER_UNIT);
  });
}

let library: MaterialLibrary | undefined;
let isWaiting = false;

function draw() {
  isWaiting = false;
  const seed = seedInput.valueAsNumber;
  if (library?.seed !== seed) {
    library?.dispose();
    library = createMaterialLibrary(seed);
  }
  const [width, other] = [widthSlider, otherSlider].map((slider) => slider.valueAsNumber / METRES_PER_UNIT);
  const kind = kindNow();
  view.show(library, kind, designMenu.value, width, other);
  document.documentElement.dataset.shown = `${kind.name}, ${designMenu.value}, ${seed}`;
}

/** Shows the sizes at once, and the furnishing before the next picture, however fast the slider moves. */
function show() {
  const [width, other] = [widthSlider, otherSlider].map((slider) => slider.valueAsNumber / METRES_PER_UNIT);
  find('#width-size').textContent = `${inMetres(width)} m`;
  find('#other-size').textContent = `${inMetres(other)} m`;
  const { name, fit } = kindNow();
  const found = fit(width, other, designMenu.value);
  find('#fit').textContent = found ? `${name}: ${found.counts}, ${inMetres(found.size[0])} × ${inMetres(found.size[1])} m` : `${name}: too small a space`;
  if (isWaiting) return;
  isWaiting = true;
  // After the menus have been drawn, as a new seed takes a moment.
  requestAnimationFrame(() => setTimeout(draw, 0));
}

/** Keeps the choices in the page's address, so that a link opens the same furnishing. */
function remember() {
  history.replaceState(null, '', `#${new URLSearchParams({ kind: kindMenu.value, design: designMenu.value, width: widthSlider.value, other: otherSlider.value, seed: seedInput.value })}`);
}

/** Whatever the address does not say, or says wrongly, is as on a first visit. */
function addressed() {
  const address = new URLSearchParams(location.hash.slice(1));
  kindMenu.selectedIndex = Math.max(0, KINDS.findIndex(({ name }) => name === address.get('kind')));
  setUp(address.get('design') ?? '', [Number(address.get('width')), Number(address.get('other'))]);
  const seed = Number(address.get('seed') ?? 1);
  seedInput.value = String(Number.isInteger(seed) && seed >= 0 && seed <= 999_999 ? seed : 1);
  show();
}

controls.addEventListener('submit', (event) => {
  event.preventDefault();
  seedInput.blur();
});
kindMenu.addEventListener('change', () => { setUp(designMenu.value); show(); remember(); });
designMenu.addEventListener('change', () => { show(); remember(); });
for (const slider of [widthSlider, otherSlider]) {
  slider.addEventListener('input', show);
  // Only once the slider is let go: Safari allows an address to change 100 times in 30 seconds.
  slider.addEventListener('change', remember);
}
seedInput.addEventListener('change', () => { if (seedInput.checkValidity()) { show(); remember(); } });
find('#new-seed').addEventListener('click', () => {
  seedInput.value = String(Math.floor(Math.random() * 1_000_000));
  show();
  remember();
});
window.addEventListener('hashchange', addressed);
addressed();
