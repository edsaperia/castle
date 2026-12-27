// The shields that a heist's signs are (src/heist/signs.ts): a face of one plain colour in a steel rim, with a boss. Two
// shapes, so that all the faces are one draw, each in its colour, and all the rims another.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SIGN, type SignColour } from '../heist/signs';
import { metres } from '../scale';

/** As they are painted: strong, for they are seen by candlelight, which is orange. */
export const SHIELD_COLOURS: Record<SignColour, number> = { red: 0xb81c1c, blue: 0x1f55d6, green: 0x1c9440, gold: 0xe8a818, black: 0x17171a, white: 0xf4f2ec };

/** A heater shield's outline, its middle at 0, 0, at a share of its size. */
function outline(share: number): THREE.Shape {
  const [w, h] = [(SIGN.width / 2) * share, (SIGN.height / 2) * share];
  const shape = new THREE.Shape();
  shape.moveTo(-w, h);
  shape.lineTo(w, h);
  shape.lineTo(w, h * 0.15);
  shape.quadraticCurveTo(w * 0.95, -h * 0.55, 0, -h);
  shape.quadraticCurveTo(-w * 0.95, -h * 0.55, -w, h * 0.15);
  return shape;
}

/** How far a shield's middle stands out before its sides. */
const BULGE = metres(0.05);

/** The painted face and the steel round it, back to the wall at z = 0, facing +z. */
export function signShield(): { face: THREE.BufferGeometry; steel: THREE.BufferGeometry } {
  const thick = metres(0.03);
  const curved = (geometry: THREE.BufferGeometry) => {
    const at = geometry.getAttribute('position');
    for (let i = 0; i < at.count; i++) if (at.getZ(i) > 1e-6) at.setZ(i, at.getZ(i) + BULGE * (1 - (at.getX(i) / (SIGN.width / 2)) ** 2));
    geometry.computeVertexNormals();
    return geometry;
  };
  // In strips from side to side, to take the curve, each as wide as a step of the outline, so that its foot and the rim's meet.
  const front = (share: number, z: number) => {
    const points = outline(share).getPoints(10);
    const h = (SIGN.height / 2) * share;
    const foot = (x: number) => {
      let y = h;
      points.forEach((p, i) => {
        const q = points[(i + 1) % points.length];
        if (p.y >= h - 1e-6 && q.y >= h - 1e-6 || Math.min(p.x, q.x) > x + 1e-9 || Math.max(p.x, q.x) < x - 1e-9 || Math.abs(p.x - q.x) < 1e-9) return;
        y = Math.min(y, p.y + ((x - p.x) / (q.x - p.x)) * (q.y - p.y));
      });
      return y === h ? h * 0.15 : y;
    };
    const across = [...new Set(points.map(({ x }) => Math.round(x * 1e6) / 1e6))].sort((a, b) => a - b);
    const positions: number[] = [];
    for (let i = 0; i < across.length - 1; i++) {
      const [x0, x1] = [across[i], across[i + 1]];
      const [y0, y1] = [foot(x0), foot(x1)];
      positions.push(x0, y0, z, x1, y1, z, x1, h, z, x0, y0, z, x1, h, z, x0, h, z);
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  };
  const plain = (geometry: THREE.BufferGeometry) => {
    const loose = geometry.index ? geometry.toNonIndexed() : geometry;
    loose.deleteAttribute('uv');
    return loose;
  };
  const edge = plain(new THREE.ExtrudeGeometry(outline(1), { depth: thick, bevelEnabled: false, curveSegments: 10 }));
  const boss = plain(new THREE.SphereGeometry(metres(0.045), 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).translate(0, SIGN.height * 0.06, thick + BULGE));
  return { face: curved(front(0.88, thick + metres(0.004))), steel: mergeGeometries([edge, curved(front(1, thick)), boss])! };
}
