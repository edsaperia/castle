import { describe, expect, it } from 'vitest';
import { mixColours } from '../src/sky/colour';
import { hourOf, pickSkySettings, SEASONS, TIMES_OF_DAY, WEATHERS, type Season, type SkySettings, type Weather } from '../src/sky/settings';
import { createSky, timeOfDayAt } from '../src/sky/sky';
import { altitudeOf, sunDirection, sunriseHour } from '../src/sky/sun';

const sky = (hour: number, season: Season = 'spring', weather: Weather = 'clear') => createSky({ hour, season, weather });
const altitude = (hour: number, season: Season) => altitudeOf(sunDirection(hour, season));
const channels = (colour: number) => [colour >> 16, (colour >> 8) & 255, colour & 255];
const brightness = (colour: number) => channels(colour).reduce((a, b) => a + b) / 3;

describe('the settings on offer', () => {
  it('are the seasons, weathers and times of day asked for', () => {
    expect(SEASONS).toEqual(['spring', 'summer', 'autumn', 'winter']);
    expect(WEATHERS).toEqual(['clear', 'hazy', 'overcast', 'mist', 'rain', 'storm', 'snow']);
    expect(TIMES_OF_DAY).toEqual(['night', 'dawn', 'morning', 'noon', 'afternoon', 'dusk']);
  });
});

describe('the sun', () => {
  it('stands at the height a place 50° north gives it at noon', () => {
    // 90° less the latitude, plus how far north of the equator the sun is.
    expect(altitude(12, 'spring')).toBeCloseTo(49);
    expect(altitude(12, 'summer')).toBeCloseTo(61);
    expect(altitude(12, 'autumn')).toBeCloseTo(31);
    expect(altitude(12, 'winter')).toBeCloseTo(19);
  });

  it.each(SEASONS)('is highest at noon and below the horizon at night in %s', (season) => {
    for (let hour = 0; hour < 24; hour += 0.25) {
      if (hour !== 12) expect(altitude(hour, season)).toBeLessThan(altitude(12, season));
    }
    for (const hour of [22, 23, 0, 1, 2]) expect(altitude(hour, season)).toBeLessThan(0);
  });

  it('rises in the east, stands in the south at noon and sets in the west', () => {
    for (const season of SEASONS) {
      expect(sunDirection(9, season).x).toBeGreaterThan(0.5);
      expect(sunDirection(12, season).x).toBeCloseTo(0);
      expect(sunDirection(12, season).y).toBeLessThan(0);
      expect(sunDirection(15, season).x).toBeLessThan(-0.5);
    }
  });

  it('is up for about 16 hours in summer and 8 in winter', () => {
    const dayLength = (season: Season) => 24 - 2 * sunriseHour(season);
    expect(dayLength('summer')).toBeGreaterThan(15.5);
    expect(dayLength('summer')).toBeLessThan(16.5);
    expect(dayLength('winter')).toBeGreaterThan(7.5);
    expect(dayLength('winter')).toBeLessThan(8.5);
    for (const season of SEASONS) expect(altitude(sunriseHour(season), season)).toBeCloseTo(0);
  });

  it('gives a direction of length 1', () => {
    for (const hour of [0, 5.3, 12, 17.9]) {
      const { x, y, z } = sunDirection(hour, 'autumn');
      expect(Math.hypot(x, y, z)).toBeCloseTo(1);
    }
  });
});

describe('the times of day', () => {
  it.each(SEASONS)('are each called by their own name in %s, in the order of the day', (season) => {
    expect(TIMES_OF_DAY.map((time) => timeOfDayAt(hourOf(time, season), season)))
      .toEqual(['night', 'dawn', 'morning', 'noon', 'afternoon', 'dusk']);
    const hours = TIMES_OF_DAY.map((time) => hourOf(time, season));
    expect(hours).toEqual([...hours].sort((a, b) => a - b));
  });
});

