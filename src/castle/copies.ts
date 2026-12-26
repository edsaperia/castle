// Many copies of one shape, drawn at once and lit each by its own room's light; and all the flames in sight, likewise.
import * as THREE from 'three';

/** As at a corner of the castle's stone (`MeshData.light`), but as shares of 1. */
export type CornerLight = readonly [number, number, number, number];
export interface Piece { geometry: THREE.BufferGeometry; material: THREE.Material }
export interface Copy { matrix: THREE.Matrix4; light: CornerLight }

export interface Copies {
  /** Round one copy, before it is put in its place. */
  readonly ball: THREE.Sphere;
  show(which: readonly Copy[]): void;
  dispose(): void;
}

/** A chain is drawn up to this much longer than its shape. */
const MOST_STRETCHED = 1.5;

/** Room for up to `most` copies of a shape's pieces, in `object`. */
export function createCopies(object: THREE.Object3D, pieces: readonly Piece[], most: number): Copies {
  const corner = new THREE.InstancedBufferAttribute(new Uint8Array(Math.max(1, most) * 4), 4, true);
  /** Round all the copies shown, so that they are left out when they are all behind the player. */
  const round = new THREE.Sphere();
  const shape = new THREE.Box3();
  for (const { geometry } of pieces) {
    geometry.computeBoundingBox();
    shape.union(geometry.boundingBox!);
  }
  const reach = shape.getBoundingSphere(new THREE.Sphere());
  const box = new THREE.Box3();
  const place = new THREE.Vector3();
  const meshes = pieces.map(({ geometry, material }) => {
    const own = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(geometry.attributes)) own.setAttribute(name, attribute);
    own.setIndex(geometry.index).setAttribute('cornerLight', corner);
    const mesh = new THREE.InstancedMesh(own, material, Math.max(1, most));
    mesh.count = 0;
    mesh.visible = false;
    // Without this the sun would light it through the walls.
    mesh.receiveShadow = true;
    mesh.boundingSphere = round;
    object.add(mesh);
    return mesh;
  });
  return {
    ball: reach,
    show(which) {
      box.makeEmpty();
      for (const { matrix } of which) box.expandByPoint(place.copy(reach.center).applyMatrix4(matrix));
      box.getBoundingSphere(round);
      round.radius += reach.radius * MOST_STRETCHED;
      for (const mesh of meshes) {
        which.forEach(({ matrix }, i) => mesh.setMatrixAt(i, matrix));
        mesh.count = which.length;
        mesh.visible = which.length > 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
      which.forEach(({ light }, i) => corner.setXYZW(i, ...light));
      corner.needsUpdate = true;
    },
    dispose() { for (const mesh of meshes) { mesh.dispose(); mesh.geometry.dispose(); } },
  };
}

/** A flame's glow reaches so many times its height from its foot. */
export const GLOW = 4;

/** Where a flame stands, in the drawing's coordinates, and how high it is. */
export type Flame = readonly [x: number, y: number, z: number, height: number];

export function createFlames(object: THREE.Object3D, most: number, material: THREE.Material): { show(which: readonly Flame[]): void; dispose(): void } {
  const places = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, most) * 4), 4);
  const square = new THREE.InstancedBufferGeometry();
  square.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  square.setIndex([0, 1, 2, 0, 2, 3]).setAttribute('flame', places);
  square.instanceCount = 0;
  const flames = new THREE.Mesh(square, material);
  flames.name = 'Candle flames';
  flames.frustumCulled = false;
  flames.visible = false;
  flames.renderOrder = 5;
  object.add(flames);
  return {
    show(which) {
      which.forEach((flame, i) => places.setXYZW(i, ...flame));
      square.instanceCount = which.length;
      flames.visible = which.length > 0;
      places.needsUpdate = true;
    },
    dispose() { square.dispose(); },
  };
}

/** Every flame in sight, each one square that turns to face the camera: a drop of fire with a soft glow round it. */
export function flameMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { seconds: { value: 0 } },
    vertexShader: `
      attribute vec4 flame;
      uniform float seconds;
      varying vec2 spot;
      varying float wave;
      void main() {
        float phase = fract(dot(flame.xyz, vec3(3.17, 5.31, 7.77))) * 100.0;
        wave = 0.5 + 0.22 * sin(seconds * 7.3 + phase) + 0.17 * sin(seconds * 12.7 + phase * 2.0) + 0.11 * sin(seconds * 23.9 + phase * 3.0);
        // The square is five flames high and stands with its middle a little way up the flame.
        spot = position.xy * 5.0;
        vec4 seen = viewMatrix * modelMatrix * vec4(flame.xyz + vec3(0.0, flame.w * 0.4, 0.0), 1.0);
        seen.xy += position.xy * flame.w * 5.0;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: `
      varying vec2 spot;
      varying float wave;
      void main() {
        float tall = 0.82 + 0.18 * wave;
        float up = (spot.y + 0.4) / tall;
        float wide = 0.2 * sqrt(max(up, 0.0)) * pow(max(1.0 - up, 0.0), 0.7) * 2.2;
        float body = up > 0.0 && up < 1.0 ? smoothstep(wide, wide * 0.55, abs(spot.x + 0.05 * (wave - 0.5) * up)) : 0.0;
        vec3 fire = mix(vec3(1.0, 0.42, 0.09), vec3(1.0, 0.86, 0.5), smoothstep(0.0, 0.35, up) * smoothstep(1.0, 0.5, up));
        float glow = max(0.0, 1.0 - length(spot) / 2.5);
        gl_FragColor = vec4(fire * body + vec3(1.0, 0.5, 0.17) * glow * glow * glow * (0.3 + 0.12 * wave), 1.0);
        #include <colorspace_fragment>
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
}
