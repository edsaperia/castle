// The stone of what stands before the castle's gates (docs/ENTRANCES.md): gatehouses, and porches with their steps. The
// sizes are in `entrances.ts`. Everything here is drawn in an entrance's own frame: along the wall, out from it, and up.
import { archHeight, archStops } from '../architecture/arches';
import { crenels } from '../architecture/battlements';
import type { Approach } from './approach';
import { BACK_FACE, CHEEK, COURT_PAVING, outOfFrame, PATH, PORCH_BUTTRESS, type ArchLine, type Barbican, type Entrance, type Gatehouse, type MoatBridge, type Porch } from './entrances';
import { frameOf, lowWall } from './halfWall';
import type { CastleMaterial, MeshMaker, Place } from './meshData';
import { finial } from './roofs';

/** How far the stone goes into the ground. */
const FOOTING = 0.6;
/** Its own paving lies a little over the paving of the way to the gate. */
export const PAVING = 0.02;
/** The gate's way through the castle's own wall, a hair wider than the castle draws it, for this stone to cover its edge. */
const GATE_WAY: ArchLine = { half: 0.64, springing: 0.82, top: 1.74 };
const DARK = 'Wrought iron';
/** Half of a gatehouse's front between its towers, which hide its ends, and the ledge over its arch. */
const FRONT_ACROSS = 1.7;
const OVER_ARCH = 0.32;
/** How deep the ledges are over a gatehouse's arch and at a porch's eaves. */
const LEDGE = 0.12;

/** The ledge on the front of a gatehouse or a porch: half its length, how far out its wall is, and the height of its underside. */
export function frontLedge({ gatehouse, porch }: Entrance): { half: number; out: number; under: number } | undefined {
  if (gatehouse) return { half: FRONT_ACROSS, out: gatehouse.passage.length, under: gatehouse.arch.top + OVER_ARCH };
  return porch && { half: porch.halfWidth, out: porch.depth, under: porch.eaves - LEDGE };
}

type Span = readonly [from: number, to: number];
type Spot = readonly [along: number, up: number];
type FrameLike = Pick<Entrance, 'at' | 'along' | 'out'>;

/** An arch's line from the foot of its left side, over, and down to the foot of its right. */
function lineOf({ half, springing, top }: ArchLine, foot: number, stops = 6): Spot[] {
  const rise = archStops(stops).map((k): Spot => [-half + k * half, springing + archHeight(k * half, half, top - springing)]);
  return [[-half, foot], ...rise, ...rise.slice(0, -1).reverse().map(([u, z]): Spot => [-u, z]), [half, foot]];
}

/** The same arch, wider all round. */
const wider = ({ half, springing, top }: ArchLine, by: number): ArchLine => ({ half: half + by, springing, top: top + by * 1.15 });

/** Cuts stone in a frame. Every face is seen from the side it is named for. */
class Mason {
  constructor(readonly maker: MeshMaker, readonly frame: FrameLike) {}

  at = (u: number, v: number, z: number): Place => {
    const [x, y] = outOfFrame(this.frame, u, v);
    return [x, y, z];
  };

  /** Another frame, with its middle at a place in this one, that looks out along an angle from `along`. */
  looking(u: number, v: number, angle: number): Mason {
    const { along, out } = this.frame;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const facing: [number, number] = [along[0] * cos + out[0] * sin, along[1] * cos + out[1] * sin];
    return new Mason(this.maker, { at: outOfFrame(this.frame, u, v), out: facing, along: [facing[1], -facing[0]] });
  }

  face(material: CastleMaterial, corners: readonly (readonly [number, number, number])[]) {
    this.maker.face(material, corners.map(([u, v, z]) => this.at(u, v, z)));
  }

  /** An upright face that looks out, or back with `isBack`. */
  front(material: CastleMaterial, [u0, u1]: Span, v: number, [z0, z1]: Span, isBack = false) {
    const [a, b] = isBack ? [u0, u1] : [u1, u0];
    if (u1 - u0 > 1e-6 && z1 - z0 > 1e-6) this.face(material, [[a, v, z0], [b, v, z0], [b, v, z1], [a, v, z1]]);
  }

  /** An upright face that looks along, to the way u grows, or the other way with `isBack`. */
  side(material: CastleMaterial, u: number, [v0, v1]: Span, [z0, z1]: Span, isBack = false) {
    const [a, b] = isBack ? [v1, v0] : [v0, v1];
    if (v1 - v0 > 1e-6 && z1 - z0 > 1e-6) this.face(material, [[u, a, z0], [u, b, z0], [u, b, z1], [u, a, z1]]);
  }

  level(material: CastleMaterial, [u0, u1]: Span, [v0, v1]: Span, z: number, isUnderside = false) {
    const corners = [[u0, v0, z], [u1, v0, z], [u1, v1, z], [u0, v1, z]] as const;
    this.face(material, isUnderside ? [...corners].reverse() : corners);
  }

  /**
   * A level or sloping face from the castle's wall out to v1. Where the gate is in an octagon's face, it goes round that
   * to the walls behind: the octagon is as wide as its face, 1, there, and widens by as much as it goes back.
   */
  toWall(material: CastleMaterial, half: number, back: number, v1: number, z: number | ((u: number) => number)) {
    const up = typeof z === 'number' ? () => z : z;
    for (const side of [-1, 1]) {
      const add = (corners: readonly Spot[]) => this.face(material, (side > 0 ? corners : [...corners].reverse()).map(([u, v]) => [side * u, v, up(u)]));
      add([[0, 0], [half, 0], [half, v1], [0, v1]]);
      if (back < 0) add([[0.5, 0], [0.5 - back, back], [half, back], [half, 0]]);
    }
  }

  /** A square block, its upright sides divided where the light on them changes fast. */
  block(material: CastleMaterial, u: Span, v: Span, [z0, z1]: Span, { under = false, back = true, top = true, bands = [] }: { under?: boolean; back?: boolean; top?: boolean; bands?: readonly number[] } = {}) {
    const heights = [z0, ...bands.filter((z) => z > z0 + 0.01 && z < z1 - 0.01), z1];
    heights.slice(1).forEach((high, i) => {
      const z: Span = [heights[i], high];
      this.front(material, u, v[1], z);
      if (back) this.front(material, u, v[0], z, true);
      this.side(material, u[1], v, z);
      this.side(material, u[0], v, z, true);
    });
    if (top) this.level(material, u, v, z1);
    if (under) this.level(material, u, v, z0, true);
  }

