// The inside of the walls as Mouse sees it: rough stone on both sides, cracks that the rooms' light comes in by, rubble
// where a way is blocked, and a mark in each way on where she has to choose. It is drawn over the castle, whose piers and
// hidden stone fill the walls: first as nothing but distance, then itself; so the castle is only seen through the gaps.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { METAL } from '../../props/machineParts';
import { dogsNose, lostThing } from '../../props/lostThings';
import { MOUSEHOLE } from '../../castle/mouseholes';
import type { Point } from '../../grid/grid';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import type { MinigameStage } from '../stage';
import type { Maze } from './maze';
import { beamsOn, lightLeft, type Boots, type Nose } from './inside';
import { BANG, BEAM, BOOTS, BORE, GLIMPSE } from './measures';
import type { WallsRun } from './walls';

export interface WallsView { /** `isIn` while the eye is inside. */ draw(run: WallsRun, seconds: number, isIn: boolean, outside?: readonly { readonly x: number; readonly z: number }[]): void;
  /** The cracks of a stretch of the way, and where each lets light in to. */
  cracksOn(boots: Boots): readonly { readonly at: Point; readonly into: Point }[]; dispose(): void }

/** Low enough for boots to be seen by. */
const CRACK = { half: metres(0.055), low: metres(0.03), high: metres(0.46), each: metres(1.5), end: metres(0.6) } as const;
/** Motes in the light of each crack. */
const DUST = 16;
/** Dog's nose, against the size it is made at. */
const SNOUT = metres(1.35);
/** The arrows at a fork: so far round what lies there, a little less up and down than aside, and how high the middle of it is, in metres. */
const AROUND = { off: 0.23, high: 0.85, middle: 0.2 } as const;
const GOLD = new THREE.Color(0xffc23d);
/** The light in the air of a crack with something gold before it, against the others'; and how wide the light round that is. */
const GOLDEN = [2, 1, 0.2] as const;
const HALO = metres(1.1);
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

