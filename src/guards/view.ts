// The drawing of the guards: simple low-poly figures in tabards of the castle's arms, with a halberd, a lantern at night,
// and a mark over the head that says what is on their mind. However many there are, they are eight draws, and a mark: each part is
// one instanced mesh, and every guard is a copy of it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Surface } from '../materials/surface';
import { texture } from '../materials/library';
import { metres } from '../scale';
import type { GuardBody } from './guards';
import type { GuardState } from './brain';

/** The figure's sizes, in grid units: 1.8 m tall. */
const HIP = 0.43;
const SHOULDER = 0.72;
const LEG = { width: 0.065, depth: 0.075, apart: 0.05 };

/** A box with one colour, its bottom middle at a place. */
function box(width: number, height: number, depth: number, colour: number, at: [number, number, number]): THREE.BufferGeometry {
  return coloured(new THREE.BoxGeometry(width, height, depth).translate(at[0], at[1] + height / 2, at[2]), colour);
}
function coloured(geometry: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const c = new THREE.Color(colour);
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: count * 3 }, (_, i) => [c.r, c.g, c.b][i % 3])), 3));
  return geometry.index ? geometry.toNonIndexed() : geometry;
}

const [STEEL, SKIN] = [0x8a8d92, 0xc99a7a];

/** Everything of a guard that does not move by itself: body, arms and halberd, facing -z. */
function bodyShape(): THREE.BufferGeometry {
  const [steel, cloth, leather, wood] = [STEEL, 0x3b3430, 0x4a3524, 0x6b4a2e];
  const pieces = [
    box(0.2, SHOULDER - HIP, 0.12, cloth, [0, HIP, 0]),
    box(0.21, 0.035, 0.13, leather, [0, HIP + 0.06, 0]),
    // Arms, a little forward, the right holding the halberd.
    box(0.055, 0.3, 0.06, cloth, [-0.13, SHOULDER - 0.31, -0.01]),
    box(0.055, 0.3, 0.06, cloth, [0.13, SHOULDER - 0.31, -0.03]),
    coloured(new THREE.CylinderGeometry(0.011, 0.011, 1.05, 5).translate(0.14, 0.52, -0.08), wood),
    box(0.012, 0.11, 0.07, steel, [0.14, 1.03, -0.1]),
    coloured(new THREE.ConeGeometry(0.014, 0.08, 4).translate(0.14, 1.12, -0.08), steel),
  ];
  return mergeGeometries(pieces);
}

/** The head, which looks about by itself, with a nose to tell which way it looks, in a kettle hat: a crown and a wide brim. */
const headShape = () => mergeGeometries([
  coloured(new THREE.SphereGeometry(0.065, 8, 6).translate(0, SHOULDER + 0.09, 0), SKIN),
  coloured(new THREE.CylinderGeometry(0.03, 0.035, 0.05, 6).translate(0, SHOULDER + 0.02, 0), SKIN),
  coloured(new THREE.ConeGeometry(0.018, 0.045, 5).rotateX(-Math.PI / 2).translate(0, SHOULDER + 0.08, -0.075), SKIN),
  coloured(new THREE.SphereGeometry(0.07, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, SHOULDER + 0.11, 0), STEEL),
  coloured(new THREE.CylinderGeometry(0.115, 0.115, 0.012, 10).translate(0, SHOULDER + 0.11, 0), STEEL),
]);

/** The tabard: a panel before and behind, hanging below the belt, in the arms' picture. */
function tabardShape(): THREE.BufferGeometry {
  const panel = (z: number, isFront: boolean) => {
    const geometry = new THREE.PlaneGeometry(0.17, 0.48).translate(0, HIP - 0.12 + 0.24 + 0.02, 0);
    if (!isFront) geometry.rotateY(Math.PI);
    geometry.translate(0, 0, z);
    // Its own half of the picture.
    const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setY(i, isFront ? uv.getY(i) * 0.5 : 0.5 + uv.getY(i) * 0.5);
    return geometry;
  };
  return mergeGeometries([panel(-0.066, true), panel(0.066, false)]);
}