  /** The face of a wall round an arch, all in one plane. */
  round(material: CastleMaterial, line: readonly Spot[], half: number, v: number, [z0, z1]: Span, isBack = false, bands: readonly number[] = []) {
    const [left, right] = [line[0][0], line.at(-1)![0]];
    const heights = [z0, ...bands, z1];
    heights.slice(1).forEach((high, i) => {
      this.front(material, [-half, left], v, [heights[i], high], isBack);
      this.front(material, [right, half], v, [heights[i], high], isBack);
    });
    const over = line.slice(1, -1);
    over.slice(1).forEach(([u, z], i) => {
      const [t, y] = over[i];
      const corners = [[u, v, z], [t, v, y], [t, v, z1], [u, v, z1]] as const;
      this.face(material, isBack ? [...corners].reverse() : corners);
    });
  }

  /** The face between two arches, one round the other, in one plane. */
  between(material: CastleMaterial, inner: readonly Spot[], outer: readonly Spot[], v: number, isBack = false) {
    inner.slice(1).forEach(([u, z], i) => {
      const [[t, y], [ou, oz], [ot, oy]] = [inner[i], outer[i + 1], outer[i]];
      const corners = [[u, v, z], [t, v, y], [ot, v, oy], [ou, v, oz]] as const;
      this.face(material, isBack ? [...corners].reverse() : corners);
    });
  }

  /** The inside of an arch, seen from under it. */
  soffit(material: CastleMaterial, line: readonly Spot[], [v0, v1]: Span) {
    line.slice(1).forEach(([u, z], i) => {
      const [t, y] = line[i];
      this.face(material, [[t, v0, y], [t, v1, y], [u, v1, z], [u, v0, z]]);
    });
  }

  /** A moulding that stands out round an arch. */
  moulding(line: ArchLine, foot: number, width: number, [v0, v1]: Span) {
    const [inner, outer] = [lineOf(line, foot), lineOf(wider(line, width), foot)];
    this.between('Carved stone', inner, outer, v1);
    this.soffit('Carved stone', inner, [v0, v1]);
    outer.slice(1).forEach(([u, z], i) => {
      const [t, y] = outer[i];
      this.face('Carved stone', [[t, v1, y], [t, v0, y], [u, v0, z], [u, v1, z]]);
    });
  }

  /** A slender column or a round tower, from a profile of radius and height. */
  turned(material: CastleMaterial, u: number, v: number, profile: readonly (readonly [number, number])[], count: number, [from, to]: Span = [0, 2 * Math.PI], unrolledAt?: number) {
    const [ax, ay] = this.frame.along;
    const start = Math.atan2(ay, ax);
    const [x, y] = this.at(u, v, 0);
    this.maker.round(material, [x, y], profile, from + start, to + start, count, { unrolledAt });
  }

  /** A square spirelet with a small ball of gilding on it. */
  spirelet(u: number, v: number, z: number, half: number, high: number) {
    const ring = (r: number, up: number) => ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([a, b]) => [u + a * r, v + b * r, z + up] as const);
    const rings = [ring(half, 0), ring(half, high * 0.3), ring(half * 1.3, high * 0.34), ring(half * 0.8, high * 0.42), ring(0.012, high)];
    rings.slice(1).forEach((upper, j) => rings[j].forEach((p, i) => {
      this.face('Carved stone', [p, rings[j][(i + 1) % 4], upper[(i + 1) % 4], upper[i]]);
    }));
    finial(this.maker, this.at(u, v, z + high - 0.03), 0.035);
  }
}

/**
 * A wall with a deep arch through it, stepped in towards the back in a number of orders, each with a slender shaft. Its
 * front is at v = 0 in the mason's frame.
 */
function archedWall(mason: Mason, arch: ArchLine, { half, foot, top, thick, orders, behind }: { half: number; foot: number; top: number; thick: number; orders: number; behind: { half: number; top: number } }) {
  const STEP = { wide: 0.085, deep: 0.12 };
  const lines = Array.from({ length: orders }, (_, k) => lineOf(wider(arch, k * STEP.wide), foot));
  lines.forEach((line, k) => {
    const [near, far] = [k === orders - 1 ? 0 : -(orders - 1 - k) * STEP.deep, k === 0 ? -thick : -(orders - k) * STEP.deep];
    mason.soffit('Carved stone', line, [far, near]);
    if (k === orders - 1) return;
    mason.between('Carved stone', line, lines[k + 1], near);
    for (const side of [-1, 1]) {
      const r = 0.032;
      mason.turned('Carved stone', side * (arch.half + (k + 0.62) * STEP.wide), near + r * 1.1, [
        [r + 0.02, Math.max(foot, 0)], [r + 0.02, 0.12], [r, 0.17], [r, arch.springing - 0.14], [r + 0.03, arch.springing - 0.03], [r + 0.03, arch.springing + 0.03], [0, arch.springing + 0.03],
      ], 8);
    }
  });
  mason.round('Ashlar wall', lines.at(-1)!, half, 0, [foot, top], false, [0.35, 0.9]);
  mason.round('Ashlar wall', lines[0], behind.half, -thick, [foot, behind.top], true);
}

/** Small stones that carry what stands out over them, in pairs of steps, along a straight wall. */
function corbels(mason: Mason, [u0, u1]: Span, z: number, out: number) {
  const count = Math.max(2, Math.round((u1 - u0) / 0.32));
  for (let i = 0; i <= count; i++) {
    const u = u0 + ((u1 - u0) * i) / count;
    mason.block('Carved stone', [u - 0.055, u + 0.055], [0, out * 0.55], [z - 0.36, z - 0.16], { under: true, back: false, top: false });
    mason.block('Carved stone', [u - 0.055, u + 0.055], [0, out], [z - 0.17, z], { under: true, back: false, top: false });
    // Between them, holes in the floor over the heads of whoever comes to the gate.
    if (i < count) mason.level(DARK, [u + 0.09, u + (u1 - u0) / count - 0.09], [0.05, out - 0.1], z - 0.004, true);
  }
}

