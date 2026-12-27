// What makes one animal of the crew: where its bones are, the parts on them, its colours and its habits. Each animal is a
// file of its own beside this one, with a line in `crew.ts`; `figure.ts` draws any of them, and `motion.ts` moves them all.
import * as THREE from 'three';
import type { Habits } from './motion';
import type { Pose } from './motion';
import type { ModelSource } from './storybook/source';

/** The bones every animal has, which the poses move. */
export type CoreBone = 'root' | 'hips' | 'spine' | 'chest' | 'neck' | 'head' | 'earL' | 'earR'
  | 'armL' | 'elbowL' | 'handL' | 'armR' | 'elbowR' | 'handR' | 'legL' | 'kneeL' | 'footL' | 'legR' | 'kneeR' | 'footR'
  | 'tail1' | 'tail2' | 'tail3';
/** The bone it hangs from, and where it is at rest from that, in metres. A bone comes after its parent. */
export type BonePlace = readonly [parent: string | undefined, at: readonly [number, number, number]];
/** The core bones, and any more an animal has of its own, such as a snout or wings. */
export type Bones = Readonly<Record<CoreBone, BonePlace>> & Readonly<Record<string, BonePlace>>;

/** Which two bones a corner goes with, and how much with the second; the corner is in the part's own bone's space. */
export type Bend = (corner: THREE.Vector3) => readonly [string, string, number];
/** A part: its shape, in the bone's own space, the bone, and its colour, or `own` for a shape with colours of its own. */
export interface Part { readonly geometry: THREE.BufferGeometry; readonly bone: string; readonly colour: string; readonly bend?: Bend }

/**
 * How an animal with shorter arms and a bigger head than the fox's reaches what it holds: the whole of it goes `up` and
 * `ahead`, in metres, and its arms stretch, as a cartoon's do, and go out to the sides and straighten, to be past its head.
 */
export interface Reach {
  readonly up?: number;
  readonly ahead?: number;
  /** Times as long as its arms are at rest. */
  readonly stretch?: number;
  /** Radians the arms are raised and go out by, besides the pose's own, and the share of the elbows' bend that is left. */
  readonly raise?: number;
  readonly out?: number;
  readonly bend?: number;
  /** Radians its head goes up and to the left by, besides the pose's own, and metres it is drawn down into its shoulders. */
  readonly nod?: number;
  readonly look?: number;
  readonly duck?: number;
}

export interface Animal {
  /** What it is kept as on the device, and what the player reads. */
  readonly name: string;
  readonly label: string;
  readonly bones: Bones;
  readonly colours: Readonly<Record<string, number>>;
  /** Parts on these bones are drawn this many times larger. */
  readonly sizes?: Readonly<Record<string, number>>;
  parts(): Part[];
  /** Radians its ears lean out, and its tail hangs down from level, at rest. */
  readonly earTilt: number;
  readonly tailDroop: number;
  /** Where the crown sits, from the head's bone, and a pack from the chest's, in metres. */
  readonly crownAt: readonly [number, number, number];
  readonly backAt: readonly [number, number, number];
  /** Metres across of the shadow under it. */
  readonly shadow: number;
  /** How it gets its paws to what it climbs and hangs from, where the fox's own pose would leave them short of it. */
  readonly reach?: { readonly wall: Reach; readonly ceiling: Reach; readonly rope: Reach };
  readonly habits: Habits;
  /** Its model file, if it has one (art/storybook/), which is drawn in place of the parts here once it has come, and plays its own clips. */
  readonly model?: ModelSource;
  /** What it does in a pose besides what they all do: its own bones, or another way with a shared one. Called last. */
  drive?(bones: Readonly<Record<string, THREE.Bone>>, pose: Pose): void;
}

/** A squashed ball. */
export const blob = (rx: number, ry: number, rz: number, x: number, y: number, z: number, across = 7, down = 5) =>
  new THREE.SphereGeometry(1, across, down).scale(rx, ry, rz).translate(x, y, z);
/** A tapering post hanging down from its bone, `top` and `bottom` its widths. */
export const hanging = (top: number, bottom: number, length: number, sides = 6, from = 0) =>
  new THREE.CylinderGeometry(top, bottom, length, sides).translate(0, from - length / 2, 0);
