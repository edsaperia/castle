// The player's own light, worked out by hand and through the shader itself.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CARRIED_LIGHT, carriedBy, carriedFlicker, HEIST_LIGHT, lightByCarried, USUAL_LIGHT } from '../src/castle/carriedLight';
import { createCastleLight, lightByCorner, lightInRoom } from '../src/castle/castleLight';
import { runGlsl } from './helpers/glsl';

/** The light on a face, held at 0 and pointing along -z. */
const shader = runGlsl(CARRIED_LIGHT, 'vec3 light = carriedOn(place, facing, already);', 'light');
const lightAt = (place: number[], facing = [0, 0, 1], already = [0, 0, 0], near = USUAL_LIGHT.near) =>
  (shader([['carriedAt', [0, 0, 0]], ['carriedAhead', [0, 0, -1]], ['carriedColour', [1, 0.5, 0.25]], ['place', place], ['facing', facing], ['already', already], ['carriedNear', near]]) as number[]);

describe('the light the player carries', () => {
  it('falls off as worked out by hand, and is gone at 6 m', () => {
    // 1 unit (2 m) ahead: (1 - (1/9)²)² / (1 + 0.3).
    expect(lightAt([0, 0, -1])[0]).toBeCloseTo(0.75034, 4);
    // 2 units: (1 - (4/9)²)² / 4.3.
    expect(lightAt([0, 0, -2])[0]).toBeCloseTo(0.14976, 4);
    expect(lightAt([0, 0, -3])).toEqual([0, 0, 0]);
    expect(lightAt([0, 0, -20])).toEqual([0, 0, 0]);
  });

  it('is four times the usual at 4 m in a heist, and close by it does not glare', () => {
    const [usual, heist] = [USUAL_LIGHT, HEIST_LIGHT].map(({ strength, near }) => (ahead: number) => strength * lightAt([0, 0, -ahead], undefined, undefined, near)[0]);
    expect(heist(2)).toBeCloseTo(4 * usual(2), 6);
    // At 1 m under half of what four times all over gave; at half a metre hardly more than usual.
    expect(heist(0.5)).toBeLessThan(0.5 * 4 * usual(0.5));
    expect(heist(0.25)).toBeLessThan(1.25 * usual(0.25));
    // Never less than usual, and always less further off.
    for (let ahead = 0.1; ahead < 2.9; ahead += 0.1) {
      expect(heist(ahead)).toBeGreaterThan(usual(ahead));
      expect(heist(ahead + 0.1)).toBeLessThan(heist(ahead));
    }
  });

  it('is what the page says, and the usual until then', () => {
    const { uniforms, hold, flicker } = createCastleLight();
    const red = () => { flicker(0); return uniforms.carriedColour.value.r; };
    const before = red();
    expect(uniforms.carriedNear.value).toBe(USUAL_LIGHT.near);
    hold(HEIST_LIGHT);
    expect(red() / before).toBeCloseTo(HEIST_LIGHT.strength / USUAL_LIGHT.strength, 9);
    expect(uniforms.carriedNear.value).toBe(HEIST_LIGHT.near);
    hold(USUAL_LIGHT);
    expect([red(), uniforms.carriedNear.value]).toEqual([before, USUAL_LIGHT.near]);
  });

  it('is the colour of its flame', () => {
    const [r, g, b] = lightAt([0, 0, -1]);
    expect(g / r).toBeCloseTo(0.5);
    expect(b / r).toBeCloseTo(0.25);
  });

  it('lights what faces it, and nothing that faces away, as the far side of a wall does', () => {
    // Turned 60° from it: half as much.
    expect(lightAt([0, 0, -1], [0.8660254, 0, 0.5])[0]).toBeCloseTo(0.37517, 4);
    expect(lightAt([0, 0, -1], [0, 0, -1])).toEqual([0, 0, 0]);
  });

  it('lights a quarter as much behind the player as ahead', () => {
    expect(lightAt([0, 0, 1], [0, 0, -1])[0]).toBeCloseTo(0.75034 / 4, 4);
  });

  it('gives way to other light: all in the dark, half between, none in daylight', () => {
    const grey = (light: number) => lightAt([0, 0, -1], [0, 0, 1], [light, light, light])[0];
    expect(grey(0.15)).toBeCloseTo(0.75034, 4);
    expect(grey(0.425)).toBeCloseTo(0.37517, 4);
    expect(grey(0.7)).toBe(0);
    expect(grey(3)).toBe(0);
  });

  it('is held low and ahead, and turns with the player', () => {
    const north = carriedBy({ x: 5, y: 0.8, z: 7, yaw: 0, pitch: 0 });
    expect(north.at.toArray()).toEqual([5.06, 0.5, 6.9]);
    expect(north.ahead.distanceTo(new THREE.Vector3(0, 0, -1))).toBeLessThan(1e-9);
    // A quarter turn to the left faces -x, with the right hand to the -z side.
    const west = carriedBy({ x: 5, y: 0.8, z: 7, yaw: Math.PI / 2, pitch: 0 });
    expect(west.at.distanceTo(new THREE.Vector3(4.9, 0.5, 6.94))).toBeLessThan(1e-9);
    expect(west.ahead.distanceTo(new THREE.Vector3(-1, 0, 0))).toBeLessThan(1e-9);
    expect(carriedBy({ x: 0, y: 0, z: 0, yaw: 0, pitch: Math.PI / 6 }).ahead.y).toBeCloseTo(0.5);
    // Never further out than the body's side, 0.125, so a wall is never between them.
    expect(Math.hypot(0.06, 0.1)).toBeLessThan(0.125);
  });

  it('is given to the shader as the camera sees it', () => {
    const light = createCastleLight();
    for (const [x, z, yaw] of [[5, 7, 0], [-3, 2, 2.5]]) {
      const camera = new THREE.PerspectiveCamera();
      camera.position.set(x, 0.8, z);
      camera.rotation.set(0, yaw, 0);
      camera.updateMatrixWorld();
      light.carry({ x, y: 0.8, z, yaw, pitch: 0 }, camera);
      expect(light.uniforms.carriedAt.value.distanceTo(new THREE.Vector3(0.06, -0.3, -0.1))).toBeLessThan(1e-6);
      expect(light.uniforms.carriedAhead.value.distanceTo(new THREE.Vector3(0, 0, -1))).toBeLessThan(1e-6);
    }
  });

  it('flickers a little, and never goes out', () => {
    const over = Array.from({ length: 2000 }, (_, i) => carriedFlicker(i / 60));
    expect(Math.min(...over)).toBeGreaterThan(0.87);
    expect(Math.max(...over)).toBeLessThan(1.05);
    expect(Math.max(...over) - Math.min(...over)).toBeGreaterThan(0.08);
  });

  it('reaches every kind of material, and leaves what else a material does', () => {
    const light = createCastleLight();
    const own = new THREE.MeshLambertMaterial();
    own.onBeforeCompile = (shader) => { shader.fragmentShader += '// its own'; };
    const prop = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    lightInRoom(prop, light, 1, 0.5);
    const materials = [lightByCorner(new THREE.MeshLambertMaterial(), light), prop.material, lightByCarried(own, light.uniforms)];
    const built = materials.map((material) => {
      const { vertexShader, fragmentShader } = THREE.ShaderLib[material instanceof THREE.MeshStandardMaterial ? 'standard' : 'lambert'];
      const shader = { vertexShader, fragmentShader, uniforms: {} as Record<string, unknown> };
      material.onBeforeCompile(shader as never, undefined as never);
      return shader;
    });
    for (const { fragmentShader, uniforms } of built) {
      expect(fragmentShader.match(/vec3 carriedOn\(/g)).toHaveLength(1);
      expect(fragmentShader.match(/\* carriedOn\(/g)).toHaveLength(1);
      expect(uniforms.carriedAt).toBe(light.uniforms.carriedAt);
    }
    expect(built[2].fragmentShader).toContain('// its own');
  });
});
