// The inside of the walls as Mouse sees it: rough stone on both sides, cracks that the rooms' light comes in by, rubble
// where a way is blocked, and a mark in each way on where she has to choose. It is drawn over the castle, whose piers and
// hidden stone fill the walls: first as nothing but distance, then itself; so the castle is only seen through the gaps.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { MOUSEHOLE } from '../../castle/mouseholes';
import type { Point } from '../../grid/grid';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import type { Maze } from './maze';
import { BORE } from './measures';
import type { WallsRun } from './walls';

export interface WallsView { /** `isIn` while the eye is inside. */ draw(run: WallsRun, seconds: number, isIn: boolean): void; dispose(): void }

const CRACK = { half: metres(0.06), low: metres(0.13), high: metres(0.5), each: metres(2.1), end: metres(0.75) } as const;
const [FAR_ORDER, OWN_ORDER] = [20, 21];
/** Ways are drawn as far as this many corners on. */
const DRAWN = 3;

/** The corners where the sides of the ways at a node meet: for each way out of it, on its left and on its right. */
export function sidesAt({ nodes }: Pick<Maze, 'nodes'>, node: number): Map<number, { left: Point; right: Point }> {
  const { at: [x, y], links } = nodes[node];
  const ways = links.map((to) => ({ to, angle: Math.atan2(nodes[to].at[1] - y, nodes[to].at[0] - x) })).sort((a, b) => a.angle - b.angle);
  const found = new Map<number, { left: Point; right: Point }>();
  const beside = (angle: number, by: number): Point => [x - Math.sin(angle) * by, y + Math.cos(angle) * by];
  if (ways.length === 1) return found.set(ways[0].to, { left: beside(ways[0].angle, BORE.half), right: beside(ways[0].angle, -BORE.half) });
  const meets = ways.map(({ angle }, i): Point => {
    const gap = ((ways[(i + 1) % ways.length].angle - angle + 4 * Math.PI) % (2 * Math.PI)) || 2 * Math.PI;
    const by = BORE.half / Math.sin(gap / 2);
    return [x + Math.cos(angle + gap / 2) * by, y + Math.sin(angle + gap / 2) * by];
  });
  ways.forEach(({ to }, i) => found.set(to, { left: meets[i], right: meets[(i + ways.length - 1) % ways.length] }));
  return found;
}

