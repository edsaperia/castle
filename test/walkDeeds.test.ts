// On a heist's walk (src/page/walkDeeds.ts): a crouch while a guard is about, and a jump where there is something to jump on to.
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import type { OpenCastle } from '../src/castle/createCastle';
import { createBoard, type Frame } from '../src/deeds/board';
import type { DeedsOnPage } from '../src/deeds/onPage';
import { setGuardsInPlay } from '../src/guards/live';
import type { GuardBody } from '../src/guards/guards';
import { createWalkDeeds, guardAbout } from '../src/page/walkDeeds';
import { createMeshLevel } from '../src/player/meshLevel';
import { placePlayer } from '../src/player/movement';

/** A box from one corner to the other; y is up. One unit is 2 m, and a player at the middle faces -z. */
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const floor = box(-20, -0.1, -20, 20, 0, 20);
const castleOf = (...solids: THREE.BufferGeometry[]) => ({ dressed: {}, level: createMeshLevel([floor, ...solids]) }) as unknown as OpenCastle;
const me = { ...placePlayer(0, 0, 0), standing: true };
const guard = (castle: OpenCastle, x: number, y: number, z: number) => setGuardsInPlay({ dressed: castle.dressed, bodies: () => [{ x, y, z, yaw: 0 } as GuardBody], lightOf: () => 1 });
afterEach(() => setGuardsInPlay(undefined));

function walked(castle: OpenCastle) {
  const board = createBoard();
  const frame: Frame = { view: { x: 0, y: 0.8, z: 1.5, yaw: 0, pitch: -0.2 }, wide: 844, high: 390, page: { left: 8, top: 8, right: 836, bottom: 382 }, boxes: [], isClear: () => true };
  let isCrouching = false;
  const deeds = { offer: board.offer, get offered() { return board.offered; } } as unknown as DeedsOnPage;
  const walk = createWalkDeeds({ deeds, isCrouching: () => isCrouching, toggleCrouch: () => { isCrouching = !isCrouching; } });
  return {
    board,
    get isCrouching() { return isCrouching; },
    next(pictures = 1, { isHigh = false, isLoaded = false, isAtEdge = false, others = [] as Parameters<typeof board.offer>[0][] } = {}) {
      let [jump, isHeld, words] = [false, false, [] as string[]];
      for (let i = 0; i < pictures; i++) {
        const asked = walk.offer(castle, { ...me, crouching: isCrouching }, 0, isHigh, isLoaded, 1 / 60, isAtEdge);
        [jump, isHeld] = [jump || asked.jump, asked.isHeld];
        others.forEach((one) => board.offer(one));
        words = board.picture(frame, 1 / 60).map(({ deed }) => deed.word);
      }
      return { jump, isHeld, words };
    },
  };
}

describe('a crouch', () => {
  it('is there with a guard in sight, or near enough to hear, on this floor', () => {
    const [open, walled] = [castleOf(), castleOf(box(-20, 0, -1.2, 20, 3, -1))];
    for (const [castle, z, is] of [[open, -4, true], [open, -6, false], [walled, -4, false], [walled, -1.8, true]] as const) {
      guard(castle, 0, 0, z);
      expect(guardAbout(castle, me) <= 1, `${z}`).toBe(is);
    }
    guard(open, 0, 2, -1);
    expect(guardAbout(open, me)).toBe(Infinity);
  });

  it('comes up then, goes some time after him, and stays while one is down, to stand up again', () => {
    const castle = castleOf();
    const own = walked(castle);
    expect(own.next(20).words).toEqual([]);
    guard(castle, 0, 0, -3);
    expect(own.next(20).words).toEqual(['Crouch']);
    own.board.key('KeyC', true);
    own.board.key('KeyC', false);
    own.next(2);
    expect(own.isCrouching).toBe(true);
    setGuardsInPlay(undefined);
    expect(own.next(120).words).toEqual(['Stand']);
    own.board.key('KeyC', true);
    own.next(2);
    expect([own.isCrouching, own.next(2).words]).toEqual([false, []]);
  });

  it('is there with what jingles in their paws too', () => {
    expect(walked(castleOf()).next(20, { isLoaded: true }).words).toEqual(['Crouch']);
  });
});

describe('a jump', () => {
  const table = () => castleOf(box(-1, 0, -2, 1, 0.3, -0.5));
  it('comes up at what there is to jump on to, is asked for once, and held for as long as it is', () => {
    const own = walked(table());
    expect(own.next(20).words).toEqual(['Jump']);
    own.board.key('Space', true);
    expect(own.next()).toMatchObject({ jump: true, isHeld: true });
    expect(own.next(60)).toMatchObject({ jump: false, isHeld: true });
    own.board.key('Space', false);
    expect(own.next(2)).toMatchObject({ jump: false, isHeld: false });
    expect(walked(castleOf()).next(20).words).toEqual([]);
  });

  it('gives way to what else can be done there', () => {
    const own = walked(table());
    const take = { id: 'take', at: { x: 0, y: 0.4, z: -0.8 }, word: 'Take', gesture: { kind: 'press' } } as const;
    expect(own.next(20, { others: [take] }).words).toEqual(['Take']);
  });

  it('is not there for one picture where the bat goes over an edge by a button of his own, on the same key', () => {
    const own = walked(table());
    const over = { id: 'over', at: { x: 0, y: 0.5, z: -0.8 }, word: 'Glide', gesture: { kind: 'press' }, key: 'Space' } as const;
    // From the very first picture, when nothing else has been drawn yet: it took the press then, and was gone.
    for (let i = 0; i < 20; i++) expect(own.next(1, { isAtEdge: true, others: [over] }).words).toEqual(['Glide']);
    own.board.key('Space', true);
    expect(own.board.offer(over).isPressed).toBe(true);
  });

  it('is his wings, under the thumb, for the bat high in the air', () => {
    const own = walked(castleOf());
    expect(own.next(2, { isHigh: true }).words).toEqual(['Glide']);
    own.board.press('1', { x: 800, y: 200 });
    expect(own.next(2, { isHigh: true }).isHeld).toBe(true);
  });
});