const PARAPET = { sill: 0.34, top: 0.74, thick: 0.13 };
/** How far a machicolation stands out from the wall under it. */
const OVERHANG = 0.27;

/** Dark slits for archers, in a pale frame, where a wall faces. */
function arrowSlit(mason: Mason, z: number) {
  const frame = (u: Span, up: Span) => mason.block('Carved stone', u, [-0.05, 0.012], up, { under: true, back: false });
  frame([-0.1, 0.1], [z - 0.46, z + 0.46]);
  frame([-0.19, -0.1], [z - 0.07, z + 0.13]);
  frame([0.1, 0.19], [z - 0.07, z + 0.13]);
  mason.front(DARK, [-0.035, 0.035], 0.017, [z - 0.4, z + 0.4]);
  mason.front(DARK, [-0.14, 0.14], 0.0175, [z, z + 0.065]);
}

interface Tower { radius: number; foot: number; top: number; hasRoof: boolean; /** The height of a course of stone round it. */ string: number; /** Where its slits face, in degrees from `along`, and how high they are. */ slits: readonly (readonly [number, number])[] }

/** A round tower with a battlement on small stones. It stands in the ground `below`, where that is lower than usual. */
function tower(mason: Mason, u: number, v: number, { radius, foot, top, hasRoof, string, slits }: Tower, below = FOOTING) {
  const COUNT = radius > 0.9 ? 28 : 20;
  const wall = (profile: readonly (readonly [number, number])[]) => mason.turned('Ashlar wall', u, v, profile, COUNT, undefined, radius);
  const ring = (z: number) => mason.turned('Carved stone', u, v, [[radius, z - 0.02], [radius + 0.055, z + 0.03], [radius + 0.055, z + 0.1], [radius, z + 0.15]], COUNT);
  wall([[foot + 0.05, -below], [foot + 0.05, 0.12], [foot, 0.17], [(foot * 2 + radius) / 3, 0.45], [radius, 1.05]]);
  wall([[radius, 1.05], [radius, string], [radius, top - 0.5], [radius, top]]);
  ring(1.05);
  if (string > 1.5) ring(string);
  // It widens at the top, on small stones with holes between them.
  const wide = radius + OVERHANG;
  const stones = Math.round((2 * Math.PI * radius) / 0.36);
  for (let i = 0; i < stones; i++) corbelAt(mason.looking(u, v, (i * 2 * Math.PI) / stones), radius, top, (Math.PI * radius) / stones);
  mason.turned('Carved stone', u, v, [[radius - 0.02, top], [wide + 0.03, top], [wide + 0.03, top + 0.06], [wide, top + 0.09]], COUNT);
  const inside = wide - PARAPET.thick;
  wall([[wide, top + 0.09], [wide, top + PARAPET.sill], [inside, top + PARAPET.sill], [inside, top]]);
  const merlons = Math.round((2 * Math.PI * wide) / 0.72);
  for (let i = 0; i < merlons; i++) {
    const [from, to] = [((i + 0.2) * 2 * Math.PI) / merlons, ((i + 0.8) * 2 * Math.PI) / merlons];
    const [low, high] = [top + PARAPET.sill, top + PARAPET.top];
    // A hair in from the wall below, whose flat strips are not the same as theirs.
    const [outer, inner] = [wide - 0.012, inside + 0.012];
    mason.turned('Ashlar wall', u, v, [[outer, low], [outer, high], [inner, high], [inner, low]], 3, [from, to], radius);
    for (const [angle, isStart] of [[from, true], [to, false]] as const) {
      const at = (r: number, z: number) => [u + r * Math.cos(angle), v + r * Math.sin(angle), z] as const;
      const corners = [at(inner, low), at(outer, low), at(outer, high), at(inner, high)];
      mason.face('Ashlar wall', isStart ? corners : corners.reverse());
    }
  }
  if (hasRoof) {
    const [eaves, height] = [inside - 0.04, radius * 2.7];
    mason.turned('Roof slates', u, v, [[eaves, top + 0.12], [eaves * 0.8, top + 0.45], [eaves * 0.42, top + height * 0.55], [0.03, top + height]], 20);
    finial(mason.maker, mason.at(u, v, top + height - 0.04), 0.09);
  } else mason.turned('Flagstone floor', u, v, [[inside, top + 0.02], [0, top + 0.02]], COUNT);
  // Slits that look over the ground before the gate, and at whoever stands at it.
  for (const [degrees, z] of slits) {
    const facing = (degrees * Math.PI) / 180;
    arrowSlit(mason.looking(u + radius * Math.cos(facing), v + radius * Math.sin(facing), facing), z);
  }
}

function drum(mason: Mason, { drums: { aside, out, radius, foot, top, hasRoofs }, body }: Gatehouse, side: 1 | -1, below: number) {
  const slits = ([[62, 2.05], [8, 2.05], [100, top - 1.15], [35, top - 1.15]] as const).filter(([, z]) => z < top - 0.9)
    .map(([angle, z]) => [side > 0 ? angle : 180 - angle, z] as const);
  tower(mason, aside * side, out, { radius, foot, top, hasRoof: hasRoofs, string: body.top - 1.35, slits }, below);
}

/** One of the stones round the top of a tower, and the hole beside it. */
function corbelAt(mason: Mason, radius: number, z: number, half: number) {
  const stone = (deep: number, low: number, high: number) =>
    mason.block('Carved stone', [-0.055, 0.055], [radius - 0.02, radius + deep], [low, high], { under: true, back: false, top: false });
  stone(OVERHANG * 0.55, z - 0.38, z - 0.17);
  stone(OVERHANG, z - 0.18, z);
  mason.level(DARK, [0.085, 2 * half - 0.085], [radius + 0.03, radius + OVERHANG - 0.08], z - 0.004, true);
}

