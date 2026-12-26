// The form that says what kind of castle to build next.
import { DEFAULT_RECIPE, readRecipe, type RecipeRequest } from '../recipe/recipe';
import { CHOICE_NAMES, COUNT_NAMES } from './address';

export interface Chooser {
  /** Opens it, filled in with the recipe of the castle there is. One that names no site leaves it to chance. */
  open(recipe: RecipeRequest): void;
}

/** The site to choose for the castle's seed to choose it. */
const BY_CHANCE = 'any';

/** `build` is given a recipe that can be read; one that cannot is refused in the form, with the reasons. */
export function createChooser(dialog: HTMLDialogElement, build: (recipe: RecipeRequest) => void): Chooser {
  const find = <T extends HTMLElement>(id: string) => dialog.querySelector<T>(`#${id}`)!;
  /** A number is typed, or chosen from a list. */
  const count = (id: string) => find<HTMLInputElement | HTMLSelectElement>(id);
  const numberIn = ({ value }: HTMLInputElement | HTMLSelectElement) => (value === '' ? NaN : Number(value));
  const choice = (id: string) => find<HTMLSelectElement>(id);
  const [refusal, submit, degree] = [find('refusal'), find<HTMLButtonElement>('build'), choice('degree')];

  function read() {
    const request: Record<string, unknown> = {};
    for (const [id, property] of COUNT_NAMES) request[property] = numberIn(count(id));
    for (const [id, property] of CHOICE_NAMES) if (choice(id).value !== BY_CHANCE || property !== 'siteKind') request[property] = choice(id).value;
    const reading = readRecipe(request as RecipeRequest);
    return reading.ok ? { ok: true as const, recipe: request as RecipeRequest } : reading;
  }

  function check() {
    const reading = read();
    refusal.textContent = reading.ok ? '' : reading.refusals.join(' ');
    submit.disabled = !reading.ok;
    degree.disabled = choice('symmetry').value === 'none';
    // Great towers come with the third scale too.
    count('rise').disabled = !(numberIn(count('towers')) > 0) && numberIn(count('scales')) < 3;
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
      for (const [id, property] of COUNT_NAMES) count(id).value = String(full[property]);
      for (const [id, property] of CHOICE_NAMES) choice(id).value = full[property];
      if (!recipe.siteKind) choice('site').value = BY_CHANCE;
      check();
      dialog.showModal();
    },
  };
}
