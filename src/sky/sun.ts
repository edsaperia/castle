import type { Season } from './settings';

/** A direction of length 1 in plan coordinates: x is east, y is north and z is up, as in the castle's plans. */
export interface Direction { x: number; y: number; z: number }

const RADIANS = Math.PI / 180;
/** Degrees north: northern mid-latitudes, such as the south of England. */
const LATITUDE = 50;
/** How far the sun stands north of the equator, in degrees. Spring and autumn are a few weeks into the season, so they differ. */
const DECLINATION: Record<Season, number> = { spring: 9, summer: 21, autumn: -9, winter: -21 };

/** Any hour as one from 0 up to 24. */
export const wrapHour = (hour: number): number => ((hour % 24) + 24) % 24;

/** Where the sun is, below the horizon included. */
export function sunDirection(hour: number, season: Season): Direction {
  const turn = (wrapHour(hour) - 12) * 15 * RADIANS;
  const [latitude, declination] = [LATITUDE * RADIANS, DECLINATION[season] * RADIANS];
  return {
    x: -Math.cos(declination) * Math.sin(turn),
    y: Math.cos(latitude) * Math.sin(declination) - Math.sin(latitude) * Math.cos(declination) * Math.cos(turn),
    z: Math.sin(latitude) * Math.sin(declination) + Math.cos(latitude) * Math.cos(declination) * Math.cos(turn),
  };
}

/** Degrees above the horizon, or below it when negative. */
export const altitudeOf = ({ z }: Direction): number => Math.asin(Math.max(-1, Math.min(1, z))) / RADIANS;

/** The hour the sun comes up; it goes down at 24 less this. */
export function sunriseHour(season: Season): number {
  const turn = Math.acos(-Math.tan(LATITUDE * RADIANS) * Math.tan(DECLINATION[season] * RADIANS));
  return 12 - turn / RADIANS / 15;
}
