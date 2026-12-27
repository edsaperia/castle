// The form that says what kind of castle to build next.
import { DEFAULT_RECIPE } from '../recipe/recipe';
import { CHOICE_NAMES, COUNT_NAMES } from './address';
import { goneWithout, PAGE_RECIPE, refusalsFor, type Wish } from './wish';

export interface Chooser {
  /** Opens it, filled in with what was asked for last, and with the page's own recipe where nothing was. */
  open(wish: Wish): void;
}

/** What to choose for the castle's seed to choose it. */
const BY_CHANCE = 'any';
/** What the seed chooses. */
const LEFT_TO_SEED: ReadonlySet<string> = new Set(['symmetry', 'curtainWall', 'siteKind']);

const CALLED = {
  descents: 'routes that go down', stairwells: 'open stairwells', roomSizes: 'large rooms', greatArches: 'great arches', greatTowers: 'great towers', magic: 'magic',
} as const;
const listed = (all: readonly string[]) => [all.slice(0, -1).join(', '), ...all.slice(-1)].filter(Boolean).join(' or ');

/**
 * `build` is given what the player has set, now or before; one that no castle can have is refused in the form, with the
 * reasons. What they have not touched is the page's own, and gives way where it has no place.
 */
export function createChooser(dialog: HTMLDialogElement, build: (wish: Wish) => void): Chooser {
  const find = <T extends HTMLElement>(id: string) => dialog.querySelector<T>(`#${id}`)!;
  /** A number is typed, or chosen from a list. */
  const count = (id: string) => find<HTMLInputElement | HTMLSelectElement>(id);
  const numberIn = ({ value }: HTMLInputElement | HTMLSelectElement) => (value === '' ? NaN : Number(value));
  const choice = (id: string) => find<HTMLSelectElement>(id);
  const [refusal, without, submit, degree] = [find('refusal'), find('without'), find<HTMLButtonElement>('build'), choice('degree')];
  /** The names of the fields that were set, in the form or by what it was opened with. */
  let set = new Set<string>();

  function read(): Wish {
    const wish: Record<string, unknown> = {};
    for (const [id, property] of COUNT_NAMES) if (set.has(id)) wish[property] = numberIn(count(id));
    for (const [id, property] of CHOICE_NAMES) if (set.has(id) && !(LEFT_TO_SEED.has(property) && choice(id).value === BY_CHANCE)) wish[property] = choice(id).value;
    return wish;
  }

  function check() {
    const wish = read();
    const refusals = refusalsFor(wish);
    refusal.textContent = refusals.join(' ');
    submit.disabled = refusals.length > 0;
    const gone = refusals.length > 0 ? [] : goneWithout(wish).map((property) => CALLED[property]);
    without.textContent = gone.length > 0 ? `With this symmetry and wall there is no space for ${listed(gone)}, so this castle will have none.` : '';
    degree.disabled = choice('symmetry').value === 'none';
    // Great towers come with the third scale too.
    count('rise').disabled = !(numberIn(count('towers')) > 0) && numberIn(count('scales')) < 3;
  }

  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-step]')) {
    button.addEventListener('click', () => {
      const input = button.parentElement!.querySelector('input')!;
      input.value = String((Number.isNaN(input.valueAsNumber) ? 0 : input.valueAsNumber) + Number(button.dataset.step));
      set.add(input.id);
      check();
    });
  }
  dialog.addEventListener('input', ({ target }) => {
    set.add((target as HTMLElement).id);
    check();
  });
  // The walk listens for keys everywhere, and would take the arrows and the space bar from the form.
  for (const kind of ['keydown', 'keyup']) dialog.addEventListener(kind, (event) => event.stopPropagation());
  find('close-chooser').addEventListener('click', () => dialog.close());
  find<HTMLFormElement>('recipe').addEventListener('submit', (event) => {
    const wish = read();
    if (refusalsFor(wish).length === 0) build(wish);
    else event.preventDefault();
  });

  return {
    open(wish) {
      const full: Record<string, unknown> = { ...DEFAULT_RECIPE, ...PAGE_RECIPE, symmetry: BY_CHANCE, curtainWall: BY_CHANCE, siteKind: BY_CHANCE, ...wish };
      set = new Set([...COUNT_NAMES, ...CHOICE_NAMES].filter(([, property]) => property in wish).map(([id]) => id));
      for (const [id, property] of COUNT_NAMES) count(id).value = String(full[property]);
      for (const [id, property] of CHOICE_NAMES) choice(id).value = String(full[property]);
      check();
      dialog.showModal();
    },
  };
}
