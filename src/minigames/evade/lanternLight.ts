// The light of each guard's lantern on the floor, in past the guards and in the bonk: it reaches just as far as he sees, ends
// there in a bright rim, and is stopped by what stops his sight (`src/guards/sightShape.ts` says where it is). The guards themselves are drawn by the guards' own view (src/guards/view.ts).
import * as THREE from 'three';
import type { GuardBody } from '../../guards/guards';
import { facing, type Cone } from '../../guards/senses';
import { sightShapeOf } from '../../guards/sightShape';
import type { Level } from '../../player/level';
import { GUARDS } from '../../guards/tuning';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';

export interface LanternLight {
  /** `cones` is how far and how wide each of them sees whoever plays, as they are now. */
  draw(now: { readonly guards: readonly GuardBody[]; readonly time: number; readonly cones: readonly Cone[] }, seconds: number): void;
  dispose(): void;
}

/** Rays across the light. */
const ACROSS = 44;
/**
 * Its rings, as shares of how far he sees: evenly over most of it, then close together at the end, where a bright rim says
 * just where his sight ends (#230's players could not see it), and a last one a little past, where it is gone.
 */
const RINGS = [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 0.94, 0.985, 1, 1.015];
/** How bright, warm with his lantern, it is along it: through the middle, and at the rim. */
const LIT = { near: 0.2, far: 0.14, rim: 0.36 };
/** As he notices whoever plays, it is brighter by up to this much again. */
const NOTICING = 0.6;
/** As high over the floor as clears a rug, and the height at which the stone is asked how far the light goes. */
const OVER = metres(0.035);
const ASKED_AT = metres(1.05);
const CALM = new THREE.Color(1, 0.6, 0.22);
const UNSURE = new THREE.Color(1.25, 0.95, 0.08);
const SURE = new THREE.Color(1.3, 0.2, 0.08);
/** The faint pool round his feet is how near he hears a walk, not his sight: grey, and with no rim. */
const HEARD = new THREE.Color(0.55, 0.56, 0.62);

/** How bright the sight is at a share of its reach, not counting its sides, his noticing or the flicker. */
export function sightBrightness(share: number): number {
  if (share > 1) return 0;
  if (share > RINGS[6]) return LIT.rim;
  return LIT.near + (LIT.far - LIT.near) * (share / RINGS[6]);
}

/** On stairs: how high his eyes are, how far under his feet a step may be for his light to lie on it, how high a body on it is that he would see, and the drop between two corners over which it is not stretched, and how near together the stone is asked for. */
const [EYES, DEEP, LOW, DROP, FINE] = [GUARDS.eyeHeight, metres(5), metres(0.5), metres(0.45), metres(0.05)];

