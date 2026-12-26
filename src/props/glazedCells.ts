import * as THREE from 'three';
import { PANEL_TALL } from '../fitting';
import { GLAZING_HEART, GLAZING_VERSIONS, type GlazingDesign } from '../materials/glazing';
import { deriveSeed } from '../materials/noise';
import { pickVersions, versionBox, type Sheet } from '../materials/sheet';
import type { WindowPlan } from './windowPlans';

/** A piece of a window's glass that shows part of one panel. */
interface Cell {
  /** The glass that light comes through. */
  clear: THREE.Vector2[];
  /** The same with its edges tucked into the stone, to be drawn. */
  tucked: THREE.Vector2[];
  /** Where a point of the window is on the sheet of glazing, as texture coordinates. */
  onSheet(x: number, y: number): readonly [number, number];
}

/** How far the glass goes into the stone round it. */
const TUCK = 0.006;

/** The part of an outline between two heights. */
function between(outline: readonly THREE.Vector2[], low: number, high: number): THREE.Vector2[] {
  const cut = (points: readonly THREE.Vector2[], depthOf: (p: THREE.Vector2) => number) => points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length];
    const [from, to] = [depthOf(a), depthOf(b)];
    return [...(from >= 0 ? [a] : []), ...(from * to < 0 ? [a.clone().lerp(b, from / (from - to))] : [])];
  });
  return cut(cut(outline, (p) => p.y - low), (p) => high - p.y);
}

/** Glazes every opening of a window: whole panels up the lights, and the heart of a panel in each round opening. */
export function glazeCells(plan: WindowPlan, design: GlazingDesign, seed: number, sheet: Pick<Sheet, 'across' | 'up'>): Cell[] {
  const heart = GLAZING_HEART[design];
  const lights = plan.openings.filter(({ glazing }) => 'foot' in glazing).length;
  /** Reads a panel, 0 to 1 each way, off the sheet. */
  const reader = (version: number, toPanel: (x: number, y: number) => readonly [number, number]) => {
    const [left, bottom, wide, high] = versionBox(sheet, version);
    // Just within the panel, where the glass is tucked past it.
    const within = (n: number) => Math.min(0.998, Math.max(0.002, n));
    return (x: number, y: number) => {
      const [across, up] = toPanel(x, y);
      return [left + within(across) * wide, bottom + within(up) * high] as const;
    };
  };
  const most = 64;
  const inLights = pickVersions(deriveSeed(seed, 'lights'), Math.max(1, lights), most, GLAZING_VERSIONS);
  const inHearts = pickVersions(deriveSeed(seed, 'hearts'), plan.openings.length, 1, GLAZING_VERSIONS);
  let column = -1;
  return plan.openings.flatMap(({ outline, glazing }, k): Cell[] => {
    const [clear, tucked] = [outline(0), outline(-TUCK)];
    if ('heart' in glazing) {
      const [cos, sin, scale] = [Math.cos(glazing.turn), Math.sin(glazing.turn), heart.radius / glazing.radius];
      return [{
        clear, tucked,
        onSheet: reader(inHearts[k], (x, y) => {
          const [dx, dy] = [(x - glazing.heart.x) * scale, (y - glazing.heart.y) * scale];
          return [dx * cos + dy * sin + 0.5, (dy * cos - dx * sin + heart.up) / PANEL_TALL];
        }),
      }];
    }
    column++;
    const { foot, width } = glazing;
    const high = width * PANEL_TALL;
    const top = Math.max(...clear.map((p) => p.y));
    const cells: Cell[] = [];
    // A last sliver of a panel would be no use to anyone, and comes only of rounding.
    for (let row = 0; foot.y + row * high < top - 1e-6; row++) {
      const low = foot.y + row * high;
      const isLast = low + high >= top - 1e-6;
      cells.push({
        clear: between(clear, low, low + high),
        tucked: between(tucked, row ? low : -Infinity, isLast ? Infinity : low + high),
        onSheet: reader(inLights[(row % most) * Math.max(1, lights) + column], (x, y) => [(x - foot.x) / width + 0.5, (y - low) / high]),
      });
    }
    return cells;
  });
}

