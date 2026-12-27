// The finish over the whole picture: the light brought into a painting's range, brushed, darkened at the edges, on a grain of
// canvas. The strokes make one picture of the painted room and the crew before it.
import * as THREE from 'three';

export interface Finish {
  /** What the scene is drawn into. */
  readonly target: THREE.WebGLRenderTarget;
  setSize(width: number, height: number): void;
  /** `light` is how open the eye is: 0 is black. */
  draw(renderer: THREE.WebGLRenderer, light: number): void;
  dispose(): void;
}

export function createFinish(): Finish {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const uniforms = { picture: { value: target.texture }, pixel: { value: new THREE.Vector2(1, 1) }, exposure: { value: 1 }, stroke: { value: 1 } };
  const material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms,
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D picture; uniform vec2 pixel; uniform float exposure, stroke;
      varying vec2 vAt;
      vec3 toned(vec2 at) {
        vec3 x = max(texture2D(picture, at).rgb, 0.0) * exposure;
        return sqrt(clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0));
      }
      float hash(vec2 p) { return fract(52.9829 * fract(dot(p, vec2(0.06711, 0.00584)))); }
      void main() {
        // The flattest of the four quarters round each place, as a brush lays one tone up to an edge.
        vec3 sum = vec3(0.0); float mass = 0.0;
        for (int q = 0; q < 4; q++) {
          vec2 side = vec2(q == 0 || q == 3 ? 1.0 : -1.0, q < 2 ? 1.0 : -1.0);
          vec3 mean = vec3(0.0), square = vec3(0.0);
          for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) {
            vec3 c = toned(vAt + side * vec2(float(i), float(j)) * stroke * pixel);
            mean += c; square += c * c;
          }
          mean /= 9.0;
          vec3 rough = abs(square / 9.0 - mean * mean);
          float weight = 1.0 / (1.0 + pow(1500.0 * (rough.r + rough.g + rough.b), 2.0));
          sum += mean * weight; mass += weight;
        }
        vec3 colour = sum / mass;
        vec2 off = (vAt - vec2(0.5, 0.52)) * vec2(1.0, 0.9);
        colour *= 1.0 - 0.85 * smoothstep(0.32, 0.82, length(off));
        // The weave of the canvas, and a grain that hides the steps between dark tones.
        vec2 at = gl_FragCoord.xy;
        colour *= 1.0 + 0.012 * (sin(at.x * 2.1) + sin(at.y * 2.1));
        colour += (hash(at) - 0.5) / 160.0;
        gl_FragColor = vec4(colour, 1.0);
      }`,
  });
  const scene = new THREE.Scene();
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  sheet.frustumCulled = false;
  scene.add(sheet);
  const camera = new THREE.Camera();
  return {
    target,
    setSize(width, height) {
      target.setSize(width, height);
      uniforms.pixel.value.set(1 / width, 1 / height);
      // As wide a brush for the picture, whatever the screen.
      uniforms.stroke.value = Math.max(0.6, height / 900);
    },
    draw(renderer, light) {
      uniforms.exposure.value = light;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    },
    dispose() {
      for (const one of [target, material, sheet.geometry]) one.dispose();
    },
  };
}
