// The drawing of Dog at the mill's hand wheel: the chain from its rim to her teeth, spots for how hard she and the river pull,
// and dust from her paws. The wheel and all that it works are the castle's, and go by the machine.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { puffShape } from '../../props/bargeThings';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import { inFrom } from '../doorway';
import { chainOfLinks, SPOTS, strainSpots, type SpotRow, type Spot3 } from '../../props/strain';
import type { TugRun } from '../tug/tug';
import type { HaulPlace } from './place';

export interface SluiceView { /** Without `teeth` the chain hangs from the wheel, if it is still to be seen there. */
  draw(run: TugRun, her: Spot3, teeth: Spot3 | undefined, hangs?: boolean): void; dispose(): void }

const [PUFFS, PUFF_LASTS] = [16, 0.5];
/** Let go of, so much of the chain hangs from the rim. */
const HANGS = metres(0.6);

export function createSluiceView({ group, carried, litAt }: MinigameStage, place: HaulPlace): SluiceView {
  const meshes: THREE.Mesh[] = [];
  const add = <T extends THREE.Mesh>(mesh: T): T => { mesh.frustumCulled = false; meshes.push(mesh); group.add(mesh); return mesh; };
  const plain = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const chain = chainOfLinks(add, litAt ? litAt(plain, place.room, place.at) : lightByCarried(plain, carried));
  const strain = strainSpots(add);
  const puffs = add(new THREE.InstancedMesh(puffShape(), new THREE.MeshBasicMaterial({ color: 0xd9cdb8, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide }), PUFFS));
  const [matrix, at, scale] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()];
  const { yaw } = place.camera;
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const dust: (Spot3 & { at: number })[] = [];
  // From the side of the rim that is nearest her.
  const rim = { x: place.wheel.x - place.out.x * place.radius, y: place.wheel.y, z: place.wheel.z - place.out.z * place.radius };
  return {
    draw(run, her, teeth, hangs = true) {
      const { time, phase, through, charge, dug } = run;
      chain.through(teeth ? [rim, teeth] : hangs ? [rim, { ...rim, y: rim.y - HANGS }] : []);
      const isLast = phase === 'rages' || phase === 'heaves all';
      const river = phase === 'tells' ? Math.ceil(through * (run.isFeint ? 2 : 3)) : phase === 'pulls' ? 3 : phase === 'rages' ? Math.ceil(through * 4) : phase === 'heaves all' ? 4 : 0;
      const rows: SpotRow[] = [];
      if (dug !== undefined) rows.push({ at: her, up: metres(1.25), lit: Math.floor(charge * SPOTS + 1e-6), colour: 'gold', count: SPOTS });
      if (river > 0) rows.push({ at: place.at, up: metres(1.25), lit: river, colour: 'red', count: isLast ? 4 : 3 });
      strain.draw(rows, yaw, time);
      if ((phase === 'pulls' || phase === 'heaves all') && time - (dust.at(-1)?.at ?? -1) > 0.05) { const { x, y, z } = inFrom({ at: her, out: place.out }, 0, Math.sin(time * 80) * metres(0.2)); dust.push({ x, y, z, at: time }); }
      while (dust.length > PUFFS || (dust.length && time - dust[0].at > PUFF_LASTS)) dust.shift();
      puffs.count = dust.length;
      dust.forEach((one, i) => {
        const k = (time - one.at) / PUFF_LASTS;
        puffs.setMatrixAt(i, matrix.compose(at.set(one.x, one.y + metres(0.08 + 0.35 * k), one.z), turn, scale.setScalar((0.3 + 0.7 * k) * Math.min(1, (1 - k) * 2.5))));
      });
      puffs.instanceMatrix.needsUpdate = true;
      group.updateMatrixWorld(true);
    },
    dispose() {
      group.remove(...meshes);
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
      }
    },
  };
}
