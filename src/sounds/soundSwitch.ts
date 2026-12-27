// A switch and a volume, kept on the device: the music's and the sounds', in the cog.

export interface SoundSettings {
  readonly isOn: boolean;
  /** From 0 to 1. */
  readonly volume: number;
}
export const DEFAULT_SOUND: SoundSettings = { isOn: true, volume: 0.7 };
export type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Whatever is kept, or was once, gives settings that work. */
export function readSound(store: Store, key: string): SoundSettings {
  let kept: { isOn?: unknown; volume?: unknown } = {};
  try {
    kept = Object(JSON.parse(store.getItem(key) ?? '{}'));
  } catch { /* A private window may keep nothing, and what is kept may be anything. */ }
  const { isOn, volume } = kept;
  return { isOn: isOn !== false, volume: typeof volume === 'number' && volume >= 0 && volume <= 1 ? volume : DEFAULT_SOUND.volume };
}

export function saveSound(store: Store, key: string, settings: SoundSettings): void {
  try {
    store.setItem(key, JSON.stringify(settings));
  } catch { /* It holds for this visit. */ }
}

/** The switch `#<name>-on`, the volume `#<name>-volume` and its words, in the cog. */
export function setUpSoundControls(area: HTMLElement, name: string, sound: { readonly settings: SoundSettings; set(change: Partial<SoundSettings>): void }): void {
  const [tick, slider, says] = [area.querySelector<HTMLInputElement>(`#${name}-on`)!, area.querySelector<HTMLInputElement>(`#${name}-volume`)!, area.querySelector(`[for="${name}-volume"] output`)!];
  const show = () => {
    const { isOn, volume } = sound.settings;
    tick.checked = isOn;
    slider.disabled = !isOn;
    slider.valueAsNumber = Math.round(volume * 100);
    says.textContent = isOn ? `${Math.round(volume * 100)}%` : 'off';
  };
  tick.addEventListener('change', () => {
    sound.set({ isOn: tick.checked });
    show();
    // The keys walk again.
    tick.blur();
  });
  slider.addEventListener('input', () => {
    sound.set({ volume: slider.valueAsNumber / 100 });
    show();
  });
  slider.addEventListener('change', () => slider.blur());
  show();
}
