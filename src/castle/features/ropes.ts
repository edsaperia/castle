// The ropes left in the castle (src/ropes/), drawn where they were left, with the hook that holds each. It makes nothing:
// a castle begins with none.
import * as THREE from 'three';
import { hookShape, ropeShape } from '../../props/playThings';
import { lieOf } from '../../ropes/ropes';
import { lightByCarried } from '../carriedLight';
import { feature } from '../feature';

/** So many times as thick as it is made: a rope across is seen from far off, against the sky. */
export const STRUNG = 3.5;
const HUNG = 2;
const UP = new THREE.Vector3(0, 1, 0);

export const ropes = feature({
  name: 'ropes',

  view: ({ materials: { light } }) => ({ castle: { ropes: left } }) => {
    const object = new THREE.Group();
    object.name = 'Ropes';
    let drawn: { material: THREE.Material; line: THREE.BufferGeometry; hook: THREE.BufferGeometry } | undefined;
    let version = -1;
    function draw() {
      object.clear();
      if (left.all.length === 0) return;
      drawn ??= { material: lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x3a2c1c }), light.uniforms), line: ropeShape(), hook: hookShape() };
      for (const own of left.all) {
        const { ends } = own;
        const thick = lieOf(own) === 'hangs' ? HUNG : STRUNG;
        const [high, low] = ends.map(({ at }) => new THREE.Vector3(at.x, at.y, at.z));
        const way = high.clone().sub(low);
        const rope = new THREE.Mesh(drawn.line, drawn.material);
        rope.position.copy(low);
        rope.scale.set(thick, Math.max(1e-3, way.length()), thick);
        rope.quaternion.setFromUnitVectors(UP, way.normalize());
        object.add(rope);
        ends.forEach(({ by }, i) => {
          if (by !== 'hook') return;
          const hook = new THREE.Mesh(drawn!.hook, drawn!.material);
          hook.position.copy(i ? low : high);
          hook.quaternion.copy(rope.quaternion);
          hook.scale.setScalar(1.6);
          object.add(hook);
        });
      }
      object.updateMatrixWorld(true);
    }
    return {
      object,
      move() {
        if (version === left.version) return;
        version = left.version;
        draw();
      },
      dispose() { for (const one of drawn ? Object.values(drawn) : []) one.dispose(); },
    };
  },
});
