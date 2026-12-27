// The drawing of the swoop: candles on tall stands with their light round them, and the line that he will fly, or is
// flying. A rough one: its things are the ones that can fall beside a heist's ways.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { setLid } from '../../castle/lid';
import type { View } from '../../player/walk';
import { CLATTER_SHAPES } from '../../props/clatter';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import { FLYING, TOO_LATE } from './measures';
import { passes } from './line';
import type { SwoopRun } from './swoop';

export interface SwoopView {
  /** `lift` is how far the hall's lid is off, from 0 to 1. */
  draw(run: SwoopRun, seconds: number, lift: number): void;
  dispose(): void;
}

/** With the lid off: nothing lower than a knee goes, and the walls are kept so high; it comes off from over the hall. */
const [KNEE, KEPT, OVER] = [metres(0.45), metres(2.2), metres(9)];
const WALLS = metres(1.2);
/** The stand's three candles, over its foot. */
const STAND = metres(0.7);
const WICKS = [[0, 0.82], [0.16, 0.74], [-0.16, 0.74]] as const;
const MOST = 2400;
const [WARM, COOL, TAKEN, SMOKE, SHUT] = [0xffb45a, 0xcdbcff, 0x8fd8ff, 0xb9b4c4, 0xff5a3c].map((hex) => new THREE.Color(hex));

function glow(): THREE.DataTexture {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const r = Math.hypot(((i % size) + 0.5) / (size / 2) - 1, (Math.floor(i / size) + 0.5) / (size / 2) - 1);
    pixels.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - r) ** 1.7)], i * 4);
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

