// The wind, and the birds by day and the owl by night, from the sky: plain numbers, and a schedule that is the same for
// the same seed.
import { createRng } from '../rng';
import type { SkySettings, Weather } from '../sky/settings';
import { sunriseHour, wrapHour } from '../sky/sun';
import type { EffectName } from './effects';
import type { Spot } from './places';

export type BirdName = Extract<EffectName, 'blackbird' | 'sparrows' | 'rook' | 'owl' | 'owl calls'>;

/** Which birds there are, and how many seconds there are between one's calls and its next, about. */
export function birdsIn({ hour, season, weather }: SkySettings): Partial<Record<BirdName, number>> {
  if (weather === 'storm') return {};
  // Few sing in the rain, or through a mist.
  const seldom = weather === 'rain' ? 3 : weather === 'snow' || weather === 'mist' ? 1.8 : 1;
  const sunrise = sunriseHour(season);
  const now = wrapHour(hour);
  const fromEdge = Math.min(Math.abs(now - sunrise), Math.abs(now - (24 - sunrise)));
  const every = (seconds: number) => seconds * seldom;
  if (now < sunrise - 0.7 || now > 24 - sunrise + 0.7) return { owl: every(38), 'owl calls': every(55) };
  if (season === 'winter') return { rook: every(35), sparrows: every(45) };
  // The blackbird has the dawn and the dusk almost to itself, and by autumn it has stopped singing.
  if (season === 'autumn') return { rook: every(24), sparrows: every(26) };
  if (fromEdge < 1.2) return { blackbird: every(8), sparrows: every(30) };
  return { blackbird: every(22), sparrows: every(17), rook: every(60) };
}

export interface Call { readonly name: BirdName; readonly at: Spot }

/** Gives the calls of the next `seconds`, with places round about where the player is. */
export function createBirds(sky: SkySettings, seed: number): (seconds: number, near: Spot) => Call[] {
  const rng = createRng(seed);
  const wait = (every: number) => every * (0.35 + 1.3 * rng());
  const birds = Object.entries(birdsIn(sky)).map(([name, every]) => ({ name: name as BirdName, every, left: every * rng(), at: undefined as Spot | undefined }));
  return (seconds, near) => birds.flatMap((bird) => {
    bird.left -= seconds;
    if (bird.left > 0) return [];
    bird.left = wait(bird.every);
    // It stays on its perch for a while, unless the player has left it behind.
    if (!bird.at || rng() < 0.3 || Math.hypot(bird.at.x - near.x, bird.at.z - near.z) > 45) {
      const [way, far] = [2 * Math.PI * rng(), 9 + 16 * rng()];
      bird.at = { x: near.x + far * Math.cos(way), y: near.y + 2 + 4 * rng(), z: near.z + far * Math.sin(way) };
    }
    return [{ name: bird.name, at: bird.at }];
  });
}

/** How loud the wind is, 0 to 1, `up` grid units over the castle's ground: it is on the wall-walk and the towers that it is heard. */
export function windLoudness(wind: number, up: number, isIndoors: boolean): number {
  const height = 0.3 + 0.7 * Math.min(1, Math.max(0, up) / 8);
  return wind ** 1.2 * height * (isIndoors ? 0.22 : 1);
}

/** How hard it rains, 0 to 1. Snow falls without a sound. */
export const RAIN: Readonly<Partial<Record<Weather, number>>> = { rain: 0.55, storm: 1 };

/** Seconds between one thunder and the next in a storm, at the least and the most, and how loud it is, from far to near. */
const THUNDERS = { every: [14, 48], loud: [0.35, 1] } as const;
export interface Thunder { readonly loud: number; /** From -1, left, to 1. */ readonly side: number; readonly pitch: number }

/** Gives the thunder of the next `seconds`, if there is any. */
export function createThunder(weather: Weather, seed: number): (seconds: number) => Thunder | undefined {
  if (weather !== 'storm') return () => undefined;
  const rng = createRng(seed + 77);
  const between = ([low, high]: readonly [number, number]) => low + rng() * (high - low);
  // Not at once, as the castle comes into sight.
  let left = 5 + 20 * rng();
  return (seconds) => {
    left -= seconds;
    if (left > 0) return undefined;
    left = between(THUNDERS.every);
    const loud = between(THUNDERS.loud);
    // The nearer, the sharper.
    return { loud, side: 1.2 * (rng() - 0.5), pitch: 0.8 + 0.35 * loud };
  };
}