/** A tapering post standing up from its bone. */
export const standing = (bottom: number, top: number, length: number, sides = 7, from = 0) =>
  new THREE.CylinderGeometry(top, bottom, length, sides).translate(0, from + length / 2, 0);
/** A round body turned about the upright, by its radius at each height, from the bottom up. */
export const turnedBody = (profile: readonly (readonly [radius: number, height: number])[], sides = 10) =>
  new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
/** Puts a shape made facing -z at the origin on the front of a ball `radius` round `middle`, turned `left` and `up` round it. */
export const onBall = (geometry: THREE.BufferGeometry, radius: number, left: number, up: number, [x, y, z]: readonly [number, number, number]) =>
  geometry.translate(0, 0, -radius).rotateX(up).rotateY(left).translate(x, y, z);

/** A big dark shining eye, looking along -z, `size` its half height: with two lights in it, up and to the left. */
export function eye(size: number): { colour: 'eye' | 'shine'; geometry: THREE.BufferGeometry }[] {
  return [
    { colour: 'eye', geometry: blob(size * 0.86, size, size * 0.45, 0, 0, 0, 9, 6) },
    { colour: 'shine', geometry: blob(size * 0.3, size * 0.33, size * 0.16, size * -0.26, size * 0.36, size * -0.37, 5, 4) },
    { colour: 'shine', geometry: blob(size * 0.14, size * 0.15, size * 0.1, size * 0.3, size * -0.34, size * -0.35, 4, 3) },
  ];
}

/**
 * A tail, or anything long that bends, along +z over a chain of bones each `length` from the last: smoothly from bone to
 * bone, so that it curves and shows no joints. `radii` are its half widths from its root to its tip.
 */
export function bending(chain: readonly string[], length: number, radii: readonly number[], sides = 6): Pick<Part, 'geometry' | 'bend'> {
  const total = length * chain.length;
  const profile = radii.map((r, i) => new THREE.Vector2(r, (total * i) / (radii.length - 1)));
  return {
    geometry: new THREE.LatheGeometry(profile, sides).rotateX(Math.PI / 2),
    bend: ({ z }) => {
      const along = Math.min(Math.max(z / length, 0), chain.length - 1e-6);
      const bone = Math.floor(along);
      const part = along - bone;
      const next = part < 0.5 ? Math.max(0, bone - 1) : Math.min(chain.length - 1, bone + 1);
      return [chain[bone], chain[next], next === bone ? 0 : Math.abs(part - 0.5)];
    },
  };
}

/** A burglar's mask: a band right round a head of half sizes `r` about `middle`, from `low` to `high` radians up it. */
export const maskBand = ([rx, ry, rz]: readonly [number, number, number], [x, y, z]: readonly [number, number, number], low: number, high: number) =>
  new THREE.SphereGeometry(1, 13, 2, 0, Math.PI * 2, Math.PI / 2 - high, high - low).scale(rx, ry, rz).translate(x, y, z);
/** The mask's knot at the back of the head, at the origin, with its two ends hanging. */
export const knot = (size: number): THREE.BufferGeometry[] => [
  blob(size * 0.5, size * 0.42, size * 0.4, 0, 0, 0, 6, 4),
  ...[-1, 1].map((side) => new THREE.ConeGeometry(size * 0.45, size * 2, 4).scale(1, 1, 0.35).translate(0, -size, 0).rotateX(-0.35).rotateZ(side * 0.45)),
];
/** Bands of a turned body, one above another, from a profile given at each height: stripes, or knitting. */
export function bandsOf(profile: readonly (readonly [radius: number, height: number])[], count: number, sides = 10): THREE.BufferGeometry[] {
  const [low, high] = [profile[0][1], profile[profile.length - 1][1]];
  const radiusAt = (y: number) => {
    const next = Math.max(1, profile.findIndex(([, height]) => height >= y - 1e-9));
    const [[r0, y0], [r1, y1]] = [profile[next - 1], profile[next]];
    return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
  };
  return Array.from({ length: count }, (_, i) => {
    const [from, to] = [low + ((high - low) * i) / count, low + ((high - low) * (i + 1)) / count];
    // Each band swells a little over the next, as knitting does.
    return turnedBody([[radiusAt(from), from], [radiusAt((from + to) / 2) + 0.004, (from + to) / 2], [radiusAt(to), to]], sides);
  });
}
