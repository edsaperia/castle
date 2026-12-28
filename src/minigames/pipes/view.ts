// What is drawn at the pipes besides them, which are the castle's own: a frame on the square that the keys are at, and water
// that spurts from the end it stops at.
import * as THREE from 'three';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import { PANEL } from './measures';
import type { PipesRun } from './pipes';
import { onPanel, type PipesPlace } from './place';

export interface PipesView { draw(run: PipesRun): void; dispose(): void }

const DROPS = 14;
const FALLS = metres(6);
/** The way it comes out, by the side of the square it is at: up, right, down and left. */
const WAYS = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;

export function createPipesView({ group }: MinigameStage, { part }: PipesPlace): PipesView {
  const half = PANEL.square / 2;
  const frame = new THREE.Mesh(new THREE.RingGeometry(half * 0.98, half * 1.12, 4, 1, Math.PI / 4).scale(Math.SQRT1_2 * 1.38, Math.SQRT1_2 * 1.38, 1), new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.9, depthTest: false, fog: false, side: THREE.DoubleSide }));
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(metres(0.014), 6, 5), new THREE.MeshBasicMaterial({ color: 0xbfe8f7, transparent: true, opacity: 0.85 }), DROPS);
  frame.rotation.y = part.yaw + Math.PI / 2;
  frame.renderOrder = 4;
  for (const one of [frame, drops]) { one.frustumCulled = false; group.add(one); }
  const matrix = new THREE.Matrix4();
  return {
    draw(run) {
      const { cursor, flow, filled, time, since } = run;
      frame.visible = cursor !== undefined && since === undefined;
      if (cursor !== undefined) { const { x, y, z } = onPanel(part, cursor, metres(0.3)); frame.position.set(x, y, z); }
      const { last } = flow;
      drops.visible = last !== undefined && flow.out === undefined && filled >= flow.squares.length;
      if (drops.visible && last) {
        const [right, up] = WAYS[last.side];
        for (let k = 0; k < DROPS; k++) {
          const t = ((time * 1.7 + k / DROPS) % 1) * 0.55;
          const spread = Math.sin(k * 12.9) * 0.5;
          const { x, y, z } = onPanel(part, last.square, metres(0.19) + t * metres(0.5) * (0.6 + 0.4 * Math.cos(k * 7.7)), right * (half + t * metres(0.7)) + spread * t * metres(0.5) * Math.abs(up), up * (half + t * metres(0.9)) + spread * t * metres(0.4) * Math.abs(right) - (FALLS * t * t) / 2);
          drops.setMatrixAt(k, matrix.makeTranslation(x, y, z));
        }
        drops.instanceMatrix.needsUpdate = true;
      }
      group.updateMatrixWorld(true);
    },
    dispose() {
      group.remove(frame, drops);
      for (const one of [frame, drops]) { one.geometry.dispose(); one.material.dispose(); }
      drops.dispose();
    },
  };
}
