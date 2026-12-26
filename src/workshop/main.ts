import { createMaterialLibrary, type MaterialLibrary } from '../materials/library';
import { chooseStyle, pageKeeper, setPaintStyle, styleInAddress } from '../style';
import { createRoomView } from './room';
import { createStage } from './stage';
import { createSwatchGrid } from './swatches';

// The materials in the style the castle is shown in, or that the address asks for (`?style=painterly`).
setPaintStyle(chooseStyle(location.search, pageKeeper()));
const style = styleInAddress(location.search);

const form = document.querySelector<HTMLFormElement>('#controls')!;
const seedInput = document.querySelector<HTMLInputElement>('#seed')!;
const stage = createStage();
const swatches = createSwatchGrid(document.querySelector<HTMLElement>('#swatches')!, stage);
const room = createRoomView(document.querySelector<HTMLCanvasElement>('#room')!, document.querySelector<HTMLElement>('#views')!, stage);

let library: MaterialLibrary | undefined;
let latest = 0;

/** Makes everything again from a seed, a piece at a time, so that the page never stops answering. */
async function show(seed: number) {
  const mine = ++latest;
  // The seed is kept in the page's address, so that a castle's look can be sent to someone.
  history.replaceState(null, '', `?seed=${seed}${style ? `&style=${style}` : ''}`);
  seedInput.value = String(seed);
  const old = library;
  library = createMaterialLibrary(seed);
  const pause = () => new Promise<boolean>((resolve) => { setTimeout(() => resolve(mine === latest), 0); });
  await swatches.show(library, pause);
  await room.show(library, pause);
  old?.dispose();
  if (mine === latest) document.documentElement.dataset.shown = String(seed);
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  seedInput.blur();
});
seedInput.addEventListener('change', () => {
  if (seedInput.checkValidity()) show(seedInput.valueAsNumber);
});
document.querySelector('#new-seed')!.addEventListener('click', () => { show(Math.floor(Math.random() * 1_000_000)); });

const still = window.matchMedia('(prefers-reduced-motion: reduce)');
const FRAME = 1000 / 30;
let drawn = -Infinity;
function tick(now: number) {
  requestAnimationFrame(tick);
  // Thirty pictures a second are enough for slow turning and candlelight, and spare a phone's battery.
  if (now - drawn < FRAME - 4) return;
  drawn = now;
  const seconds = still.matches ? 0 : now / 1000;
  swatches.draw(seconds);
  room.draw(seconds);
}
requestAnimationFrame(tick);

const asked = Number(new URLSearchParams(location.search).get('seed') ?? 1);
show(Number.isInteger(asked) && asked >= 0 && asked <= 999_999 ? asked : 1);