function gatehouse(mason: Mason, whole: Gatehouse, back: number, bridge?: MoatBridge) {
  const { passage, arch, body } = whole;
  const { length, halfWidth: half } = passage;
  const vault: ArchLine = { half, springing: passage.springing, top: passage.top };
  const front = mason.looking(0, length, Math.PI / 2);
  /** The front reaches in behind both towers. */
  const across = FRONT_ACROSS;
  const thick = 0.5;

  archedWall(front, arch, { half: across, foot: -FOOTING, top: body.top, thick, orders: 3, behind: { half: half + 0.02, top: passage.top + 0.02 } });
  for (const side of [-1, 1]) {
    const isLeft = side < 0;
    for (const z of [[-FOOTING, 0.35], [0.35, 1], [1, body.top - 0.5], [body.top - 0.5, body.top]] as const) {
      mason.side('Ashlar wall', side * body.halfWidth, [back, whole.drums.out], z, isLeft);
    }
    for (const z of [[-0.05, 0.35], [0.35, passage.springing]] as const) mason.side('Ashlar wall', side * half, [BACK_FACE, length - thick], z, !isLeft);
    // A ledge where the vault springs.
    mason.block('Carved stone', side < 0 ? [-half, -half + 0.045] : [half - 0.045, half], [BACK_FACE, length - thick], [passage.springing - 0.07, passage.springing], { under: true });
  }
  mason.toWall('Flagstone floor', body.halfWidth, back, whole.drums.out, body.top);
  mason.level('Flagstone floor', [-across, across], [whole.drums.out, length], body.top);
  mason.level('Flagstone floor', [-half - 0.05, half + 0.05], [0, length + 0.02], PAVING);

  // The vault, with ribs across it.
  const curve = lineOf(vault, passage.springing, 8).slice(1, -1);
  mason.soffit('Ashlar wall', curve, [BACK_FACE, length - thick]);
  const inner = lineOf({ half: half - 0.07, springing: vault.springing, top: vault.top - 0.09 }, passage.springing, 8).slice(1, -1);
  const ribs = Math.max(2, Math.round((length - thick) / 0.8));
  for (let i = 0; i < ribs; i++) {
    const v = BACK_FACE + 0.05 + ((length - thick - BACK_FACE - 0.1) * i) / (ribs - 1);
    const span: Span = [v - 0.06, v + 0.06];
    mason.soffit('Carved stone', inner, span);
    mason.between('Carved stone', inner, curve, span[1]);
    mason.between('Carved stone', inner, curve, span[0], true);
  }

  // Round the gate itself, over the castle's own wall.
  const way = lineOf(GATE_WAY, -0.05);
  mason.round('Ashlar wall', way, half + 0.02, BACK_FACE, [-0.05, passage.top + 0.02]);
  mason.soffit('Carved stone', way, [0, BACK_FACE]);

  // Over the arch: a course of stone, a pair of slits where there is room, and the battlement that stands out over it.
  const courseAt = arch.top + OVER_ARCH;
  front.block('Carved stone', [-across, across], [0, 0.05], [courseAt, courseAt + LEDGE], { under: true, back: false });
  if (body.top - 0.4 - courseAt > 1.1) for (const u of [-0.42, 0.42]) arrowSlit(front.looking(u, 0, Math.PI / 2), (courseAt + LEDGE + body.top - 0.36) / 2);
  corbels(front, [-1.2, 1.2], body.top, OVERHANG);
  front.level('Carved stone', [-across, across], [0, OVERHANG], body.top, true);
  front.block('Ashlar wall', [-across, across], [OVERHANG - PARAPET.thick, OVERHANG], [body.top, body.top + PARAPET.sill]);
  const width = 2 * across;
  const stops = [0, ...crenels(width).flat(), width];
  for (let i = 0; i < stops.length; i += 2) {
    front.block('Ashlar wall', [stops[i] - across, stops[i + 1] - across], [OVERHANG - PARAPET.thick, OVERHANG], [body.top + PARAPET.sill, body.top + PARAPET.top]);
  }
  for (const side of [-1, 1]) {
    const [near, far] = [mason.at(side * body.halfWidth, back + 0.2, 0), mason.at(side * body.halfWidth, whole.drums.out - 0.6, 0)];
    const [from, to] = side > 0 ? [near, far] : [far, near];
    lowWall(mason.maker, frameOf([from[0], from[1]], [to[0], to[1]], body.top), 'battlements');
    drum(mason, whole, side as 1 | -1, bridge ? 1.4 : FOOTING);
  }
}

/** A low rail on small turned columns, between two places along v. */
function balustrade(mason: Mason, u: number, [v0, v1]: Span, z: number) {
  const HALF = 0.075;
  mason.block('Carved stone', [u - HALF, u + HALF], [v0, v1], [z, z + 0.06]);
  mason.block('Carved stone', [u - HALF - 0.015, u + HALF + 0.015], [v0, v1], [z + 0.38, z + 0.46], { under: true });
  const count = Math.max(2, Math.round((v1 - v0) / 0.21));
  for (let i = 0; i < count; i++) {
    mason.turned('Carved stone', u, v0 + ((i + 0.5) * (v1 - v0)) / count, [[0.05, z + 0.06], [0.055, z + 0.17], [0.026, z + 0.27], [0.05, z + 0.38]], 6);
  }
}

/** A square post with a cap and a ball on it. */
function post(mason: Mason, u: number, v: number, half: number, [z0, z1]: Span) {
  mason.block('Carved stone', [u - half, u + half], [v - half, v + half], [z0, z1], { bands: [z1 - 0.8] });
  mason.block('Carved stone', [u - half - 0.04, u + half + 0.04], [v - half - 0.04, v + half + 0.04], [z1, z1 + 0.08], { under: true });
  const r = half * 0.8;
  const ball = Array.from({ length: 7 }, (_, i): [number, number] => {
    const angle = -Math.PI / 2 + 0.5 + ((Math.PI - 0.5) * i) / 6;
    return [Math.max(0, r * Math.cos(angle)), z1 + 0.08 + r * 0.88 + r * Math.sin(angle)];
  });
  mason.turned('Carved stone', u, v, ball, 12);
}

