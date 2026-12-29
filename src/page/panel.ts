// The cog's panel on the castle's page: how it opens and closes, the settings in it, and the full screen.
import { LIMITS, type ViewKind } from '../player/settings';
import { setUpTurnedSliders } from '../player/turnedSliders';
import { setUpSoundControls } from '../sounds/soundSwitch';
import { setUpNarratorControls, type Narrator } from '../narrator/narrator';
import { PANEL_CLOSED } from '../campaign/leaveAsk';
import type { WorldSounds } from '../sounds/world';
import type { HeistMusic } from '../music/heistMusic';
import type { ControlsOnPage } from '../player/controlsOnPage';
import { element } from './element';

/** The panel itself, and its buttons. */
export function createPanel() {
  // The cog's panel closes by the cog, by a press anywhere else, by Esc, and when something in it has been chosen.
  const [cog, panel] = [element<HTMLButtonElement>('#cog'), element('#controls')];
  function openPanel(isOpen: boolean) {
    panel.hidden = !isOpen;
    if (!isOpen) panel.dispatchEvent(new Event(PANEL_CLOSED));
    cog.setAttribute('aria-expanded', String(isOpen));
  }
  cog.addEventListener('click', () => {
    openPanel(panel.hidden !== false);
    cog.blur();
  });
  document.addEventListener('pointerdown', ({ target }) => { if (!element('#options').contains(target as Node)) openPanel(false); }, { capture: true });
  window.addEventListener('keydown', ({ key }) => { if (key === 'Escape') openPanel(false); });

  /** Buttons give the keyboard back to the walk, or the space bar and Enter would press them again. */
  const onPress = (button: HTMLButtonElement, act: () => void) => button.addEventListener('click', () => {
    button.blur();
    openPanel(false);
    act();
  });

  return { cog, panel, openPanel, onPress };
}

/** What the settings in it need of the page. */
export interface ChoicesTools extends Pick<ControlsOnPage, 'settings' | 'set' | 'page'> {
  heistMusic: HeistMusic;
  sounds: WorldSounds;
  narrator: Narrator;
  onPress(button: HTMLButtonElement, act: () => void): void;
}

/** The sliders, the sounds, first person or third, and the full screen. */
export function setUpChoices({ settings, set, page, heistMusic, sounds, narrator, onPress }: ChoicesTools) {
  const fullScreen = element<HTMLButtonElement>('#full-screen');
  // The sensitivities. A slider moves by hundredths, as it says.
  for (const name of ['look', 'move'] as const) {
    const [slider, says] = [element<HTMLInputElement>(`#${name}-sensitivity`), element(`#${name}-percent`)];
    [slider.min, slider.max] = LIMITS[name].map((share) => String(Math.round(share * 100)));
    const show = () => { says.textContent = `${Math.round(settings[name] * 100)}%`; };
    slider.valueAsNumber = Math.round(settings[name] * 100);
    show();
    slider.addEventListener('input', () => {
      set({ [name]: slider.valueAsNumber / 100 });
      show();
    });
  }
  setUpTurnedSliders(element('#sensitivities'), page);
  setUpSoundControls(element('#music-kind'), 'music', heistMusic);
  setUpSoundControls(element('#music-kind'), 'sounds', sounds);
  setUpNarratorControls(element('#music-kind'), narrator);
  element('#heist').addEventListener('click', ({ target }) => { if (!(target as Element).closest('button')) narrator.again(); });
  setUpTurnedSliders(element('#music-kind'), page);
  const invertUp = element<HTMLInputElement>('#invert-up');
  invertUp.checked = settings.isUpInverted;
  invertUp.addEventListener('change', () => set({ isUpInverted: invertUp.checked }));
  // First person or third, as kept on the device.
  for (const choice of document.querySelectorAll<HTMLInputElement>('#view-kind input')) {
    choice.checked = choice.value === settings.view;
    choice.addEventListener('change', () => {
      if (!choice.checked) return;
      set({ view: choice.value as ViewKind });
      choice.blur();
    });
  }
  // The keys walk again once a slider has been let go.
  for (const input of document.querySelectorAll<HTMLInputElement>('#sensitivities input')) input.addEventListener('change', () => input.blur());

  // iPhones have no full screen for a page, so there the button stays hidden.
  fullScreen.hidden = !document.fullscreenEnabled;
  // There a page on the home screen has it instead. Only Safari has `standalone`, which is false in the browser itself.
  const HINT_READ = 'castle full-screen hint read';
  /** A browser that keeps nothing (a private window, say) shows the hint at each visit. */
  const hintIsRead = () => { try { return localStorage.getItem(HINT_READ) !== null; } catch { return false; } };
  const hint = element('#full-screen-hint');
  hint.hidden = document.fullscreenEnabled || (navigator as { standalone?: boolean }).standalone !== false || hintIsRead();
  element('#hint-read').addEventListener('click', () => {
    hint.hidden = true;
    try { localStorage.setItem(HINT_READ, ''); } catch { /* It is hidden for this visit. */ }
  });
  onPress(fullScreen, async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
    // Where the browser allows it, hold the page sideways. TypeScript's own list leaves `lock` out.
    await (screen.orientation as { lock?: (way: string) => Promise<void> } | undefined)?.lock?.('landscape').catch(() => {});
  });
  document.addEventListener('fullscreenchange', () => {
    fullScreen.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen';
  });
}