/** The glass as one flat shape at depth `z`, showing its panels. */
export function glassGeometry(cells: readonly Cell[], z: number): THREE.BufferGeometry {
  const [position, normal, uv, index]: number[][] = [[], [], [], []];
  for (const { tucked, onSheet } of cells) {
    const first = position.length / 3;
    for (const { x, y } of tucked) {
      position.push(x, y, z);
      normal.push(0, 0, 1);
      uv.push(...onSheet(x, y));
    }
    for (const face of THREE.ShapeUtils.triangulateShape([...tucked], [])) index.push(...face.map((k) => first + k));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geometry.setIndex(index);
}

export interface LightPicture { width: number; height: number; pixels: Uint8ClampedArray }

/**
 * The light through a whole window, for `src/lighting/`: the glass in its colours, and black for the stone. It fills
 * `bounds`, and its longer side is at most `most` pixels. Row 0 is its bottom row.
 */
export function lightPicture(cells: readonly Cell[], { surface }: Sheet, bounds: THREE.Box2, most = 512): LightPicture {
  const size = bounds.getSize(new THREE.Vector2());
  // About as fine as the eye can use where a pool of light falls, and no finer.
  const scale = Math.min(most / Math.max(size.x, size.y), 160);
  const [width, height] = [Math.max(2, Math.round(size.x * scale)), Math.max(2, Math.round(size.y * scale))];
  const [perX, perY] = [width / size.x, height / size.y];
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
  const glow = surface.glow!;
  for (const { clear, onSheet } of cells) {
    if (clear.length < 3) continue;
    const ys = clear.map((p) => (p.y - bounds.min.y) * perY);
    // Texture coordinates change evenly across a cell, so three points give them all.
    const at = (column: number, row: number) => onSheet(bounds.min.x + column / perX, bounds.min.y + row / perY);
    const middle = clear.reduce((sum, p) => sum.add(p), new THREE.Vector2()).divideScalar(clear.length);
    const [mx, my] = [(middle.x - bounds.min.x) * perX, (middle.y - bounds.min.y) * perY];
    const [o, a, b] = [at(mx, my), at(mx + 0.5, my), at(mx, my + 0.5)];
    const [ux, vx, uy, vy] = [(a[0] - o[0]) * 2, (a[1] - o[1]) * 2, (b[0] - o[0]) * 2, (b[1] - o[1]) * 2];
    const steps = Math.min(4, Math.max(1, Math.ceil(Math.hypot(ux * surface.width, vx * surface.height) / 1.5)));
    for (let row = Math.max(0, Math.floor(Math.min(...ys))); row < Math.min(height, Math.ceil(Math.max(...ys))); row++) {
      // Where this row of pixels crosses the outline: glass from each odd crossing to the next.
      const crossings: number[] = [];
      clear.forEach((p, k) => {
        const [y0, y1] = [ys[k], ys[(k + 1) % ys.length]];
        if (y0 > row + 0.5 === y1 > row + 0.5) return;
        const q = clear[(k + 1) % clear.length];
        crossings.push((p.x + ((row + 0.5 - y0) / (y1 - y0)) * (q.x - p.x) - bounds.min.x) * perX);
      });
      crossings.sort((one, other) => one - other);
      for (let c = 0; c + 1 < crossings.length; c += 2) {
        for (let column = Math.max(0, Math.ceil(crossings[c] - 0.5)); column + 0.5 < Math.min(width, crossings[c + 1]); column++) {
          let [red, green, blue] = [0, 0, 0];
          for (let s = 0; s < steps * steps; s++) {
            const [dx, dy] = [column + ((s % steps) + 0.5) / steps - mx, row + (Math.floor(s / steps) + 0.5) / steps - my];
            const x = Math.floor((o[0] + dx * ux + dy * uy) * surface.width);
            const y = Math.floor((o[1] + dx * vx + dy * vy) * surface.height);
            const i = (Math.min(surface.height - 1, Math.max(0, y)) * surface.width + Math.min(surface.width - 1, Math.max(0, x))) * 4;
            // Squared, near enough, a colour is an amount of light, which is what mixes.
            red += glow[i] ** 2;
            green += glow[i + 1] ** 2;
            blue += glow[i + 2] ** 2;
          }
          const to = (row * width + column) * 4;
          pixels[to] = Math.sqrt(red / (steps * steps));
          pixels[to + 1] = Math.sqrt(green / (steps * steps));
          pixels[to + 2] = Math.sqrt(blue / (steps * steps));
        }
      }
    }
  }
  return { width, height, pixels };
}
