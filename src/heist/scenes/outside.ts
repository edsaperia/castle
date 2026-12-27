// What the escapes need of a castle as the page has it: its gate and road, the wall the fox climbed, and its trees.
import * as THREE from 'three';
import type { Blueprint } from '../../castle/blueprint';
import type { OpenCastle } from '../../castle/createCastle';
import type { Climb } from '../../minigames/climb/holds';
import { climbStart } from '../../minigames/climb/onPage';
import type { Outside } from './escapes';

/** Water is kept so far from, 4 m. */
const DRY = 2;

export function outsideOf({ plan, level, land, toPlan, onLand, waters }: Pick<OpenCastle, 'plan' | 'level' | 'land' | 'toPlan' | 'onLand' | 'waters'>, { extent }: Pick<Blueprint, 'extent'>, climb?: Climb): Outside {
  const [a, b] = plan.gate.edge;
  const at = new THREE.Vector3();
  const trees = land.trees.flatMap(({ matrices }) => Array.from({ length: matrices.length / 16 }, (_, i) => {
    at.fromArray(matrices, i * 16 + 12).applyMatrix4(toPlan);
    return { x: at.x, z: at.z };
  }));
  const water = [...waters.river, ...waters.still, ...waters.sea];
  const foot = climb && climbStart(climb).body;
  return {
    level, trees, extent,
    ...(foot && { wall: { foot, out: { x: Math.sin(foot.yaw), z: Math.cos(foot.yaw) } } }),
    gate: { x: (a[0] + b[0]) / 2, z: -(a[1] + b[1]) / 2 },
    road: onLand.approach,
    passage: onLand['secret passage'],
    isWet: (x, z) => water.some((spot) => Math.abs(spot.x - x) < DRY && Math.abs(spot.z - z) < DRY),
  };
}