/** A leg from the hip down, as the hip turns it: hose, and a boot with a turned-down top, a toe and a sole, for Mouse sees them from the floor (docs/WALLS.md). */
const legShape = () => {
  const part = (width: number, height: number, depth: number, up: number, ahead: number, colour: number) => coloured(new THREE.BoxGeometry(width, height, depth).translate(0, up + height / 2 - HIP, -ahead), colour);
  const [sole, calf] = [metres(0.03), metres(0.36)];
  return mergeGeometries([
    part(LEG.width * 0.8, HIP - calf, LEG.depth * 0.8, calf, 0, 0x4d4339),
    part(LEG.width, calf - sole, LEG.depth, sole, 0, 0x5a3620),
    part(LEG.width * 1.25, metres(0.07), LEG.depth * 1.25, calf - metres(0.05), 0, 0x7a4c2c),
    part(LEG.width * 1.05, metres(0.1), LEG.depth * 0.95, sole, LEG.depth * 0.75, 0x5a3620),
    part(LEG.width * 1.15, sole, LEG.depth * 1.95, 0, LEG.depth * 0.38, 0x1d1613),
  ]);
};
/** The lantern in the left hand. */
/** What it lights of him, in the dark. */
const LANTERN_LIGHTS = 0.55;
const LANTERN = new THREE.Vector3(-0.15, 0.36, -0.06);

/** The marks: a question for unsure, a cry for a chase, stars for a guard that is down. */
export const MARKS: { states: GuardState[]; glyph: string; colour: string }[] = [
  { states: ['suspicious', 'searching'], glyph: '?', colour: '#f2c14e' },
  { states: ['chasing'], glyph: '!', colour: '#e0412e' },
  { states: ['stunned'], glyph: '✦', colour: '#f4f1e8' },
];

export function markTexture(glyph: string, colour: string): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const pen = canvas.getContext('2d')!;
  pen.font = 'bold 52px Georgia, serif';
  [pen.textAlign, pen.textBaseline] = ['center', 'middle'];
  pen.lineWidth = 6;
  pen.strokeStyle = 'rgba(20, 16, 12, 0.85)';
  pen.strokeText(glyph, 32, 35);
  pen.fillStyle = colour;
  pen.fillText(glyph, 32, 35);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export interface GuardsView {
  readonly object: THREE.Object3D;
  /** Places every guard as it now is: whether each can be seen, how lit it is, and where the eye is. */
  show(bodies: readonly GuardBody[], isSeen: (body: GuardBody) => boolean, lightOf: (body: GuardBody) => number, camera: THREE.Camera, time: number): void;
  hide(): void;
  dispose(): void;
}

