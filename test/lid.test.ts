import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { coverWithLid, isLidOff, setLid } from '../src/castle/lid';
import { flameMaterial } from '../src/castle/copies';

/** What a material's shaders are once its `onBeforeCompile` has run, as the renderer would run it. */
function compiled(material: THREE.Material, vertexShader: string, fragmentShader: string) {
  const shader = { uniforms: {} as Record<string, unknown>, vertexShader, fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
  material.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
  return shader;
}

describe('the lid off a room', () => {
  it('is given to the castle’s own materials, and to shaders of their own whatever they call the place on the picture', () => {
    const stone = new THREE.MeshStandardMaterial();
    const flame = flameMaterial();
    const castle = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), stone), new THREE.Mesh(new THREE.BoxGeometry(), flame));
    coverWithLid(castle);
    const own = compiled(stone, THREE.ShaderLib.standard.vertexShader, THREE.ShaderLib.standard.fragmentShader);
    expect(own.vertexShader).toContain('#include <project_vertex>\nvLidPlace = transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz);');
    expect(own.fragmentShader).toContain('#include <clipping_planes_fragment>\nif (lidTakes(vLidPlace)) discard;');
    expect(Object.keys(own.uniforms)).toEqual(expect.arrayContaining(['lidOrigin', 'lidAxes', 'lidBoard', 'lidRoom', 'lidHeights']));
    // The flames put a corner on the picture from `seen`, not `mvPosition`.
    const fire = compiled(flame, flame.vertexShader, flame.fragmentShader);
    expect(fire.vertexShader).toMatch(/vLidPlace = transpose\(mat3\(viewMatrix\)\) \* \(seen\.xyz - viewMatrix\[3\]\.xyz\);\s+gl_Position = projectionMatrix \* seen;/);
    expect(fire.fragmentShader).toMatch(/void main\(\) \{\s+if \(lidTakes\(vLidPlace\)\) discard;/);
    // A shader once made is not made again for a lid taken off later: the key says it has the test already.
    expect(stone.customProgramCacheKey()).toMatch(/ lid$/);
  });

  it('keeps what a material did before it, and is given once', () => {
    const stone = new THREE.MeshLambertMaterial();
    stone.onBeforeCompile = (shader) => { shader.fragmentShader = `// before\n${shader.fragmentShader}`; };
    const castle = new THREE.Mesh(new THREE.BoxGeometry(), stone);
    coverWithLid(castle);
    coverWithLid(castle);
    const own = compiled(stone, THREE.ShaderLib.lambert.vertexShader, THREE.ShaderLib.lambert.fragmentShader);
    expect(own.fragmentShader.startsWith('// before\n')).toBe(true);
    expect(own.fragmentShader.split('if (lidTakes(vLidPlace)) discard;').length - 1).toBe(1);
    expect(stone.customProgramCacheKey().split(' lid').length - 1).toBe(1);
  });

  it('leaves alone what is under the minigame’s stage, raw shaders, and one it cannot find its way into', () => {
    const [stage, raw, odd] = [new THREE.MeshLambertMaterial(), new THREE.RawShaderMaterial({ vertexShader: 'void main() {}', fragmentShader: 'void main() {}' }), new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = vec4(0.0); }', fragmentShader: 'void main() {}' })];
    const own = new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), stage));
    const castle = new THREE.Group().add(own, new THREE.Mesh(new THREE.BoxGeometry(), raw), new THREE.Mesh(new THREE.BoxGeometry(), odd));
    coverWithLid(castle, own);
    expect(compiled(stage, THREE.ShaderLib.lambert.vertexShader, THREE.ShaderLib.lambert.fragmentShader).fragmentShader).not.toContain('lidTakes');
    expect(raw.onBeforeCompile.toString()).not.toContain('lid');
    const shaders = compiled(odd, odd.vertexShader, odd.fragmentShader);
    expect(shaders.vertexShader).toBe(odd.vertexShader);
    expect(shaders.fragmentShader).toBe(odd.fragmentShader);
  });

  it('is off until it is taken off, and on again when it is put back', () => {
    expect(isLidOff()).toBe(false);
    const stretch = { left: -1, right: 3, near: -1, far: 2 };
    setLid({ origin: { x: 1, y: 2, z: 3 }, right: { x: 1, z: 0 }, away: { x: 0, z: -1 }, board: stretch, room: stretch, knee: 0.2, walls: 1.1 });
    expect(isLidOff()).toBe(true);
    setLid(undefined);
    expect(isLidOff()).toBe(false);
  });
});
