import { pickSkySettings, SEASONS, WEATHERS, type SkySettings } from './sky/settings';
import { createSky, timeOfDayAt, type Sky } from './sky/sky';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const capitalised = (word: string) => word[0].toUpperCase() + word.slice(1);

/** Runs a page's time slider, season and weather menus and Random button. The page's address holds the settings, so a link opens the same sky. */
export function createSkyControls(first: SkySettings, show: (sky: Sky) => void): void {
  const hourSlider = find<HTMLInputElement>('#hour');
  const clock = find<HTMLOutputElement>('#clock');
  const seasonMenu = find<HTMLSelectElement>('#season');
  const weatherMenu = find<HTMLSelectElement>('#weather');
  for (const season of SEASONS) seasonMenu.add(new Option(capitalised(season), season));
  for (const weather of WEATHERS) weatherMenu.add(new Option(capitalised(weather), weather));

  let settings: SkySettings;
  function set(next: SkySettings) {
    settings = next;
    show(createSky(settings));
    const { hour, season, weather } = settings;
    hourSlider.value = String(hour);
    seasonMenu.value = season;
    weatherMenu.value = weather;
    const minutes = Math.round(hour * 60) % (24 * 60);
    const twoDigits = (n: number) => String(n).padStart(2, '0');
    clock.textContent = `${twoDigits(Math.floor(minutes / 60))}:${twoDigits(minutes % 60)} ${capitalised(timeOfDayAt(hour, season))}`;
    hourSlider.setAttribute('aria-valuetext', clock.textContent);
  }

  function remember() {
    const { hour, season, weather } = settings;
    history.replaceState(null, '', `#${new URLSearchParams({ hour: hour.toFixed(2), season, weather })}`);
  }

  /** Whatever the address does not say, or says wrongly, is as on a first visit. */
  function addressed(): SkySettings {
    const address = new URLSearchParams(location.hash.slice(1));
    const hour = parseFloat(address.get('hour') ?? '');
    return {
      hour: hour >= 0 && hour <= 24 ? hour : first.hour,
      season: SEASONS.find((name) => name === address.get('season')) ?? first.season,
      weather: WEATHERS.find((name) => name === address.get('weather')) ?? first.weather,
    };
  }

  hourSlider.addEventListener('input', () => set({ ...settings, hour: Number(hourSlider.value) }));
  // Only once the slider is let go: Safari allows an address to change 100 times in 30 seconds.
  hourSlider.addEventListener('change', remember);
  seasonMenu.addEventListener('change', () => { set({ ...settings, season: seasonMenu.value as SkySettings['season'] }); remember(); });
  weatherMenu.addEventListener('change', () => { set({ ...settings, weather: weatherMenu.value as SkySettings['weather'] }); remember(); });
  find('#random').addEventListener('click', () => { set(pickSkySettings(Math.floor(Math.random() * 1_000_000))); remember(); });
  window.addEventListener('hashchange', () => set(addressed()));
  set(addressed());
}
