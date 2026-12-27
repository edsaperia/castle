// The drawing of the echo: the dark, the cry going out in rings, and what it shows. What hangs glows amber and what stands
// glows blue, each a plain shape. The dark is two things: a shell round the eye, just beyond Bat, which darkens all that
// is further off; and for what is nearer, the picture's edges, all but round him.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { metres as m } from '../../scale';
import type { MinigameStage } from '../stage';
import { along } from '../way';
import type { EchoRun } from './echo';
import { MEASURES, THINGS } from './measures';

export interface EchoView { draw(run: EchoRun, seconds: number): void; dispose(): void }

const [HANGS, STANDS, WAVE, HIT] = [0xffb347, 0x6fc3ff, 0xd8ccff, 0xff6a4a].map((hex) => new THREE.Color(hex));
/** How dark it is: as he flies, while the cry goes, and how quickly that comes and goes. */
const DARK = { flying: 0.965, crying: 0.72, fades: 5 } as const;
const joined = (parts: THREE.BufferGeometry[]) => { const all = mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)))!; for (const part of parts) part.dispose(); return all; };

/** A wheel of pans on a chain: its lowest at `THINGS.hangs`, its chain up to the ceiling. */
function hanging(ceiling: number): THREE.BufferGeometry {
  const at = THINGS.hangs;
  return joined([
    new THREE.TorusGeometry(m(0.55), m(0.035), 6, 24).rotateX(Math.PI / 2).translate(0, m(at + 0.6), 0),
    new THREE.CylinderGeometry(m(0.02), m(0.02), m(Math.max(0.1, ceiling - at - 0.6)), 6).translate(0, m((ceiling + at + 0.6) / 2), 0),
    ...[0, 1, 2, 3, 4].flatMap((k) => { const [x, z] = [Math.cos((k * Math.PI * 2) / 5) * 0.55, Math.sin((k * Math.PI * 2) / 5) * 0.55]; return [
      new THREE.CylinderGeometry(m(0.018), m(0.018), m(0.3), 5).translate(m(x), m(at + 0.45), m(z)),
      new THREE.CylinderGeometry(m(0.17), m(0.13), m(0.07), 12).rotateX(Math.PI / 2).translate(m(x), m(at + 0.17), m(z)),
    ]; }),
  ]);
}
/** A suit of armour that stands to attention, its helmet's top at `THINGS.stands`. */
function standing(): THREE.BufferGeometry {
  const top = THINGS.stands;
  return joined([
    new THREE.SphereGeometry(m(0.15), 12, 8).scale(1, 1.2, 1).translate(0, m(top - 0.18), 0), new THREE.ConeGeometry(m(0.05), m(0.16), 6).translate(0, m(top + 0.02), 0),
    new THREE.CylinderGeometry(m(0.27), m(0.17), m(0.55), 10).translate(0, m(top - 0.65), 0),
    ...[-1, 1].flatMap((side) => [
      new THREE.SphereGeometry(m(0.13), 9, 7).translate(m(0.31 * side), m(top - 0.42), 0), new THREE.CylinderGeometry(m(0.065), m(0.05), m(0.6), 7).translate(m(0.35 * side), m(top - 0.75), 0),
      new THREE.CylinderGeometry(m(0.09), m(0.07), m(0.8), 8).translate(m(0.11 * side), m(0.45), 0), new THREE.BoxGeometry(m(0.13), m(0.08), m(0.28)).translate(m(0.11 * side), m(0.04), -m(0.05)),
    ]),
  ]);
}

