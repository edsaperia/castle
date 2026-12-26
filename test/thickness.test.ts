import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { POOL_LIFT } from '../src/lighting/windowLights';
import { createMaterialLibrary } from '../src/materials/library';
import { carpetField } from '../src/materials/carpets';
import { carpet } from '../src/props/carpets';
import { contactShadows, contactShadowsIn, type Contact } from '../src/props/contactShadow';
import { banner, painting } from '../src/props/furnishings';
import { propBounds } from '../src/props/parts';
import { wallTapestry } from '../src/props/wallTapestry';

const library = createMaterialLibrary(5);
const meshOf = (piece: THREE.Object3D | undefined, material: string): THREE.Mesh => {
  let found: THREE.Mesh | undefined;
  piece!.traverse((object) => { if (object instanceof THREE.Mesh && (object.material as THREE.Material).name === material) found = object; });
  return found!;
};
const cornersOf = ({ geometry }: THREE.Mesh) => {
  const position = geometry.getAttribute('position');
  return Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i));
};
const boundsOf = (mesh: THREE.Mesh) => new THREE.Box3().setFromPoints(cornersOf(mesh));

describe('a carpet’s thickness', () => {
  // 2 by 3 is a rug of 1.9 by 2.7, with 0.15 to spare at each end. Lengths are in grid units, 2 m.
  const rug = carpet(library, { width: 2, length: 3 });

  it('is 2 cm of pile with a binding from the floor to just over it, and under the pools of light', () => {
    const { min, max } = boundsOf(meshOf(rug, 'Carpet edge'));
    expect(boundsOf(meshOf(rug, 'Carpet field')).max.y).toBeCloseTo(0.01, 6);
    expect(min.y).toBeCloseTo(0, 6);
    expect(max.y).toBeCloseTo(0.012, 6);
    expect(POOL_LIFT).toBeGreaterThan(max.y + 0.001);
    // The binding goes no wider than the carpet.
    expect(max.x).toBeCloseTo(0.95, 6);
    expect(min.x).toBeCloseTo(-0.95, 6);
  });

  it('is fringed 8 cm past each end where the floor has room for it, and else ends with its binding', () => {
    const long = (piece: THREE.Object3D | undefined) => propBounds(piece!).getSize(new THREE.Vector3()).z;
    expect(long(rug)).toBeGreaterThan(2.7 + 2 * 0.034);
    expect(long(rug)).toBeLessThanOrEqual(2.7 + 2 * 0.04 + 1e-6);
    // 2.75 has room for the same rug, and only 0.025 at each end.
    expect(long(carpet(library, { width: 2, length: 2.75 }))).toBeCloseTo(2.7, 6);
    expect(long(carpet(library, { width: 2, length: 2.75 }, { isFringed: true }))).toBeGreaterThan(2.76);
    expect(long(carpet(library, { width: 2, length: 3 }, { isFringed: false }))).toBeCloseTo(2.7, 6);
  });

  it('faces outwards all round its binding', () => {
    const { geometry } = meshOf(carpet(library, { width: 2, length: 3 }, { isFringed: false }), 'Carpet edge');
    const [position, normal, index] = [geometry.getAttribute('position'), geometry.getAttribute('normal'), geometry.getIndex()!];
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, index.getX(i + k)));
      const facing = b.sub(a).cross(c.sub(a)).normalize();
      expect(facing.dot(new THREE.Vector3().fromBufferAttribute(normal, index.getX(i)))).toBeGreaterThan(0.2);
    }
  });

  it('shows in the weave: the pile is lower where two colours meet', () => {
    const { surface: { relief, colour, width } } = carpetField('Heraldic', 1);
    const [edges, plain]: [number[], number[]] = [[], []];
    // Threads are 4 pixels wide. Compared by their middles, over the first version, 256 across.
    const at = (x: number, y: number) => (y * 4 + 1) * width + x * 4 + 1;
    for (let y = 4; y < 60; y++) for (let x = 4; x < 60; x++) {
      const [own, right, up] = [at(x, y), at(x + 1, y), at(x, y + 1)];
      const apart = (i: number) => [0, 1, 2].reduce((sum, c) => sum + Math.abs(colour[own * 4 + c] - colour[i * 4 + c]), 0);
      const most = Math.max(apart(right), apart(up));
      if (most > 150) edges.push(relief[own]);
      else if (most < 25) plain.push(relief[own]);
    }
    const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
    expect(Math.min(edges.length, plain.length)).toBeGreaterThan(100);
    expect(mean(plain) - mean(edges)).toBeGreaterThan(0.8);
  });
});

