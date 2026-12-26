import type { Colour } from './colour';
import type { Season, Weather } from './settings';

/** The clear sky's colours, from the horizon to straight up. */
export interface Gradient { horizon: Colour; middle: Colour; zenith: Colour }

export const NIGHT: Gradient = { horizon: 0x1a2740, middle: 0x0f1930, zenith: 0x070c1c };
/** Well after sunset or before sunrise. */
export const TWILIGHT: Gradient = { horizon: 0x5d6188, middle: 0x35436f, zenith: 0x1a2650 };

export interface SeasonPalette {
  day: Gradient;
  /** As the sun crosses the horizon, away from the sun; `glow` is the colour round the sun itself. */
  dawn: Gradient & { glow: Colour };
  dusk: Gradient & { glow: Colour };
  /** Sunlight once the sun is well up. */
  sunlight: Colour;
  /** What the ground throws back up. */
  ground: Colour;
  /** How far one can see, against the weather's usual distance. */
  clearness: number;
}

export const SEASON_PALETTES: Record<Season, SeasonPalette> = {
  spring: {
    day: { horizon: 0xd3e6ee, middle: 0x8fc0e2, zenith: 0x4a8fcb },
    dawn: { horizon: 0xf0c2bb, middle: 0xa9aed0, zenith: 0x5a76ad, glow: 0xffb48c },
    dusk: { horizon: 0xe9b3a6, middle: 0x9a97c2, zenith: 0x4d639c, glow: 0xff9d6b },
    sunlight: 0xfff4df, ground: 0x7e8468, clearness: 1,
  },
  summer: {
    day: { horizon: 0xe6e6d6, middle: 0x86bce0, zenith: 0x2f7cc4 },
    dawn: { horizon: 0xf3c9a4, middle: 0xb3b3c4, zenith: 0x5c80b2, glow: 0xffbe78 },
    dusk: { horizon: 0xefa982, middle: 0xa887ac, zenith: 0x4c5c9a, glow: 0xff8a45 },
    sunlight: 0xffeecb, ground: 0x8c8660, clearness: 0.8,
  },
  autumn: {
    day: { horizon: 0xefe0c2, middle: 0xa3c0d2, zenith: 0x4d86b8 },
    dawn: { horizon: 0xeebd94, middle: 0xb0a3b4, zenith: 0x5d709c, glow: 0xffa95c },
    dusk: { horizon: 0xe79a68, middle: 0xa17a94, zenith: 0x463f78, glow: 0xff7a2e },
    sunlight: 0xffdfa6, ground: 0x8f7a56, clearness: 0.9,
  },
  winter: {
    day: { horizon: 0xe9f0f4, middle: 0xb9d3e5, zenith: 0x7badd3 },
    dawn: { horizon: 0xeccfd3, middle: 0xb3bfda, zenith: 0x6f8dbb, glow: 0xffc7ae },
    dusk: { horizon: 0xdcb4c0, middle: 0x9aa2cb, zenith: 0x5468a2, glow: 0xffa58a },
    sunlight: 0xfff3e4, ground: 0x8b8d8c, clearness: 1.15,
  },
};

export interface WeatherPalette {
  /** By day, what hides the clear sky, and how much of it is hidden (0 to 1). */
  veil: { horizon: Colour; zenith: Colour; amount: number };
  /** Clouds, or darker and lighter bands in a covered sky: how much of the sky, how strongly, and in what colour by day. */
  clouds: { cover: number; strength: number; colour: Colour };
  /** How much of the sun, moon and stars shows through (0 to 1). */
  seeThrough: number;
  /** The strength of direct light and of light from the whole sky, against a clear day. */
  direct: number;
  ambient: number;
  /** Where the fog begins and where it hides everything, in grid units, and how high up the sky it reaches, in degrees. */
  fog: { near: number; far: number; height: number };
  /** How hard the wind blows, 0 to 1. */
  wind: number;
}

export const WEATHER_PALETTES: Record<Weather, WeatherPalette> = {
  clear: {
    veil: { horizon: 0xffffff, zenith: 0xffffff, amount: 0 },
    clouds: { cover: 0.3, strength: 0.6, colour: 0xffffff },
    seeThrough: 1, direct: 1, ambient: 1, fog: { near: 250, far: 1600, height: 0 }, wind: 0.4,
  },
  hazy: {
    veil: { horizon: 0xeee6d3, zenith: 0xb9c8d0, amount: 0.65 },
    clouds: { cover: 0.25, strength: 0.25, colour: 0xfffaf0 },
    seeThrough: 0.75, direct: 0.7, ambient: 0.95, fog: { near: 30, far: 480, height: 4 }, wind: 0.15,
  },
  overcast: {
    veil: { horizon: 0xc9cdd0, zenith: 0x9ca4ab, amount: 0.94 },
    clouds: { cover: 0.75, strength: 0.45, colour: 0x858d95 },
    seeThrough: 0, direct: 0.14, ambient: 0.8, fog: { near: 110, far: 900, height: 3 }, wind: 0.5,
  },
  mist: {
    veil: { horizon: 0xd2d6d7, zenith: 0xbcc5ca, amount: 0.92 },
    clouds: { cover: 0, strength: 0, colour: 0xffffff },
    seeThrough: 0.3, direct: 0.25, ambient: 0.85, fog: { near: 3, far: 70, height: 20 }, wind: 0.04,
  },
  rain: {
    veil: { horizon: 0xa3acb2, zenith: 0x717b84, amount: 0.95 },
    clouds: { cover: 0.8, strength: 0.5, colour: 0x5a646d },
    seeThrough: 0, direct: 0.07, ambient: 0.6, fog: { near: 20, far: 340, height: 9 }, wind: 0.65,
  },
  storm: {
    veil: { horizon: 0x667267, zenith: 0x36413e, amount: 0.97 },
    clouds: { cover: 0.85, strength: 0.75, colour: 0x222a29 },
    seeThrough: 0, direct: 0.03, ambient: 0.38, fog: { near: 12, far: 260, height: 9 }, wind: 1,
  },
  snow: {
    veil: { horizon: 0xe6eaed, zenith: 0xc6ccd2, amount: 0.95 },
    clouds: { cover: 0.7, strength: 0.4, colour: 0xb4bbc3 },
    seeThrough: 0, direct: 0.12, ambient: 1, fog: { near: 6, far: 170, height: 12 }, wind: 0.3,
  },
};
