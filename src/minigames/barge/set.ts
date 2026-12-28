// What all of Dog's games in a hall are drawn with, on the hall's own tiles: the barricade over the way out, bits that fly when a thing breaks, dust, and spots that count. The barge and the topple put their own on it.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { setLid } from '../../castle/lid';
import { barricadeShape, pipShape, plankShape, puffShape } from '../../props/bargeThings';
import { plinthShape } from '../../props/bargeThings';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { TILE } from '../../grid/chequer';
import { squareAt } from '../push/place';
import { AHEAD, type Way } from '../push/puzzle';
import type { MinigameStage } from '../stage';
import type { BargeFloor } from './place';

type Place = { readonly x: number; readonly y: number; readonly z: number };
/** One of a row of spots: where, how high over it, how big and which colour. */
export interface SpotLight { readonly at: Place; readonly up: number; readonly size: number; readonly colour: THREE.Color }

const LAMP = { strength: 7.5, high: 1.9 };
/** The front of the room goes from a knee's height; what stands on its floor is seen whole. */
const [KNEE, FRONT] = [metres(1.35), metres(0.45)];
/** So much of what is round about the hall is seen; the rest is dark. */
const BEYOND = metres(0.4);
const KEPT = metres(2.2);
const OVER = metres(8);
const SEEN = { side: metres(0.5), near: metres(1), far: metres(0.4) };
const UNDER = { reach: metres(60), below: metres(0.3), colour: 0x16130f };
/** What is drawn on the tiles is so high over them, and over one another. */
export const ON_TILES = 0.004;
export const LIFT = 0.004;
const PLANKS = 44;
const GRAVITY = metres(9.8);
/** Puffs of dust at once, and how long each lasts, in seconds. */
const PUFFS = 24;
const PUFF_LASTS = 0.5;

/** One bit of something broken: where it starts, how it goes, how it turns, and how big it is. */
export interface Bit { readonly x: number; readonly y: number; readonly z: number; readonly vx: number; readonly vy: number; readonly vz: number; readonly spin: number; readonly axis: THREE.Vector3; readonly size: number; /** When it lies still. */ readonly lands: number; /** How high it starts. */ readonly up: number }