export function createGuardsView(count: number, tabard: Surface): GuardsView {
  const object = new THREE.Group();
  object.name = 'Guards';
  /** How much of its own light a guard with a lantern stands in: at night there is no other, and he would be a black shape. */
  const byLantern = { value: 0 };
  const lit = (options: THREE.MeshLambertMaterialParameters) => {
    const material = new THREE.MeshLambertMaterial(options);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.byLantern = byLantern;
      shader.fragmentShader = `uniform float byLantern;\n${shader.fragmentShader}`.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.42) * byLantern;');
    };
    return material;
  };
  const map = texture(tabard.colour, tabard, true);
  const parts = {
    body: new THREE.InstancedMesh(bodyShape(), lit({ vertexColors: true }), count),
    head: new THREE.InstancedMesh(headShape(), lit({ vertexColors: true }), count),
    tabard: new THREE.InstancedMesh(tabardShape(), lit({ map, side: THREE.DoubleSide }), count),
    legs: new THREE.InstancedMesh(legShape(), lit({ vertexColors: true }), count * 2),
    lantern: new THREE.InstancedMesh(new THREE.BoxGeometry(0.045, 0.07, 0.045), new THREE.MeshBasicMaterial({ color: 0xffd27a }), count),
    glow: new THREE.InstancedMesh(new THREE.PlaneGeometry(0.4, 0.4), new THREE.MeshBasicMaterial({
      map: glowTexture(), color: 0xffb54f, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    }), count),
  };
  const marks = MARKS.map(({ glyph, colour }) => new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.16),
    new THREE.MeshBasicMaterial({ map: markTexture(glyph, colour), transparent: true, depthWrite: false, fog: false }), count));
  for (const mesh of [...Object.values(parts), ...marks]) {
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    object.add(mesh);
  }
  for (const mesh of [parts.body, parts.head, parts.tabard, parts.legs]) {
    mesh.receiveShadow = true;
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  }

  const [place, turn, fall, swing, bob, local, toEye] = Array.from({ length: 7 }, () => new THREE.Matrix4());
  const [colour, eye, at, size] = [new THREE.Color(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  /** A flat thing at a place, turned to face the eye, and sized. */
  const facingEye = (x: number, y: number, z: number, scale: number) =>
    local.makeTranslation(x, y, z).multiply(toEye.makeRotationY(Math.atan2(eye.x - x, eye.z - z))).scale(size.set(scale, scale, 1));

  const hide = () => { for (const mesh of [...Object.values(parts), ...marks]) mesh.count = 0; };

  return {
    object,
    show(bodies, isSeen, lightOf, camera, time) {
      const shown = bodies.filter(isSeen);
      for (const mesh of [parts.body, parts.head, parts.tabard, parts.lantern, parts.glow, ...marks]) mesh.count = 0;
      parts.legs.count = 0;
      camera.getWorldPosition(eye);
      for (const body of shown) {
        const i = parts.body.count++;
        parts.tabard.count++;
        parts.head.count++;
        // Its place and way, its fall when it is down, and a little bob as it walks.
        const step = Math.sin(body.stride * Math.PI);
        const pace = Math.min(1, body.speed / 0.5);
        place.makeTranslation(body.x, body.y + Math.abs(step) * 0.012 * pace, body.z);
        turn.makeRotationY(body.yaw);
        fall.makeRotationX(body.down * Math.PI * 0.47);
        bob.multiplyMatrices(place, turn).multiply(fall);
        parts.body.setMatrixAt(i, bob);
        parts.tabard.setMatrixAt(i, bob);
        parts.head.setMatrixAt(i, body.head ? swing.multiplyMatrices(bob, local.makeRotationY(body.head)) : bob);
        for (const side of [-1, 1]) {
          swing.makeTranslation(side * LEG.apart, HIP, 0).multiply(local.makeRotationX(side * step * 0.55 * pace));
          parts.legs.setMatrixAt(parts.legs.count++, swing.premultiply(bob));
        }
        const light = lightOf(body);
        byLantern.value = body.hasLantern ? LANTERN_LIGHTS * (1 - Math.min(1, light) ** 2) : 0;
        colour.setRGB(light, light * (body.hasLantern ? 0.96 : 1), light * (body.hasLantern ? 0.86 : 1));
        parts.body.setColorAt(i, colour);
        parts.tabard.setColorAt(i, colour);
        parts.head.setColorAt(i, colour);
        parts.legs.setColorAt(parts.legs.count - 2, colour);
        parts.legs.setColorAt(parts.legs.count - 1, colour);
        if (body.hasLantern) {
          at.copy(LANTERN).applyMatrix4(bob);
          const k = parts.lantern.count++;
          parts.lantern.setMatrixAt(k, local.makeTranslation(at.x, at.y + Math.sin(time * 3 + i) * 0.006, at.z).multiply(turn));
          parts.glow.count++;
          // The glow faces the eye, and flickers as a flame does.
          const flicker = 0.92 + 0.06 * Math.sin(time * 11 + i * 2) + 0.03 * Math.sin(time * 23);
          parts.glow.setMatrixAt(k, facingEye(at.x, at.y, at.z, flicker));
        }
        const mark = MARKS.findIndex(({ states }) => states.includes(body.state));
        if (mark >= 0) {
          const mesh = marks[mark];
          const height = body.down > 0.5 ? 0.35 : 1.02;
          const pulse = body.state === 'chasing' ? 1 + 0.12 * Math.sin(time * 9) : 1;
          mesh.setMatrixAt(mesh.count++, facingEye(body.x, body.y + height, body.z, pulse));
        }
      }
      for (const mesh of [...Object.values(parts), ...marks]) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
    hide,
    dispose() {
      for (const mesh of [...Object.values(parts), ...marks]) {
        mesh.geometry.dispose();
        const material = mesh.material as THREE.MeshBasicMaterial;
        material.map?.dispose();
        material.dispose();
        mesh.dispose();
      }
    },
  };
}

/** A soft round glow, bright in the middle. */
export function glowTexture(): THREE.Texture {
  const size = 32;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
      const a = Math.max(0, 1 - r) ** 2;
      data.set([255, 255, 255, Math.round(a * 255)], (y * size + x) * 4);
    }
  }
  const map = new THREE.DataTexture(data, size, size);
  map.needsUpdate = true;
  return map;
}