function porch(mason: Mason, whole: Porch, back: number) {
  const { halfWidth: half, depth, arch, vault, eaves, apex, landing, steps } = whole;
  const thick = 0.35;
  const front = mason.looking(0, depth, Math.PI / 2);
  archedWall(front, arch, { half, foot: 0, top: eaves, thick, orders: 4, behind: { half: vault.half, top: vault.top + 0.02 } });
  front.moulding(wider(arch, 3 * 0.085 + 0.03), arch.springing, 0.09, [0, 0.05]);

  // Its open sides, each with a lower arch.
  const middle = (BACK_FACE + depth - thick) / 2;
  const reach = (depth - thick - BACK_FACE) / 2;
  const low: ArchLine = { half: 0.56, springing: 0.86, top: 1.52 };
  for (const side of [-1, 1]) {
    const wall = mason.looking(side * half, middle, side > 0 ? 0 : Math.PI);
    archedWall(wall, low, { half: reach + 0.02, foot: 0, top: eaves, thick: half - vault.half, orders: 2, behind: { half: reach + 0.02, top: vault.springing } });
    // The wall's two ends: back to the castle, and out to the corner.
    mason.side('Ashlar wall', side * half, [back, middle - reach], [-0.05, eaves], side < 0);
    mason.side('Ashlar wall', side * half, [middle + reach, depth], [0, eaves], side < 0);
  }

  const curve = lineOf(vault, vault.springing, 10).slice(1, -1);
  mason.soffit('Ashlar wall', curve, [BACK_FACE, depth - thick]);
  const inner = lineOf({ half: vault.half - 0.08, springing: vault.springing, top: vault.top - 0.1 }, vault.springing, 10).slice(1, -1);
  for (const v of [BACK_FACE + 0.08, middle, depth - thick - 0.08]) {
    mason.soffit('Carved stone', inner, [v - 0.07, v + 0.07]);
    mason.between('Carved stone', inner, curve, v + 0.07);
    mason.between('Carved stone', inner, curve, v - 0.07, true);
  }
  for (const side of [-1, 1]) mason.block('Carved stone', side < 0 ? [-vault.half, -vault.half + 0.06] : [vault.half - 0.06, vault.half], [BACK_FACE, depth - thick], [vault.springing - 0.09, vault.springing], { under: true });

  // The doorway, with a carved round over it.
  const way = lineOf(GATE_WAY, -0.05);
  mason.round('Ashlar wall', way, vault.half + 0.02, BACK_FACE, [-0.05, vault.top + 0.02]);
  mason.soffit('Carved stone', way, [0, BACK_FACE]);
  mason.moulding(wider(GATE_WAY, 0.05), 0, 0.09, [BACK_FACE, BACK_FACE + 0.05]);
  rosette(mason.looking(0, BACK_FACE, Math.PI / 2), 2.4, 0.42);

  // The gable, its coping and its roof.
  // It goes up behind the coping, which stands before it.
  front.face('Ashlar wall', [[half + 0.08, 0, eaves], [-half - 0.08, 0, eaves], [0, 0, apex + 0.1]]);
  rosette(front, (eaves * 2 + apex) / 3 + 0.02, 0.42);
  front.block('Carved stone', [-half, half], [0, 0.05], [eaves - LEDGE, eaves], { under: true, back: false });
  const [run, rise] = [half + 0.1, apex - eaves + 0.1];
  for (const side of [-1, 1]) {
    // Two slabs along the gable's slopes: each has a front, a top and an underside.
    const edge = (k: number, up: number, v: number) => [side * run * (1 - k), v, eaves - 0.06 + rise * k + up] as const;
    const faces = (corners: readonly (readonly [number, number, number])[]) => front.face('Carved stone', side > 0 ? corners : [...corners].reverse());
    faces([edge(0, 0, 0.1), edge(0, 0.16, 0.1), edge(1, 0.16, 0.1), edge(1, 0, 0.1)].reverse());
    faces([edge(0, 0.16, 0.1), edge(0, 0.16, -0.12), edge(1, 0.16, -0.12), edge(1, 0.16, 0.1)].reverse());
    faces([edge(0, 0, 0.1), edge(0, 0, 0), edge(1, 0, 0), edge(1, 0, 0.1)]);
    faces([edge(0, 0, 0.1), edge(0, 0.16, 0.1), edge(0, 0.16, -0.12), edge(0, 0, -0.12)]);
    faces([edge(0, 0.16, -0.12), edge(0, 0, -0.12), edge(1, 0, -0.12), edge(1, 0.16, -0.12)].reverse());
    // The roof behind it, back to the castle.
    mason.level('Carved stone', side > 0 ? [half - 0.02, half + 0.1] : [-half - 0.1, -half + 0.02], [back, depth], eaves - 0.07, true);
  }
  mason.toWall('Roof slates', half + 0.1, back, depth - 0.1, (u) => apex + 0.02 - (u / (half + 0.1)) * (apex + 0.08 - eaves));
  mason.face('Ashlar wall', [[-half - 0.1, 0, eaves - 0.06], [half + 0.1, 0, eaves - 0.06], [0, 0, apex + 0.02]]);
  finial(mason.maker, mason.at(0, depth, apex + 0.16), 0.08);

  // A stepped buttress on each front corner, with a spirelet.
  for (const side of [-1, 1]) {
    const u = side * (half + PORCH_BUTTRESS.aside);
    const at = depth + PORCH_BUTTRESS.out - 0.22;
    mason.block('Ashlar wall', [u - 0.24, u + 0.24], [at - 0.24, at + 0.3], [-0.05, 1.3], { bands: [0.35] });
    mason.block('Carved stone', [u - 0.27, u + 0.27], [at - 0.27, at + 0.33], [-0.05, 0.16]);
    mason.block('Ashlar wall', [u - 0.2, u + 0.2], [at - 0.2, at + 0.22], [1.3, eaves + 0.15]);
    mason.block('Carved stone', [u - 0.24, u + 0.24], [at - 0.24, at + 0.26], [eaves + 0.15, eaves + 0.25], { under: true });
    mason.spirelet(u, at, eaves + 0.25, 0.15, 1.5);
  }

  // The landing and the steps.
  const climb = steps.count * steps.riser;
  const [wide, edge] = [steps.halfWidth, steps.halfWidth + CHEEK];
  mason.toWall('Flagstone floor', edge, back, landing, PAVING);
  for (const side of [-1, 1]) {
    const slab = -0.02;
    for (const z of [[-climb - FOOTING, -climb + 0.35], [-climb + 0.35, slab]] as const) mason.side('Ashlar wall', side * edge, [back, landing], z, side < 0);
    mason.side('Carved stone', side * edge, [back, landing], [slab, PAVING], side < 0);
    balustrade(mason, side * (edge - CHEEK / 2), [back + 0.5, landing - 0.12], PAVING);
  }
  for (let i = 0; i < steps.count; i++) {
    const [v, high] = [landing + i * steps.tread, PAVING - i * steps.riser];
    // A darker line at the foot of each riser shows the steps over eye level, whose treads are out of sight.
    mason.front('Flagstone floor', [-wide, wide], v, [high - steps.riser, high - steps.riser + 0.028]);
    mason.front('Carved stone', [-wide, wide], v, [high - steps.riser + 0.028, high]);
    // Worn flags with a pale edge, or in full sun, when all is one tone, the steps look like a ramp.
    const nose = i === steps.count - 1 ? 0 : 0.07;
    mason.level('Flagstone floor', [-wide, wide], [v, v + steps.tread - nose], high - steps.riser);
    if (nose > 0) mason.level('Carved stone', [-wide, wide], [v + steps.tread - nose, v + steps.tread], high - steps.riser);
  }
  const foot = landing + steps.count * steps.tread;
  const over = 0.36;
  for (const side of [-1, 1]) {
    const [u0, u1] = side < 0 ? [-edge, -wide] : [wide, edge];
    const top = (v: number) => PAVING + over - ((v - landing) / (foot - landing)) * climb;
    const [near, far] = [landing, foot];
    const base = -climb - FOOTING;
    mason.face('Ashlar wall', [[u1, near, base], [u1, far, base], [u1, far, top(far)], [u1, near, top(near)]]);
    mason.face('Ashlar wall', [[u0, far, base], [u0, near, base], [u0, near, top(near)], [u0, far, top(far)]]);
    mason.face('Carved stone', [[u0, near, top(near)], [u1, near, top(near)], [u1, far, top(far)], [u0, far, top(far)]]);
    mason.front('Ashlar wall', [u0, u1], far, [base, top(far)]);
    mason.front('Ashlar wall', [u0, u1], near, [PAVING, top(near)], true);
    post(mason, (u0 + u1) / 2, landing, CHEEK / 2 + 0.03, [-0.4, 0.62]);
    post(mason, (u0 + u1) / 2, foot, CHEEK / 2 + 0.03, [base, 0.62 - climb]);
  }
  mason.level('Flagstone floor', [-PATH.halfWidth, PATH.halfWidth], [foot, foot + PATH.long], PAVING - climb - 0.004);
}