class Shape {
  private readonly places: number[] = [];
  private readonly uvs: number[] = [];
  /** A face by its corners, seen from where they go round anticlockwise: plan places with a height. */
  face(corners: readonly (readonly [number, number, number])[], uv: (i: number) => readonly [number, number]) {
    for (let i = 1; i < corners.length - 1; i++) for (const k of [0, i, i + 1]) {
      const [x, y, z] = corners[k];
      this.places.push(x, z, -y);
      this.uvs.push(...uv(k));
    }
  }
  /** An upright one from one place to another, with the room it is seen from on its left. */
  upright(a: Point, b: Point, low: number, high: number) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < 1e-6 || high - low < 1e-6) return;
    // By where it is along its own line, so that one stretch goes on where the last ends.
    const start = (a[0] * (b[0] - a[0]) + a[1] * (b[1] - a[1])) / long;
    const uvs = [[start, low], [start + long, low], [start + long, high], [start, high]] as const;
    this.face([[...a, low], [...b, low], [...b, high], [...a, high]], (i) => uvs[i]);
  }
  level(corners: readonly Point[], height: number, isUp: boolean) {
    const round = isUp ? corners : [...corners].reverse();
    this.face(round.map(([x, y]) => [x, y, height] as const), (i) => round[i]);
  }
  make(span: number): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.places, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs.map((one) => one / span), 2));
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** The sides, the floor and the roof of the way between two nodes, its cracks left open. `glows` gets where light falls in. */
function wayShape(maze: Maze, a: number, b: number, sides: readonly Map<number, { left: Point; right: Point }>[], glows: { at: Point; into: Point }[]): Shape {
  const shape = new Shape();
  const { nodes, base } = maze;
  const [here, there] = [sides[a].get(b)!, sides[b].get(a)!];
  const [low, high] = [base, base + BORE.high];
  const rooms = maze.beside.find(({ from, to }) => (from === a && to === b) || (from === b && to === a))?.rooms ?? [];
  // Each side with the way on its left: the right one from here on, and the left one back.
  for (const [from, to] of [[here.right, there.left], [there.right, here.left]] as const) {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const on = (s: number): Point => [from[0] + ((to[0] - from[0]) * s) / long, from[1] + ((to[1] - from[1]) * s) / long];
    // The way out of the wall on this side is to the right of its line.
    const out: Point = [(to[1] - from[1]) / long, -(to[0] - from[0]) / long];
    const open = rooms.some((one) => one.out[0] * out[0] + one.out[1] * out[1] > 0.7);
    const count = open ? Math.max(0, Math.round((long - 2 * CRACK.end) / CRACK.each) + 1) : 0;
    let s = 0;
    for (let i = 0; i < count; i++) {
      const middle = count === 1 ? long / 2 : CRACK.end + ((long - 2 * CRACK.end) * i) / (count - 1);
      if (middle - CRACK.half <= s) continue;
      shape.upright(on(s), on(middle - CRACK.half), low, high);
      shape.upright(on(middle - CRACK.half), on(middle + CRACK.half), low, low + CRACK.low);
      shape.upright(on(middle - CRACK.half), on(middle + CRACK.half), low + CRACK.high, high);
      glows.push({ at: on(middle), into: [-out[0], -out[1]] });
      s = middle + CRACK.half;
    }
    shape.upright(on(s), to, low, high);
  }
  const outline = [here.right, there.left, nodes[b].at, there.right, here.left, nodes[a].at];
  shape.level(outline, low + metres(0.01), true);
  shape.level(outline, high, false);
  for (const [node, { left, right }] of [[a, here], [b, there]] as const) {
    if (nodes[node].kind === 'corner') continue;
    // A blocked way ends in stone, and over a hole there is stone too. Its own way goes off with `left` on its left.
    shape.upright(left, right, nodes[node].kind === 'door' ? low + MOUSEHOLE.top : low, high);
  }
  return shape;
}

