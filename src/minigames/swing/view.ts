// The drawing of the swing: what hangs from the ceiling, the way he would fly if he let go now, and a ring round the next
// thing. A rough one, of plain shapes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lightByCarried } from '../../castle/carriedLight';
import { metres as m } from '../../scale';
import type { MinigameStage } from '../stage';
import { along } from '../way';
import type { ThingKind } from './course';
import { BODY } from './measures';
import type { SwingRun } from './swing';

export interface SwingView { draw(run: SwingRun, seconds: number): void; dispose(): void }

const [IRON, OAK, HEMP, RED, BRASS, WAX, FLAME] = [0x4a4650, 0x8a5a30, 0xc09a62, 0xa8283a, 0xe0ab48, 0xf2e6cc, 0xffd070];
const [COOL, GOOD, WARM] = [0xcdbcff, 0x4df07a, 0xffc070].map((hex) => new THREE.Color(hex));
const tinted = (geometry: THREE.BufferGeometry, colour: number): THREE.BufferGeometry => {
  const loose = geometry.index ? geometry.toNonIndexed() : geometry;
  loose.deleteAttribute('uv');
  const { r, g, b } = new THREE.Color(colour);
  return loose.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: loose.getAttribute('position').count * 3 }, (_, i) => [r, g, b][i % 3]), 3));
};
/** Each with the place that is held in its middle, hanging down from there up to 1 long, which is stretched to its length: a rope. The rest is as it is. */
const HANDLES: Readonly<Record<ThingKind, () => THREE.BufferGeometry[]>> = {
  chandelier: () => [
    tinted(new THREE.TorusGeometry(m(0.34), m(0.035), 6, 20).rotateX(Math.PI / 2), IRON),
    ...[0, 1, 2, 3, 4, 5].flatMap((k) => { const [x, z] = [Math.cos((k * Math.PI) / 3) * 0.34, Math.sin((k * Math.PI) / 3) * 0.34]; return [tinted(new THREE.CylinderGeometry(m(0.025), m(0.025), m(0.12), 6).translate(m(x), m(0.09), m(z)), WAX), tinted(new THREE.SphereGeometry(m(0.032), 6, 5).scale(1, 1.7, 1).translate(m(x), m(0.19), m(z)), FLAME)]; }),
    ...[0, 1, 2].map((k) => tinted(new THREE.CylinderGeometry(m(0.01), m(0.01), m(0.48), 4).translate(0, m(0.24), 0).rotateZ(0.78).translate(m(0.34), 0, 0).rotateY((k * Math.PI * 2) / 3), IRON)),
  ],
  beam: () => [tinted(new THREE.CylinderGeometry(m(0.045), m(0.045), m(0.95), 8).rotateZ(Math.PI / 2), OAK), ...[-1, 1].map((side) => tinted(new THREE.SphereGeometry(m(0.065), 8, 6).translate(m(0.47) * side, 0, 0), OAK))],
  rope: () => [tinted(new THREE.SphereGeometry(m(0.075), 8, 6), HEMP), tinted(new THREE.ConeGeometry(m(0.05), m(0.22), 7).rotateX(Math.PI).translate(0, -m(0.14), 0), HEMP)],
  'bell rope': () => [tinted(new THREE.CylinderGeometry(m(0.055), m(0.055), m(0.45), 8), RED), tinted(new THREE.SphereGeometry(m(0.08), 8, 6).translate(0, -m(0.26), 0), BRASS), tinted(new THREE.ConeGeometry(m(0.07), m(0.22), 8).translate(0, -m(0.4), 0), RED)],
};
const DOTS = 24;

