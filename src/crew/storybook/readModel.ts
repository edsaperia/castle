// Reads an animal from its model file (made in art/storybook/), a standard GLB: its corners, triangles, bones, the shapes of
// its face and its clips, as plain numbers with no drawing. `modelFigure.ts` draws it and `performer.ts` moves it.
//
// It reads only what `art/storybook/export.py` writes, and besides the standard, the colour and softness of each triangle.

export interface ModelBone { readonly name: string; readonly parent: number; readonly at: readonly [number, number, number] }
/** One bone's part of a clip: its turns (four numbers to a key) or its places (three). */
export interface Track { readonly bone: number; readonly isMove: boolean; readonly times: Float32Array; readonly values: Float32Array }
export interface Clip {
  readonly name: string;
  readonly seconds: number;
  readonly loops: boolean;
  /** Metres it covers in one time through, if it covers ground, a wall, a ceiling or a rope. */
  readonly goes: number;
  /** How far through it, from 0 to 1, a foot comes down on the floor, each time one does. */
  readonly lands: readonly number[];
  /** Moments of it by name, in seconds from its beginning, such as when the paws close on a thing. */
  readonly marks: Readonly<Record<string, number>>;
  /** Whether the body is away from its place as it begins, and as it ends, as after going out over a sill. */
  readonly isAway: readonly [boolean, boolean];
  /** The shape of the face it is played with, if it is not the animal's own. */
  readonly face?: string;
  /** From when, in seconds, what is kept out of sight is seen: a guard's biscuit. */
  readonly shows?: number;
  /** What is put down meanwhile, by its bone: from when to when, in seconds, its place from the feet in metres, and its turn (x, y, z, w). */
  readonly puts: Readonly<Record<string, readonly number[]>>;
  readonly tracks: readonly Track[];
}
/** What swings behind: three parts of a tail from its root to its tip, a cape, and what is lightest, such as a scarf's end. */
export type Spring = 'tail0' | 'tail1' | 'tail2' | 'cape' | 'scarf';
/** A shape the face can take: which corners move, and by how much, in metres. */
export interface Shape { readonly name: string; readonly corners: Uint16Array; readonly by: Float32Array }

export interface Model {
  readonly bones: readonly ModelBone[];
  /** Metres, facing -z, its right +x, feet at the origin. */
  readonly places: Float32Array;
  readonly uvs: Float32Array;
  readonly joints: Uint8Array;
  readonly weights: Uint8Array;
  readonly triangles: Uint16Array;
  /** For each triangle its colour (sRGB) and how softly it is shaded, 0 to 255. */
  readonly faces: Uint8Array;
  readonly shapes: readonly Shape[];
  /** None in an outfit's own file (`outfits.ts`). */
  readonly clips: Readonly<Record<string, Clip>>;
  /** The painted cloth, a PNG. */
  readonly picture: Uint8Array;
  readonly crownAt: readonly [number, number, number];
  readonly backAt: readonly [number, number, number];
  /** Where one that goes on all fours has what it carries: in its mouth. */
  readonly mouthAt?: readonly [number, number, number];
  /** Degrees each ear goes forward and out with a feeling, beside its neutral, and the tip of one that folds over. */
  readonly ears: Readonly<Record<string, readonly [ahead: number, out: number, tip?: number]>>;
  /** The bones that hang straight down from wherever they are, such as a bunch of keys: their clips say only how they swing. */
  readonly hangs: readonly string[];
  /** The bones that are left behind when it moves: which spring each follows, and how much of it, up and aside. */
  readonly trails: Readonly<Record<string, readonly [spring: Spring, up: number, aside: number]>>;
}

interface Accessor {
  bufferView?: number; byteOffset?: number; componentType: number; count: number; type: 'SCALAR' | 'VEC2' | 'VEC3' | 'VEC4' | 'MAT4';
  sparse?: { count: number; indices: { bufferView: number }; values: { bufferView: number } };
}
interface Json {
  accessors: Accessor[];
  bufferViews: { byteOffset: number; byteLength: number }[];
  nodes: { name: string; translation?: [number, number, number]; children?: number[] }[];
  skins: { joints: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number; targets: { POSITION: number }[]; extras: { faces: number } }[]; extras: { targetNames: string[] } }[];
  images: { bufferView: number }[];
  extras: { clips?: Record<string, { tracks: number; seconds: number; loops: boolean; goes?: number; lands?: number[]; marks?: Record<string, number>; face?: string; shows?: number; puts?: Record<string, number[]>; isAway?: [boolean, boolean] }>; tracks?: number; turns?: number; moves?: number; ears: Model['ears']; trails: Model['trails']; hangs: string[]; crownAt: [number, number, number]; backAt: [number, number, number]; mouthAt?: [number, number, number]; /** Its turns are written as three numbers each and not four. */ inThree?: boolean };
}

