// The light of each guard's lantern on the floor, in past the guards and in the bonk: it reaches just as far as he sees, and
// is stopped by what stops his sight. The guards themselves are drawn by the guards' own view (src/guards/view.ts).
import * as THREE from 'three';
import type { GuardBody } from '../../guards/guards';
import { facing } from '../../guards/senses';
import type { Level } from '../../player/level';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';

export interface LanternLight {
  /** `sees` is how far they see whoever plays, as they are now. */
  draw(now: { readonly guards: readonly GuardBody[]; readonly time: number; readonly sees: number }, seconds: number): void;
  dispose(): void;
}

/** Rays across the light, and rings along it. The pool round his feet, where he hears a step, has rays of its own all round. */
const [ACROSS, RINGS] = [44, 7];
/** As high over the floor as clears a rug, and the height at which the stone is asked how far the light goes. */
const OVER = metres(0.035);
const ASKED_AT = metres(1.05);
const CALM = new THREE.Color(1, 0.6, 0.22);
const UNSURE = new THREE.Color(1.25, 0.95, 0.08);
const SURE = new THREE.Color(1.3, 0.2, 0.08);

/** `heard` is as near as a walk is heard, which is the faint pool round his feet. */
export function createLanternLight({ group }: MinigameStage, level: Level, count: number, { reach, halfAngle, heard }: { reach: number; halfAngle: number; heard: number }): LanternLight {
  /** How far the light reaches as drawn, which follows how far they see. */
  let lit = reach;
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  /** Two fans for each guard: ahead of him, and round his feet. */
  const fans = Array.from({ length: count }).flatMap(() => [{ from: -halfAngle, to: halfAngle, reach, edge: true }, { from: -Math.PI, to: Math.PI, reach: heard, edge: false }]).map((shape) => {
    const corners = (ACROSS + 1) * (RINGS + 1);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(corners * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setIndex(Array.from({ length: ACROSS * RINGS }, (_, k) => {
      const [i, j] = [k % ACROSS, Math.floor(k / ACROSS)];
      const [a, b, c, d] = [j * (ACROSS + 1) + i, j * (ACROSS + 1) + i + 1, (j + 1) * (ACROSS + 1) + i, (j + 1) * (ACROSS + 1) + i + 1];
      return [a, b, c, b, d, c];
    }).flat());
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    group.add(mesh);
    return { ...shape, geometry, mesh };
  });
  const colour = new THREE.Color();
  let flicker = 0;

  function lay(fan: (typeof fans)[number], body: GuardBody) {
    const [position, tint] = [fan.geometry.getAttribute('position'), fan.geometry.getAttribute('color')] as THREE.BufferAttribute[];
    const look = body.yaw + (body.head ?? 0);
    if (body.state === 'chasing') colour.copy(SURE);
    // It begins to turn as soon as he has any sight of them, before he knows it himself.
    else if (body.state === 'patrolling') colour.copy(CALM).lerp(UNSURE, Math.min(1, body.awareness * 3));
    else colour.copy(UNSURE).lerp(SURE, Math.max(0, body.awareness - 0.5) * 1.4);
    // Down, his lantern lies beside him, and lights only what is round it.
    const up = fan.edge ? 1 - body.down : 1;
    for (let i = 0; i <= ACROSS; i++) {
      const across = i / ACROSS;
      const { x, z } = facing(look + fan.from + (fan.to - fan.from) * across);
      const far = level.cast?.(body.x, body.y + ASKED_AT, body.z, x, 0, z, fan.reach)?.distance ?? fan.reach;
      // Even to its sides, where it still sees as well, with a soft edge there; and it ends at the end of his sight.
      const side = fan.edge ? Math.min(1, Math.min(across, 1 - across) * 9) : 1;
      for (let j = 0; j <= RINGS; j++) {
        const k = i + j * (ACROSS + 1);
        const out = (j / RINGS) * fan.reach;
        const at = Math.min(out, far);
        position.setXYZ(k, body.x + x * at, body.y + OVER, body.z + z * at);
        const bright = (fan.edge ? 0.26 - 0.15 * (at / fan.reach) : 0.1 * (1 - at / fan.reach)) * side * up * flicker * (j === RINGS && far >= fan.reach ? 0 : 1);
        tint.setXYZ(k, colour.r * bright, colour.g * bright, colour.b * bright);
      }
    }
    position.needsUpdate = tint.needsUpdate = true;
  }

  return {
    draw({ guards, time, sees }, seconds) {
      lit += (sees - lit) * (1 - Math.exp(-8 * seconds));
      for (const fan of fans) if (fan.edge) fan.reach = lit;
      flicker = 0.96 + 0.04 * Math.sin(time * 11) * Math.sin(time * 3.7);
      guards.forEach((body, i) => { for (const fan of [fans[i * 2], fans[i * 2 + 1]]) lay(fan, body); });
    },
    dispose() {
      for (const { mesh, geometry } of fans) {
        mesh.removeFromParent();
        geometry.dispose();
      }
      material.dispose();
    },
  };
}