function glow(): THREE.DataTexture {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const r = Math.hypot(((i % size) + 0.5) / (size / 2) - 1, (Math.floor(i / size) + 0.5) / (size / 2) - 1);
    pixels.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - r) ** 1.5)], i * 4);
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function createSwingView({ group, carried }: MinigameStage, { course }: SwingRun): SwingView {
  const root = new THREE.Group();
  group.add(root);
  const { floor, things } = course;
  const map = glow();
  const solid = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x3a2c1c }), carried);
  const line = new THREE.CylinderGeometry(m(0.018), m(0.018), 1, 6, 1, true).translate(0, -0.5, 0);
  const [chainLine, ropeLine] = [tinted(line.clone(), IRON), tinted(line, HEMP)];
  const hung = things.map((thing) => {
    const { x, z, yaw } = along(course, thing.s);
    const top = new THREE.Group();
    top.position.set(x, floor + m(thing.top), z);
    top.rotation.y = yaw;
    const isRope = thing.kind === 'rope' || thing.kind === 'bell rope';
    const above = new THREE.Mesh(isRope ? ropeLine : chainLine, solid);
    above.scale.y = m(Math.max(0.01, thing.ceiling - thing.top));
    above.position.y = above.scale.y;
    const swings = new THREE.Group();
    const parts = HANDLES[thing.kind]();
    const shape = mergeGeometries(parts)!;
    for (const part of parts) part.dispose();
    const handle = new THREE.Mesh(shape, solid);
    handle.position.y = -m(thing.long);
    const down = (side: number) => {
      const mesh = new THREE.Mesh(isRope ? ropeLine : chainLine, solid);
      mesh.scale.y = m(thing.kind === 'chandelier' ? Math.max(0.05, thing.long - 0.34) : Math.hypot(thing.long, side));
      mesh.rotation.z = Math.atan2(side, thing.long);
      return mesh;
    };
    swings.add(handle, ...(thing.kind === 'beam' ? [down(-0.4), down(0.4)] : [down(0)]));
    const knob = new THREE.Mesh(new THREE.SphereGeometry(m(0.05), 8, 6), new THREE.MeshLambertMaterial({ color: IRON }));
    top.add(above, swings, knob);
    root.add(top);
    return { swings };
  });
  const sprite = (colour: THREE.Color, over = false) => {
    const one = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: colour, transparent: true, depthWrite: false, depthTest: !over, blending: THREE.AdditiveBlending, fog: false }));
    root.add(one);
    return one;
  };
  const dots = Array.from({ length: DOTS }, () => sprite(COOL, true));
  const halo = sprite(WARM);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 40), new THREE.MeshBasicMaterial({ color: COOL, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }));
  ring.renderOrder = 6;
  // Turned to whoever looks: seen from the side it is a line.
  ring.onBeforeRender = (_renderer, _scene, camera) => { ring.quaternion.copy(camera.quaternion); ring.updateMatrixWorld(); ring.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, ring.matrixWorld); };
  root.add(ring);

  return {
    draw(run) {
      const { time, on, doing, ahead } = run;
      // The way on is the way that he faces, down its own -z.
      hung.forEach(({ swings }, i) => { swings.rotation.x = run.angles[i]; });
      const next = doing === 'hangs' || doing === 'flies' || doing === 'waits' || doing === 'leaps' ? Math.min(things.length - 1, on + 1) : -1;
      ring.visible = halo.visible = next >= 0;
      if (next >= 0) {
        const thing = things[next];
        const { x, z } = along(course, thing.s + Math.sin(run.angles[next]) * thing.long);
        ring.position.set(x, floor + m(thing.top - Math.cos(run.angles[next]) * thing.long), z);
        halo.position.copy(ring.position);
        const isNow = run.isNear || ahead?.isGood === true;
        const material = ring.material as THREE.MeshBasicMaterial;
        material.color.copy(run.isLate ? WARM : isNow ? GOOD : COOL);
        material.opacity = isNow ? 1 : 0.65;
        ring.scale.setScalar(m(0.55 + (run.isNear ? 0.12 * Math.sin(time * (run.isLate ? 40 : 22)) : 0.03 * Math.sin(time * 4))));
        halo.scale.setScalar(m(2.2));
        (halo.material as THREE.SpriteMaterial).opacity = 0.5;
      }
      const places = ahead && ahead.places.at(-1)!.s - ahead.places[0].s > 0.9 ? ahead.places : undefined;
      dots.forEach((dot, k) => {
        const at = places?.[Math.round((k / (DOTS - 1)) * Math.min(places.length - 1, 40))];
        dot.visible = at !== undefined;
        if (!at) return;
        const { x, z } = along(course, at.s);
        // From the middle of him to where his paws would be: into the ring, if it is right.
        dot.position.set(x, floor + m(at.y + BODY.hangs * (1 - Math.cos((k / DOTS) * Math.PI)) / 2), z);
        dot.scale.setScalar(m(0.2 + 0.1 * (k / DOTS)));
        const material = dot.material as THREE.SpriteMaterial;
        material.color.copy(ahead!.isGood ? GOOD : COOL);
        material.opacity = ahead!.isGood ? 1 : 0.7;
      });
      group.updateMatrixWorld(true);
    },
    dispose() {
      root.removeFromParent();
      root.traverse((one) => {
        const { geometry, material } = one as THREE.Mesh;
        if (!(one as THREE.Sprite).isSprite) geometry?.dispose();
        (material as THREE.Material | undefined)?.dispose();
      });
      map.dispose();
    },
  };
}