describe('a tapestry’s thickness', () => {
  // 1.9 by 1.9 of shields: 4 across and 4 up are 1.8 wide in cloth, and 1.8 high, with 0.08 of rod and loops above.
  const tapestry = wallTapestry(library, { width: 1.9, height: 1.9 }, { design: 'Heraldic' });
  const hem = cornersOf(meshOf(tapestry, 'Tapestry hem'));

  it('has a hem 2.2 cm deep down its sides and along its foot, all of it clear of the wall', () => {
    for (let i = 0; i < hem.length; i += 2) {
      expect(hem[i].z - hem[i + 1].z).toBeCloseTo(0.011, 6);
      expect(hem[i + 1].z).toBeGreaterThan(0);
      expect(Math.abs(Math.abs(hem[i].x) - 0.9) < 1e-5 || Math.abs(hem[i].y) < 1e-5).toBe(true);
    }
    for (const x of [-0.9, 0.9]) expect(hem.some((p) => Math.abs(p.x - x) < 1e-5 && p.y > 1.7)).toBe(true);
    expect(hem.some((p) => Math.abs(p.x) < 0.05 && Math.abs(p.y) < 1e-5)).toBe(true);
  });

  it('keeps its hem on the edge of its cloth, in every fold', () => {
    const corners = cornersOf(meshOf(tapestry, 'Tapestry corner'));
    // Both have a corner at each end of the foot.
    for (const x of [-0.9, 0.9]) {
      const [cloth, edge] = [corners, hem].map((points) => points.find((p) => Math.abs(p.x - x) < 1e-5 && Math.abs(p.y) < 1e-5)!);
      expect(edge.distanceTo(cloth)).toBeLessThan(1e-5);
    }
  });

  it('sags 3 cm between its loops, and not at them', () => {
    const top = cornersOf(meshOf(tapestry, 'Tapestry border')).filter(({ y }) => y > 1.78);
    const highAt = (x: number) => Math.max(...top.filter((p) => Math.abs(p.x - x) < 0.021).map(({ y }) => y));
    // 0.1 of border at each side leaves 8 units of 0.2, so there are loops at 0, 0.2, 0.4 and so on.
    expect(highAt(0.2)).toBeCloseTo(1.8, 3);
    expect(Math.min(...top.filter((p) => Math.abs(p.x - 0.3) < 0.021).map(({ y }) => y))).toBeLessThan(1.79);
    expect(1.8 - highAt(0.3)).toBeGreaterThan(0.012);
    expect(1.8 - highAt(0.3)).toBeLessThanOrEqual(0.015 + 1e-6);
  });
});

describe('contact shadows', () => {
  const contact: Contact = { on: 'floor', width: 2, height: 4, middle: [0, 0], spread: 0.1 };

  it('press on the floor all round a thing, and fade to nothing at their spread', () => {
    const mesh = contactShadows([{ contact, matrix: new THREE.Matrix4() }]);
    const { min, max } = boundsOf(mesh);
    expect([min.x, max.x, min.z, max.z]).toEqual([-1.1, 1.1, -2.1, 2.1].map((value) => expect.closeTo(value, 5)));
    // Off the floor, but under the thinnest thing.
    expect(min.y).toBeGreaterThan(0.001);
    expect(max.y).toBeLessThan(0.0025);
    const strength = mesh.geometry.getAttribute('color');
    cornersOf(mesh).forEach((p, i) => {
      const out = Math.max(Math.abs(p.x) - 1, Math.abs(p.z) - 2);
      if (out > 0.0999) expect(strength.getW(i)).toBe(0);
      if (out <= 0) expect(strength.getW(i)).toBeCloseTo(0.55, 5);
      expect(strength.getX(i)).toBe(0);
    });
  });

  it('face up from the floor, and out from a wall', () => {
    for (const [on, way] of [['floor', 'y'], ['wall', 'z']] as const) {
      const mesh = contactShadows([{ contact: { ...contact, on }, matrix: new THREE.Matrix4() }]);
      const [corners, index] = [cornersOf(mesh), mesh.geometry.getIndex()!];
      let faces = 0;
      for (let i = 0; i < index.count; i += 3) {
        const [p, q, r] = [0, 1, 2].map((k) => corners[index.getX(i + k)].clone());
        const facing = q.sub(p).cross(r.sub(p));
        // Some at the corners have shrunk to nothing.
        if (facing.length() < 1e-9) continue;
        faces++;
        expect(facing.normalize()[way]).toBeCloseTo(1, 4);
      }
      expect(faces).toBeGreaterThan(40);
    }
  });

  it('hang a third of their spread lower on a wall, as if lit from above', () => {
    const { min, max } = boundsOf(contactShadows([{ contact: { ...contact, on: 'wall', middle: [0, 3] }, matrix: new THREE.Matrix4() }]));
    expect(max.y).toBeCloseTo(5 + 0.1 - 0.035, 5);
    expect(min.y).toBeCloseTo(1 - 0.1 - 0.035, 5);
  });

  it('are one shape for every flat thing in a room, each behind its own', () => {
    const room = new THREE.Group();
    const [picture, cloth, rug] = [painting(library, { width: 0.6, height: 0.5 }), banner(library), carpet(library, { width: 2, length: 3 })!];
    picture.position.set(5, 1, -3);
    picture.rotation.y = Math.PI / 2;
    cloth.position.set(-4, 1, 0);
    room.add(picture, cloth, rug, new THREE.Group());
    const mesh = contactShadowsIn(room)!;
    const points = cornersOf(mesh);
    // The painting faces +x: its shadow is flat against x = 5, 0.6 wide along z and its spread more on each side.
    const behind = points.filter(({ x }) => x > 4);
    const { min, max } = new THREE.Box3().setFromPoints(behind);
    expect(behind).toHaveLength(points.length / 3);
    expect(max.x - min.x).toBeLessThan(1e-6);
    expect((min.z + max.z) / 2).toBeCloseTo(-3, 5);
    expect(max.z - min.z).toBeGreaterThan(0.6);
    expect(contactShadowsIn(new THREE.Group())).toBeUndefined();
  });
});