describe('the sky', () => {
  it('is the same for the same settings', () => {
    const settings: SkySettings = { hour: 17.25, season: 'autumn', weather: 'hazy' };
    const first = createSky(settings);
    createSky({ hour: 3, season: 'winter', weather: 'snow' });
    expect(createSky(settings)).toEqual(first);
  });

  it('goes round: an hour and the same hour a day before or after are one', () => {
    expect(sky(24)).toEqual(sky(0));
    expect(sky(-5)).toEqual(sky(19));
  });

  it('changes smoothly through the whole day, midnight and noon included', () => {
    // Three minutes at a time.
    for (const season of SEASONS) {
      for (const weather of WEATHERS) {
        for (let step = 0; step < 480; step++) {
          const [a, b] = [sky(step / 20, season, weather), sky((step + 1) / 20, season, weather)];
          const colours = ({ gradient, fog, ambient, clouds }: typeof a) =>
            [gradient.horizon, gradient.middle, gradient.zenith, fog.colour, ambient.sky, ambient.ground, clouds.colour].flatMap(channels);
          const later = colours(b);
          const jump = Math.max(...colours(a).map((value, i) => Math.abs(value - later[i])));
          expect(jump, `${season}, ${weather}, ${step / 20}`).toBeLessThanOrEqual(12);
          expect(Math.abs(a.ambient.strength - b.ambient.strength)).toBeLessThan(0.1);
          expect(Math.abs(a.sun.glow.strength - b.sun.glow.strength)).toBeLessThan(0.1);
          // When the light passes from the sun to the moon, both are nearly out.
          if (a.direct.source !== b.direct.source) expect(Math.max(a.direct.strength, b.direct.strength)).toBeLessThan(0.25);
          else expect(Math.abs(a.direct.strength - b.direct.strength)).toBeLessThan(0.3);
        }
      }
    }
  });

  it('is blue at a clear noon, dark with stars and a moon at night, and orange round the setting sun', () => {
    const [noon, night] = [sky(12), sky(0)];
    const [red, , blue] = channels(noon.gradient.zenith);
    expect(blue).toBeGreaterThan(red + 60);
    expect(noon.stars).toBe(0);
    expect(noon.moon.visibility).toBe(0);
    expect(brightness(night.gradient.zenith)).toBeLessThan(30);
    expect(night.stars).toBe(1);
    expect(night.moon.visibility).toBe(1);
    expect(altitudeOf(night.moon.direction)).toBeGreaterThan(0);
    const [glowRed, , glowBlue] = channels(sky(hourOf('dusk', 'autumn'), 'autumn').sun.glow.colour);
    expect(glowRed).toBeGreaterThan(glowBlue + 100);
  });

  it('is greenish-grey and dark in a storm, and bright white-grey in snow', () => {
    const [red, green, blue] = channels(sky(12, 'summer', 'storm').gradient.zenith);
    expect(green).toBeGreaterThan(red);
    expect(green).toBeGreaterThan(blue);
    expect(green).toBeLessThan(90);
    const snow = channels(sky(12, 'winter', 'snow').gradient.horizon);
    expect(Math.min(...snow)).toBeGreaterThan(220);
    expect(Math.max(...snow) - Math.min(...snow)).toBeLessThan(15);
  });

  it('shows no sun, moon or stars through a covered sky', () => {
    for (const weather of ['overcast', 'rain', 'storm', 'snow'] as const) {
      expect(sky(12, 'spring', weather).sun.visibility).toBe(0);
      expect(sky(0, 'spring', weather).moon.visibility).toBe(0);
      expect(sky(0, 'spring', weather).stars).toBe(0);
    }
  });
});

