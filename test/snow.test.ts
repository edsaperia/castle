// Snow that lies in winter (src/castle/snow.ts): when there is some, and on what.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCastleLight, lightByCorner } from '../src/castle/castleLight';
import { liesOn, ON_TREES, snowUnder } from '../src/castle/snow';
import { SEASONS, WEATHERS } from '../src/sky/settings';
import { createSky } from '../src/sky/sky';

const under = (season: (typeof SEASONS)[number], weather: (typeof WEATHERS)[number]) => createSky({ hour: 12, season, weather });
/** What Three.js would be given to compile. */
function compiled(material: THREE.Material) {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.lambert;
  const shader = { vertexShader, fragmentShader, uniforms: {} as Record<string, { value: unknown }> };
  material.onBeforeCompile(shader as never, undefined as never);
  return shader;
}

describe('snow', () => {
  it('lies in winter, whatever the weather but rain, and in no other season', () => {
    const with_ = SEASONS.flatMap((season) => WEATHERS.filter((weather) => under(season, weather).hasSnow).map((weather) => `${season} ${weather}`));
    expect(with_).toEqual(['clear', 'hazy', 'overcast', 'mist', 'snow'].map((weather) => `winter ${weather}`));
  });

  it('is told to all the castle’s materials at once by the sky', () => {
    const light = createCastleLight();
    light.setSky(under('winter', 'clear'));
    expect(light.uniforms.snowLies.value).toBe(1);
    light.setSky(under('summer', 'clear'));
    expect(light.uniforms.snowLies.value).toBe(snowUnder({ hasSnow: false }));
  });

  it('takes the colour of what is under it before the light falls on it, and shares the one number', () => {
    const light = createCastleLight();
    for (const material of [lightByCorner(new THREE.MeshLambertMaterial(), light), liesOn(new THREE.MeshLambertMaterial(), light.uniforms, ON_TREES)]) {
      const { fragmentShader, uniforms } = compiled(material);
      const [snow, lit] = [fragmentShader.indexOf('if (snowLies > 0.0)'), fragmentShader.indexOf('#include <lights_lambert_fragment>')];
      expect(snow).toBeGreaterThan(fragmentShader.indexOf('#include <normal_fragment_maps>'));
      expect(snow).toBeLessThan(lit);
      expect(uniforms.snowLies).toBe(light.uniforms.snowLies);
    }
  });

  it('is on neither water nor what hangs in the wind, whose shader is another', () => {
    const light = createCastleLight();
    const [stone, water] = [lightByCorner(new THREE.MeshLambertMaterial(), light), lightByCorner(new THREE.MeshLambertMaterial(), light, false)];
    expect(compiled(water).fragmentShader).not.toContain('snowLies');
    expect(water.customProgramCacheKey()).not.toBe(stone.customProgramCacheKey());
  });
});