/** A carved round: a ring, and eight petals within it. */
function rosette(mason: Mason, z: number, radius: number) {
  const COUNT = 24;
  const spot = (angle: number, r: number, v: number) => [r * Math.cos(angle), v, z + r * Math.sin(angle)] as const;
  const rings = [[radius, 0], [radius, 0.05], [radius * 0.84, 0.05], [radius * 0.8, 0.012]] as const;
  for (let i = 0; i < COUNT; i++) {
    const [a, b] = [(i * 2 * Math.PI) / COUNT, ((i + 1) * 2 * Math.PI) / COUNT];
    // Seen from in front, `along` runs to the left, so anticlockwise is the other way round.
    rings.slice(1).forEach(([r, v], j) => {
      const [s, w] = rings[j];
      mason.face('Carved stone', [spot(b, s, w), spot(a, s, w), spot(a, r, v), spot(b, r, v)]);
    });
    mason.face(DARK, [spot(b, radius * 0.8, 0.012), spot(a, radius * 0.8, 0.012), spot(0, 0, 0.012)]);
  }
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const petal = [[0.1, 0], [0.48, -0.26], [0.76, 0], [0.48, 0.26]].map(([r, turn]) => spot(angle - turn, r * radius, 0.022));
    mason.face('Carved stone', petal);
  }
}

// The moat's bridge, and the barbican beyond it.

