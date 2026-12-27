// The drawing of Dog's barge on the minigame's stage: polished tiles ringed with straw bales, jars that go to bits, crates,
// barrels, the barricade over the way out, and chevrons where she would go if she were let go now.
import * as THREE from 'three';
import { lightByCarried } from '../../castle/carriedLight';
import { setLid } from '../../castle/lid';
import { baleShape, barricadeShape, barShape, chevronShape, jarShape, pipShape, plankShape, puffShape, shardShape } from '../../props/bargeThings';
import { barrelsShape, crateShape, flagstonesShape, frameShape, plateShape } from '../../props/pushThings';
import { createRng } from '../../rng';
import { metres } from '../../scale';
import { SQUARE } from '../push/measures';
import { squareAt } from '../push/place';
import { AHEAD, next, WAYS, type Way } from '../push/puzzle';
import type { MinigameStage } from '../stage';
import { FORCES } from './measures';
import type { BargeFloor } from './place';
import type { Leg } from './rules';
import type { BargeRun } from './run';

export interface BargeView {
  /** `lift` is how far the room's lid is off, from 0 to 1, and `dog` where she is now. */
  draw(run: BargeRun, lift: number, dog: { x: number; y: number; z: number }): void;
  dispose(): void;
}

const LAMP = { strength: 5, high: 1.9 };
const KNEE = metres(0.45);
const KEPT = metres(2.2);
const OVER = metres(8);
const SEEN = { side: metres(0.5), near: metres(1), far: metres(0.4) };
const UNDER = { reach: metres(60), below: metres(0.3), colour: 0x16130f };
/** The tiles are so thick, and what lies on them so high over them. */
const ON_TILES = 0.015 + 0.004;
const LIFT = 0.004;
/** The bales' middles are so far past the edge of the last square, in squares. */
const RIM = 0.64;
/** Bits of each jar, and of the barricade. */
const BITS = 20;
const PLANKS = 44;
const GRAVITY = metres(9.8);
/** Puffs of dust at once, and how long each lasts, in seconds. */
const PUFFS = 24;
const PUFF_LASTS = 0.5;

/** From this round on, only her way to the first thing she hits is shown, and not what comes of it. */
const SHOWS_FIRST = 3;
function shownOf({ ahead, round }: BargeRun): { way: Way; legs: readonly Pick<Leg, 'what' | 'from' | 'length' | 'broke' | 'end'>[] } {
  if (round < SHOWS_FIRST) return ahead;
  const [first] = ahead.legs;
  return { way: ahead.way, legs: [first.broke.length > 0 ? { ...first, length: first.broke[0].at, broke: first.broke.slice(0, 1), end: 'spent' } : first] };
}

/** One bit of something broken: where it starts, how it goes, how it turns, and how big it is. */
interface Bit { readonly x: number; readonly y: number; readonly z: number; readonly vx: number; readonly vy: number; readonly vz: number; readonly spin: number; readonly axis: THREE.Vector3; readonly size: number; /** When it lies still. */ readonly lands: number }

