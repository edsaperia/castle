// The drawing of Dog's barge on the minigame's stage: on the set that her games share, jars that go to bits, crates, the bars
// of the barricade, and chevrons where she would go if she were let go now.
import * as THREE from 'three';
import { barShape, chevronShape, jarShape, shardShape } from '../../props/bargeThings';
import { crateShape, frameShape, plateShape } from '../../props/pushThings';
import { TILE } from '../../grid/chequer';
import type { Way } from '../push/puzzle';
import type { MinigameStage } from '../stage';
import { FORCES } from './measures';
import type { BargeFloor } from './place';
import type { Leg } from './rules';
import type { BargeRun } from './run';
import { createDogsSet, LIFT, ON_TILES, type Bit } from './set';

export interface BargeView {
  /** `lift` is how far the room's lid is off, from 0 to 1, and `dog` where she is now. */
  draw(run: BargeRun, lift: number, dog: { x: number; y: number; z: number }): void;
  /** As it stands with nobody playing; `isOpen` once the way out is, though she never burst it. */
  idle(run: BargeRun, isOpen: boolean, isBare?: boolean, gone?: ReadonlySet<number>): void;
  dispose(): void;
}

/** Bits of each jar. */
const BITS = 20;

/** From this round on, only her way to the first thing she hits is shown, and not what comes of it. */
const SHOWS_FIRST = 3;
function shownOf({ ahead, round }: BargeRun): { way: Way; legs: readonly Pick<Leg, 'what' | 'from' | 'length' | 'broke' | 'end'>[] } {
  if (round < SHOWS_FIRST) return ahead;
  const [first] = ahead.legs;
  return { way: ahead.way, legs: [first.broke.length > 0 ? { ...first, length: first.broke[0].at, broke: first.broke.slice(0, 1), end: 'spent' } : first] };
}

export function createBargeView(stage: MinigameStage, floor: BargeFloor, run: BargeRun): BargeView {
  const { rink, busts, start } = run.laid;
  const { door } = rink;
  const set = createDogsSet(stage, floor, busts, FORCES.length + door.bars);
  const { many, put, at, turn, turnOf, glowing, barAt, wide, colours: { dull, lit } } = set;
  const jars = many(jarShape(TILE), start.jars.length);
  const crates = many(crateShape(TILE * 0.82), start.crates.length);
  // The barricade's bars, which light up as she is wound up hard enough for them.
  const bars = many(barShape(TILE), door.bars);
  for (let i = 0; i < door.bars; i++) {
    bars.setMatrixAt(i, set.matrix.compose(set.place.set(barAt.x, barAt.y + TILE * (0.2 + (i + 0.5) * (0.78 / door.bars)), barAt.z), set.quarter.setFromAxisAngle(set.upright, turnOf(door.way)), set.size.set(wide, 1, 1)));
  }

  // Where she would go: chevrons along her way and a crate's, a frame round each thing that would break, and her force.
  const chevrons = many(chevronShape(TILE), floor.width * 3, glowing(0.85));
  const frames = many(frameShape(TILE * 0.98), 8, glowing(0.8));
  // Where she would stop: a ring of gold and her paw print, on that square.
  const stop = many(plateShape(TILE * 0.95, true), 1, glowing(0.75));

  // What has been broken: every bit's flight is worked out as it breaks.
  const shards = many(shardShape(TILE), start.jars.length * BITS);
  const flights = new Map<number, { at: number; bits: Bit[] }>();
  let heard = -1;

  /** Everything that has flown lies still so long after, in seconds. */
  const LATER = 60;
  function show(now: BargeRun, lift: number | undefined, dog: { x: number; y: number; z: number }, isOpen = false, isBare = false, gone?: ReadonlySet<number>) {
    const isIdle = lift === undefined;
    set.playing(!isIdle);
    if (lift !== undefined) set.lid(lift);
    if (gone) set.plinths(gone);
    set.find(lift !== undefined && lift > 0.5 ? dog : undefined);
    const { state, charging, wound, broken } = now;
    const time = isIdle ? now.time + LATER : now.time;
    const burstAt = now.burstAt ?? (isOpen ? now.time : undefined);
    const ahead = shownOf(now);
    const isAiming = !isIdle && !charging && burstAt === undefined;

    // The jars that stand: those of the state, but for the ones broken in the charge under way.
    const smashed = new Set(broken.map(({ square }) => square));
    const standing = state.jars.filter((square) => (!charging || !smashed.has(square)) && !gone?.has(square));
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
    const crateSquares = state.crates.filter((square) => !gone?.has(square));
    crates.count = crateSquares.length;
    crateSquares.forEach((square, i) => put(crates, i, flown.get(square) ?? at(square), turn));
    crates.instanceMatrix.needsUpdate = true;

    // Bits of everything broken.
    let used = 0;
    for (const { square, at: when, way, speed } of broken) {
      let flight = flights.get(square);
      if (flight?.at !== when) flights.set(square, flight = { at: when, bits: set.bitsOf(at(square), way, speed, BITS, TILE * 0.7, square * 97 + 5) });
      set.drawBits(shards, used, flight.bits, time - when);
      used += BITS;
    }
    shards.count = used;
    shards.instanceMatrix.needsUpdate = true;
    bars.visible = burstAt === undefined;
    set.way(burstAt, time, isBare);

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
    // Her force, over her while she winds up, and what the way out takes, over it.
    set.spots([
      ...(wound === undefined ? [] : set.overHead(dog, FORCES.length, (i) => now.force >= FORCES[i])),
      ...(!isIdle && burstAt === undefined ? set.overWay(door.bars, (i) => isAtDoor && i < last.left, time) : []),
    ]);

    if (isIdle) return set.done(time);

    // Dust, behind her as she winds up and goes, and out of whatever is hit.
    const way = charging?.charge.way ?? now.facing;
    if ((wound !== undefined || charging?.index === 0) && time - set.lastPuff() > 0.055) set.puff(dog, way, -0.4, Math.sin(time * 91) * 0.16, time);
    for (const { kind, number, at: when } of now.happenings) {
      if (number > heard && (kind === 'thud' || kind === 'held' || kind === 'burst' || kind === 'strikes')) for (const side of [-0.3, 0, 0.3]) set.puff(dog, way, 0.4, side, when);
    }
    heard = now.happenings.at(-1)?.number ?? heard;
    set.done(time);
  }

  return {
    draw: show,
    idle: (now, isOpen, isBare, gone) => show(now, undefined, floor.origin, isOpen, isBare, gone),
    dispose: () => set.dispose(),
  };
}
