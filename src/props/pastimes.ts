// Tables for games, with their seats, and a globe. Each stands out on the floor, its back at z = 0 and its middle at half
// its depth, so that it is placed as furniture against a wall is.
import * as THREE from 'three';
import { ball, box, Joinery, lathe, rod, type Order } from './furnitureWork';

/** A chess piece on its square: how tall it is, and what is on its top. */
const PIECES = { pawn: 0.032, rook: 0.036, knight: 0.042, bishop: 0.046, queen: 0.054, king: 0.06 } as const;
type Piece = keyof typeof PIECES;
const BACK_ROW: readonly Piece[] = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
/** A board as it is set out, and one in the middle of a game: from white's left corner, by column and row. */
const SET_OUT = [0, 7].flatMap((row) => BACK_ROW.map((piece, column) => ({ piece, column, row, isWhite: row === 0 })))
  .concat([1, 6].flatMap((row) => Array.from({ length: 8 }, (_, column) => ({ piece: 'pawn' as Piece, column, row, isWhite: row === 1 }))));
const MOVED: Record<string, readonly [number, number]> = { '4 1': [4, 3], '4 6': [4, 4], '6 0': [5, 2], '1 7': [2, 5], '5 0': [2, 3], '3 6': [3, 5] };
const BEGUN = SET_OUT.map((one) => {
  const to = MOVED[`${one.column} ${one.row}`];
  return to ? { ...one, column: to[0], row: to[1] } : one;
});

export function chessTable({ width, depth, design, timber }: Order): Joinery {
  const work = new Joinery();
  const [z, top, half] = [depth / 2, 0.72, 0.34];
  work.add(timber, lathe([[0.05, 0.08], [0.036, 0.2], [0.06, 0.32], [0.034, 0.48], [0.05, 0.62], [0.12, 0.66]], 0, 0, z, 10));
  for (let k = 0; k < 4; k++) work.solid(timber, box(0.3, 0.05, 0.05, 0.15).rotateZ(-0.2).translate(0, 0.1, 0).rotateY(Math.PI / 4 + (k * Math.PI) / 2).translate(0, 0, z));
  work.solid(timber, box(half * 2, 0.05, half * 2, 0, top - 0.025, z));
  const board = 0.46;
  work.solid('ebony', box(board + 0.03, 0.014, board + 0.03, 0, top + 0.007, z));
  work.level('chessboard', new THREE.PlaneGeometry(board, board).rotateX(-Math.PI / 2).translate(0, top + 0.0155, z));
  const square = (board * 0.88 * 0.955) / 8;
  for (const { piece, column, row, isWhite } of design === 'A game begun' ? BEGUN : SET_OUT) {
    // White sits at the left.
    const [x, along] = [(row - 3.5) * square, (column - 3.5) * square];
    const high = PIECES[piece] * 1.35;
    const stuff = isWhite ? 'ivory' : 'ebony';
    work.add(stuff, lathe([[0.0145, 0], [0.013, 0.006], [0.006, high * 0.4], [0.0095, high * 0.78], [piece === 'rook' ? 0.0095 : 0.002, high]], x, top + 0.0155, z + along, 6));
  }
  work.chair(-width / 2 + 0.223, z, -Math.PI / 2, 'red', timber).chair(width / 2 - 0.223, z, Math.PI / 2, 'blue', timber);
  return work;
}

