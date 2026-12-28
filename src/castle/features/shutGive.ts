// Dust from something shut that is pushed at (castle/shutPush.ts, shutGive.ts): a puff from its face towards whoever pushed,
// and a little shaken from its top, falling. Nothing is drawn until something has been pushed at.
import * as THREE from 'three';
import { feature } from '../feature';
import { shutGiveIn } from '../shutGive';

/** A soft round mote, fading from its middle: 16 pixels across. */
function moteTexture(): THREE.DataTexture {
  const size = 16;
  const pixels = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const far = Math.hypot(i + 0.5 - size / 2, j + 0.5 - size / 2) / (size / 2);
    pixels.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - far) ** 1.6)], (j * size + i) * 4);
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.needsUpdate = true;
  return texture;
}

/** How many motes, and how long they hang, in seconds. */
const MOTES = 40;
const HANGS = 1.3;

export const shutGive = feature({
  name: 'shutGive',

  view: () => ({ castle: { dressed } }) => {
    const positions = new Float32Array(MOTES * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const map = moteTexture();
    const material = new THREE.PointsMaterial({ color: 0xcfc4ae, size: 0.09, map, transparent: true, opacity: 0, depthWrite: false });
    const object = new THREE.Points(geometry, material);
    object.name = 'Shut gives';
    object.frustumCulled = false;
    object.visible = false;
    let [seen, began] = [0, 0];
    /** Each mote's start and its way: [x, y, z, vx, vy, vz]. */
    const motes: number[][] = [];
    return {
      object,
      move(time) {
        const give = shutGiveIn(dressed);
        if (give && give.count !== seen) {
          [seen, began] = [give.count, time];
          motes.length = 0;
          const { at, toward, top } = give;
          // Steady from one give to the next: the same scatter, from the count.
          let s = give.count * 9301 + 49297;
          const next = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
          const [ax, az] = [toward.z, -toward.x];
          for (let i = 0; i < MOTES; i++) {
            const isFromTop = i % 3 === 0;
            const aside = (next() - 0.5) * (isFromTop ? 1.2 : 0.5);
            const out = isFromTop ? 0.05 : 0.15 + next() * 0.35;
            const up = isFromTop ? -0.1 * next() : (next() - 0.3) * 0.4;
            const y = isFromTop ? Math.min(top, at.y + 1.6) : at.y + (next() - 0.5) * 0.6;
            motes.push([at.x + ax * aside, y, at.z + az * aside, toward.x * out, up, toward.z * out]);
          }
        }
        const age = time - began;
        object.visible = motes.length > 0 && age < HANGS;
        if (!object.visible) return;
        motes.forEach(([x, y, z, vx, vy, vz], i) => {
          // Drifting out and slowing, and settling as dust does.
          const slow = 1 - Math.exp(-age * 2.5);
          positions.set([x + vx * slow, y + vy * slow - 0.12 * age * age, z + vz * slow], i * 3);
        });
        geometry.getAttribute('position').needsUpdate = true;
        material.opacity = 0.65 * (1 - age / HANGS);
      },
      dispose() {
        geometry.dispose();
        material.dispose();
        map.dispose();
      },
    };
  },
});