describe('the light', () => {
  it('comes from the sun by day and the moon by night, always from above', () => {
    expect(sky(12).direct.source).toBe('sun');
    expect(sky(0).direct.source).toBe('moon');
    for (let hour = 0; hour < 24; hour += 0.1) {
      const { source, direction } = sky(hour).direct;
      expect(direction.z).toBeGreaterThanOrEqual(0);
      expect(direction).toEqual(sky(hour)[source].direction);
    }
  });

  it('is dimmer when overcast than when clear, and dimmer still in a storm', () => {
    for (const season of SEASONS) {
      const [clear, overcast, storm] = (['clear', 'overcast', 'storm'] as const).map((weather) => sky(12, season, weather));
      for (const light of ['direct', 'ambient'] as const) {
        expect(overcast[light].strength).toBeLessThan(clear[light].strength);
        expect(storm[light].strength).toBeLessThan(overcast[light].strength);
      }
    }
  });

  it('is much stronger by day than by night', () => {
    expect(sky(12).direct.strength).toBeGreaterThan(4 * sky(0).direct.strength);
    expect(sky(12).ambient.strength).toBeGreaterThan(2 * sky(0).ambient.strength);
  });

  it('is warmer when the sun is low', () => {
    const blueness = (hour: number) => channels(sky(hour).direct.colour)[2];
    expect(blueness(hourOf('dusk', 'spring'))).toBeLessThan(blueness(12) - 80);
  });
});

describe('the fog', () => {
  it('is much closer in mist than in clear weather, and begins before it ends', () => {
    for (const season of SEASONS) {
      expect(sky(12, season, 'mist').fog.far).toBeLessThan(100);
      expect(sky(12, season, 'clear').fog.far).toBeGreaterThan(1000);
      for (const weather of WEATHERS) {
        const { near, far } = sky(12, season, weather).fog;
        expect(near).toBeGreaterThan(0);
        expect(near).toBeLessThan(far);
      }
    }
  });

  it('reaches up the sky when it is thick, and not at all when clear', () => {
    const height = (weather: Weather) => sky(12, 'winter', weather).fog.height;
    expect(height('clear')).toBe(0);
    expect(height('snow')).toBeGreaterThan(5);
    expect(height('mist')).toBeGreaterThan(height('snow'));
  });

  it('is the colour of the sky at the horizon', () => {
    for (const hour of [0, 6, 12, 18]) expect(sky(hour).fog.colour).toBe(sky(hour).gradient.horizon);
  });
});

describe('a sky picked by a seed', () => {
  const picked = Array.from({ length: 400 }, (_, seed) => pickSkySettings(seed));

  it('is the same for the same seed', () => {
    expect(Array.from({ length: 400 }, (_, seed) => pickSkySettings(seed))).toEqual(picked);
  });

  it('comes in every season, weather and time of day', () => {
    expect([...new Set(picked.map(({ season }) => season))].sort()).toEqual(['autumn', 'spring', 'summer', 'winter']);
    expect([...new Set(picked.map(({ weather }) => weather))].sort())
      .toEqual(['clear', 'hazy', 'mist', 'overcast', 'rain', 'snow', 'storm']);
    expect([...new Set(picked.map(({ hour, season }) => timeOfDayAt(hour, season)))].sort())
      .toEqual(['afternoon', 'dawn', 'dusk', 'morning', 'night', 'noon']);
  });

  it('has snow only in winter', () => {
    for (const { season, weather } of picked) if (weather === 'snow') expect(season).toBe('winter');
    for (let seed = 0; seed < 50; seed++) expect(pickSkySettings(seed, { weather: 'snow' }).season).toBe('winter');
  });

  it('keeps whatever was asked for', () => {
    for (let seed = 0; seed < 50; seed++) {
      expect(pickSkySettings(seed, { hour: 0, weather: 'storm' })).toMatchObject({ hour: 0, weather: 'storm' });
      expect(pickSkySettings(seed, { season: 'summer', weather: 'snow' })).toMatchObject({ season: 'summer', weather: 'snow' });
    }
  });
});

describe('mixing colours', () => {
  it('mixes each of red, green and blue on its own', () => {
    expect(mixColours(0x000000, 0xff8040, 0)).toBe(0x000000);
    expect(mixColours(0x000000, 0xff8040, 1)).toBe(0xff8040);
    expect(mixColours(0x204060, 0x402080, 0.5)).toBe(0x303070);
  });
});
