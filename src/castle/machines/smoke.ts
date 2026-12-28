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

export function smoke({ id }: Part): DrawnPart {
  const object = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ name: 'Smoke', color: 0x8d929c, emissive: 0x24272d, side: THREE.DoubleSide, map: (soft ??= puffPicture()), roughness: 1, transparent: true, depthWrite: false, vertexColors: true });
  const puffs = Array.from({ length: COUNT }, () => {
    const shape = new THREE.PlaneGeometry(1, 1);
    // Turned a little down, for the fire under it to warm it.
    for (let i = 0; i < 4; i++) shape.getAttribute('normal').setXYZ(i, 0, -0.5, 0.866);
    const thick = new THREE.Float32BufferAttribute(new Array(16).fill(1), 4);
    shape.setAttribute('color', thick);
    const mesh = new THREE.Mesh(shape, material);
    mesh.renderOrder = 6;
    object.add(mesh);
    return { mesh, thick };
  });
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
      puffs.forEach(({ mesh, thick }, nth) => {
        const { along, up, out, size, leans, thick: own } = puffAt(nth, (time / LASTS + nth / COUNT) % 1);
        // About the flue's own middle, which is up in the breast.
        mesh.position.set(metres(along), metres(up - SPIT.flue.up), metres(out - SPIT.flue.out));
        mesh.rotation.x = leans;
        mesh.scale.setScalar(metres(size));
        for (let i = 0; i < 4; i++) thick.setW(i, own * much!);
        thick.needsUpdate = true;
      });
    },
  };
}
