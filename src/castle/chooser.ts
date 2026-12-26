// The form that says what kind of castle to build next.
import { DEFAULT_RECIPE, readRecipe, type CastleRecipe, type RecipeRequest } from '../recipe/recipe';

const COUNTS = [['floors', 'floors'], ['paths', 'pathsToTopRoom'], ['rooms', 'otherDestinationRooms']] as const;
const CHOICES = [['symmetry', 'symmetry'], ['degree', 'symmetryDegree'], ['wall', 'curtainWall'], ['site', 'siteKind'], ['entrance', 'entrance']] as const;

export interface Chooser {
  /** Opens it, filled in with the recipe of the castle there is. */
  open(recipe: RecipeRequest): void;
}

/** `build` is given a recipe that can be read; one that cannot is refused in the form, with the reasons. */
export function createChooser(dialog: HTMLDialogElement, build: (recipe: CastleRecipe) => void): Chooser {
  const find = <T extends HTMLElement>(id: string) => dialog.querySelector<T>(`#${id}`)!;
  const count = (id: string) => find<HTMLInputElement>(id);
  const choice = (id: string) => find<HTMLSelectElement>(id);
  const [refusal, submit, degree] = [find('refusal'), find<HTMLButtonElement>('build'), choice('degree')];

  function read() {
    const request: Record<string, unknown> = {};
    for (const [id, property] of COUNTS) request[property] = count(id).valueAsNumber;
    for (const [id, property] of CHOICES) request[property] = choice(id).value;
    return readRecipe(request as RecipeRequest);
  }

  function check() {
    const reading = read();
    refusal.textContent = reading.ok ? '' : reading.refusals.join(' ');
    submit.disabled = !reading.ok;
    degree.disabled = choice('symmetry').value === 'none';
  }

  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-step]')) {
    button.addEventListener('click', () => {
      const input = button.parentElement!.querySelector('input')!;
      input.value = String((Number.isNaN(input.valueAsNumber) ? 0 : input.valueAsNumber) + Number(button.dataset.step));
      check();
    });
  }
  dialog.addEventListener('input', check);
  // The walk listens for keys everywhere, and would take the arrows and the space bar from the form.
  for (const kind of ['keydown', 'keyup']) dialog.addEventListener(kind, (event) => event.stopPropagation());
  find('close-chooser').addEventListener('click', () => dialog.close());
  find<HTMLFormElement>('recipe').addEventListener('submit', (event) => {
    const reading = read();
    if (reading.ok) build(reading.recipe);
    else event.preventDefault();
  });

  return {
    open(recipe) {
      const full = { ...DEFAULT_RECIPE, ...recipe };
      for (const [id, property] of COUNTS) count(id).value = String(full[property]);
      for (const [id, property] of CHOICES) choice(id).value = full[property];
      check();
      dialog.showModal();
    },
  };
}
