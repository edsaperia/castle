// The bells of a tower that is a castle's grand feature (docs/CRITICAL_ROUTE.md, *Grand features*): three on beams across
// it, one over the other, each large enough to be seen from the floor, with their ropes hanging down.
import * as THREE from 'three';
import { bellRope } from '../../props/bellRope';
import { bell } from '../../props/shotTargets';
import { metres } from '../../scale';
import { lightInRoom } from '../castleLight';
import { feature } from '../feature';
import { FLOOR } from '../measures';

/** One bell: the middle of its beam, the way that runs, and half its length to the walls. */
export interface HungBell { at: readonly [x: number, y: number, z: number]; along: readonly [x: number, y: number]; half: number; radius: number; /** Where the lower end of its rope is. */ rope: number }

declare module '../feature' {
  interface Made {
    bells: { room: string; bells: readonly HungBell[] } | null;
  }
}

/** From the largest, lowest, to the smallest: how far down from the ceiling its beam is, as a share of the tower's height, and where it is on the floor. */
const BELLS = [{ radius: metres(0.95), down: 0.5, aside: 0 }, { radius: metres(0.7), down: 0.34, aside: 0.5 }, { radius: metres(0.5), down: 0.2, aside: -0.5 }] as const;
const BEAM = metres(0.3);
/** A rope ends within reach of whoever stands under it. */
const ROPE_END = metres(1.5);

export const bells = feature({
  name: 'bells',

  make: ({ plan, storeys }) => {
    const tower = plan.rooms.find(({ rises }) => rises);
    if (!tower) return null;
    const centres = tower.cells.map((id) => storeys.cells.get(id)!.centre);
    const [x, y] = [0, 1].map((k) => centres.reduce((sum, at) => sum + at[k], 0) / centres.length);
    // Square to the grid's cells, whose rows run slantwise.
    const [along, across] = [[Math.SQRT1_2, Math.SQRT1_2], [-Math.SQRT1_2, Math.SQRT1_2]] as const;
    const wide = Math.max(...centres.map((at) => Math.abs((at[0] - x) * along[0] + (at[1] - y) * along[1]))) + 0.85;
    const [foot, high] = [(tower.floor - 1) * FLOOR, (tower.floorsHigh + tower.rises!) * FLOOR];
    return {
      room: tower.id,
      bells: BELLS.map(({ radius, down, aside }): HungBell => ({
        at: [x + across[0] * aside * wide, y + across[1] * aside * wide, foot + high * (1 - down)], along, half: wide, radius, rope: foot + ROPE_END,
      })),
    };
  },

  view: ({ materials: { light } }) => ({ castle: { dressed }, rooms }) => {
    if (!dressed.bells) return {};
    const { room, bells: hung } = dressed.bells;
    const [metal, wood] = [new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35, side: THREE.DoubleSide }), new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.9 })];
    const hemp = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    const object = new THREE.Group();
    for (const { at: [x, y, z], along, half, radius, rope } of hung) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(half * 2, BEAM, BEAM), wood);
      beam.position.set(x, z, -y);
      beam.rotation.y = Math.atan2(along[1], along[0]);
      const own = new THREE.Mesh(bell(radius), metal);
      own.position.set(x, z - BEAM / 2 - radius * 0.95, -y);
      const top = z - BEAM / 2 - radius;
      const line = new THREE.Mesh(bellRope(top - rope), hemp);
      line.position.set(x + along[0] * radius * 0.5, top, -y - along[1] * radius * 0.5);
      object.add(beam, own, line);
    }
    lightInRoom(object, light, dressed.roomNumbers.get(room)!, 0.35);
    rooms.get(room)!.add(object);
    return { dispose: () => object.traverse((one) => { if (one instanceof THREE.Mesh) one.geometry.dispose(); }) };
  },
});