export function createWallsView({ group, carried, library }: MinigameStage, maze: Maze): WallsView {
  const { nodes, base, seed } = maze;
  const own = new THREE.Group();
  own.visible = false;
  group.add(own);
  const kept: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(one: T): T => { kept.push(one); return one; };
  const stone = keep(library ? library.get('Rubble wall').clone() : new THREE.MeshStandardMaterial({ color: 0x9a8d78 }));
  stone.side = THREE.DoubleSide;
  lightByCarried(stone, carried);
  // Half as large as on the castle's walls: it is seen from a hand's breadth away.
  const span = (library?.span('Rubble wall') ?? 1) / 2;
  // Whatever of the castle is where this will be drawn is as if it were far away.
  const away = keep(new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'void main() { gl_FragDepth = 1.0; gl_FragColor = vec4(0.0); }',
    colorWrite: false, depthFunc: THREE.AlwaysDepth, side: THREE.DoubleSide,
  }));
  const sides = nodes.map((_, node) => sidesAt(maze, node));
  const glows: { at: Point; into: Point }[] = [];
  const ways: { a: number; b: number; meshes: THREE.Object3D[] }[] = [];
  const add = (mesh: THREE.Mesh, order: number) => { mesh.renderOrder = order; mesh.frustumCulled = false; own.add(mesh); return mesh; };
  nodes.forEach(({ links }, a) => links.forEach((b) => {
    if (b < a) return;
    const geometry = keep(wayShape(maze, a, b, sides, glows).make(span));
    ways.push({ a, b, meshes: [add(new THREE.Mesh(geometry, away), FAR_ORDER), add(new THREE.Mesh(geometry, stone), OWN_ORDER)] });
  }));

  // Rubble, heaped before the end of each blocked way.
  const rng = createRng(seed * 41 + 3);
  const lump = keep(new THREE.DodecahedronGeometry(1, 0));
  const blocked = nodes.flatMap(({ at, kind, links: [from] }) => (kind === 'blocked' ? [{ at, back: nodes[from].at }] : []));
  const heaps = keep(new THREE.InstancedMesh(lump, stone, Math.max(1, blocked.length * 14)));
  heaps.count = blocked.length * 14;
  const [where, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
  blocked.forEach(({ at: [x, y], back }, k) => {
    const l = Math.hypot(back[0] - x, back[1] - y);
    const [dx, dy] = [(back[0] - x) / l, (back[1] - y) / l];
    for (let i = 0; i < 14; i++) {
      const [up, aside, big] = [rng(), (rng() * 2 - 1) * BORE.half * 0.8, metres(0.07 + 0.09 * rng())];
      const along = metres(0.34) * (1 - up) * rng();
      where.set(x + dx * along - dy * aside, base + up * BORE.high * 0.95, -(y + dy * along + dx * aside));
      heaps.setMatrixAt(k * 14 + i, new THREE.Matrix4().compose(where, turn.setFromEuler(new THREE.Euler(rng() * 6, rng() * 6, rng() * 6)), size.set(big, big * 0.8, big)));
    }
  });
  add(heaps, OWN_ORDER);

  // What light the cracks let fall on the floor before them.
  const patch = keep(new THREE.MeshBasicMaterial({ color: 0xffb869, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  const falls = new Shape();
  for (const { at: [x, y], into: [ix, iy] } of glows) {
    const place = (into: number, aside: number): Point => [x + ix * into - iy * aside, y + iy * into + ix * aside];
    falls.level([place(0, -CRACK.half), place(0, CRACK.half), place(BORE.half * 2, CRACK.half * 2.4), place(BORE.half * 2, -CRACK.half * 2.4)], base + metres(0.02), true);
  }
  const light = add(new THREE.Mesh(keep(falls.make(1)), patch), OWN_ORDER + 1);
  light.visible = glows.length > 0;

  const arrow = keep(new THREE.ShapeGeometry(new THREE.Shape([[0, 0.5], [0.5, -0.1], [0.24, -0.1], [0, 0.18], [-0.24, -0.1], [-0.5, -0.1]].map(([x, y]) => new THREE.Vector2(x, y)))));
  const marks = Array.from({ length: 5 }, () => add(new THREE.Mesh(arrow, keep(new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, side: THREE.DoubleSide }))), OWN_ORDER + 2));
  // A flame's worth, that goes with her.
  const lamp = new THREE.PointLight(0xffcf98, 0.045, metres(7), 1.2);
  own.add(lamp);

  return {
    draw(run, seconds, isIn) {
      own.visible = isIn;
      if (!isIn) return;
      const near = new Set([run.from, run.to]);
      for (let i = 0; i < DRAWN; i++) for (const node of [...near]) for (const one of nodes[node].links) near.add(one);
      for (const { a, b, meshes } of ways) for (const mesh of meshes) mesh.visible = near.has(a) && near.has(b);
      const { at: [x, y], heading: [hx, hy], options, shown, time } = run;
      lamp.position.set(x + hx * metres(0.1), base + metres(0.55), -(y + hy * metres(0.1)));
      const [cx, cy] = nodes[run.to].at;
      marks.forEach((mark, i) => {
        const option = options[i];
        mark.visible = !!option;
        if (!option) return;
        const to = nodes[option.node].at;
        const l = Math.hypot(to[0] - cx, to[1] - cy);
        const [dx, dy] = [(to[0] - cx) / l, (to[1] - cy) / l];
        const isShown = shown === option.node;
        const off = metres(0.15);
        // Upright before her, and pointing the way that the stick goes for it.
        mark.position.set(cx + dx * off, base + metres(0.3 + (isShown ? 0.02 * Math.sin(time * 5) : 0)), -(cy + dy * off));
        mark.rotation.set(0, Math.atan2(-hx, hy), option.turn, 'YXZ');
        mark.scale.setScalar(metres(isShown ? 0.16 : 0.11));
        const material = mark.material as THREE.MeshBasicMaterial;
        material.color.set(isShown ? 0xffc23d : 0xfff3da);
        material.opacity += ((isShown ? 1 : 0.75) - material.opacity) * Math.min(1, seconds * 8);
      });
    },
    dispose() {
      own.removeFromParent();
      for (const one of kept) one.dispose();
    },
  };
}
