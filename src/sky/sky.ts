import { mixColours, smoothStep, type Colour } from './colour';
import { NIGHT, SEASON_PALETTES, TWILIGHT, WEATHER_PALETTES, type Gradient } from './palette';
import type { Season, SkySettings, TimeOfDay } from './settings';
import { altitudeOf, sunDirection, wrapHour, type Direction } from './sun';

/** A sky and the light it gives, as plain data. Distances are in grid units (2 m). */
export interface Sky {
  /** The time of year, for what grows. */
  season: Season;
  /** Whether snow lies on the land: in winter, unless it rains. */
  hasSnow: boolean;
  gradient: Gradient;
  sun: Disc & {
    /** The brighter sky round the sun: its colour, and how strong it is (0 to 1). */
    glow: { colour: Colour; strength: number };
  };
  /** Always full, and opposite the sun, so it rises as the sun sets. */
  moon: Disc;
  /** How brightly the stars show, 0 to 1. */
  stars: number;
  /** `cover` is how much of the sky they fill and `strength` how solid they are, both 0 to 1. */
  clouds: { cover: number; strength: number; colour: Colour };
  /** From `near`, things fade into `colour`; from `far` on, nothing else is seen. The colour is the sky's at the horizon. */
  fog: { colour: Colour; near: number; far: number; /** Up to this many degrees, the sky is the fog's colour. */ height: number };
  /** The one light with a direction, for shadows and light shafts: the sun, or the moon once the sun is down. */
  direct: { source: 'sun' | 'moon'; direction: Direction; colour: Colour; strength: number };
  /** Light from everywhere: from the sky above, and thrown back by the ground below. */
  ambient: { sky: Colour; ground: Colour; strength: number };
  /** How hard the wind blows, 0 to 1: still in mist, a gale in a storm. */
  wind: number;
}

export interface Disc {
  direction: Direction;
  colour: Colour;
  /** Its radius as seen, in degrees. Both are drawn larger than life. */
  radius: number;
  /** How clearly its disc shows, 0 to 1. */
  visibility: number;
}

/** Strengths are for Three.js lights, with a white wall at about full brightness at a clear noon. */
const SUN_STRENGTH = 3.2;
const MOON_STRENGTH = 0.6;
const AMBIENT_STRENGTH = { day: 2.3, night: 0.9 };

const NIGHT_CLOUD = 0x141b2a;
const LOW_SUN = 0xff9a55;
const MOONLIGHT = 0xb4c8f0;

/** The clear sky's colours, by how high the sun is: each stop is the sun's altitude in degrees, lowest first. */
function clearGradient(altitude: number, edge: Gradient, day: Gradient): Gradient {
  const stops: [number, Gradient][] = [
    [-15, NIGHT], [-7, TWILIGHT], [0, edge], [7, mixGradients(edge, day, 0.65)], [16, day],
  ];
  const next = stops.findIndex(([at]) => altitude < at);
  if (next === 0) return NIGHT;
  if (next === -1) return day;
  const [[from, a], [to, b]] = [stops[next - 1], stops[next]];
  return mixGradients(a, b, (altitude - from) / (to - from));
}

const mixGradients = (a: Gradient, b: Gradient, t: number): Gradient => ({
  horizon: mixColours(a.horizon, b.horizon, t),
  middle: mixColours(a.middle, b.middle, t),
  zenith: mixColours(a.zenith, b.zenith, t),
});

/** The same settings always give the same sky, and nearby hours give nearly the same one. */
export function createSky({ hour, season, weather }: SkySettings): Sky {
  const palette = SEASON_PALETTES[season];
  const { veil, clouds, seeThrough, direct, ambient, fog, wind } = WEATHER_PALETTES[weather];
  const sunward = sunDirection(hour, season);
  const moonward: Direction = { x: -sunward.x, y: -sunward.y, z: -sunward.z };
  const altitude = altitudeOf(sunward);
  // Morning and evening take different colours. They meet at noon and midnight, where neither shows.
  const edge = wrapHour(hour) < 12 ? palette.dawn : palette.dusk;

  const daylight = smoothStep(-10, 12, altitude);
  /** 1 as the sun crosses the horizon, 0 well above or below. */
  const lowSun = smoothStep(-10, 0, altitude) * (1 - smoothStep(0, 14, altitude));
  /** A colour given for daytime, as it looks now. Some of the sunrise or sunset gets through even a covered sky. */
  const atThisHour = (byDay: Colour, warmth: number) =>
    mixColours(mixColours(NIGHT_CLOUD, byDay, 0.1 + 0.9 * daylight), edge.glow, lowSun * warmth);

  const [low, high] = [atThisHour(veil.horizon, 0.18), atThisHour(veil.zenith, 0.05)];
  const gradient = mixGradients(
    clearGradient(altitude, edge, palette.day),
    { horizon: low, middle: mixColours(low, high, 0.6), zenith: high },
    veil.amount,
  );

  const sunColour = mixColours(LOW_SUN, palette.sunlight, smoothStep(0, 16, altitude));
  // Each light is out before the other takes over, so that shadows never jump.
  const sunStrength = SUN_STRENGTH * smoothStep(0, 16, altitude) ** 0.6;
  const moonStrength = MOON_STRENGTH * smoothStep(0, 14, -altitude);
  const isDay = altitude > 0;

  return {
    season,
    hasSnow: season === 'winter' && weather !== 'rain' && weather !== 'storm',
    gradient,
    sun: {
      direction: sunward,
      colour: mixColours(sunColour, 0xffffff, 0.5),
      radius: 1.3,
      visibility: seeThrough,
      glow: {
        colour: mixColours(edge.glow, palette.sunlight, smoothStep(2, 18, altitude)),
        strength: smoothStep(-12, 0, altitude) * (0.45 + 0.5 * lowSun) * (0.08 + 0.92 * seeThrough),
      },
    },
    moon: { direction: moonward, colour: 0xf1f0e4, radius: 1.5, visibility: seeThrough * smoothStep(3, -5, altitude) },
    stars: seeThrough * smoothStep(-6, -14, altitude),
    clouds: { cover: clouds.cover, strength: clouds.strength, colour: atThisHour(clouds.colour, 0.55 * Math.max(seeThrough, 0.2)) },
    fog: { colour: gradient.horizon, near: fog.near * palette.clearness, far: fog.far * palette.clearness, height: fog.height },
    direct: {
      source: isDay ? 'sun' : 'moon',
      direction: isDay ? sunward : moonward,
      colour: isDay ? sunColour : MOONLIGHT,
      strength: (isDay ? sunStrength : moonStrength) * direct,
    },
    ambient: {
      sky: mixColours(gradient.middle, 0xffffff, 0.45),
      ground: mixColours(atThisHour(palette.ground, 0.2), gradient.horizon, weather === 'snow' ? 0.8 : 0.25),
      strength: (AMBIENT_STRENGTH.night + (AMBIENT_STRENGTH.day - AMBIENT_STRENGTH.night) * daylight) * ambient,
    },
    wind,
  };
}

/** What an hour is called, by where the sun is. */
export function timeOfDayAt(hour: number, season: SkySettings['season']): TimeOfDay {
  const time = wrapHour(hour);
  const altitude = altitudeOf(sunDirection(time, season));
  if (altitude < -7) return 'night';
  if (altitude < 8) return time < 12 ? 'dawn' : 'dusk';
  if (time < 11) return 'morning';
  return time <= 13 ? 'noon' : 'afternoon';
}
