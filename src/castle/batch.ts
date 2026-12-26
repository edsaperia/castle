// Many parts of one shape and one material, drawn at once, and of those only some: each part is a stretch of the shape's
// corner list, which never changes, so that choosing others sends nothing to the graphics chip.
import * as THREE from 'three';

/** A stretch of the corner list: where it begins, and how many corners. */
export interface Stretch { from: number; count: number }

/** Joins stretches that follow on from each other. They are given in the order they are to be drawn, and stay in it. */
export function joinStretches(stretches: Iterable<Stretch>): Stretch[] {
  const joined: Stretch[] = [];
  for (const { from, count } of stretches) {
    const last = joined.at(-1);
    if (last && last.from + last.count === from) last.count += count;
    else if (count > 0) joined.push({ from, count });
  }
  return joined;
}

export interface Batch {
  readonly mesh: THREE.Mesh;
  /** Draws these parts from now on. Until it is told, it draws them all. */
  show(stretches: Iterable<Stretch>): void;
}

/** `geometry` must have a list of corners of 32 bits. */
export function createBatch(geometry: THREE.BufferGeometry, material: THREE.Material): Batch {
  const mesh = new THREE.Mesh(geometry, material);
  // Its parts are looked at one by one before it is drawn.
  mesh.frustumCulled = false;
  let [starts, counts] = [new Int32Array(0), new Int32Array(0)];
  // Three.js draws the first stretch, and has then set everything up for the others.
  mesh.onAfterRender = (renderer) => {
    if (starts.length === 0) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const atOnce = renderer.extensions.get('WEBGL_multi_draw') as { multiDrawElementsWEBGL(mode: number, counts: Int32Array, countsFrom: number, type: number, starts: Int32Array, startsFrom: number, draws: number): void } | null;
    const { info } = renderer as unknown as { info: { update(count: number, mode: number, copies: number): void } };
    if (atOnce) {
      atOnce.multiDrawElementsWEBGL(gl.TRIANGLES, counts, 0, gl.UNSIGNED_INT, starts, 0, starts.length);
      info.update(counts.reduce((sum, count) => sum + count, 0), gl.TRIANGLES, 1);
      return;
    }
    for (let i = 0; i < starts.length; i++) {
      gl.drawElements(gl.TRIANGLES, counts[i], gl.UNSIGNED_INT, starts[i]);
      info.update(counts[i], gl.TRIANGLES, 1);
    }
  };
  return {
    mesh,
    show(stretches) {
      const [first, ...others] = joinStretches(stretches);
      mesh.visible = first !== undefined;
      if (!first) return;
      geometry.setDrawRange(first.from, first.count);
      // Counted in bytes.
      starts = Int32Array.from(others, ({ from }) => from * 4);
      counts = Int32Array.from(others, ({ count }) => count);
    },
  };
}