/** A crack of its own in one side of a way: for Dog's nose, or to see something gold by. */
interface OwnCrack { readonly at: Point; readonly into: Point; readonly half: number; readonly isGold: boolean; readonly between: readonly number[] }
interface Glow { readonly isGold: boolean; readonly at: Point; readonly into: Point; readonly half: number; /** Between which nodes. */ readonly a: number; readonly b: number }
/** The sides, the floor and the roof of the way between two nodes, its cracks left open. `glows` gets where light falls in. */
function wayShape(maze: Maze, a: number, b: number, sides: readonly Map<number, { left: Point; right: Point }>[], glows: Glow[], half: number, each: number, cracks: readonly OwnCrack[]): Shape {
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
    const count = open ? Math.max(0, Math.round((long - 2 * CRACK.end) / each) + 1) : 0;
    let s = 0;
    // Those of their own, and none too near one of them.
    const owned = cracks.filter(({ into }) => out[0] * into[0] + out[1] * into[1] < -0.9).map((one) => ({ middle: ((one.at[0] - from[0]) * (to[0] - from[0]) + (one.at[1] - from[1]) * (to[1] - from[1])) / long, half: one.half, own: one }));
    const usual = Array.from({ length: count }, (_, i) => ({ middle: count === 1 ? long / 2 : CRACK.end + ((long - 2 * CRACK.end) * i) / (count - 1), half, own: undefined as OwnCrack | undefined })).filter((one) => owned.every((its) => Math.abs(one.middle - its.middle) > its.half + half * 2));
    for (const { middle, half, own } of [...usual, ...owned].sort((a, b) => a.middle - b.middle)) {
      if (middle - half <= s) continue;
      shape.upright(on(s), on(middle - half), low, high);
      shape.upright(on(middle - half), on(middle + half), low, low + CRACK.low);
      shape.upright(on(middle - half), on(middle + half), low + CRACK.high, high);
      // Dog fills her own, and no light comes by it.
      if (!own || own.isGold) glows.push({ at: on(middle), into: [-out[0], -out[1]], half, a, b, isGold: !!own });
      s = middle + half;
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

/** A soft round speck. */
function moteOf(): THREE.DataTexture {
  const wide = 16;
  const picture = new THREE.DataTexture(Uint8Array.from({ length: wide * wide * 4 }, (_, i) => { const [x, y] = [((i >> 2) % wide) + 0.5 - wide / 2, Math.floor((i >> 2) / wide) + 0.5 - wide / 2]; return Math.round(255 * Math.max(0, 1 - Math.hypot(x, y) / (wide / 2))); }), wide, wide);
  picture.magFilter = picture.minFilter = THREE.LinearFilter;
  picture.needsUpdate = true;
  return picture;
}

export function createWallsView({ group, carried, library }: MinigameStage, maze: Maze, lost: WallsRun['lost'], boots: readonly Boots[] = [], nose?: Nose): WallsView {
  const { nodes, base, seed } = maze;
  const own = new THREE.Group();
  own.visible = false;
  group.add(own);
  const kept: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(one: T): T => { kept.push(one); return one; };
  const stone = keep(library ? library.get('Rubble wall').clone() : new THREE.MeshStandardMaterial({ color: 0x9a8d78 }));
  stone.side = THREE.DoubleSide;
  lightByCarried(stone, carried);
  // Larger than on the castle's walls: to her each stone is as large as she is.
  const span = (library?.span('Rubble wall') ?? 1) * 1.1;
  // Whatever of the castle is where this will be drawn is as if it were far away.
  const away = keep(new THREE.ShaderMaterial({
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'void main() { gl_FragDepth = 1.0; gl_FragColor = vec4(0.0); }',
    colorWrite: false, depthFunc: THREE.AlwaysDepth, side: THREE.DoubleSide,
  }));
  const sides = nodes.map((_, node) => sidesAt(maze, node));
  const glows: Glow[] = [];
  const isHis = (a: number, b: number) => boots.some(({ between }) => between.includes(a) && between.includes(b));
  const ways: { a: number; b: number; meshes: THREE.Object3D[] }[] = [];
  const add = (mesh: THREE.Mesh, order: number) => { mesh.renderOrder = order; mesh.frustumCulled = false; own.add(mesh); return mesh; };
  const { glimpse } = maze;
  const cracks: OwnCrack[] = [
    ...(nose ? [{ at: nose.at, into: nose.into, half: CRACK.half * (isHis(nose.fork, nose.next) ? BOOTS.wider : 1), isGold: false, between: [nose.fork, nose.next] }] : []),
    ...(glimpse ? [{ ...glimpse, half: GLIMPSE.half, isGold: true }] : []),
  ];
  nodes.forEach(({ links }, a) => links.forEach((b) => {
    if (b < a) return;
    const geometry = keep(wayShape(maze, a, b, sides, glows, CRACK.half * (isHis(a, b) ? BOOTS.wider : 1), isHis(a, b) ? BOOTS.cracks : CRACK.each, cracks.filter(({ between }) => between.includes(a) && between.includes(b))).make(span));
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

  // Beams across the way, that she ducks under.
  const timber = keep(new THREE.MeshLambertMaterial({ color: METAL.oak }));
  lightByCarried(timber, carried);
  const beams = ways.flatMap(({ a, b }) => beamsOn(maze, a, b).map((s) => ({ a, b, s })));
  const beam = keep(new THREE.BoxGeometry(BORE.half * 2.1, BEAM.thick, BEAM.thick * 1.3));
  for (const { a, b, s } of beams) {
    const [[ax, ay], [bx, by]] = [nodes[a].at, nodes[b].at];
    const long = Math.hypot(bx - ax, by - ay);
    const own = add(new THREE.Mesh(beam, timber), OWN_ORDER);
    own.position.set(ax + ((bx - ax) * s) / long, base + BEAM.under + BEAM.thick / 2, -(ay + ((by - ay) * s) / long));
    // Square across, and none of them quite level.
    own.rotation.set(0, Math.atan2(bx - ax, -(by - ay)), Math.sin(s * 37) * 0.06, 'YXZ');
    ways.find((one) => one.a === a && one.b === b)!.meshes.push(own);
  }

  // One lost thing at each fork, across from where she comes, with a little light on it of its own.
  const worked = keep(lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x4a3c2a }), carried));
  const things: { node: number; thing: THREE.Object3D }[] = [];
  for (const [node, kind] of lost) {
    if (kind === 'nose') continue;
    const [[x, y], [px, py]] = [nodes[node].at, nodes[maze.way[maze.way.indexOf(node) - 1]].at];
    const l = Math.hypot(x - px, y - py);
    const [dx, dy] = [(x - px) / l, (y - py) / l];
    const thing = add(new THREE.Mesh(keep(lostThing(kind)), worked), OWN_ORDER);
    // In the middle, between the marks to either side.
    thing.position.set(x + dx * metres(0.05), base + metres(0.012), -(y + dy * metres(0.05)));
    thing.rotation.y = Math.atan2(-dx, dy) + 0.25;
    things.push({ node, thing });
    thing.scale.setScalar(metres(1));
  }

  // Dog's nose, in at her crack.
  const snout = nose && new THREE.Group();
  if (snout) {
    const shape = keep(dogsNose());
    // Cleared of the castle's own stone first, as the ways are.
    for (const [material, order] of [[away, FAR_ORDER], [keep(lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x0c0806 }), carried)), OWN_ORDER]] as const) {
      const part = new THREE.Mesh(shape, material);
      [part.renderOrder, part.frustumCulled] = [order, false];
      snout.add(part);
    }
    own.add(snout);
  }
  if (snout && nose) {
    snout.position.set(nose.at[0], base + metres(0.17), -nose.at[1]);
    // Turned to the fork, for she has smelt Mouse.
    const [fx, fy] = nodes[nose.fork].at;
    const far = Math.hypot(fx - nose.at[0], fy - nose.at[1]);
    const [dx, dy] = [nose.into[0] * 0.75 + (fx - nose.at[0]) / far, nose.into[1] * 0.75 + (fy - nose.at[1]) / far];
    snout.rotation.y = Math.atan2(dx, -dy);
    const glow = new THREE.PointLight(0xffe2b8, 0.03, metres(1.6), 1.4);
    const l = Math.hypot(dx, dy);
    glow.position.set(nose.at[0] + (dx / l) * metres(0.5), base + metres(0.42), -(nose.at[1] + (dy / l) * metres(0.5)));
    own.add(glow);
  }

  // What light the cracks let fall on the floor before them.
  const patch = keep(new THREE.MeshBasicMaterial({ color: 0xffb869, vertexColors: true, transparent: true, opacity: 0.17, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  const [falls, golden] = [new Shape(), new Shape()];
  for (const { at: [x, y], into: [ix, iy], half, isGold } of glows) {
    const place = (into: number, aside: number): Point => [x + ix * into - iy * aside, y + iy * into + ix * aside];
    for (const [shape, high] of [[falls, 0.02], ...(isGold ? [[golden, 0.025] as const] : [])] as const) shape.level([place(0, -half), place(0, half), place(BORE.half * 2, half * 2.4), place(BORE.half * 2, -half * 2.4)], base + metres(high), true);
  }
  // Over the light that any crack lets in, for that has a most.
  if (glimpse) add(new THREE.Mesh(keep(golden.make(1)), keep(new THREE.MeshBasicMaterial({ color: 0xff9a10, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))), OWN_ORDER + 1);
  const fallen = keep(falls.make(1));
  fallen.setAttribute('color', new THREE.Float32BufferAttribute(new Array(glows.length * 18).fill(1), 3));
  const light = add(new THREE.Mesh(fallen, patch), OWN_ORDER + 1);
  light.visible = glows.length > 0;
  // The light itself, slanting down across the way from each, fading as it goes; and the dust in it.
  const [beamsAt, fades, motes] = [[] as number[], [] as number[], [] as number[]];
  for (const { at: [x, y], into: [ix, iy], half } of glows) {
    const place = (into: number, aside: number, up: number) => [x + ix * into - iy * aside, base + up, -(y + iy * into + ix * aside)];
    for (const aside of [-0.6, 0.6].map((k) => k * half)) {
      const quad = [[place(0, aside, CRACK.high), 1], [place(0, aside, CRACK.low), 1], [place(BORE.half * 2, aside * 2, 0), 0.15], [place(BORE.half * 2, aside * 2, CRACK.high * 0.55), 0.1]] as const;
      for (const k of [0, 1, 2, 0, 2, 3]) { beamsAt.push(...quad[k][0]); fades.push(...[1, 0.72, 0.4].map((c) => c * quad[k][1])); }
    }
    for (let i = 0; i < DUST; i++) { const k = rng(); motes.push(...place(BORE.half * 2 * k, (rng() * 2 - 1) * half * (1 + k), CRACK.high * (0.95 - 0.5 * k) * rng() + metres(0.02))); }
  }
  const shafts = keep(new THREE.BufferGeometry());
  shafts.setAttribute('position', new THREE.Float32BufferAttribute(beamsAt, 3));
  shafts.setAttribute('color', new THREE.Float32BufferAttribute(fades, 3));
  add(new THREE.Mesh(shafts, keep(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.035, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }))), OWN_ORDER + 1).visible = glows.length > 0;
  // The one with something gold before it is brighter than the rest, and golden.
  const tints = glows.map(({ isGold }) => (isGold ? GOLDEN : [1, 1, 1]));
  /** How much of its light each crack has: somebody outside takes it as he goes by. */
  const had = new Float32Array(glows.length).fill(-1);
  function shade(outside: readonly { readonly x: number; readonly z: number }[]) {
    glows.forEach(({ at: [x, y], into }, i) => {
      const [red, green, blue] = tints[i];
      const has = Math.min(1, ...outside.map((one) => lightLeft([one.x - x, -one.z - y], into)));
      if (Math.abs(has - had[i]) < 0.01) return;
      had[i] = has;
      const [ground, air] = [fallen.getAttribute('color'), shafts.getAttribute('color')];
      for (let k = i * 6; k < i * 6 + 6; k++) ground.setXYZ(k, has * red, has * green, has * blue);
      for (let k = i * 12 * 3; k < (i + 1) * 12 * 3; k++) air.array[k] = fades[k] * has * tints[i][k % 3];
      ground.needsUpdate = air.needsUpdate = true;
    });
  }
  const specks = keep(new THREE.BufferGeometry());
  specks.setAttribute('position', new THREE.Float32BufferAttribute(motes, 3));
  const dust = new THREE.Points(specks, keep(new THREE.PointsMaterial({ color: 0xffe0ae, size: metres(0.005), map: keep(moteOf()), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })));
  dust.renderOrder = OWN_ORDER + 1;
  dust.frustumCulled = false;
  own.add(dust);

  // The thing itself shines, as she sees it: a soft gold round it, that breathes.
  const halo = glimpse && new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: dust.material.map, color: GOLD, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })));
  if (halo && glimpse) {
    halo.position.set(glimpse.thing.at.x, glimpse.thing.at.y + metres(0.12), glimpse.thing.at.z);
    [halo.renderOrder, halo.frustumCulled] = [OWN_ORDER + 1, false];
    own.add(halo);
  }

  // Bits of the wall that come down before her as somebody bangs on it, each with its own moment, and stay where they fall.
  const bits = keep(new THREE.InstancedMesh(lump, stone, BANG.bits));
  bits.visible = false;
  add(bits, OWN_ORDER);
  const falling = Array.from({ length: BANG.bits }, () => ({ along: BANG.near + (BANG.far - BANG.near) * rng(), aside: (rng() * 2 - 1) * BORE.half * 0.85, waits: 0.3 * rng() * rng(), size: metres(0.006 + 0.026 * rng() * rng()), turn: rng() * 6 }));
  let bangedAt: { x: number; y: number; hx: number; hy: number } | undefined;
  function crumble({ sinceBang, at: [x, y], heading: [hx, hy] }: WallsRun) {
    if (sinceBang === Infinity) return;
    if (sinceBang < 0.1 || !bangedAt) bangedAt = { x, y, hx, hy };
    bits.visible = true;
    const from = bangedAt;
    falling.forEach(({ along, aside, waits, size: big, turn: round }, i) => {
      const falls = Math.max(0, sinceBang - waits);
      const up = Math.max(big * 0.6, BORE.high - 0.5 * BANG.falls * falls * falls);
      where.set(from.x + from.hx * along - from.hy * aside, base + up, -(from.y + from.hy * along + from.hx * aside));
      bits.setMatrixAt(i, crumb.compose(where, turn.setFromEuler(new THREE.Euler(round + (up > big ? falls * 9 : 0), round * 2, 0)), size.set(big, big * 0.8, big)));
    });
    bits.instanceMatrix.needsUpdate = true;
  }
  const crumb = new THREE.Matrix4();

  // An arrow with a shaft: a head by itself, pointing back, was taken for a corner of what lay behind it.
  const arrow = keep(new THREE.ShapeGeometry(new THREE.Shape([[0, 0.55], [0.42, 0.05], [0.17, 0.05], [0.17, -0.5], [-0.17, -0.5], [-0.17, 0.05], [-0.42, 0.05]].map(([x, y]) => new THREE.Vector2(x, y)))));
  const marks = Array.from({ length: 5 }, () => add(new THREE.Mesh(arrow, keep(new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, side: THREE.DoubleSide }))), OWN_ORDER + 2));
  // A flame's worth, that goes with her.
  const lamp = new THREE.PointLight(0xffcf98, 0.03, metres(7), 1.2);
  own.add(lamp);

  return {
    cracksOn: ({ between, into }) => glows.filter((one) => between.includes(one.a) && between.includes(one.b) && one.into[0] * into[0] + one.into[1] * into[1] > 0.9),
    draw(run, seconds, isIn, outside = []) {
      own.visible = isIn;
      if (!isIn) return;
      shade(outside);
      const near = new Set([run.from, run.to]);
      // Looking out, she has other stretches before her across the room, in walls that are drawn over whatever is there.
      for (let i = 0; i < (run.beside || run.isLooking ? 0 : DRAWN); i++) for (const node of [...near]) for (const one of nodes[node].links) near.add(one);
      for (const { a, b, meshes } of ways) for (const mesh of meshes) mesh.visible = near.has(a) && near.has(b);
      const { at: [x, y], heading: [hx, hy], options, shown, time } = run;
      crumble(run);
      // It drifts, all together, and never far.
      dust.position.set(Math.sin(time * 0.4) * metres(0.02), Math.sin(time * 0.7) * metres(0.015), Math.cos(time * 0.33) * metres(0.02));
      if (halo) {
        halo.scale.setScalar(HALO * (1 + 0.06 * Math.sin(time * 2.2)));
        halo.material.opacity += ((run.isLooking ? 0.75 : 0.45) - halo.material.opacity) * Math.min(1, seconds * 3);
      }
      // It sniffs: in short breaths, a few and then a rest.
      const sniff = Math.max(0, Math.sin(time * 1.3)) * Math.sin(time * 17);
      snout?.scale.set(SNOUT * (1 + 0.05 * sniff), SNOUT * (1 + 0.06 * sniff), SNOUT * (1 + 0.08 * Math.sin(time * 1.3)));
      // She does not go through one.
      for (const { node, thing } of things) thing.visible = Math.hypot(nodes[node].at[0] - x, nodes[node].at[1] - y) > metres(0.3);
      lamp.position.set(x + hx * metres(0.1), base + metres(0.42), -(y + hy * metres(0.1)));
      const [cx, cy] = nodes[run.to].at;
      marks.forEach((mark, i) => {
        const option = options[i];
        mark.visible = !!option;
        if (!option) return;
        const isShown = shown === option.node;
        // Held on to, the one straight ahead swells until it is taken.
        const held = option.name === 'straight on' ? run.heldOn : 0;
        // Upright before her, round what lies there as the hours round a clock, and pointing the way that the stick goes for it.
        const off = metres(AROUND.off + (isShown ? 0.015 * Math.sin(time * 5) : 0));
        const [aside, up] = [-Math.sin(option.turn) * off, Math.cos(option.turn) * off * AROUND.high];
        mark.position.set(cx - hx * metres(0.12) + hy * aside, base + metres(AROUND.middle) + up, -(cy - hy * metres(0.12) - hx * aside));
        mark.rotation.set(0, Math.atan2(-hx, hy), option.turn, 'YXZ');
        mark.scale.setScalar(metres(isShown ? 0.17 : 0.13 + 0.06 * held));
        const material = mark.material as THREE.MeshBasicMaterial;
        material.color.set(isShown ? 0xffc23d : 0xfff3da);
        if (held) material.color.lerp(GOLD, held);
        material.opacity += ((isShown ? 1 : 0.75) - material.opacity) * Math.min(1, seconds * 8);
      });
    },
    dispose() {
      own.removeFromParent();
      for (const one of kept) one.dispose();
    },
  };
}
