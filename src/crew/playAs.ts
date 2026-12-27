// *Play as* in the castle's cog: which of the crew the player is seen as, at once, and kept on the device.
import type { ControlSettings } from '../player/settings';
import { animalNamed, CREW } from './crew';
import type { PlayerFigure } from './figure';

export function setUpPlayAs(menu: HTMLSelectElement, settings: Readonly<ControlSettings>, set: (change: Partial<ControlSettings>) => void, figure: PlayerFigure): void {
  for (const { name, label } of CREW) menu.add(new Option(label, name));
  menu.value = animalNamed(settings.playAs).name;
  menu.addEventListener('change', () => {
    set({ playAs: menu.value });
    figure.become(animalNamed(menu.value));
    // The keys walk again.
    menu.blur();
  });
}