/** `blocks` are the tiles where a bust stands on its plinth, which nothing moves. */
export function createDogsSet({ group, carried, litAt }: MinigameStage, floor: BargeFloor, blocks: readonly number[], mostSpots: number) {
  const turn = Math.atan2(-floor.right.z, floor.right.x);
  const upright = new THREE.Vector3(0, 1, 0);
  const middle = squareAt(floor, Math.floor(floor.height / 2) * floor.width + Math.floor(floor.width / 2));
  const plain = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const material = litAt ? litAt(plain, floor.room, middle) : lightByCarried(plain, carried);
  const glowing = (opacity: number) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const meshes: THREE.Mesh[] = [];
  const own: THREE.Material[] = [material];
  const add = <T extends THREE.Mesh>(mesh: T): T => {
    mesh.frustumCulled = false;
    meshes.push(mesh);
    group.add(mesh);
    return mesh;
  };
  const many = (shape: THREE.BufferGeometry, count: number, of: THREE.Material = material) => {
    const mesh = add(new THREE.InstancedMesh(shape, of, Math.max(1, count)));
    mesh.count = count;
    if (of !== material) own.push(of);
    return mesh;
  };
  const [matrix, place, quarter, size] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)];
  /** The world's way for a way on the floor, and the turn that points -z along it. */
  const worldWay = (way: Way) => ({ x: floor.right.x * AHEAD[way][0] + floor.away.x * AHEAD[way][1], z: floor.right.z * AHEAD[way][0] + floor.away.z * AHEAD[way][1] });
  const turnOf = (way: Way) => { const { x, z } = worldWay(way); return Math.atan2(-x, -z); };
  const at = (square: number, way?: Way, far = 0) => {
    const middle = squareAt(floor, square);
    const ahead = way === undefined ? { x: 0, z: 0 } : worldWay(way);
    return { x: middle.x + ahead.x * far * TILE, y: middle.y, z: middle.z + ahead.z * far * TILE };
  };
  const put = (mesh: THREE.InstancedMesh, i: number, { x, y, z }: { x: number; y: number; z: number }, yaw: number, up = ON_TILES, scale = 1) => {
    mesh.setMatrixAt(i, matrix.compose(place.set(x, y + up, z), quarter.setFromAxisAngle(upright, yaw), size.setScalar(scale)));
  };

  // Only while it is played: a lamp over it, and the dark under a hall with its lid off.
  const lamp = new THREE.PointLight(0xffdcae, LAMP.strength, 0, 2);
  lamp.position.set(middle.x, middle.y + LAMP.high, middle.z);
  const ground = add(new THREE.Mesh(new THREE.CircleGeometry(UNDER.reach, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: UNDER.colour })));
  own.push(ground.material as THREE.Material);
  ground.position.set(middle.x, floor.origin.y - UNDER.below, middle.z);
  ground.visible = false;

  // Under Dog, a pool of gold and a bright rim, to find her by at once.
  const pool = many(new THREE.CircleGeometry(TILE * 0.46, 28).rotateX(-Math.PI / 2), 1, new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.38, depthWrite: false }));
  const rim = many(new THREE.RingGeometry(TILE * 0.43, TILE * 0.5, 32).rotateX(-Math.PI / 2), 1, new THREE.MeshBasicMaterial({ color: 0xfff0b8, transparent: true, opacity: 0.95, depthWrite: false }));
  pool.count = rim.count = 0;

  const { door } = floor;
  // The tiles she can't stand on, beside those she can, are in shadow: a pillar or a table takes all of the tile that it stands on.
  const isBeside = (square: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([c, r]) => {
    const [column, row] = [(square % floor.width) + c, Math.floor(square / floor.width) + r];
    return column >= 0 && row >= 0 && column < floor.width && row < floor.height && floor.open[row * floor.width + column] === 1;
  });
  const taken = [...floor.open.keys()].filter((square) => !floor.open[square] && isBeside(square));
  const shades = many(new THREE.PlaneGeometry(TILE * 0.97, TILE * 0.97).rotateX(-Math.PI / 2), taken.length, new THREE.MeshBasicMaterial({ color: 0x0d0906, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  taken.forEach((square, i) => put(shades, i, at(square), turn));
  shades.visible = false;
  const plinths = many(plinthShape(TILE), blocks.length);
  const standPlinths = (gone?: ReadonlySet<number>) => {
    blocks.forEach((square, i) => put(plinths, i, at(square), turn + square * 1.3, ON_TILES, gone?.has(square) ? 0 : 1));
    plinths.instanceMatrix.needsUpdate = true;
  };
  standPlinths();

  const barricade = add(new THREE.Mesh(barricadeShape(TILE), material));
  const doorAt = floor.door.at;
  const wide = floor.door.wide / TILE;
  barricade.position.set(doorAt.x, doorAt.y, doorAt.z);
  barricade.rotation.y = turnOf(door.way);
  barricade.scale.x = wide;
  const outward = worldWay(door.way);
  const barAt = { x: doorAt.x - outward.x * TILE * 0.09, y: doorAt.y, z: doorAt.z - outward.z * TILE * 0.09 };
  const [dull, lit, wanted, night] = [new THREE.Color(0x6a4a30), new THREE.Color(0xffc648), new THREE.Color(0xe8503a), new THREE.Color(0x1a120c)];

  const pips = many(pipShape(TILE), 2 * mostSpots, new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false }));
  pips.renderOrder = 5;
  const planks = many(plankShape(TILE), PLANKS);
  const puffs = many(puffShape(), PUFFS, new THREE.MeshBasicMaterial({ color: 0xd9cdb8, transparent: true, opacity: 0.4, depthWrite: false }));
  let burst: Bit[] | undefined;
  const bitsOf = (from: { x: number; y: number; z: number }, way: Way, speed: number, count: number, high: number, seed: number, across = 0.4): Bit[] => {
    const rng = createRng(seed);
    const { x: wx, z: wz } = worldWay(way);
    return Array.from({ length: count }, () => {
      const [on, side, vy] = [(0.15 + rng() * 0.55) * speed * TILE, (rng() - 0.5) * metres(7), metres(1.5 + rng() * 5)];
      const up = high * (0.2 + 0.8 * rng());
      return {
        ...strewn(from, wx, wz, (rng() - 0.5) * TILE * across, (rng() - 0.5) * TILE * 0.4),
        vx: wx * on + wz * side, vy, vz: wz * on - wx * side, spin: (rng() - 0.5) * 30, axis: new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize(), size: 0.6 + rng() * 0.8,
        lands: (vy + Math.sqrt(vy * vy + 2 * GRAVITY * up)) / GRAVITY, up,
      };
    });
  };
  /** Somewhere about a place: so far across the way it goes, and so far along it. */
  function strewn(from: { x: number; y: number; z: number }, wx: number, wz: number, across: number, along: number) {
    return { x: from.x + wz * across + wx * along, y: from.y + ON_TILES, z: from.z - wx * across + wz * along };
  }
  const drawBits = (mesh: THREE.InstancedMesh, from: number, bits: readonly Bit[], since: number, isKept = true) => bits.forEach((bit, i) => {
    const t = Math.min(since, bit.lands);
    // Down on a polished floor, it slides on a little.
    const slid = since > bit.lands ? 0.12 * (1 - Math.exp(-(since - bit.lands) * 5)) : 0;
    const up = Math.max(0.02, bit.up + bit.vy * t - (GRAVITY * t * t) / 2);
    // None of a jar flies into the walls.
    const [u, v] = [(bit.x + bit.vx * (t + slid) - floor.origin.x) / TILE, (bit.z + bit.vz * (t + slid) - floor.origin.z) / TILE];
    const [column, row] = [u * floor.right.x + v * floor.right.z, u * floor.away.x + v * floor.away.z];
    const [c, r] = !isKept ? [column, row] : [Math.min(floor.width - 0.6, Math.max(-0.4, column)), Math.min(floor.height - 0.6, Math.max(-0.4, row))];
    place.set(floor.origin.x + (floor.right.x * c + floor.away.x * r) * TILE, bit.y + up, floor.origin.z + (floor.right.z * c + floor.away.z * r) * TILE);
    mesh.setMatrixAt(from + i, matrix.compose(place, quarter.setFromAxisAngle(bit.axis, bit.spin * t), size.setScalar(bit.size)));
  });
  /** Dust: where and when each puff was last raised. */
  const dust: { x: number; y: number; z: number; at: number }[] = [];

  return {
    turn, material, add, many, put, at, worldWay, turnOf, glowing, bitsOf, drawBits, barAt, wide, matrix, place, quarter, size, upright,
    colours: { dull, lit, wanted },
    /** Where she is, for the ring under her; nowhere once she is seen from close by. */
    find(dog: Place | undefined) {
      pool.count = rim.count = dog ? 1 : 0;
      if (!dog) return;
      put(pool, 0, { ...dog, y: floor.origin.y }, 0, ON_TILES + LIFT * 3);
      put(rim, 0, { ...dog, y: floor.origin.y }, 0, ON_TILES + LIFT * 3);
      pool.instanceMatrix.needsUpdate = rim.instanceMatrix.needsUpdate = true;
    },
    /** The busts, but for those that have been taken away. */
    plinths: standPlinths,
    /** It is being played, or not: then it is part of the hall, with its lid on. */
    playing(isOn: boolean) {
      if (isOn === ground.visible) return;
      ground.visible = shades.visible = isOn;
      if (isOn) group.add(lamp);
      else {
        group.remove(lamp);
        setLid(undefined);
      }
    },
    /** Takes the lid off by so much, from 0 to 1. */
    lid(lift: number) {
      const half = TILE / 2;
      setLid(lift <= 0 ? undefined : {
        origin: floor.origin, right: floor.right, away: floor.away, room: floor.extent,
        board: { left: -half - SEEN.side, right: (floor.width - 1) * TILE + half + SEEN.side, near: -half - SEEN.near, far: (floor.height - 1) * TILE + half + SEEN.far },
        knee: OVER + (KNEE - OVER) * lift, walls: OVER + (KEPT - OVER) * lift, front: OVER + (FRONT - OVER) * lift, ...(lift >= 1 && { beyond: BEYOND }),
      });
    },
    /** The barricade: standing, or, burst at a moment, its planks on their way; or, `isBare`, there never was one. */
    way(burstAt: number | undefined, time: number, isBare = false) {
      barricade.visible = burstAt === undefined && !isBare;
      planks.count = burstAt === undefined || isBare ? 0 : PLANKS;
      if (burstAt === undefined || isBare) return;
      drawBits(planks, 0, burst ??= bitsOf(doorAt, door.way, 11, PLANKS, TILE * 0.95, 31, wide), time - burstAt, false);
      planks.instanceMatrix.needsUpdate = true;
    },
    /** A row of `count` spots over the way out, of which so many are lit. */
    overWay: (count: number, isLit: (i: number) => boolean, time: number): SpotLight[] => Array.from({ length: count }, (_, i) => {
      const c = (i - (count - 1) / 2) * Math.min(0.36, 1.7 / count);
      const share = Math.min(1, 6 / (count + 1));
      return { at: { x: barAt.x + floor.right.x * c * TILE, y: barAt.y, z: barAt.z + floor.right.z * c * TILE }, up: TILE * (1.4 + 0.03 * Math.sin(time * 4 + i)), size: (isLit(i) ? 1.7 : 1.45) * share, colour: isLit(i) ? lit : wanted };
    }),
    /** A row of them over somebody: how many are lit, and how many there are. */
    overHead: (over: Place, count: number, isLit: (i: number) => boolean): SpotLight[] => Array.from({ length: count }, (_, i) => {
      const [c, r] = [(i - (count - 1) / 2) * 0.38, 0.1];
      return { at: { x: over.x + (floor.right.x * c + floor.away.x * r) * TILE, y: over.y, z: over.z + (floor.right.z * c + floor.away.z * r) * TILE }, up: TILE * 1.15, size: isLit(i) ? 1.7 : 1.2, colour: isLit(i) ? lit : dull };
    }),
    /** Shows these spots, each on a dark one, to stand out. */
    spots(spots: readonly SpotLight[]) {
      pips.count = spots.length * 2;
      spots.forEach((spot, i) => {
        for (const [k, by, colour] of [[i, 0.55, night], [spots.length + i, 0, spot.colour]] as const) {
          put(pips, k, spot.at, 0, spot.up, spot.size + by);
          pips.setColorAt(k, colour);
        }
      });
      pips.instanceMatrix.needsUpdate = true;
      if (pips.instanceColor) pips.instanceColor.needsUpdate = true;
    },
    /** Raises a puff: so far along a way, and to one side of it, in squares. */
    puff({ x, y, z }: Place, way: Way, along: number, aside: number, time: number) {
      const { x: wx, z: wz } = worldWay(way);
      dust.push({ x: x + (wx * along - wz * aside) * TILE, y, z: z + (wz * along + wx * aside) * TILE, at: time });
    },
    lastPuff: () => dust.at(-1)?.at ?? -Infinity,
    /** Draws the dust, and has everything where it is. */
    done(time: number) {
      while (dust.length > PUFFS || (dust.length && time - dust[0].at > PUFF_LASTS)) dust.shift();
      puffs.count = dust.length;
      dust.forEach((puff, i) => {
        const k = Math.min(1, (time - puff.at) / PUFF_LASTS);
        // Lying back towards the camera high over it.
        puffs.setMatrixAt(i, matrix.compose(place.set(puff.x, puff.y + metres(0.1 + 0.5 * k), puff.z), quarter.setFromEuler(new THREE.Euler(-1, turn, 0, 'YXZ')), size.setScalar((0.35 + 0.9 * k) * Math.min(1, (1 - k) * 2.5))));
      });
      puffs.instanceMatrix.needsUpdate = true;
      group.updateMatrixWorld(true);
    },
    dispose() {
      if (ground.visible) setLid(undefined);
      group.remove(lamp, ...meshes);
      lamp.dispose();
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
      }
      for (const one of own) one.dispose();
    },
  };
}