export function createSwoopView({ group, carried }: MinigameStage, { hall }: SwoopRun, over: View): SwoopView {
  const root = new THREE.Group();
  group.add(root);
  const { candles, floor, y: high, corners } = hall;
  const map = glow();
  const stands = new THREE.InstancedMesh(CLATTER_SHAPES['tall candlestick'](), lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x2a1c0c }), carried), candles.length);
  const wax = new THREE.InstancedMesh(CLATTER_SHAPES.candle(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), candles.length * 3);
  const flames = new THREE.InstancedMesh(CLATTER_SHAPES.flame(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), candles.length * 3);
  const matrix = new THREE.Matrix4();
  candles.forEach(({ x, z }, i) => {
    stands.setMatrixAt(i, matrix.makeTranslation(x, floor + STAND, z));
    WICKS.forEach(([dx, dy], k) => wax.setMatrixAt(i * 3 + k, matrix.makeTranslation(x + metres(dx), floor + STAND + metres(dy), z)));
  });
  for (const mesh of [stands, wax, flames]) mesh.frustumCulled = false;
  root.add(stands, wax, flames);
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const lights = candles.map(({ x, z }) => {
    const pool = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map, color: WARM, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    pool.position.set(x, floor + metres(0.05), z);
    pool.scale.setScalar(metres(2.6));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: WARM, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    halo.position.set(x, high, z);
    const smoke = Array.from({ length: 4 }, () => new THREE.Sprite(new THREE.SpriteMaterial({ map, color: SMOKE, transparent: true, depthWrite: false, fog: false })));
    root.add(pool, halo, ...smoke);
    return { pool, halo, smoke, level: 1, outAt: -9 };
  });
  // The line: a ribbon on the air, wider and brighter where he has yet to go.
  const [places, shades] = [new Float32Array(MOST * 6), new Float32Array(MOST * 8)];
  const ribbon = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(places, 3)).setAttribute('color', new THREE.BufferAttribute(shades, 4));
  ribbon.setIndex(Array.from({ length: (MOST - 1) * 6 }, (_, i) => Math.floor(i / 6) * 2 + [0, 1, 2, 2, 1, 3][i % 6]));
  const line = new THREE.Mesh(ribbon, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, fog: false }));
  line.frustumCulled = false;
  line.renderOrder = 6;
  root.add(line);
  const dots = hall.best.flatMap((to, i) => {
    const from = i === 0 ? hall.start : hall.best[i - 1];
    const far = Math.hypot(to.x - from.x, to.z - from.z);
    return Array.from({ length: Math.floor(far / 0.35) }, (_, k) => {
      const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: TAKEN, transparent: true, depthWrite: false, depthTest: false, fog: false, opacity: 0.6 }));
      dot.scale.setScalar(metres(0.35));
      dot.position.set(from.x + ((to.x - from.x) * k * 0.35) / far, high, from.z + ((to.z - from.z) * k * 0.35) / far);
      root.add(dot);
      return dot;
    });
  });
  // Where the line begins: round him, or where he hangs in the air.
  const here = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: COOL, transparent: true, depthWrite: false, depthTest: false, fog: false }));
  here.renderOrder = 5;
  root.add(here);
  // Dark ground under the hall, for from high over it nothing is drawn round it.
  const ground = new THREE.Mesh(new THREE.CircleGeometry(metres(70), 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0d0b10 }));
  ground.position.set(hall.start.x, floor - metres(0.3), hall.start.z);
  root.add(ground);
  const axes = { right: { x: Math.cos(over.yaw), z: -Math.sin(over.yaw) }, away: { x: -Math.sin(over.yaw), z: -Math.cos(over.yaw) } };
  const [us, vs] = [corners.map(({ x, z }) => x * axes.right.x + z * axes.right.z), corners.map(({ x, z }) => x * axes.away.x + z * axes.away.z)];
  const extent = { left: Math.min(...us), right: Math.max(...us), near: Math.min(...vs), far: Math.max(...vs) };
  const colour = new THREE.Color();
  /** Where on the line he comes by each candle; worked out once for each line flown. */
  let [flownLine, bys]: [unknown, (number | undefined)[]] = [undefined, []];

  return {
    draw(run, seconds, lift) {
      const { time, lit, taken, line: { flown }, s, doing } = run;
      setLid(lift <= 0 ? undefined : {
        origin: { x: 0, y: floor, z: 0 }, ...axes, board: extent, room: { left: extent.left - WALLS, right: extent.right + WALLS, near: extent.near - WALLS, far: extent.far + WALLS },
        knee: OVER + (KNEE - OVER) * lift, walls: OVER + (KEPT - OVER) * lift,
      });
      ground.visible = lift > 0;
      here.visible = doing === 'draws' && lift > 0.5;
      here.position.set(run.at.x, high, run.at.z);
      here.scale.setScalar(metres(0.75) * (flown.length ? 0.8 : 1 + 0.25 * Math.sin(time * 5)));
      lights.forEach((one, i) => {
        const { x, z } = candles[i];
        if (!lit[i] && one.level === 1) one.outAt = time;
        one.level = lit[i] ? 1 : Math.max(0, one.level - seconds / 0.22);
        const bent = run.happenings.some(({ kind, candle, at }) => kind === 'flickers' && candle === i && time - at < 0.7);
        const trembles = 1 + 0.06 * Math.sin(time * 11 + i * 2) + 0.04 * Math.sin(time * 17 + i) - (bent ? 0.3 + 0.2 * Math.sin(time * 40) : 0);
        const isTaken = taken[i] && doing === 'draws';
        (one.pool.material as THREE.MeshBasicMaterial).opacity = 0.75 * one.level * trembles;
        const halo = one.halo.material as THREE.SpriteMaterial;
        halo.opacity = one.level * trembles;
        halo.color.copy(isTaken ? TAKEN : WARM);
        one.halo.scale.setScalar(metres(lift > 0.5 ? (isTaken ? 2.6 : 2.1) : 1.1) * trembles);
        WICKS.forEach(([dx, dy], k) => {
          const size = Math.max(1e-4, one.level * (lift > 0.5 ? 2.2 : 1.5) * trembles);
          flames.setMatrixAt(i * 3 + k, matrix.makeScale(size, size, size).setPosition(x + metres(dx), floor + STAND + metres(dy + 0.095), z));
        });
        const age = time - one.outAt;
        one.smoke.forEach((sprite, k) => {
          const t = age - k * 0.12;
          sprite.visible = !lit[i] && t > 0 && t < 2.2;
          sprite.position.set(x + metres(0.12) * Math.sin(t * 3 + k * 2), high + metres(0.55) * t, z + metres(0.1) * Math.cos(t * 2.4 + k));
          sprite.scale.setScalar(metres(0.18 + 0.28 * t));
          (sprite.material as THREE.SpriteMaterial).opacity = 0.4 * (1 - t / 2.2);
        });
      });
      flames.instanceMatrix.needsUpdate = true;
      const skip = Math.max(1, Math.ceil(flown.length / MOST));
      if (doing === 'flies' && flownLine !== flown) [flownLine, bys] = [flown, candles.map((one) => passes(flown, one)?.s)];
      const late = Math.max(FLYING.speed * 0.5, run.speed) * TOO_LATE;
      let n = 0;
      if (doing !== 'bows' && doing !== 'lands') for (let i = 0; i < flown.length; i += skip) {
        const { x, z, yaw, s: along } = flown[i];
        const isPast = doing === 'flies' && along < s;
        const wide = metres(lift > 0.5 ? 0.13 : 0.05) * (0.75 + 0.25 * Math.sin(along * 5 - time * 5));
        const [ox, oz] = [Math.cos(yaw) * wide, -Math.sin(yaw) * wide];
        places.set([x - ox, high, z - oz, x + ox, high, z + oz], n * 6);
        colour.copy(COOL).lerp(TAKEN, 0.5 + 0.5 * Math.sin(along * 2.2));
        // Too late here to begin a roll.
        const isLate = doing === 'flies' && !isPast && bys.some((by, k) => by !== undefined && lit[k] && along <= by && by - along < late);
        if (isLate) colour.copy(SHUT);
        const shown = isLate ? 0.9 : isPast ? Math.max(0, 0.5 - (s - along) * 0.4) : doing === 'flies' ? 0.4 * Math.max(0.25, 1 - (along - s) * 0.12) : 0.95;
        for (const k of [0, 4]) shades.set([colour.r, colour.g, colour.b, shown], n * 8 + k);
        n++;
      }
      ribbon.setDrawRange(0, Math.max(0, n - 1) * 6);
      ribbon.getAttribute('position').needsUpdate = ribbon.getAttribute('color').needsUpdate = true;
      for (const dot of dots) dot.visible = run.isShown && doing === 'draws' && lit.every(Boolean);
      group.updateMatrixWorld(true);
    },
    dispose() {
      setLid(undefined);
      root.removeFromParent();
      root.traverse((one) => {
        const { geometry, material } = one as THREE.Mesh;
        if (!(one as THREE.Sprite).isSprite) geometry?.dispose();
        (material as THREE.Material | undefined)?.dispose();
      });
      map.dispose();
    },
  };
}