const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const MAGIC = 0x46546c67;
/** Added to a bone's number for a track of its moves. */
const MOVES = 32768;

export function readModel(file: ArrayBuffer): Model {
  const head = new DataView(file);
  if (file.byteLength < 20 || head.getUint32(0, true) !== MAGIC) throw new Error('This is not a GLB file.');
  const words = head.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, words))) as Json;
  const start = 20 + words + 8;

  const view = (i: number) => json.bufferViews[i];
  function read(i: number): Float32Array | Uint16Array | Uint8Array | Int16Array {
    const { bufferView, byteOffset = 0, componentType, count, type } = json.accessors[i];
    const many = count * SIZES[type];
    const from = start + view(bufferView!).byteOffset + byteOffset;
    switch (componentType) {
      case 5126: return new Float32Array(file.slice(from, from + many * 4));
      case 5123: return new Uint16Array(file.slice(from, from + many * 2));
      case 5122: return new Int16Array(file.slice(from, from + many * 2));
      case 5121: return new Uint8Array(file.slice(from, from + many));
      default: throw new Error(`Numbers of kind ${componentType} are not read.`);
    }
  }
  const bytesOf = (i: number) => new Uint8Array(file.slice(start + view(i).byteOffset, start + view(i).byteOffset + view(i).byteLength));

  const joints = json.skins[0].joints;
  const parents = new Map<number, number>();
  json.nodes.forEach(({ children = [] }, i) => { for (const child of children) parents.set(child, i); });
  const bones = joints.map((node) => ({ name: json.nodes[node].name, parent: parents.has(node) ? joints.indexOf(parents.get(node)!) : -1, at: json.nodes[node].translation ?? ([0, 0, 0] as const) }));

  const [{ primitives: [primitive], extras: { targetNames } }] = json.meshes;
  const shapes = primitive.targets.map(({ POSITION }, i) => {
    const { sparse } = json.accessors[POSITION];
    if (!sparse) throw new Error('A shape of the face is written in full.');
    return { name: targetNames[i], corners: new Uint16Array(bytesOf(sparse.indices.bufferView).buffer, 0, sparse.count), by: new Float32Array(bytesOf(sparse.values.bufferView).buffer, 0, sparse.count * 3) };
  });

  // The clips, as `art/storybook/export.py` writes them: for each track its bone (and MOVES if it is that bone's moves), how
  // many keys it has, evenly spread over the clip, and where among all the turns or all the moves they begin.
  // An outfit's file has none.
  const { tracks: listed, turns, moves, clips: told = {} } = json.extras;
  const bytesIn = (i: number | undefined) => (i === undefined ? new ArrayBuffer(0) : bytesOf(i).buffer);
  const [list, turned, moved] = [new Uint16Array(bytesIn(listed)), new Int16Array(bytesIn(turns)), new Float32Array(bytesIn(moves))];
  const turnsOf = (from: number, keys: number) => (json.extras.inThree ? turnsInThree(turned.subarray(from * 3, (from + keys) * 3)) : Float32Array.from(turned.subarray(from * 4, (from + keys) * 4), (value) => value / 32767));
  const clips: Record<string, Clip> = {};
  let next = 0;
  for (const [name, { tracks: many, seconds, loops, goes = 0, lands = [], marks = {}, face, shows, puts = {}, isAway = [false, false] as [boolean, boolean] }] of Object.entries(told)) {
    // Many tracks share their times.
    const spread = new Map<number, Float32Array>();
    const timesOf = (keys: number) => {
      if (!spread.has(keys)) spread.set(keys, Float32Array.from({ length: keys }, (_, i) => (keys === 1 ? 0 : (seconds * i) / (keys - 1))));
      return spread.get(keys)!;
    };
    const tracks = Array.from({ length: many }, () => {
      const [on, keys, from] = list.subarray(next * 3, ++next * 3);
      const isMove = on >= MOVES;
      const values = isMove ? moved.slice(from * 3, (from + keys) * 3) : turnsOf(from, keys);
      return { bone: isMove ? on - MOVES : on, isMove, times: timesOf(keys), values };
    });
    clips[name] = { name, seconds, loops, goes, lands, marks, isAway, tracks, puts, ...(face && { face }), ...(shows !== undefined && { shows }) };
  }
  takeSides(clips);

  const { attributes } = primitive;
  return {
    bones, shapes, clips,
    places: read(attributes.POSITION) as Float32Array, uvs: read(attributes.TEXCOORD_0) as Float32Array,
    joints: read(attributes.JOINTS_0) as Uint8Array, weights: read(attributes.WEIGHTS_0) as Uint8Array,
    triangles: read(primitive.indices) as Uint16Array, faces: read(primitive.extras.faces) as Uint8Array,
    picture: bytesOf(json.images[0].bufferView), crownAt: json.extras.crownAt, backAt: json.extras.backAt, mouthAt: json.extras.mouthAt, ears: json.extras.ears, trails: json.extras.trails, hangs: json.extras.hangs,
  };
}