/** `heard` is as near as a walk is heard, which is the faint pool round his feet. With `isOnStair` it lies on the steps that he sees from his landing, and there is none in the air past its edge. */
export function createLanternLight({ group }: MinigameStage, level: Level, count: number, heard: number, isOnStair = false): LanternLight {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: isOnStair ? THREE.BackSide : THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  /** Two fans for each guard: ahead of him, and round his feet. */
  const fans = Array.from({ length: count }).flatMap(() => [{ halfAngle: 0, reach: 0, edge: true }, { halfAngle: Math.PI, reach: heard, edge: false }]).map((shape) => {
    const corners = (ACROSS + 1) * RINGS.length;
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(corners * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(corners * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const whole = Array.from({ length: ACROSS * (RINGS.length - 1) }, (_, k) => {
      const [i, j] = [k % ACROSS, Math.floor(k / ACROSS)];
      const [a, b, c, d] = [j * (ACROSS + 1) + i, j * (ACROSS + 1) + i + 1, (j + 1) * (ACROSS + 1) + i, (j + 1) * (ACROSS + 1) + i + 1];
      return [a, b, c, b, d, c];
    }).flat();
    geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(isOnStair ? [...whole, ...whole] : whole), 1));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    group.add(mesh);
    return { ...shape, geometry, mesh, whole, heights: new Array<number | undefined>(corners) };
  });
  const colour = new THREE.Color();
  const steps = new Map<number, number | undefined>();
  let stepsFrom = NaN;
  let flicker = 0;

  function lay(fan: (typeof fans)[number], body: GuardBody) {
    const { heights } = fan;
    const [position, tint] = [fan.geometry.getAttribute('position'), fan.geometry.getAttribute('color')] as THREE.BufferAttribute[];
    const sight = sightShapeOf(body, fan);
    // It begins to turn as soon as he has any sight of them, before he knows it himself, and grows brighter.
    if (!fan.edge) colour.copy(HEARD);
    else if (sight.noticed <= 0.5) colour.copy(CALM).lerp(UNSURE, sight.noticed * 2);
    else colour.copy(UNSURE).lerp(SURE, (sight.noticed - 0.5) * 2);
    const louder = fan.edge ? 1 + NOTICING * sight.noticed : 1;
    // Down, his lantern lies beside him, and lights only what is round it.
    const up = fan.edge ? 1 - body.down : body.state === 'stunned' ? 0 : 1;
    for (let i = 0; i <= ACROSS; i++) {
      const across = i / ACROSS;
      const { x, z } = facing(sight.yaw + sight.halfAngle * (2 * across - 1));
      const far = level.cast?.(body.x, body.y + ASKED_AT, body.z, x, 0, z, fan.reach * RINGS.at(-1)!)?.distance ?? Infinity;
      // Even to its sides, where it still sees as well, with a clear edge there too.
      const side = fan.edge ? Math.min(1, Math.min(across, 1 - across) * 24) : 1;
      /** How steeply down he has to look to see past what is nearer: up from straight down as it comes nearer to level. */
      let past = -Infinity;
      RINGS.forEach((share, j) => {
        const k = i + j * (ACROSS + 1);
        const out = share * fan.reach;
        const at = Math.min(out, far);
        let y: number | undefined = body.y;
        if (isOnStair) {
          y = stepUnder(body.y, body.x + x * at, body.z + z * at);
          const steep = y === undefined || at === 0 ? -Infinity : (y - body.y - EYES) / at;
          // Under the landing's edge he does not see even a body that stands there.
          if (y !== undefined && y < body.y - DROP && steep + LOW / at < past) y = undefined;
          past = Math.max(past, steep);
        }
        heights[k] = y;
        position.setXYZ(k, body.x + x * at, (y ?? body.y) + OVER, body.z + z * at);
        // Stopped by stone short of its end, it lights the foot of what stops it, and has no rim.
        const isStopped = far < fan.reach;
        const lit = fan.edge ? (isStopped ? sightBrightness(Math.min(at / fan.reach, RINGS[6])) : sightBrightness(share)) : 0.07 * Math.max(0, 1 - share);
        const bright = lit * side * up * louder * flicker;
        tint.setXYZ(k, colour.r * bright, colour.g * bright, colour.b * bright);
      });
    }
    if (isOnStair) dropEdges(fan, body.y);
    position.needsUpdate = tint.needsUpdate = true;
  }

  /** The stone under a place, found once for each few centimetres, for it does not move: none where it is too far under his feet. */
  function stepUnder(y: number, x: number, z: number): number | undefined {
    const [i, j] = [Math.round(x / FINE), Math.round(z / FINE)];
    const key = (i + 32768) * 65536 + (j + 32768);
    if (y !== stepsFrom) { steps.clear(); stepsFrom = y; }
    if (!steps.has(key)) steps.set(key, level.surfaceBelow(i * FINE, j * FINE, y + LOW, y - DEEP));
    return steps.get(key);
  }

  /** Leaves out what would hang between two steps far apart, or over nothing. On the steps it is seen from above only; along his landing's edge from below as well, a thin line that tells he is there. */
  function dropEdges({ geometry, whole, heights }: (typeof fans)[number], y: number) {
    const index = geometry.getIndex()!;
    let kept = 0;
    for (let i = 0; i < whole.length; i += 3) {
      const own = [0, 1, 2].map((k) => heights[whole[i + k]] ?? NaN);
      if (!(Math.max(...own) - Math.min(...own) < DROP)) continue;
      for (let k = 0; k < 3; k++) index.setX(kept++, whole[i + k]);
      if (Math.min(...own) > y - 0.01) for (let k = 2; k >= 0; k--) index.setX(kept++, whole[i + k]);
    }
    geometry.setDrawRange(0, kept);
    index.needsUpdate = true;
  }

  return {
    draw({ guards, time, cones }, seconds) {
      // As drawn, each follows close behind what he sees, so that it draws in and grows and does not jump.
      const share = 1 - Math.exp(-8 * seconds);
      cones.forEach(({ reach, halfAngle }, i) => {
        const fan = fans[i * 2];
        const by = fan.reach === 0 ? 1 : share;
        fan.reach += (reach - fan.reach) * by;
        fan.halfAngle += (halfAngle - fan.halfAngle) * by;
      });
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
