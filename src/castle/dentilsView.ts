// How the dentils outside are drawn: every course as a flat picture, all at once, and real blocks before the pictures that
// are near the player. A block hides just what is painted of it, so nothing has to change where it comes or goes.
import * as THREE from 'three';
import { DENTIL } from '../dentilFitting';
import { texture } from '../materials/library';
import { dentilTone } from '../materials/dentils';
import type { Surface } from '../materials/surface';
import { castleGeometry, type CastleMaterials } from './castleMaterials';
import { lightByCorner } from './castleLight';
import { createCopies, type Copy } from './copies';
import type { DentilCourse } from './dentils';
import type { InSight } from './feature';
import type { MeshData } from './meshData';
import { weathered } from './weathering';

/** Blocks are made this near the player. From further off they stand out by less than two pixels or so. */
export const BLOCKS_WITHIN = { desktop: 16, phone: 10 } as const;
export const MOST_BLOCKS = { desktop: 1400, phone: 700 } as const;
/** They are chosen again when the player has gone this far. */
const STEP = 1;

/** The courses with their blocks made, nearest first: as many whole ones as `most` allows. */
export function coursesNear(courses: readonly DentilCourse[], { x, y, z }: InSight['eye'], within: number, most: number): number[] {
  const far = ({ from, to, foot }: DentilCourse) => Math.hypot((from[0] + to[0]) / 2 - x, (from[1] + to[1]) / 2 + z, foot - y);
  let blocks = 0;
  return courses.map((course, i) => [far(course), i] as const).filter(([away]) => away < within).sort(([a], [b]) => a - b)
    .map(([, i]) => i).filter((i) => (blocks += courses[i].count) <= most);
}

/** One block a unit wide, its back at z = 0 and its foot at 0. It has no back and no top. */
function blockShape(): THREE.BufferGeometry {
  const shape = new THREE.BoxGeometry(1, DENTIL.high, DENTIL.proud).translate(0, DENTIL.high / 2, DENTIL.proud / 2).toNonIndexed();
  const [position, normal, uv] = ['position', 'normal', 'uv'].map((name) => shape.getAttribute(name) as THREE.BufferAttribute);
  const kept = Array.from({ length: position.count }, (_, i) => i).filter((i) => normal.getZ(i) > -0.5 && normal.getY(i) < 0.5);
  for (const i of kept) uv.setXY(i, position.getX(i) * DENTIL.pitch * DENTIL.share + position.getZ(i), position.getY(i) + position.getZ(i));
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(kept.flatMap((i) => [position.getX(i), position.getY(i), position.getZ(i)]), 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(kept.flatMap((i) => [normal.getX(i), normal.getY(i), normal.getZ(i)]), 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(kept.flatMap((i) => [uv.getX(i), uv.getY(i)]), 2));
}

export function createDentilsView(courses: readonly DentilCourse[], relief: MeshData, picture: Surface, { get, light, weather }: CastleMaterials, isPhone: boolean) {
  const device = isPhone ? 'phone' : 'desktop';
  const object = new THREE.Group();
  object.name = 'Dentils';
  const map = texture(picture.colour, picture, true);
  map.wrapT = THREE.ClampToEdgeWrapping;
  const painted = weathered(lightByCorner(new THREE.MeshLambertMaterial({ map }), light), weather);
  painted.name = 'Dentils far off';
  const far = new THREE.Mesh(castleGeometry(relief), painted);
  far.receiveShadow = true;
  object.add(far);

  const geometry = blockShape();
  const blocks = createCopies(object, [{ geometry, material: get('Carved stone') }], MOST_BLOCKS[device]);
  /** The blocks of a course, made the first time it is near. */
  const made = new Map<number, Copy[]>();
  const up = new THREE.Vector3(0, 1, 0);
  function blocksOf(i: number): Copy[] {
    if (!made.has(i)) {
      const { from: [fx, fy], to: [tx, ty], foot, count } = courses[i];
      const long = Math.hypot(tx - fx, ty - fy);
      const wide = (long / count) * DENTIL.share;
      // Its front looks to the left of the way along it.
      const turn = new THREE.Matrix4().makeRotationAxis(up, Math.atan2(ty - fy, tx - fx) + Math.PI);
      made.set(i, Array.from({ length: count }, (_, k) => {
        const share = (k + 0.5) / count;
        // The sky's light at the course's two ends, which its picture has too.
        const sky = (relief.light[i * 16 + 7] * (1 - share) + relief.light[i * 16 + 3] * share) / 255;
        return {
          matrix: turn.clone().scale(new THREE.Vector3(wide, 1, 1)).setPosition(fx + (tx - fx) * share, foot, -(fy + (ty - fy) * share)),
          light: [0, 0, 0, Math.min(1, sky * dentilTone(k * 3 + i))],
        };
      }));
    }
    return made.get(i)!;
  }

  let from: InSight['eye'] | undefined;
  return {
    object,
    showFor({ outside, eye }: InSight) {
      if (!outside || from && Math.hypot(eye.x - from.x, eye.y - from.y, eye.z - from.z) < STEP) return;
      from = { ...eye };
      blocks.show(coursesNear(courses, eye, BLOCKS_WITHIN[device], MOST_BLOCKS[device]).flatMap(blocksOf));
    },
    dispose() {
      blocks.dispose();
      geometry.dispose();
      far.geometry.dispose();
      map.dispose();
      painted.dispose();
    },
  };
}
