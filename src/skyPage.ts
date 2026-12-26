import { createSkyView } from './render/skyView';
import { hourOf, pickSkySettings, SEASONS, WEATHERS, type SkySettings } from './sky/settings';
import { createSky, timeOfDayAt, type Sky } from './sky/sky';

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const controls = find('#controls');
const view = createSkyView(find<HTMLCanvasElement>('#view'), () => window.innerHeight - controls.getBoundingClientRect().top);
const hourSlider = find<HTMLInputElement>('#hour');
const clock = find<HTMLOutputElement>('#clock');
const seasonMenu = find<HTMLSelectElement>('#season');
const weatherMenu = find<HTMLSelectElement>('#weather');
const faceLight = find<HTMLButtonElement>('#face-light');

const capitalised = (word: string) => word[0].toUpperCase() + word.slice(1);
for (const season of SEASONS) seasonMenu.add(new Option(capitalised(season), season));
for (const weather of WEATHERS) weatherMenu.add(new Option(capitalised(weather), weather));

let settings: SkySettings;
let sky: Sky;
/** At night the moon; at dawn and dusk still the sun, even just below the horizon, for the glow round it. */
const isNight = () => timeOfDayAt(settings.hour, settings.season) === 'night';

function show(next: SkySettings) {
  settings = next;
  sky = createSky(settings);
  view.show(sky);
  const { hour, season, weather } = settings;
  hourSlider.value = String(hour);
  seasonMenu.value = season;
  weatherMenu.value = weather;
  const minutes = Math.round(hour * 60) % (24 * 60);
  const twoDigits = (n: number) => String(n).padStart(2, '0');
  clock.textContent = `${twoDigits(Math.floor(minutes / 60))}:${twoDigits(minutes % 60)} ${capitalised(timeOfDayAt(hour, season))}`;
  hourSlider.setAttribute('aria-valuetext', clock.textContent);
  faceLight.textContent = isNight() ? 'Face the moon' : 'Face the sun';
}

/** The address holds the settings, so that a link opens the same sky. */
function remember() {
  const { hour, season, weather } = settings;
  history.replaceState(null, '', `#${new URLSearchParams({ hour: hour.toFixed(2), season, weather })}`);
}

/** Whatever the address does not say, or says wrongly, is as on a first visit. */
function addressed(): SkySettings {
  const address = new URLSearchParams(location.hash.slice(1));
  const season = SEASONS.find((name) => name === address.get('season')) ?? 'autumn';
  const hour = parseFloat(address.get('hour') ?? '');
  return {
    hour: hour >= 0 && hour <= 24 ? hour : hourOf('dusk', season),
    season,
    weather: WEATHERS.find((name) => name === address.get('weather')) ?? 'clear',
  };
}

hourSlider.addEventListener('input', () => show({ ...settings, hour: Number(hourSlider.value) }));
// Only once the slider is let go: Safari allows an address to change 100 times in 30 seconds.
hourSlider.addEventListener('change', remember);
seasonMenu.addEventListener('change', () => { show({ ...settings, season: seasonMenu.value as SkySettings['season'] }); remember(); });
weatherMenu.addEventListener('change', () => { show({ ...settings, weather: weatherMenu.value as SkySettings['weather'] }); remember(); });
find('#random').addEventListener('click', () => { show(pickSkySettings(Math.floor(Math.random() * 1_000_000))); remember(); });
faceLight.addEventListener('click', () => view.face((isNight() ? sky.moon : sky.sun).direction));
window.addEventListener('hashchange', () => show(addressed()));
show(addressed());
