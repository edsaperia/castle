// The controls as a page has them: the move stick, the hint to swipe, and the sensitivities kept on the device.
import { createControls, type Controls } from './controls';
import { phonePage, type DrawnPage } from './drawnPage';
import { deviceStore, readSettings, saveSettings, type ControlSettings } from './settings';
import { STICK_REACH } from './sticks';

const HINT_SEEN = 'castle look hint seen';

export interface ControlsOnPage {
  controls: Controls;
  /** How the page is drawn: turned a quarter, on a phone whose own page is upright. */
  readonly page: DrawnPage;
  readonly settings: Readonly<ControlSettings>;
  /** Changes some of the settings, at once and for later visits. */
  set(change: Partial<ControlSettings>): void;
}

/**
 * The page has a `#move-stick` with a knob in it, a `#look-hint`, which goes for good once a finger has looked round, and
 * `#crouch` and `#jump` buttons.
 */
export function setUpControls(surface: HTMLElement): ControlsOnPage {
  const [ring, hint] = ['#move-stick', '#look-hint'].map((selector) => document.querySelector<HTMLElement>(selector)!);
  const crouchButton = document.querySelector<HTMLElement>('#crouch') ?? undefined;
  const jumpButton = document.querySelector<HTMLElement>('#jump') ?? undefined;
  const settings = readSettings(deviceStore);
  // The ring is as wide as a full push.
  const show = () => ring.style.setProperty('--reach', `${(STICK_REACH / settings.move).toFixed(1)}px`);
  show();
  try {
    hint.hidden = deviceStore.getItem(HINT_SEEN) !== null;
  } catch {
    // It shows until it is of use, at each visit.
  }
  const page = phonePage();
  const controls = createControls(surface, ring, settings, () => {
    if (hint.hidden) return;
    hint.hidden = true;
    try {
      deviceStore.setItem(HINT_SEEN, '');
    } catch {
      // As above.
    }
  }, crouchButton, jumpButton, page);
  return {
    controls, page, settings,
    set(change) {
      Object.assign(settings, change);
      saveSettings(deviceStore, settings);
      show();
    },
  };
}
