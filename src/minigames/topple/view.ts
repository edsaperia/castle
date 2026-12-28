// The drawing of Dog's topple on the minigame's stage: on the set that her games share, tall things that come down one on
// another, an arrow on each for the way it falls, and the count over the way out.
import * as THREE from 'three';
import { chevronShape } from '../../props/bargeThings';
import { frameShape, pawsShape } from '../../props/pushThings';
import { BIT_COLOURS, bookShape, discShape, pieceShape, STANDS } from '../../props/toppleThings';
import { FORCES } from '../barge/measures';
import type { BargeFloor } from '../barge/place';
import { createDogsSet, LIFT, ON_TILES, type Bit } from '../barge/set';
import { TILE } from '../../grid/chequer';
import type { MinigameStage } from '../stage';
import { PIECES, TAKES, type PieceKind } from './measures';
import { cascade, type Fall } from './rules';
import type { ToppleRun } from './run';

export interface ToppleView { draw(run: ToppleRun, lift: number, dog: { x: number; y: number; z: number }): void; /** As it stands with nobody playing. */ idle(run: ToppleRun, isOpen: boolean, isBare?: boolean, gone?: ReadonlySet<number>): void; dispose(): void }

const KINDS = Object.keys(PIECES) as PieceKind[];
const BITS = 14;
/** Down flat, and leaning on stone or on the next one, in radians; and how long it takes from there to lie flat, in seconds. */
const [FLAT, LEANS] = [Math.PI / 2 - 0.05, 1.02];
const SETTLES = 0.3;
/** One struck too softly, or in the face, rocks for so long. */
const ROCKS = 0.8;
/** From this round on, only the thing beside her is marked, and not all that would come down with it. */
const SHOWS_FIRST = 3;

/** How far over a thing is, from its fall and how long ago it began. */
export function tipped({ struck }: Pick<Fall, 'struck'>, since: number, lasts: number): number {
  const lies = struck === 'stone' ? LEANS : FLAT;
  const meets = struck === undefined ? FLAT : LEANS;
  if (since <= 0) return 0;
  if (since < lasts) return meets * (since / lasts) ** 2.3;
  const k = Math.min(1, (since - lasts) / SETTLES);
  // Flat on the floor, it jumps a little.
  return meets + (lies - meets) * k * k - (struck === undefined ? 0.07 * Math.sin(Math.min(1, k) * Math.PI) : 0);
}

