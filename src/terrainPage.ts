import { createTerrainView } from './render/terrainView';
import { generateTerrain } from './terrain/terrain';

const element = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const controls = element('#controls');
const seedLabel = element<HTMLOutputElement>('#seed');
const treesButton = element<HTMLButtonElement>('#trees');
const mountains = element<HTMLInputElement>('#mountains');
const lakes = element<HTMLInputElement>('#lakes');
const snowLine = element<HTMLInputElement>('#snow-line');

const view = createTerrainView(
  element<HTMLCanvasElement>('#view'),
  () => window.innerHeight - controls.getBoundingClientRect().top,
);

/** The seed is kept in the address (`terrain.html?seed=12`), so a terrain can be shared or come back to. */
const asked = Number.parseInt(new URLSearchParams(location.search).get('seed') ?? '', 10);
let seed = Number.isFinite(asked) ? asked : 1;

function show(moveCamera: boolean) {
  seedLabel.textContent = `Seed ${seed}`;
  controls.setAttribute('aria-busy', 'true');
  // Two frames, so that the new seed and the busy look are on the screen before the work holds the page up.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    view.show(generateTerrain({
      seed,
      mountainHeight: mountains.valueAsNumber,
      lakeDepth: lakes.valueAsNumber,
      snowLine: snowLine.valueAsNumber,
    }), moveCamera);
    controls.removeAttribute('aria-busy');
  }));
}

element('#new-seed').addEventListener('click', () => {
  seed = Math.floor(Math.random() * 1_000_000);
  history.replaceState(null, '', `?seed=${seed}`);
  show(true);
});

treesButton.addEventListener('click', () => {
  const visible = treesButton.getAttribute('aria-pressed') !== 'true';
  treesButton.setAttribute('aria-pressed', String(visible));
  view.showTrees(visible);
});

for (const slider of [mountains, lakes, snowLine]) slider.addEventListener('change', () => show(false));

show(true);
