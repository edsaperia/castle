import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createFollowCamera } from '../src/player/followCamera';
import { createFoxMotion } from '../src/player/foxMotion';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer } from '../src/player/movement';
import { createRng } from '../src/rng';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

describe('the third person, each picture', () => {
  it('follows with the camera and poses the fox in well under a millisecond on this machine [timed]', () => {
    // 400 pillars on a floor 40 across, roofed: far more to search than a room of the castle.
    const rng = createRng(5);
    const solids = [box(-20, -0.1, -20, 20, 0, 20), box(-20, 1.9, -20, 20, 2.1, 20)];
    for (let i = 0; i < 400; i++) {
      const [x, z] = [rng() * 40 - 20, rng() * 40 - 20];
      solids.push(box(x, 0, z, x + 0.3 + rng() * 0.6, 0.3 + rng() * 1.6, z + 0.3 + rng() * 0.6));
    }
    const level = createMeshLevel(solids);
    const camera = createFollowCamera(level);
    const motion = createFoxMotion(0);
    const pictures = 3000;
    const began = performance.now();
    for (let i = 0; i < pictures; i++) {
      const [x, z, yaw] = [Math.sin(i * 0.01) * 15, Math.cos(i * 0.013) * 15, i * 0.02];
      camera.follow({ x, y: 0.8, z, yaw, pitch: Math.sin(i * 0.05) * 0.6 }, 1 / 60);
      motion.advance({ ...placePlayer(x, 0, z, yaw), vx: 0.7, standing: true }, 1 / 60);
      motion.pose();
    }
    const each = (performance.now() - began) / pictures;
    console.log(`camera and pose: ${(each * 1000).toFixed(0)} µs a picture`);
    // A picture at 60 a second has 16.7 ms; a phone is perhaps five times slower than this machine.
    expect(each).toBeLessThan(0.5);
  });
});
