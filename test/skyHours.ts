// Hours of the day in every season, well clear of sunrise and sunset, and whether it is night then.
import { SEASONS } from '../src/sky/settings';
import { sunriseHour } from '../src/sky/sun';

export const HOURS_TRIED = SEASONS.flatMap((season) => Array.from({ length: 24 }, (_, hour) => ({ hour, season, up: sunriseHour(season) }))
  .filter(({ hour, up }) => Math.abs(hour - up) > 1 && Math.abs(hour - (24 - up)) > 1)
  .map(({ hour, up, ...rest }) => ({ hour, ...rest, isNight: hour < up || hour > 24 - up })));
