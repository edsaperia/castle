import * as THREE from 'three';

/** The widest a pointed arch's curved head can be tall: its height over its width. */
const HEAD = Math.sqrt(3) / 2;

/**
 * The outline of a pointed arch, standing on 0 and centred on x = 0, anticlockwise from its bottom left corner.
 * Its head is the shape used in `insidePointedArch`, flattened if the arch is too low for it.
 */
export function pointedArch(width: number, height: number, steps = 12): THREE.Vector2[] {
  const half = width / 2;
  const head = Math.min(width * HEAD, height * 0.6);
  const spring = height - head;
  const points = [new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0)];
  // Each side curves about the foot of the other: from 0 degrees to 60 at the point.
  const side = Array.from({ length: steps + 1 }, (_, k) => {
    const angle = (k / steps) * (Math.PI / 3);
    return [width * Math.cos(angle) - half, spring + (Math.sin(angle) / HEAD) * head] as const;
  });
  for (const [x, y] of side) points.push(new THREE.Vector2(x, y));
  for (const [x, y] of side.slice(0, -1).reverse()) points.push(new THREE.Vector2(-x, y));
  return points;
}

/** How high a pointed arch is above a point `x` from its middle. */
export function archHeightAt(x: number, width: number, height: number): number {
  const head = Math.min(width * HEAD, height * 0.6);
  const cosine = Math.min(1, (Math.abs(x) + width / 2) / width);
  return height - head + (Math.sqrt(1 - cosine * cosine) / HEAD) * head;
}

/** A flat piece of an outline, `depth` thick, its back at z = 0. */
export function slab(outline: readonly THREE.Vector2[], depth: number, holes: readonly THREE.Vector2[][] = []): THREE.BufferGeometry {
  const shape = new THREE.Shape([...outline]);
  for (const hole of holes) shape.holes.push(new THREE.Path([...hole]));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
}

/** A flat outline showing one whole picture, which fills the outline's bounding box. */
export function pictureFace(outline: readonly THREE.Vector2[], z: number): THREE.BufferGeometry {
  const geometry = new THREE.ShapeGeometry(new THREE.Shape([...outline]));
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, (position.getX(i) - min.x) / (max.x - min.x), (position.getY(i) - min.y) / (max.y - min.y));
  }
  return geometry.translate(0, 0, z);
}

export const circle = (radius: number, y: number, steps = 48): THREE.Vector2[] =>
  Array.from({ length: steps }, (_, k) => {
    const angle = (k / steps) * 2 * Math.PI;
    return new THREE.Vector2(Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  });
