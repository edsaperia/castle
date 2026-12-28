// The smoke of a hearth whose flue is shut (docs/MACHINES.md): soft puffs that come out under the breast, go up its front and
// spread under the ceiling. Each lies flat along what it goes by, for one that faced the eye would cut into the stone. They are lit by the room, and gone soon after the flue opens. Drawn as the flue's own part.
import * as THREE from 'three';
import type { Part } from '../../machines/machine';
import type { MachineRun } from '../../machines/run';
import { metres } from '../../scale';
import { SPIT } from '../../spitMeasures';
import type { DrawnPart } from './drawn';
import { fireOf } from './hearthFire';

const COUNT = 16;
/** Seconds that a puff lasts, and that the smoke takes to begin and to clear. */
const [LASTS, COMES, CLEARS] = [6.5, 2.5, 1.8];
/** How thick it is, at the thickest: what is on the breast is to be made out behind it. */
const THICK = 0.68;
/** In metres: from under the breast, up to the timbers, and out along them; and how large a puff is, first and last. */
const WAY = { from: 1.75, under: 3.45, clear: 0.24, spreads: 1.2, wide: 0.7, small: 0.85, large: 2.3 } as const;

/** A puff's place about the hearth's middle in metres, its size, how far it leans over from upright to flat, in radians, and how thick it is, a share of its time in. */
export function puffAt(nth: number, share: number): { along: number; up: number; out: number; size: number; leans: number; thick: number } {
  const [aside, drifts] = [((nth * 0.618034) % 1) * 2 - 1, ((nth * 0.414214) % 1) - 0.5];
  // Up first, and then along under the ceiling.
  const [rises, spreads] = [1 - (1 - Math.min(1, share / 0.6)) ** 2, Math.max(0, share - 0.35) / 0.65];
  const size = WAY.small + (WAY.large - WAY.small) * share ** 0.7;
  const leans = (Math.PI / 2) * Math.min(1, Math.max(0, (share - 0.3) / 0.35));
  const top = WAY.under - (Math.cos(leans) * size) / 2 - nth * 0.012;
  return {
    along: aside * WAY.wide + spreads * (aside * 0.5 + drifts) * WAY.spreads + Math.sin(share * 5 + nth) * 0.07,
    up: WAY.from + (top - WAY.from) * rises,
    // Its upper edge goes out from the wall first.
    out: SPIT.front + WAY.clear + nth * 0.012 + (Math.sin(leans) * size) / 2 + spreads * WAY.spreads,
    size, leans,
    thick: THICK * Math.min(1, share / 0.12) * (1 - share) ** 0.6,
  };
}

let soft: THREE.Texture | undefined;
/** A puff: full in its middle, with a lumpy edge that thins out. */
function puffPicture(): THREE.Texture {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const [x, y] = [((i % size) + 0.5) / (size / 2) - 1, (Math.floor(i / size) + 0.5) / (size / 2) - 1];
    const round = Math.atan2(y, x);
    const edge = 0.8 + 0.09 * Math.sin(round * 3 + 1) + 0.06 * Math.sin(round * 5 + 2.5);
    const k = Math.min(1, Math.max(0, 1 - Math.hypot(x, y) / edge) / 0.75);
    data.set([255, 255, 255, Math.round(255 * k * k * (3 - 2 * k))], i * 4);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** The corners of a puff, as shares of half its size: along the wall, and up its sheet. */
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;

/** All its puffs are one draw. */
export function smoke({ id }: Part): DrawnPart {
  const material = new THREE.MeshStandardMaterial({ name: 'Smoke', color: 0x8d929c, emissive: 0x24272d, side: THREE.DoubleSide, map: (soft ??= puffPicture()), roughness: 1, transparent: true, depthWrite: false, vertexColors: true });
  const each = <T,>(make: (nth: number, corner: readonly [number, number]) => T[]): T[] => Array.from({ length: COUNT }, (_, nth) => CORNERS.flatMap((corner) => make(nth, corner))).flat();
  const shape = new THREE.BufferGeometry();
  const place = new THREE.Float32BufferAttribute(new Float32Array(COUNT * 12), 3);
  const facing = new THREE.Float32BufferAttribute(new Float32Array(COUNT * 12), 3);
  const thick = new THREE.Float32BufferAttribute(each(() => [1, 1, 1, 0]), 4);
  shape.setAttribute('position', place).setAttribute('normal', facing).setAttribute('color', thick)
    .setAttribute('uv', new THREE.Float32BufferAttribute(each((_, [a, b]) => [(a + 1) / 2, (b + 1) / 2]), 2))
    .setIndex(Array.from({ length: COUNT }, (_, nth) => [0, 1, 2, 0, 2, 3].map((k) => nth * 4 + k)).flat());
  const object = new THREE.Group();
  const mesh = new THREE.Mesh(shape, material);
  // It moves about more than its own box would be worked out for.
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  object.add(mesh);
  let [much, last] = [undefined as number | undefined, NaN];
  /** The fire burns all the time: how far it has gone is the time. */
  const timeOf = (run: MachineRun) => { const fire = fireOf(run, id); return fire ? run.movedOf(fire.id) : 0; };
  const isShut = (run: MachineRun) => run.stateOf(id) !== 'going';
  return {
    object,
    follows: (run) => (isShut(run) || much !== 0 ? timeOf(run) : 'clear'),
    show(_, run) {
      const time = timeOf(run);
      const seconds = Math.max(0, time - (Number.isNaN(last) ? time : last));
      last = time;
      // As one first sees it, it has been so all along.
      much = much === undefined ? Number(isShut(run)) : isShut(run) ? Math.min(1, much + seconds / COMES) : Math.max(0, much - seconds / CLEARS);
      object.visible = much > 0;
      if (!object.visible) return;
      for (let nth = 0; nth < COUNT; nth++) {
        const { along, up, out, size, leans, thick: own } = puffAt(nth, (time / LASTS + nth / COUNT) % 1);
        const [cos, sin] = [Math.cos(leans), Math.sin(leans)];
        CORNERS.forEach(([a, b], k) => {
          const at = nth * 4 + k;
          // About the flue's own middle, which is up in the breast.
          place.setXYZ(at, metres(along + (a * size) / 2), metres(up - SPIT.flue.up + (b * size * cos) / 2), metres(out - SPIT.flue.out + (b * size * sin) / 2));
          // Turned a little down, for the fire under it to warm it.
          facing.setXYZ(at, 0, -0.5 * cos - 0.866 * sin, 0.866 * cos - 0.5 * sin);
          thick.setW(at, own * much!);
        });
      }
      place.needsUpdate = facing.needsUpdate = thick.needsUpdate = true;
    },
  };
}