/** Turns of four numbers each from three: the largest was left out, for the rest give it, and the last bits of the first two say which it was. */
function turnsInThree(three: Int16Array): Float32Array {
  const turns = new Float32Array((three.length / 3) * 4);
  for (let i = 0; i < three.length / 3; i++) {
    const key = three.subarray(i * 3, i * 3 + 3);
    const left = (key[0] & 1) + (key[1] & 1) * 2;
    let rest = 1;
    for (let j = 0, k = 0; j < 4; j++) {
      if (j === left) continue;
      const value = (key[k++] >> 1) / 16383 / Math.SQRT2;
      turns[i * 4 + j] = value;
      rest -= value * value;
    }
    turns[i * 4 + left] = Math.sqrt(Math.max(0, rest));
  }
  return turns;
}

/**
 * Four numbers and the same four negated are one turn, but halfway between two turns depends on which is used. So each clip
 * is written once and for all on the side that is nearer to standing: then a blend goes by way of a natural pose, and never
 * changes its way round in the middle, as it does if the shorter way is looked for afresh in every picture.
 */
function takeSides(clips: Readonly<Record<string, Clip>>): void {
  const standing = new Map(clips.stand?.tracks.filter(({ isMove }) => !isMove).map(({ bone, values }) => [bone, values.slice(0, 4)]));
  for (const { tracks } of Object.values(clips)) for (const { bone, isMove, values } of tracks) {
    if (isMove) continue;
    let near: ArrayLike<number> = standing.get(bone) ?? [0, 0, 0, 1];
    for (let i = 0; i < values.length; i += 4) {
      const key = values.subarray(i, i + 4);
      if (key[0] * near[0] + key[1] * near[1] + key[2] * near[2] + key[3] * near[3] < 0) for (let j = 0; j < 4; j++) key[j] = -key[j];
      near = key;
    }
  }
}

/** Every bone's turn against its parent, four numbers each, and where the whole of it is moved to, in metres. */
export interface Stance { readonly turns: Float32Array; readonly move: Float32Array }
export const newStance = ({ bones }: Model): Stance => {
  const stance = { turns: new Float32Array(bones.length * 4), move: new Float32Array(3) };
  restStance(stance);
  return stance;
};
export function restStance({ turns, move }: Stance): void {
  turns.fill(0);
  for (let i = 3; i < turns.length; i += 4) turns[i] = 1;
  move.fill(0);
}

/** The clip as it is at `at`, from 0 to 1 through it. */
export function sampleClip(model: Model, clip: Clip, at: number, into: Stance): void {
  restStance(into);
  const time = Math.min(1, Math.max(0, at)) * clip.seconds;
  for (const { bone, isMove, times, values } of clip.tracks) {
    const size = isMove ? 3 : 4;
    let k = 0;
    if (times.length > 1) {
      // The keys are evenly apart.
      k = Math.min(times.length - 2, Math.floor((time / times[times.length - 1]) * (times.length - 1)));
    }
    const part = times.length > 1 ? Math.min(1, Math.max(0, (time - times[k]) / (times[k + 1] - times[k]))) : 0;
    const [a, b] = [k * size, (times.length > 1 ? k + 1 : k) * size];
    if (isMove) {
      const { at: rest } = model.bones[bone];
      for (let j = 0; j < 3; j++) into.move[j] = values[a + j] + (values[b + j] - values[a + j]) * part - rest[j];
      continue;
    }
    const { turns } = into;
    let long = 0;
    for (let j = 0; j < 4; j++) {
      const value = values[a + j] + (values[b + j] - values[a + j]) * part;
      turns[bone * 4 + j] = value;
      long += value * value;
    }
    const share = 1 / Math.sqrt(long);
    for (let j = 0; j < 4; j++) turns[bone * 4 + j] *= share;
  }
}

/** Brings `into` `weight` of the way to `other`; `mask` says for each bone how much of that it takes, and moves come only without one. */
export function mixStance(into: Stance, other: Stance, weight: number, mask?: ArrayLike<number>): void {
  if (weight <= 0) return;
  const [to, from] = [into.turns, other.turns];
  for (let i = 0; i < to.length; i += 4) {
    const k = weight * (mask ? mask[i / 4] : 1);
    if (k <= 0) continue;
    let long = 0;
    for (let j = i; j < i + 4; j++) {
      to[j] = to[j] * (1 - k) + from[j] * k;
      long += to[j] * to[j];
    }
    const share = 1 / Math.sqrt(long || 1);
    for (let j = i; j < i + 4; j++) to[j] *= share;
  }
  if (!mask) for (let j = 0; j < 3; j++) into.move[j] += (other.move[j] - into.move[j]) * weight;
}