export function createBargeView({ group, carried, library }: MinigameStage, floor: BargeFloor, run: BargeRun): BargeView {
  const { rink, barrels: barrelSquares, start } = run.laid;
  const turn = Math.atan2(-floor.right.z, floor.right.x);
  const upright = new THREE.Vector3(0, 1, 0);
  const material = lightByCarried(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), carried);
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
    return { x: middle.x + ahead.x * far * SQUARE, y: middle.y, z: middle.z + ahead.z * far * SQUARE };
  };
  const put = (mesh: THREE.InstancedMesh, i: number, { x, y, z }: { x: number; y: number; z: number }, yaw: number, up = ON_TILES, scale = 1) => {
    mesh.setMatrixAt(i, matrix.compose(place.set(x, y + up, z), quarter.setFromAxisAngle(upright, yaw), size.setScalar(scale)));
  };

  // The floor: light and dark by turns, and shining, as a polished floor is.
  const stone = library ? library.get('Carved stone').clone() : new THREE.MeshLambertMaterial();
  stone.vertexColors = true;
  if (stone instanceof THREE.MeshStandardMaterial) stone.roughness = 0.18;
  lightByCarried(stone, carried);
  own.push(stone);
  const isDark = (square: number) => (square % floor.width + Math.floor(square / floor.width)) % 2 === 1;
  const tiles = add(new THREE.Mesh(flagstonesShape(floor.open, floor.width, SQUARE, library?.span('Carved stone') ?? 1, (square) => (isDark(square) ? 0.5 : 0.98)), stone));
  tiles.receiveShadow = true;
  tiles.position.set(floor.origin.x, floor.origin.y + LIFT, floor.origin.z);
  tiles.rotation.y = turn;
  const middle = at(Math.floor(floor.height / 2) * floor.width + Math.floor(floor.width / 2));
  const lamp = new THREE.PointLight(0xffdcae, LAMP.strength, 0, 2);
  lamp.position.set(middle.x, middle.y + LAMP.high, middle.z);
  const ground = add(new THREE.Mesh(new THREE.CircleGeometry(UNDER.reach, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: UNDER.colour })));
  own.push(ground.material as THREE.Material);
  ground.position.set(middle.x, floor.origin.y - UNDER.below, middle.z);
  group.add(lamp);

  // Bales along every edge of the floor but the way out.
  const { door } = rink;
  const edges = [...floor.open.keys()].filter((square) => floor.open[square]).flatMap((square) => WAYS.filter((way) => {
    const beyond = next(floor, square, way);
    return (beyond < 0 || !floor.open[beyond]) && !(square === door.square && way === door.way);
  }).map((way) => ({ square, way })));
  const bales = many(baleShape(SQUARE), edges.length);
  edges.forEach(({ square, way }, i) => put(bales, i, at(square, way, RIM), turnOf(way), 0));
  const barrels = many(barrelsShape(SQUARE), barrelSquares.length);
  barrelSquares.forEach((square, i) => put(barrels, i, at(square), square * 1.3));

  const jars = many(jarShape(SQUARE), start.jars.length);
  const crates = many(crateShape(SQUARE * 0.82), start.crates.length);
  // The barricade, and its bars, which light up as she is wound up hard enough for them.
  const barricade = add(new THREE.Mesh(barricadeShape(SQUARE), material));
  const doorAt = floor.door.at;
  const wide = floor.door.wide / SQUARE;
  barricade.position.set(doorAt.x, doorAt.y, doorAt.z);
  barricade.rotation.y = turnOf(door.way);
  barricade.scale.x = wide;
  const bars = many(barShape(SQUARE), door.bars);
  const outward = worldWay(door.way);
  const barAt = { x: doorAt.x - outward.x * SQUARE * 0.09, y: doorAt.y, z: doorAt.z - outward.z * SQUARE * 0.09 };
  for (let i = 0; i < door.bars; i++) {
    bars.setMatrixAt(i, matrix.compose(place.set(barAt.x, barAt.y + SQUARE * (0.2 + (i + 0.5) * (0.78 / door.bars)), barAt.z), quarter.setFromAxisAngle(upright, turnOf(door.way)), size.set(wide, 1, 1)));
  }
  const [dull, lit, wanted, night] = [new THREE.Color(0x6a4a30), new THREE.Color(0xffc648), new THREE.Color(0xe8503a), new THREE.Color(0x1a120c)];

  // Where she would go: chevrons along her way and a crate's, a frame round each thing that would break, and her force.
  const chevrons = many(chevronShape(SQUARE), floor.width * 3, glowing(0.85));
  const frames = many(frameShape(SQUARE * 0.98), 8, glowing(0.8));
  /** Hers, and over the way out one for each of its bars. */
  const pips = many(pipShape(SQUARE), 2 * (FORCES.length + door.bars), new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false }));
  pips.renderOrder = 5;
  // Where she would stop: a ring of gold and her paw print, on that square.
  const stop = many(plateShape(SQUARE * 0.95, true), 1, glowing(0.75));

  // What has been broken: every bit's flight is worked out as it breaks.
  const shards = many(shardShape(SQUARE), 0 + start.jars.length * BITS);
  const planks = many(plankShape(SQUARE), PLANKS);
  const puffs = many(puffShape(), PUFFS, new THREE.MeshBasicMaterial({ color: 0xd9cdb8, transparent: true, opacity: 0.4, depthWrite: false }));
  const flights = new Map<number, { at: number; bits: Bit[] }>();
  const bitsOf = (from: { x: number; y: number; z: number }, way: Way, speed: number, count: number, high: number, seed: number, across = 0.4): Bit[] => {
    const rng = createRng(seed);
    const { x: wx, z: wz } = worldWay(way);
    return Array.from({ length: count }, () => {
      const [on, side, vy] = [(0.15 + rng() * 0.55) * speed * SQUARE, (rng() - 0.5) * metres(7), metres(1.5 + rng() * 5)];
      const up = high * (0.2 + 0.8 * rng());
      return {
        ...strewn(from, wx, wz, (rng() - 0.5) * SQUARE * across, (rng() - 0.5) * SQUARE * 0.4),
        vx: wx * on + wz * side, vy, vz: wz * on - wx * side, spin: (rng() - 0.5) * 30, axis: new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize(), size: 0.6 + rng() * 0.8,
        lands: (vy + Math.sqrt(vy * vy + 2 * GRAVITY * up)) / GRAVITY, up,
      } as Bit & { up: number };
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
    const up = Math.max(0.02, (bit as Bit & { up: number }).up + bit.vy * t - (GRAVITY * t * t) / 2);
    // None of a jar flies past the bales.
    const [u, v] = [(bit.x + bit.vx * (t + slid) - floor.origin.x) / SQUARE, (bit.z + bit.vz * (t + slid) - floor.origin.z) / SQUARE];
    const [column, row] = [u * floor.right.x + v * floor.right.z, u * floor.away.x + v * floor.away.z];
    const [c, r] = !isKept ? [column, row] : [Math.min(floor.width - 0.6, Math.max(-0.4, column)), Math.min(floor.height - 0.6, Math.max(-0.4, row))];
    place.set(floor.origin.x + (floor.right.x * c + floor.away.x * r) * SQUARE, bit.y + up, floor.origin.z + (floor.right.z * c + floor.away.z * r) * SQUARE);
    mesh.setMatrixAt(from + i, matrix.compose(place, quarter.setFromAxisAngle(bit.axis, bit.spin * t), size.setScalar(bit.size)));
  });
  /** Dust: where and when each puff was last raised. */
  const dust: { x: number; y: number; z: number; at: number }[] = [];
  let heard = -1;

  return {
    draw(now, lift, dog) {
      const half = SQUARE / 2;
      setLid(lift <= 0 ? undefined : {
        origin: floor.origin, right: floor.right, away: floor.away, room: floor.extent,
        board: { left: -half - SEEN.side, right: (floor.width - 1) * SQUARE + half + SEEN.side, near: -half - SEEN.near, far: (floor.height - 1) * SQUARE + half + SEEN.far },
        knee: OVER + (KNEE - OVER) * lift, walls: OVER + (KEPT - OVER) * lift,
      });
      const { state, charging, time, wound, burstAt, broken } = now;
      const ahead = shownOf(now);
      const isAiming = !charging && burstAt === undefined;

      // The jars that stand: those of the state, but for the ones broken in the charge under way.
      const gone = new Set(broken.map(({ square }) => square));
      const standing = state.jars.filter((square) => !charging || !gone.has(square));
      jars.count = standing.length;
      // Those that would break shiver as she winds up.
      const threatened = isAiming ? ahead.legs.flatMap(({ broke }) => broke.map(({ square }) => square)) : [];
      standing.forEach((square, i) => put(jars, i, at(square, 1, wound !== undefined && threatened.includes(square) ? Math.sin(time * 70 + square) * 0.02 : 0), square * 2.1));
      jars.instanceMatrix.needsUpdate = true;

      // The crates, with the one that flies part of its way.
      const legs = charging?.charge.legs ?? [];
      const flown = new Map<number, { x: number; y: number; z: number }>();
      if (charging) legs.forEach((leg, i) => {
        if (leg.what === 'crate' && i <= charging.index) flown.set(leg.from, at(leg.from, charging.charge.way, i < charging.index ? leg.length : charging.along));
      });
      const crateSquares = state.crates;
      crates.count = crateSquares.length;
      crateSquares.forEach((square, i) => put(crates, i, flown.get(square) ?? at(square), turn));
      crates.instanceMatrix.needsUpdate = true;

      // Bits of everything broken.
      let used = 0;
      for (const { square, at: when, way, speed } of broken) {
        let flight = flights.get(square);
        if (flight?.at !== when) flights.set(square, flight = { at: when, bits: bitsOf(at(square), way, speed, BITS, SQUARE * 0.7, square * 97 + 5) });
        drawBits(shards, used, flight.bits, time - when);
        used += BITS;
      }
      shards.count = used;
      shards.instanceMatrix.needsUpdate = true;
      barricade.visible = bars.visible = burstAt === undefined;
      planks.count = burstAt === undefined ? 0 : PLANKS;
      if (burstAt !== undefined) {
        let flight = flights.get(-1);
        if (!flight) flights.set(-1, flight = { at: burstAt, bits: bitsOf(doorAt, door.way, 11, PLANKS, SQUARE * 0.95, 31, wide) });
        drawBits(planks, 0, flight.bits, time - burstAt, false);
        planks.instanceMatrix.needsUpdate = true;
      }

      // The bars that her force would break are lit, once she is in line with them and nothing takes it from her first.
      const last = now.ahead.legs.at(-1)!;
      const isAtDoor = isAiming && (now.round < SHOWS_FIRST || ahead.legs[0].end === last.end) && (last.end === 'burst' || last.end === 'held');
      for (let i = 0; i < door.bars; i++) bars.setColorAt(i, isAtDoor && i < last.left ? lit : dull);
      bars.instanceColor!.needsUpdate = true;

      // Where she would go.
      let [marks, framed] = [0, 0];
      if (isAiming) {
        ahead.legs.forEach((leg) => {
          for (let k = leg.what === 'dog' ? 1 : 0.5; k <= leg.length && marks < chevrons.instanceMatrix.count; k++) put(chevrons, marks++, at(leg.from, ahead.way, k), turnOf(ahead.way), ON_TILES + LIFT);
          for (const { square } of leg.broke) if (framed < 8) put(frames, framed++, at(square), turn, ON_TILES + LIFT * 2);
        });
        if (ahead.legs[0].length === 0 && marks < chevrons.instanceMatrix.count) put(chevrons, marks++, at(ahead.legs[0].from, ahead.way, 0.42), turnOf(ahead.way), ON_TILES + LIFT);
      }
      chevrons.count = marks;
      frames.count = framed;
      chevrons.instanceMatrix.needsUpdate = frames.instanceMatrix.needsUpdate = true;
      (chevrons.material as THREE.MeshBasicMaterial).opacity = wound !== undefined ? 1 : 0.6;
      // Where she would stop, while the whole of it is shown.
      const [hers] = now.ahead.legs;
      stop.count = isAiming && now.round < SHOWS_FIRST && hers.length > 0 && hers.end !== 'burst' ? 1 : 0;
      if (stop.count) put(stop, 0, at(hers.to), turn, ON_TILES + LIFT);
      stop.instanceMatrix.needsUpdate = true;
      // Her force, as spots over her while she winds up, and what the way out takes, over it: each on a dark one, to stand out.
      const spots: { at: { x: number; y: number; z: number }; up: number; size: number; colour: THREE.Color }[] = [];
      if (wound !== undefined) FORCES.forEach((force, i) => {
        const isLit = now.force >= force;
        const [c, r] = [(i - 1.5) * 0.3, 0.1];
        spots.push({ at: { x: dog.x + (floor.right.x * c + floor.away.x * r) * SQUARE, y: dog.y, z: dog.z + (floor.right.z * c + floor.away.z * r) * SQUARE }, up: SQUARE * 1.15, size: isLit ? 1.25 : 0.8, colour: isLit ? lit : dull });
      });
      if (burstAt === undefined) for (let i = 0; i < door.bars; i++) {
        const c = (i - (door.bars - 1) / 2) * 0.36;
        const isLit = isAtDoor && i < last.left;
        spots.push({ at: { x: barAt.x + floor.right.x * c * SQUARE, y: barAt.y, z: barAt.z + floor.right.z * c * SQUARE }, up: SQUARE * (1.4 + 0.03 * Math.sin(time * 4 + i)), size: isLit ? 1.7 : 1.45, colour: isLit ? lit : wanted });
      }
      pips.count = spots.length * 2;
      spots.forEach((spot, i) => {
        for (const [k, by, colour] of [[i, 0.55, night], [spots.length + i, 0, spot.colour]] as const) {
          put(pips, k, spot.at, 0, spot.up, spot.size + by);
          pips.setColorAt(k, colour);
        }
      });
      pips.instanceMatrix.needsUpdate = true;
      if (pips.instanceColor) pips.instanceColor.needsUpdate = true;

      // Dust, behind her as she winds up and goes, and out of whatever is hit.
      const isRunning = wound !== undefined || charging?.index === 0;
      const lastPuff = dust.at(-1);
      const { x: bx, z: bz } = worldWay(charging?.charge.way ?? now.facing);
      if (isRunning && (!lastPuff || time - lastPuff.at > 0.055)) {
        const aside = Math.sin(time * 91) * 0.16;
        dust.push({ x: dog.x - (bx * 0.4 - bz * aside) * SQUARE, y: dog.y, z: dog.z - (bz * 0.4 + bx * aside) * SQUARE, at: time });
      }
      for (const { kind, number, at: when } of now.happenings) {
        if (number > heard && (kind === 'thud' || kind === 'held' || kind === 'burst' || kind === 'strikes')) for (const side of [-0.3, 0, 0.3]) dust.push({ x: dog.x + (bx * 0.4 - bz * side) * SQUARE, y: dog.y, z: dog.z + (bz * 0.4 + bx * side) * SQUARE, at: when });
      }
      heard = now.happenings.at(-1)?.number ?? heard;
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
      setLid(undefined);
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
