import { createRng } from '../rng';
import { sunriseHour } from './sun';

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];

export const WEATHERS = ['clear', 'hazy', 'overcast', 'mist', 'rain', 'storm', 'snow'] as const;
export type Weather = (typeof WEATHERS)[number];

export const TIMES_OF_DAY = ['night', 'dawn', 'morning', 'noon', 'afternoon', 'dusk'] as const;
export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

export interface SkySettings {
  /** By the sun: 12 is when it is highest. Any number, taken modulo 24. */
  hour: number;
  season: Season;
  weather: Weather;
}

/** The hour that stands for a time of day. Dawn and dusk come earlier or later with the season; night is midnight. */
export function hourOf(time: TimeOfDay, season: Season): number {
  // Just after the sun has risen, so that dawn has a sun in it; dusk is its mirror image in the evening.
  const dawn = sunriseHour(season) + 0.1;
  switch (time) {
    case 'night': return 0;
    case 'dawn': return dawn;
    case 'morning': return (dawn + 12) / 2;
    case 'noon': return 12;
    case 'afternoon': return 24 - (dawn + 12) / 2;
    case 'dusk': return 24 - dawn;
  }
}

/** How likely each weather is to be picked. Snow is only picked in winter. */
const CHANCES: Record<Weather, number> = { clear: 5, hazy: 2, overcast: 2, mist: 2, rain: 2, storm: 1, snow: 4 };

/** Fills in whatever `asked` leaves out. The same seed and the same `asked` always give the same settings. */
export function pickSkySettings(seed: number, asked: Partial<SkySettings> = {}): SkySettings {
  const rng = createRng(seed);
  // All three are drawn every time, so that asking for one does not change how the others are picked.
  const [seasonDraw, weatherDraw, timeDraw] = [rng(), rng(), rng()];
  const season = asked.season ?? (asked.weather === 'snow' ? 'winter' : SEASONS[Math.floor(seasonDraw * SEASONS.length)]);
  const time = TIMES_OF_DAY[Math.floor(timeDraw * TIMES_OF_DAY.length)];
  return { hour: asked.hour ?? hourOf(time, season), season, weather: asked.weather ?? pickWeather(weatherDraw, season) };
}

function pickWeather(draw: number, season: Season): Weather {
  const possible = WEATHERS.filter((weather) => weather !== 'snow' || season === 'winter');
  let left = draw * possible.reduce((sum, weather) => sum + CHANCES[weather], 0);
  return possible.find((weather) => (left -= CHANCES[weather]) < 0) ?? 'clear';
}
