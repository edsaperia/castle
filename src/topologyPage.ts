import { drawTopology, legendRows } from './diagram/drawTopology';
import { DEFAULT_RECIPE, readRecipe, type RecipeRequest, type Symmetry } from './recipe/recipe';
import { createTopology } from './topology/createTopology';

const find = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const floors = find<HTMLInputElement>('#floors');
const rooms = find<HTMLInputElement>('#rooms');
const paths = find<HTMLInputElement>('#paths');
const symmetry = find<HTMLSelectElement>('#symmetry');
const seed = find<HTMLInputElement>('#seed');
const form = find<HTMLFormElement>('#recipe');
const summary = find('#summary');
const diagram = find('#diagram');
const legend = find('#legend');

function show() {
  // An empty box reads as NaN, which the recipe refuses.
  const request: RecipeRequest = {
    floors: floors.valueAsNumber,
    otherDestinationRooms: rooms.valueAsNumber,
    pathsToTopRoom: paths.valueAsNumber,
    symmetry: symmetry.value as Symmetry,
  };
  const reading = readRecipe(request);
  const refusals = reading.ok ? [] : reading.refusals;
  if (!Number.isInteger(seed.valueAsNumber)) refusals.push('The seed must be a whole number.');
  summary.classList.toggle('refused', refusals.length > 0);
  if (!reading.ok || refusals.length > 0) {
    summary.textContent = `This castle cannot be made. ${refusals.join(' ')}`;
    diagram.replaceChildren();
    legend.replaceChildren();
    return;
  }
  const topology = createTopology(reading.recipe, seed.valueAsNumber);
  const count = topology.paths.length;
  summary.textContent = count === 1 ? '1 path to the top room.' : `${count} separate paths to the top room, numbered from the entrance.`;
  diagram.replaceChildren(drawTopology(topology));
  legend.replaceChildren(...legendRows(topology.mirror !== null));
}

floors.valueAsNumber = DEFAULT_RECIPE.floors;
rooms.valueAsNumber = DEFAULT_RECIPE.otherDestinationRooms;
paths.valueAsNumber = DEFAULT_RECIPE.pathsToTopRoom;
symmetry.value = DEFAULT_RECIPE.symmetry;
seed.valueAsNumber = 1;

form.addEventListener('input', show);
form.addEventListener('submit', (event) => event.preventDefault());
// The buttons may step past what can be made, so that the page says why it cannot.
for (const button of form.querySelectorAll<HTMLButtonElement>('[data-step]')) {
  button.addEventListener('click', () => {
    const input = button.parentElement!.querySelector('input')!;
    input.valueAsNumber = (input.valueAsNumber || 0) + Number(button.dataset.step);
    show();
  });
}
find('#new-seed').addEventListener('click', () => {
  seed.valueAsNumber = Math.floor(Math.random() * 1_000_000);
  show();
});

show();
