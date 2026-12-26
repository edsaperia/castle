// The painterly style's filter over the whole picture (src/style.ts, docs/STYLE.md). The scene is drawn into a
// picture of its own, and this paints that onto the screen: each pixel takes the calmest of four patches round it (a
// Kuwahara filter), so detail goes into flat shapes of colour while edges stay; in shadow the patches are blended, so
// edges there are lost; lights are warmed and shadows cooled; and a canvas's weave lies over it all.
import * as THREE from 'three';

/** `full` takes five taps across; `cheap`, for phones, three, at about a third of the work. */
export type PaintQuality = 'full' | 'cheap';

export interface PaintPass {
  /** Draws the scene through the filter onto the screen. */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void;
  /** The picture the scene is drawn into: set it as the target while the scene's programs are compiled. */
  readonly target: THREE.WebGLRenderTarget;
  /** Matches the screen's size in pixels, and how many of them there are to a CSS pixel. */
  setSize(width: number, height: number, pixelRatio: number): void;
  dispose(): void;
}

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform sampler2D picture;
uniform vec2 apart;
uniform float pixelRatio;
varying vec2 vUv;

// Colours are compared as the eye sees them, roughly, and not as light adds up.
vec3 tap(int i, int j) { return sqrt(max(texture2D(picture, vUv + vec2(float(i), float(j)) * apart).rgb, 0.0)); }

void main() {
  vec3 m0 = vec3(0.0), m1 = vec3(0.0), m2 = vec3(0.0), m3 = vec3(0.0);
  vec3 s0 = vec3(0.0), s1 = vec3(0.0), s2 = vec3(0.0), s3 = vec3(0.0);
  vec3 whole = vec3(0.0);
  for (int j = -REACH; j <= REACH; j++) {
    for (int i = -REACH; i <= REACH; i++) {
      vec3 c = tap(i, j);
      vec3 c2 = c * c;
      whole += c;
      if (i <= 0 && j <= 0) { m0 += c; s0 += c2; }
      if (i >= 0 && j <= 0) { m1 += c; s1 += c2; }
      if (i <= 0 && j >= 0) { m2 += c; s2 += c2; }
      if (i >= 0 && j >= 0) { m3 += c; s3 += c2; }
    }
  }
  const float n = float((REACH + 1) * (REACH + 1));
  m0 /= n; m1 /= n; m2 /= n; m3 /= n;
  vec3 ones = vec3(1.0);
  float v0 = dot(s0 / n - m0 * m0, ones);
  float v1 = dot(s1 / n - m1 * m1, ones);
  float v2 = dot(s2 / n - m2 * m2, ones);
  float v3 = dot(s3 / n - m3 * m3, ones);
  vec3 paint = m0;
  float calmest = v0;
  if (v1 < calmest) { paint = m1; calmest = v1; }
  if (v2 < calmest) { paint = m2; calmest = v2; }
  if (v3 < calmest) { paint = m3; }
  const vec3 LUMA = vec3(0.3, 0.59, 0.11);
  vec3 around = whole / float((2 * REACH + 1) * (2 * REACH + 1));
  // The calmest patch is often the darker beside a light, so it is brought half way back to the brightness round it:
  // otherwise candlelit rooms would darken.
  paint *= clamp(mix(1.0, dot(around, LUMA) / max(dot(paint, LUMA), 0.001), 0.5), 0.8, 1.25);
  float light = dot(paint, LUMA);
  // Edges lost in shadow, crisp in light.
  // Only in the deepest shadow, and only half way, or a dim room would look out of focus rather than painted.
  paint = mix(paint, around, 0.5 * (1.0 - smoothstep(0.04, 0.2, light)));
  // Where the patches differ most an edge is drawn a little darker, as a painter's line, in the light.
  vec4 lights = vec4(dot(m0, LUMA), dot(m1, LUMA), dot(m2, LUMA), dot(m3, LUMA));
  float edge = max(max(lights.x, lights.y), max(lights.z, lights.w)) - min(min(lights.x, lights.y), min(lights.z, lights.w));
  paint *= 1.0 - 0.1 * smoothstep(0.08, 0.3, edge) * smoothstep(0.25, 0.6, light);
  // Warm lights, and cool only the deepest shadows: a candlelit room is dim all over, and must stay warm.
  paint += max(light - 0.5, 0.0) * vec3(0.08, 0.01, -0.08) + min(light - 0.12, 0.0) * vec3(0.12, 0.0, -0.12);
  // The canvas's weave and its grain, in the page's own pixels, so that it is the same on any screen.
  vec2 at = gl_FragCoord.xy / pixelRatio;
  float weave = sin(at.x * 2.2) * sin(at.y * 2.2);
  float grain = fract(sin(dot(floor(at), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  paint *= 1.0 + 0.022 * weave + 0.02 * grain;
  gl_FragColor = vec4(paint * paint, 1.0);
  #include <colorspace_fragment>
}`;

/** Pixels between taps: the cheap filter's three taps are spread further, to cover nearly as much. */
const SPACING: Record<PaintQuality, number> = { full: 1.5, cheap: 1.8 };

export function createPaintPass({ quality, samples }: { quality: PaintQuality; samples: number }): PaintPass {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: true, samples });
  const material = new THREE.ShaderMaterial({
    defines: { REACH: quality === 'full' ? 2 : 1 },
    uniforms: { picture: { value: target.texture }, apart: { value: new THREE.Vector2(1, 1) }, pixelRatio: { value: 1 } },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    depthTest: false,
    depthWrite: false,
  });
  // One triangle that covers the screen.
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const screen = new THREE.Mesh(geometry, material);
  screen.frustumCulled = false;
  const still = new THREE.Camera();
  return {
    target,
    render(renderer, scene, camera) {
      renderer.setRenderTarget(target);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(screen, still);
    },
    setSize(width, height, pixelRatio) {
      target.setSize(width, height);
      // The patches are measured in the page's own pixels, about, so that a sharp screen does not make them smaller.
      const spacing = SPACING[quality] * Math.max(1, pixelRatio * 0.75);
      material.uniforms.apart.value.set(spacing / width, spacing / height);
      material.uniforms.pixelRatio.value = pixelRatio;
    },
    dispose() {
      target.dispose();
      material.dispose();
      geometry.dispose();
    },
  };
}