export function createToppleView(stage: MinigameStage, floor: BargeFloor, run: ToppleRun): ToppleView {
  const { hall, busts } = run.laid;
  const set = createDogsSet(stage, floor, busts, FORCES.length + hall.door.weight + FORCES.length);
  const { many, put, at, turn, turnOf, glowing, colours: { lit, wanted, dull } } = set;
  const total = run.laid.pieces.length;
  const things = Object.fromEntries(KINDS.map((kind) => [kind, many(pieceShape(kind, TILE), total)])) as Record<PieceKind, THREE.InstancedMesh>;
  const arrows = many(chevronShape(TILE * 0.8), total * 3, new THREE.MeshBasicMaterial({ vertexColors: false, transparent: true, opacity: 0.95, depthTest: false }));
  arrows.renderOrder = 4;
  const discs = many(discShape(TILE), total, new THREE.MeshBasicMaterial({ color: 0x1f1710, transparent: true, opacity: 0.8, depthTest: false }));
  discs.renderOrder = 3;
  const frames = many(frameShape(TILE * 0.98), total, glowing(0.85));
  const paws = many(pawsShape(TILE), 1, glowing(0.9));
  const bits = many(bookShape(TILE), total * BITS);
  const colour = new THREE.Color();
  const [blue, warn] = [new THREE.Color(0xf6efdc), new THREE.Color(0xffc648)];
  const flights = new Map<number, { at: number; bits: Bit[] }>();
  const tilt = new THREE.Quaternion();
  const sideways = new THREE.Vector3(1, 0, 0);
  let heard = -1;

  const LATER = 60;
  function show(now: ToppleRun, lift: number | undefined, dog: { x: number; y: number; z: number }, isOpen = false, isBare = false, gone?: ReadonlySet<number>) {
    const isIdle = lift === undefined;
    set.playing(!isIdle);
    if (lift !== undefined) set.lid(lift);
    if (gone) set.plinths(gone);
    set.find(lift !== undefined && lift > 0.5 ? dog : undefined);
    const { pieces, falling, turning, rocked, moving } = now;
    const [beside, help] = isIdle ? [] : [now.beside, now.help];
    const time = isIdle ? now.time + LATER : now.time;
    const burstAt = now.burstAt ?? (isOpen ? now.time : undefined);
    const falls = new Map(falling?.cascade.falls.map((fall, i) => [fall.piece, { fall, i }]));

    // The things: standing, turning, rocking, coming down or down.
    const counts = { armour: 0, bookcase: 0, column: 0 };
    const force = now.force;
    const isWinding = now.isRamming;
    const marked = beside === undefined ? [] : now.round < SHOWS_FIRST && isWinding && force >= TAKES ? cascade(hall, pieces, beside, now.facing).falls.map(({ piece }) => piece) : [beside];
    pieces.forEach((piece, i) => {
      const own = falls.get(i);
      let yaw = turnOf(piece.way);
      if (turning?.piece === i) {
        const from = turnOf(turning.from);
        yaw = from + Math.atan2(Math.sin(yaw - from), Math.cos(yaw - from)) * Math.min(1, turning.done);
      }
      let over = 0;
      if (own && falling) over = tipped(own.fall, time - falling.starts[own.i], falling.lasts[own.i]);
      else if (piece.isDown) over = FLAT;
      else if (rocked?.piece === i && time - rocked.at < ROCKS) over = 0.16 * Math.sin((time - rocked.at) * 16) * (1 - (time - rocked.at) / ROCKS);
      else if (isWinding && marked.includes(i)) over = 0.018 * Math.sin(time * 60 + i);
      const { foot } = STANDS[piece.kind];
      const way = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
      // Over the front edge of its foot.
      const [level, up] = [foot * (1 - Math.cos(over)) * TILE, foot * Math.sin(Math.max(0, over)) * TILE];
      const { x, y, z } = at(piece.square);
      set.quarter.setFromAxisAngle(set.upright, yaw).multiply(tilt.setFromAxisAngle(sideways, -over));
      things[piece.kind].setMatrixAt(counts[piece.kind]++, set.matrix.compose(set.place.set(x + way.x * level, y + ON_TILES + up, z + way.z * level), set.quarter, set.size.setScalar(gone?.has(piece.square) ? 0 : 1)));
    });
    for (const kind of KINDS) {
      things[kind].count = counts[kind];
      things[kind].instanceMatrix.needsUpdate = true;
    }

    // An arrow on top of each that stands, of as many marks as it reaches squares.
    let [marks, topped] = [0, 0];
    const isStill = !falling || falling.isOver;
    if (!isIdle && burstAt === undefined) pieces.forEach((piece, i) => {
      if (piece.isDown || (!isStill && falls.has(i))) return;
      const { reach } = PIECES[piece.kind];
      const up = TILE * (STANDS[piece.kind].tall + 0.06);
      put(discs, topped++, at(piece.square), 0, up);
      for (let k = 0; k < reach; k++) {
        put(arrows, marks, at(piece.square, piece.way, (k - (reach - 1) / 2) * 0.17 + 0.04), turnOf(piece.way), up);
        arrows.setColorAt(marks++, isWinding && now.isFaced && i === beside ? wanted : marked.includes(i) ? warn : blue);
      }
    });
    discs.count = topped;
    discs.instanceMatrix.needsUpdate = true;
    arrows.count = marks;
    arrows.instanceMatrix.needsUpdate = true;
    if (arrows.instanceColor) arrows.instanceColor.needsUpdate = true;
    const framed = isStill && burstAt === undefined ? [...new Set([...marked, ...(help ? [help.piece] : [])])].filter((i) => !pieces[i].isDown) : [];
    frames.count = framed.length;
    framed.forEach((i, k) => put(frames, k, at(pieces[i].square), turn, ON_TILES + LIFT * 2));
    frames.instanceMatrix.needsUpdate = true;
    // Help: paw prints the way the framed one should fall.
    paws.count = help?.way !== undefined && isStill ? 1 : 0;
    if (paws.count) put(paws, 0, at(pieces[help!.piece].square, help!.way, 0.5), turnOf(help!.way!), ON_TILES + LIFT * 4);
    paws.instanceMatrix.needsUpdate = true;

    // Bits of each as it lands: books, plates of armour, chips.
    let used = 0;
    falling?.cascade.falls.forEach(({ piece, way, over }, i) => {
      const lands = falling.starts[i] + falling.lasts[i];
      if (time < lands) return;
      const { square, kind } = pieces[piece];
      let flight = flights.get(piece);
      if (flight?.at !== lands) flights.set(piece, flight = { at: lands, bits: set.bitsOf(at(square, way, Math.max(0.6, over * 0.7)), way, 5, BITS, TILE * 0.35, piece * 61 + 7, 0.9) });
      set.drawBits(bits, used, flight.bits, time - lands);
      for (let k = 0; k < BITS; k++) bits.setColorAt(used + k, colour.set(BIT_COLOURS[kind][k % BIT_COLOURS[kind].length]));
      used += BITS;
    });
    bits.count = used;
    bits.instanceMatrix.needsUpdate = true;
    if (bits.instanceColor) bits.instanceColor.needsUpdate = true;
    set.way(burstAt, time, isBare);

    // The count over the way out fills as they come down; and what the thing beside her takes, over it, as she winds up.
    const counted = isStill && burstAt === undefined ? 0 : now.count;
    const promised = isStill && isWinding && now.round < SHOWS_FIRST ? marked.length : 0;
    const needs = beside !== undefined && isWinding ? TAKES : 0;
    set.spots([
      ...(isWinding ? set.overHead(dog, FORCES.length, (i) => force >= FORCES[i]) : []),
      ...(!isIdle && burstAt === undefined ? set.overWay(hall.door.weight, (i) => i < Math.max(counted, promised), time) : []),
      ...(needs ? Array.from({ length: needs }, (_, i) => {
        const { x, y, z } = at(pieces[beside!].square);
        const c = (i - (needs - 1) / 2) * 0.26;
        return { at: { x: x + floor.right.x * c * TILE, y, z: z + floor.right.z * c * TILE }, up: TILE * (STANDS[pieces[beside!].kind].tall + 0.5), size: 1, colour: force >= i + 1 ? lit : force >= needs ? dull : wanted };
      }) : []),
    ]);

    if (isIdle) return set.done(time);

    // Dust, behind her as she winds up and rams, and all along whatever comes down.
    if ((isWinding || moving?.isRam) && time - set.lastPuff() > 0.055) set.puff(dog, now.facing, -0.4, Math.sin(time * 91) * 0.16, time);
    for (const { kind, number, at: when } of now.happenings) {
      if (number <= heard) continue;
      if (kind === 'lands' && falling) {
        const last = falling.cascade.falls[Math.min(now.count, falling.cascade.falls.length) - 1];
        if (last) for (let k = 0.5; k <= Math.max(1, last.over); k += 0.5) for (const side of [-0.35, 0.35]) set.puff(at(pieces[last.piece].square), last.way, k, side, when);
      } else if (['thud', 'strikes', 'rocks', 'face', 'barricade'].includes(kind)) for (const side of [-0.3, 0, 0.3]) set.puff(dog, now.facing, 0.4, side, when);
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