/** A chain of flat iron links between two places, each turned a quarter from the last. */
function chain(mason: Mason, from: readonly [number, number, number], to: readonly [number, number, number]) {
  const LINK = { long: 0.17, half: 0.032, thick: 0.009 };
  const along = to.map((value, i) => value - from[i]);
  const size = Math.hypot(...along);
  const d = along.map((value) => value / size);
  // Two ways square to the chain, the first of them level.
  const flat = Math.hypot(d[0], d[1]);
  const a = [-d[1] / flat, d[0] / flat, 0];
  const b = [-d[2] * a[1], d[2] * a[0], d[0] * a[1] - d[1] * a[0]];
  const count = Math.round(size / (LINK.long * 0.82));
  for (let i = 0; i < count; i++) {
    const [wide, thin] = i % 2 === 0 ? [a, b] : [b, a];
    const middle = from.map((value, k) => value + along[k] * ((i + 0.5) / count));
    const at = (l: number, w: number, t: number) => [0, 1, 2].map((k) => middle[k] + d[k] * l * LINK.long * 0.5 + wide[k] * w * LINK.half + thin[k] * t * LINK.thick) as unknown as readonly [number, number, number];
    const ring = [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const;
    const faces = [...ring.map(([w, t], k) => { const [x, y] = ring[(k + 1) % 4]; return [at(-1, w, t), at(-1, x, y), at(1, x, y), at(1, w, t)]; }),
      ring.map(([w, t]) => at(1, w, t)), ring.map(([w, t]) => at(-1, w, t)).reverse()];
    // Which way round they run depends on which way the link is turned.
    for (const face of faces) mason.face(DARK, i % 2 === 0 ? face : [...face].reverse());
  }
}

/** The deck of the bridge is this high over the castle's ground, and its planks this thick. */
export const DECK = 0.1;
/** Between one plank of the drawbridge and the next. */
const PLANK_GAP = 0.012;
/** How deep the stone stands that is in the moat. */
const IN_MOAT = 2.8;

/** `isWound`: its drawbridge moves, and is drawn by the machine that winds it (`drawbridge` in src/props/drawbridge.ts). */
function moatBridge(mason: Mason, { halfWidth: half, from, lands, to }: MoatBridge, arch: ArchLine, isWound: boolean) {
  // The drawbridge: planks across on three beams, with iron at its end, let down on to the stone.
  const planks = Math.round((lands - from) / 0.19);
  if (!isWound) for (let i = 0; i < planks; i++) {
    const [v0, v1] = [from + ((lands - from) * i) / planks, from + ((lands - from) * (i + 1)) / planks - PLANK_GAP];
    mason.block('Rough timber', [-half, half], [v0, v1], [DECK - 0.05, DECK], { under: true });
  }
  if (!isWound) for (const u of [-half + 0.12, 0, half - 0.12]) mason.block('Rough timber', [u - 0.06, u + 0.06], [from, lands - 0.03], [DECK - 0.17, DECK - 0.05], { under: true, top: false });
  if (!isWound) for (const v of [from + 0.35, lands - 0.12]) mason.block(DARK, [-half - 0.01, half + 0.01], [v - 0.035, v + 0.035], [DECK - 0.055, DECK + 0.008]);
  for (const side of [-1, 1]) {
    const [u, z] = [side * (arch.half + 0.12), arch.top + 0.13];
    const face = mason.looking(u, from, Math.PI / 2);
    face.block('Carved stone', [-0.11, 0.11], [-0.04, 0.045], [z - 0.11, z + 0.13], { under: true, back: false });
    face.front(DARK, [-0.06, 0.06], 0.05, [z - 0.06, z + 0.08]);
    if (!isWound) chain(mason, [u, from + 0.05, z], [side * (half - 0.05), lands - 0.12, DECK + 0.02]);
  }

  // The stone it lands on: a pier in the moat, and an arch from there to the far bank.
  const edge = half + 0.24;
  const [pier, bank] = [lands + 0.5, to - 0.75];
  const middle = (pier + bank) / 2;
  const span: ArchLine = { half: (bank - pier) / 2, springing: -0.75, top: -0.2 };
  // From where the last plank ends, and not under it, for they are level.
  mason.level('Flagstone floor', [-half, half], [lands - PLANK_GAP, to], DECK);
  mason.front('Carved stone', [-edge, edge], lands - 0.02, [-IN_MOAT, DECK], true);
  mason.front('Carved stone', [-edge, edge], to, [-FOOTING, DECK]);
  const line = lineOf(span, -IN_MOAT, 5);
  for (const side of [-1, 1]) {
    const wall = mason.looking(side * edge, middle, side > 0 ? 0 : Math.PI);
    // Seen from outside, from the bank to the pier or the other way, with the arch between.
    wall.round('Ashlar wall', line, span.half, 0, [-IN_MOAT, DECK + 0.02]);
    const [near, far]: [Span, Span] = [[lands - 0.02, pier], [bank, to]];
    for (const v of [near, far]) mason.side('Ashlar wall', side * edge, v, [-IN_MOAT, DECK + 0.02], side < 0);
    // Parapets, with a post at each end.
    const u: Span = side > 0 ? [half, edge] : [-edge, -half];
    mason.block('Ashlar wall', u, [lands + 0.15, to - 0.15], [DECK, DECK + 0.42], { back: false, top: false });
    mason.block('Carved stone', [u[0] - 0.03, u[1] + 0.03], [lands + 0.15, to - 0.15], [DECK + 0.42, DECK + 0.5], { under: true });
    for (const v of [lands + 0.16, to - 0.16]) post(mason, (u[0] + u[1]) / 2, v, 0.16, [-IN_MOAT, DECK + 0.66]);
  }
  const under = mason.looking(0, middle, 0);
  under.soffit('Carved stone', line, [-edge, edge]);
}

/** A straight wall with a battlement on its outer side, between two places in the frame. Outside is on the right of the way from one to the other. */
function curtain(mason: Mason, [u0, v0]: Spot, [u1, v1]: Spot, thick: number, top: number, slits: readonly number[]) {
  const length = Math.hypot(u1 - u0, v1 - v0);
  const wall = mason.looking((u0 + u1) / 2, (v0 + v1) / 2, Math.atan2(-(u1 - u0), v1 - v0));
  const half = length / 2;
  wall.block('Ashlar wall', [-half, half], [-thick, 0], [-1.2, top], { bands: [0.35, 0.9] });
  wall.block('Carved stone', [-half, half], [0, 0.05], [top - 0.12, top], { under: true, back: false });
  const deep: Span = [-0.14, 0.05];
  wall.block('Ashlar wall', [-half, half], deep, [top, top + PARAPET.sill], { top: true });
  const stops = [0, ...crenels(length).flat(), length];
  for (let i = 0; i < stops.length; i += 2) wall.block('Ashlar wall', [stops[i] - half, stops[i + 1] - half], deep, [top + PARAPET.sill, top + PARAPET.top]);
  for (const share of slits) arrowSlit(wall.looking((share - 0.5) * length, 0, Math.PI / 2), 0.95);
}

/** The gate in a barbican's side: the same arch as the gatehouse's, through a block of its own. */
export const BARBICAN_GATE = { half: 1.15, before: 0.55, behind: 0.65, top: 3.25 };

function barbican(mason: Mason, { side, halfWidth: half, from, to, wallTop, gateOut, turrets }: Barbican, arch: ArchLine) {
  const thick = 0.36;
  const slits = (degrees: readonly number[]) => degrees.map((angle) => [angle, turrets.top - 1.1] as const);
  const turret = (u: number, v: number, facing: readonly number[]) => tower(mason, u, v, { ...turrets, hasRoof: false, string: 0, slits: slits(facing) }, 2);
  // Its four walls' pieces: the front, the plain side, and the side with the gate on either side of that. The moat closes the fourth.
  curtain(mason, [half, to], [-half, to], thick, wallTop, [0.3, 0.7]);
  const gate = BARBICAN_GATE;
  const sideWall = (u: number, v0: number, v1: number, marks: readonly number[]) =>
    (u > 0 ? curtain(mason, [u, v0], [u, v1], thick, wallTop, marks) : curtain(mason, [u, v1], [u, v0], thick, wallTop, marks));
  sideWall(-side * half, from, to, [0.35, 0.65]);
  sideWall(side * half, from, gateOut - gate.half + 0.05, []);
  sideWall(side * half, gateOut + gate.half - 0.05, to, []);
  turret(half, to, [20, 65]);
  turret(-half, to, [160, 115]);
  turret(half, from, [0]);
  turret(-half, from, [180]);

  const deep = gate.before + gate.behind;
  const face = mason.looking(side * (half + gate.before), gateOut, side > 0 ? 0 : Math.PI);
  archedWall(face, arch, { half: gate.half, foot: -FOOTING, top: gate.top, thick: deep, orders: 3, behind: { half: gate.half, top: gate.top } });
  for (const end of [-1, 1]) {
    for (const z of [[-FOOTING, 0.35], [0.35, 1], [1, gate.top]] as const) face.side('Ashlar wall', end * gate.half, [-deep, 0], z, end < 0);
  }
  face.level('Flagstone floor', [-gate.half, gate.half], [-deep, 0], gate.top);
  corbels(face, [-gate.half + 0.06, gate.half - 0.06], gate.top, OVERHANG);
  face.level('Carved stone', [-gate.half, gate.half], [0, OVERHANG], gate.top, true);
  // Its underside is the ledge's, which it stands on: a face of its own there would flicker over the way in.
  const parapet = (v: Span) => {
    face.block('Ashlar wall', [-gate.half, gate.half], v, [gate.top, gate.top + PARAPET.sill]);
    const stops = [0, ...crenels(2 * gate.half).flat(), 2 * gate.half];
    for (let i = 0; i < stops.length; i += 2) face.block('Ashlar wall', [stops[i] - gate.half, stops[i + 1] - gate.half], v, [gate.top + PARAPET.sill, gate.top + PARAPET.top]);
  };
  parapet([OVERHANG - PARAPET.thick, OVERHANG]);
  parapet([-deep, -deep + PARAPET.thick]);

  // Paving from the bridge, and across to the gate.
  const paved = COURT_PAVING;
  mason.level('Flagstone floor', [-paved, paved], [from + 0.2, gateOut + paved], PAVING);
  const across: Span = side > 0 ? [paved, half + gate.before + 0.4] : [-half - gate.before - 0.4, -paved];
  mason.level('Flagstone floor', across, [gateOut - paved, gateOut + paved], PAVING);
}

/** The road up to the front gate: paving that slopes, and flights of steps. Its places are in plan, not in a gate's frame. */
export function buildApproach(maker: MeshMaker, approach: Approach) {
  const { path, isStep, halfWidth: half } = approach;
  // Square across the road at each place, by the way it goes on either side of it.
  const across = path.map((_, i): [number, number] => {
    const [p, q] = [path[Math.max(0, i - 1)].at, path[Math.min(path.length - 1, i + 1)].at];
    const size = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return [(q[1] - p[1]) / size, -(q[0] - p[0]) / size];
  });
  const at = (i: number, side: number, z: number, back = 0): Place => {
    const [{ at: [x, y] }, [ax, ay]] = [path[i], across[i]];
    // `back` is towards the gate, along the road.
    return [x + ax * side + ay * back, y + ay * side - ax * back, z + ROAD];
  };
  for (let i = 1; i < path.length; i++) {
    const [near, far] = [path[i - 1].height, path[i].height];
    // A tread is level at the height of its higher end, with the step at the other.
    const [a, b] = isStep[i - 1] ? [Math.max(near, far), Math.max(near, far)] : [near, far];
    const nose = isStep[i - 1] ? 0.07 : 0;
    const isDown = far <= near;
    const quad = (material: CastleMaterial, low: Place, lowRight: Place, highRight: Place, high: Place) => maker.face(material, [low, lowRight, highRight, high]);
    // Seen from over it: out along the road, then the two edges.
    if (nose === 0) quad('Flagstone floor', at(i - 1, half, a), at(i, half, b), at(i, -half, b), at(i - 1, -half, a));
    else if (isDown) {
      quad('Flagstone floor', at(i - 1, half, a), at(i, half, b, nose), at(i, -half, b, nose), at(i - 1, -half, a));
      quad('Carved stone', at(i, half, b, nose), at(i, half, b), at(i, -half, b), at(i, -half, b, nose));
    } else {
      quad('Carved stone', at(i - 1, half, a), at(i - 1, half, a, -nose), at(i - 1, -half, a, -nose), at(i - 1, -half, a));
      quad('Flagstone floor', at(i - 1, half, a, -nose), at(i, half, b), at(i, -half, b), at(i - 1, -half, a, -nose));
    }
    if (isStep[i - 1]) {
      const [k, high, low] = isDown ? [i, near, far] : [i - 1, far, near];
      // With a darker line at its foot, as on a porch's steps.
      for (const [material, z0, z1] of [['Flagstone floor', low, low + 0.028], ['Carved stone', low + 0.028, high]] as const) {
        const riser = [at(k, half, z0), at(k, -half, z0), at(k, -half, z1), at(k, half, z1)];
        maker.face(material, isDown ? riser : riser.reverse());
      }
    }
    // Its two edges, down into the ground.
    const deep = 0.5;
    maker.face('Carved stone', [at(i, half, b - deep), at(i - 1, half, a - deep), at(i - 1, half, a), at(i, half, b)].reverse() as Place[]);
    maker.face('Carved stone', [at(i - 1, -half, a - deep), at(i, -half, b - deep), at(i, -half, b), at(i - 1, -half, a)].reverse() as Place[]);
  }
  // A post on either side, where its first bend ends.
  const last = approach.posts;
  const [ax, ay] = across[last];
  const foot = new Mason(maker, { at: [path[last].at[0], path[last].at[1]], along: [ax, ay], out: [-ay, ax] });
  for (const side of [-1, 1]) post(foot, side * (half + 0.3), 0, 0.2, [path[last].height - 0.8, path[last].height + 0.8]);
}

/** The road's paving lies this far over the height it is laid at, and the land under it this far below. */
export const ROAD = 0.03;

/** Draws what stands before a gate. A plain gate has nothing. */
export function buildEntrance(maker: MeshMaker, entrance: Entrance, isWound = false) {
  const mason = new Mason(maker, entrance);
  const { gatehouse: house, bridge } = entrance;
  if (house) gatehouse(mason, house, entrance.back, bridge);
  if (house && bridge) moatBridge(mason, bridge, house.arch, isWound);
  if (house && entrance.barbican) barbican(mason, entrance.barbican, house.arch);
  if (entrance.porch) porch(mason, entrance.porch, entrance.back);
}
