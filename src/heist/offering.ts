// How the offer between rounds is answered: by a press on the plan, where the two ways are drawn, or by walking one of them
// (Ed's first way, 2026-12-27). A switch in the cog, `?offer=press` or `?offer=walk`, until Ed has chosen.
export type Answering = 'press' | 'walk';
export type Answer = 'out' | 'deeper';

const NAMES: Readonly<Record<Answering, string>> = { press: 'by a press on the plan', walk: 'by walking' };
/** Without a word from the address or the cog. */
const USUAL: Answering = 'press';
const KEY = 'castle heist offer';

export const answeringOf = (search: string, kept: string | null | undefined): Answering =>
  [new URLSearchParams(search).get('offer'), kept].find((one): one is Answering => one === 'press' || one === 'walk') ?? USUAL;

export interface OfferChoice { readonly now: Answering }

/** Puts its switch in the cog's panel. */
export function createOfferChoice(panel: HTMLElement, before: Element | null, store: Storage | undefined, search: string): OfferChoice {
  let now = answeringOf(search, store?.getItem(KEY));
  const label = document.createElement('label');
  label.className = 'heist-cuts';
  label.innerHTML = `Leave or go deeper <select id="heist-offer-by">${Object.entries(NAMES).map(([one, name]) => `<option value="${one}">${name}</option>`).join('')}</select>`;
  panel.insertBefore(label, before);
  const chooser = label.querySelector('select')!;
  chooser.value = now;
  chooser.addEventListener('change', () => {
    now = chooser.value as Answering;
    store?.setItem(KEY, now);
    chooser.blur();
  });
  return { get now() { return now; } };
}