export function cardTable({ depth, design, timber }: Order): Joinery {
  const work = new Joinery();
  const [z, top] = [depth / 2, 0.74];
  const isRound = design === 'Round';
  const half = 0.41;
  if (isRound) {
    work.add(timber, lathe([[0.2, 0], [0.2, 0.05], [0.07, 0.1], [0.05, 0.3], [0.09, 0.42], [0.05, 0.6], [0.16, 0.7]], 0, 0, z, 12));
    work.solid(timber, new THREE.CylinderGeometry(half, half - 0.02, 0.05, 24).translate(0, top - 0.025, z)).solid('felt', new THREE.CylinderGeometry(half - 0.05, half - 0.05, 0.008, 24).translate(0, top + 0.002, z));
  } else {
    work.legs(timber, half * 1.84, half * 1.84, top - 0.05, z, 0.06, 0.02);
    work.solid(timber, box(half * 1.84, 0.05, half * 1.84, 0, top - 0.025, z)).solid('felt', box(half * 1.84 - 0.1, 0.008, half * 1.84 - 0.1, 0, top + 0.002, z));
  }
  const up = top + 0.0065;
  const lay = (x: number, y: number, along: number, turn: number, stuff: 'hearts' | 'spades' | 'card back') =>
    work.level(stuff, new THREE.PlaneGeometry(0.085, 0.13).rotateX(-Math.PI / 2).rotateY(turn).translate(x, y, z + along));
  // The pack, the cards played, and each player's hand laid face down in a fan.
  work.solid('ivory', box(0.085, 0.024, 0.13, 0.11, up + 0.012, z - 0.05));
  lay(0.11, up + 0.025, -0.05, 0, 'card back');
  lay(-0.1, up, 0.03, 0, 'hearts');
  lay(-0.03, up + 0.001, 0.0, 0, 'spades');
  lay(-0.12, up + 0.001, -0.12, 0, 'spades');
  for (let k = 0; k < 4; k++) {
    const own = new Joinery();
    for (const card of [-1, 0, 1]) own.level('card back', new THREE.PlaneGeometry(0.085, 0.13).rotateX(-Math.PI / 2).translate(card * 0.045, 0.0004 * (card + 2), 0.255 + Math.abs(card) * 0.008));
    // A few coins to play for.
    for (const coin of [0, 1, 2]) own.add('gilding', rod(0.016, 0, 0.008 * (1 + (coin % 2)), { sides: 8, x: 0.15 + coin * 0.026, z: 0.2 + (coin % 2) * 0.03 })).level('gilding', new THREE.CircleGeometry(0.016, 8).rotateX(-Math.PI / 2).translate(0.15 + coin * 0.026, 0.008 * (1 + (coin % 2)), 0.2 + (coin % 2) * 0.03));
    work.take(own, new THREE.Matrix4().makeRotationY((k * Math.PI) / 2).setPosition(0, up, z));
    const [x, along] = [[0, 1], [1, 0], [0, -1], [-1, 0]][k];
    work.stool(x * (depth / 2 - 0.19), z + along * (depth / 2 - 0.19), k % 2 ? 'blue' : 'green', timber);
  }
  work.candle(0.02, top, z - 0.17, 0.16);
  return work;
}

/** A globe in a ring of timber on three legs. */
export function globeOnStand({ width, height, timber }: Order): Joinery {
  const work = new Joinery();
  const [z, radius, ring] = [width / 2, 0.29, 0.78];
  for (let k = 0; k < 3; k++) {
    const angle = (k / 3) * Math.PI * 2 + Math.PI / 6;
    const [x, along] = [Math.cos(angle), Math.sin(angle)];
    work.add(timber, lathe([[0.022, 0], [0.034, 0.05], [0.02, 0.12], [0.032, 0.36], [0.02, 0.56], [0.03, 0.7], [0.026, ring - 0.02]], x * (width / 2 - 0.04), 0, z + along * (width / 2 - 0.04), 8));
    work.solid(timber, box(width / 2 - 0.05, 0.03, 0.035, (width / 2 - 0.05) / 2, 0.14).rotateY(-angle).translate(0, 0, z));
  }
  work.level(timber, new THREE.RingGeometry(radius + 0.015, width / 2, 28).rotateX(-Math.PI / 2).translate(0, ring + 0.014, z));
  work.add(timber, new THREE.CylinderGeometry(width / 2, width / 2, 0.034, 28, 1, true).translate(0, ring - 0.003, z));
  work.level(timber, new THREE.RingGeometry(radius + 0.015, width / 2, 28).rotateX(Math.PI / 2).translate(0, ring - 0.02, z));
  // The world, leaning, in a ring of brass.
  work.lay(tilted(z, ring + 0.02, radius));
  work.add('gilding', new THREE.TorusGeometry(radius + 0.02, 0.009, 5, 32).rotateY(Math.PI / 5).translate(0, ring + 0.02, z));
  work.add('gilding', ball(0.022, 0, height - 0.022, z, 8)).add('gilding', rod(0.012, ring + radius + 0.02, height - 0.03, { z }));
  return work;
}

/** The globe itself, its map wrapped round it. */
function tilted(z: number, up: number, radius: number): THREE.BufferGeometry {
  return new Joinery().shown('globe', new THREE.SphereGeometry(radius, 22, 14)).rotateZ(-0.41).rotateY(Math.PI / 5).translate(0, up, z);
}