export function createEchoView({ group }: MinigameStage, { course }: EchoRun): EchoView {
  const root = new THREE.Group();
  group.add(root);
  const { floor, things, round } = course;
  const { rings } = MEASURES[round];
  const stand = standing();
  const across = things.map(({ s, hangs, ceiling }) => {
    const { x, z, yaw } = along(course, s);
    const material = new THREE.MeshBasicMaterial({ color: hangs ? HANGS : STANDS, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const mesh = new THREE.Mesh(hangs ? hanging(ceiling) : stand, material);
    mesh.position.set(x, floor, z);
    mesh.rotation.y = yaw;
    mesh.renderOrder = 30;
    root.add(mesh);
    return { mesh, material };
  });
  // The front of the cry, and two behind it.
  const waves = [0, 1, 2].map((k) => {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48), new THREE.MeshBasicMaterial({ color: WAVE, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    mesh.renderOrder = 31;
    root.add(mesh);
    return { mesh, back: k * 0.7 };
  });
  // Where the next thing is, as he comes to it, but not which it is.
  const glint = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), new THREE.MeshBasicMaterial({ color: WAVE, transparent: true, opacity: 0, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
  glint.renderOrder = 31;
  root.add(glint);
  const his = new THREE.Vector3();
  const dark = { value: 0 };
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: 0x04050d, transparent: true, side: THREE.BackSide, depthWrite: false, fog: false }));
  shell.renderOrder = 20;
  shell.frustumCulled = false;
  shell.onBeforeRender = (_renderer, _scene, camera) => {
    const eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    const far = eye.distanceTo(his) + m(0.75);
    shell.matrixWorld.makeScale(far, far, far).setPosition(eye);
    shell.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, shell.matrixWorld);
  };
  const uniforms = { dark, him: { value: new THREE.Vector2() }, wide: { value: 1 }, size: { value: 0.5 } };
  const edges = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 at; void main() { at = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform float dark, wide, size; uniform vec2 him; varying vec2 at; void main() { vec2 off = (at - him) * vec2(wide, 1.0); gl_FragColor = vec4(0.004, 0.005, 0.012, dark * smoothstep(size, size * 1.7, length(off))); }',
  }));
  edges.renderOrder = 21;
  edges.frustumCulled = false;
  edges.onBeforeRender = (_renderer, _scene, camera) => {
    const { projectionMatrix: { elements } } = camera as THREE.PerspectiveCamera;
    const far = Math.max(0.3, new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld).distanceTo(his));
    const seen = his.clone().project(camera);
    uniforms.him.value.set(seen.x, seen.y);
    uniforms.wide.value = elements[5] / elements[0];
    uniforms.size.value = (m(0.95) / far) * elements[5];
  };
  root.add(shell, edges);
  let level = 0;

  return {
    draw(run, seconds) {
      const { time, doing, s, y, wave } = run;
      const wish = doing === 'flies' || doing === 'lands' && time - run.since < 0.3 ? DARK.flying : doing === 'listens' ? DARK.crying : doing === 'rises' ? DARK.flying : 0;
      level += (wish - level) * (1 - Math.exp(-DARK.fades * seconds));
      dark.value = level;
      (shell.material as THREE.MeshBasicMaterial).opacity = level;
      shell.visible = edges.visible = level > 0.01;
      const at = along(course, s);
      his.set(at.x, floor + m(y), at.z);
      across.forEach(({ mesh, material }, i) => {
        const [rang, passed] = [run.rang[i], run.passed[i]];
        const { hangs } = things[i];
        const ringing = rang === undefined || passed ? 0 : Math.max(0, 1 - Math.max(0, time - rang - rings) / 0.25) * Math.min(1, (time - rang) / 0.06);
        const isLast = passed && time - passed.at < 0.5 ? 1 - (time - passed.at) / 0.5 : 0;
        material.opacity = Math.max(ringing * 0.9, isLast * (passed?.isBrushed ? 1 : 0.22));
        material.color.copy(passed?.isBrushed ? HIT : hangs ? HANGS : STANDS);
        mesh.visible = material.opacity > 0.01;
        // Brushed, what hangs swings, and what stands rocks.
        const rocks = passed?.isBrushed ? Math.exp(-3 * (time - passed.at)) * Math.sin((time - passed.at) * 9) * 0.35 : 0;
        mesh.rotation.x = hangs ? 0 : -rocks;
        mesh.rotation.z = hangs ? rocks * 0.5 : 0;
      });
      waves.forEach(({ mesh, back }) => {
        const front = wave === undefined ? -1 : wave - back;
        const material = mesh.material as THREE.MeshBasicMaterial;
        mesh.visible = front > s && front < course.length;
        if (!mesh.visible) return;
        const { x, z, yaw } = along(course, front);
        mesh.position.set(x, floor + m(1.7), z);
        mesh.rotation.y = yaw;
        mesh.scale.setScalar(m(Math.min(1.5, 0.4 + (front - s) * 0.4)));
        material.opacity = Math.max(0, 0.75 - (front - s) * 0.035) * (1 - back * 0.35);
      });
      glint.visible = run.nears > 0;
      if (glint.visible) {
        const { x, z, yaw } = along(course, things[run.next].s);
        glint.position.set(x, floor + m(1.7), z);
        glint.rotation.y = yaw;
        // It closes as he comes, and is shut as he is there.
        glint.scale.setScalar(m(0.25 + 1.15 * (1 - run.nears)));
        (glint.material as THREE.MeshBasicMaterial).opacity = 0.15 + 0.6 * run.nears;
      }
      group.updateMatrixWorld(true);
    },
    dispose() {
      root.removeFromParent();
      root.traverse((one) => {
        const { geometry, material } = one as THREE.Mesh;
        geometry?.dispose();
        (material as THREE.Material | undefined)?.dispose();
      });
    },
  };
}
