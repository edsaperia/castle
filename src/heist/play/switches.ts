// The heist's own in the cog's panel: its switch, which transitions to see between the crew, and how the offer is answered.
import type { HeistNow } from './now';
import type { PrototypeMode } from '../../prototypes/mode';
import { CUT_CHOICES, CUT_NAMES, cutFromAddress, type CutChoice } from '../cuts';
import { createOfferChoice } from '../offering';

/** Puts them in `panel`, before `before`. `mode` is the heist's switch, and `tryCut` plays one of the transitions at once. */
export function createSwitches(heist: HeistNow, mode: PrototypeMode, panel: HTMLElement, before: Element | null, tryCut: () => void) {
  const label = document.createElement('label');
  label.className = 'tick';
  label.innerHTML = '<input id="heist-switch" type="checkbox" /> Heist';
  panel.insertBefore(label, before);
  const toggle = label.querySelector('input')!;
  toggle.checked = mode.isOn();
  toggle.addEventListener('change', () => {
    toggle.blur();
    mode.set(toggle.checked);
  });
  // Which transitions to see, to compare them: by the moment, or always one; and one to try at once.
  const store = (() => { try { return localStorage; } catch { return undefined; } })();
  heist.choice = cutFromAddress(globalThis.location?.search ?? '') ?? (CUT_CHOICES.find((one) => one === store?.getItem('castle heist cuts')) ?? 'moment');
  const cuts = document.createElement('label');
  cuts.className = 'heist-cuts';
  cuts.innerHTML = `Cuts <select id="heist-cuts">${CUT_CHOICES.map((one) => `<option value="${one}">${one === 'moment' ? 'by the moment' : CUT_NAMES[one]}</option>`).join('')}</select> <button type="button" id="heist-try-cut">Try a cut</button>`;
  panel.insertBefore(cuts, before);
  const chooser = cuts.querySelector('select')!;
  chooser.value = heist.choice;
  chooser.addEventListener('change', () => {
    heist.choice = chooser.value as CutChoice;
    store?.setItem('castle heist cuts', heist.choice);
    chooser.blur();
  });
  const answering = createOfferChoice(panel, before, store, globalThis.location?.search ?? '');
  cuts.querySelector('button')!.addEventListener('click', (event) => {
    (event.currentTarget as HTMLElement).blur();
    tryCut();
  });

  return { toggle, answering };
}
