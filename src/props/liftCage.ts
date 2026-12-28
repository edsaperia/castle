// The cage of a lift (docs/MACHINES.md): a floor of boards on two beams, four posts with rails between them, and a frame at
// the top that its rope is made fast to. On its open sides a bar goes up out of the way when it has come to a landing. In
// grid units, about the middle of its floor's top; its way out at the head is towards x.
import * as THREE from 'three';
import type { MaterialLibrary } from '../materials/library';
import { rope } from './machineParts';
import { box, Parts } from './parts';

const [HIGH, RAIL, POST, BOARDS] = [1.02, 0.5, 0.045, 7];

export interface LiftCage {
  readonly object: THREE.Group;
  /** From 0 at its foot to 1 at its head, `rises` over it; the wheel its rope goes to is `over` its foot. */
  show(moved: number): void;
}

/** `half` is half its side, and `enters` how many quarter turns round from x one gets in at its foot. Its `weight` hangs so far out on another side, and the rope goes over two wheels to it, on a beam. */
export function liftCage(library: MaterialLibrary, { half, enters, rises, over, weight, wheel }: { half: number; enters: number; rises: number; over: number; weight: { side: number; far: number }; wheel: number }): LiftCage {
  const cage = new Parts(library);
  const wide = (half * 2) / BOARDS;
  for (let k = 0; k < BOARDS; k++) cage.add('Rough timber', box(half * 2, 0.03, wide - 0.008, 0, -0.015, -half + (k + 0.5) * wide));
  for (const z of [-1, 1]) cage.add('Rough timber', box(half * 2, 0.045, 0.07, 0, -0.052, z * half * 0.6));
  const quarter = (k: number) => new THREE.Matrix4().makeRotationY(-(k * Math.PI) / 2);
  for (const k of [0, 1, 2, 3]) {
    const turn = quarter(k);
    const at = half - POST / 2;
    cage.add('Rough timber', box(POST, HIGH, POST, at, HIGH / 2, at), turn).add('Rough timber', box(POST * 1.1, POST * 1.1, half * 2, at, HIGH, 0), turn);
    cage.add('Wrought iron', box(POST + 0.012, 0.03, POST + 0.012, at, HIGH - 0.07, at), turn).add('Wrought iron', box(POST + 0.012, 0.03, POST + 0.012, at, 0.02, at), turn);
    if (k === 0 || k === enters) continue;
    for (const up of [RAIL, RAIL * 0.55]) cage.add('Rough timber', box(POST * 0.7, POST * 0.8, half * 2 - POST * 2, at, up, 0), turn);
  }
  // Two irons from corner to corner, up to the ring that the rope is tied to.
  const peak = HIGH + 0.14;
  for (const k of [0, 1, 2, 3]) {
    const [reach, up] = [(half - POST / 2) * Math.SQRT2, peak - HIGH];
    cage.add('Wrought iron', new THREE.CylinderGeometry(0.01, 0.01, Math.hypot(reach, up), 6).rotateZ(Math.atan2(reach, up)).translate(reach / 2, HIGH + up / 2, 0), new THREE.Matrix4().makeRotationY(-((k + 0.5) * Math.PI) / 2));
  }
  cage.add('Wrought iron', new THREE.TorusGeometry(0.035, 0.009, 6, 12).translate(0, peak + 0.02, 0));

  const object = new THREE.Group();
  const own = cage.build('Lift');
  // A bar across each open side, on a pin at one post.
  const bars = [{ side: 0, end: 1 }, { side: enters, end: 0 }].map(({ side, end }) => {
    const parts = new Parts(library).add('Rough timber', box(0.03, 0.04, half * 2 - POST, 0, 0, half - POST)).add('Wrought iron', new THREE.CylinderGeometry(0.02, 0.02, 0.06, 8).rotateZ(Math.PI / 2));
    const [holder, bar] = [new THREE.Group(), parts.build('Bar')];
    holder.rotation.y = -(side * Math.PI) / 2;
    bar.position.set(half - POST / 2, RAIL, -half + POST);
    holder.add(bar);
    own.add(holder);
    return { bar, end };
  });
  const line = new THREE.Mesh(rope(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  line.castShadow = true;
  line.position.y = over;
  // Still, over it all: a beam from pier to pier with the two wheels under it, and the rope across.
  const beam = new Parts(library).add('Rough timber', box(half * 2 + 0.44, 0.09, 0.1, 0, over + wheel + 0.1, 0), quarter(weight.side));
  const across = new THREE.Mesh(rope(), line.material);
  across.rotation.set(0, -(weight.side * Math.PI) / 2, Math.PI / 2, 'YXZ');
  across.position.set(0, over + wheel, 0);
  across.scale.y = weight.far;
  object.add(own, line, beam.build('Beam'), across);
  return {
    object,
    show(moved) {
      own.position.y = moved * rises;
      line.scale.y = Math.max(0.01, over - moved * rises - peak - 0.05);
      // Up in the last hand's breadth of its way, and down as it sets out.
      for (const { bar, end } of bars) bar.rotation.x = -Math.max(0, 1 - (Math.abs(moved - end) * rises) / 0.12) * 1.45;
    },
  };
}
