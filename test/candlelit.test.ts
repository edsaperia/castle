// The candlelit halls (src/castle/candlelit.ts): candles on stands about the floor of halls that Bat comes to, in nobody's way.
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CANDLELIT } from '../src/castle/candlelit';
import { castleSolids } from '../src/castle/createCastle';
import { lightsOf } from '../src/castle/features';
import { MOST_LAMPS_OUTSIDE } from '../src/castle/lamps';
import { piecesOf, withPieces } from '../src/castle/pieceLevel';
import { buildNavGraph, clearJoins } from '../src/guards/navigation';
import { candlesOf } from '../src/minigames/swoop/hall';
import { createMeshLevel } from '../src/player/meshLevel';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';

describe.each([8, 19])('the candlelit halls of castle %i', (seed) => {
  let castle: HeistCastle;
  /** How many joins of the ways are free with the stands left out. */
  let bare = 0;
  heistInHooks(seed, (own) => { castle = own; });
  beforeAll(() => {
    const dressed = { ...castle.dressed, candlelit: [] };
    const level = withPieces(createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]), piecesOf(dressed));
    const graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
    bare = graph.next.reduce((sum, { length }) => sum + length, 0);
  });

  it('are halls on Bat’s way, with stands enough, well apart, and no more lights than a room can have', () => {
    const { dressed, plan } = castle;
    const rooms = [...new Set(dressed.candlelit.map(({ room }) => room!))];
    expect(rooms.length).toBeGreaterThan(0);
    expect(rooms.length).toBeLessThanOrEqual(CANDLELIT.halls);
    const his = new Set(plan.beats.flatMap(({ who, route, where }) => (who === 'bat' ? [...route.through, where.room] : [])));
    expect(rooms.some((room) => his.has(room))).toBe(true);
    for (const id of rooms) {
      const own = [...dressed.lamps, ...dressed.candlelit].filter(({ room }) => room === id);
      expect(own.length).toBeLessThanOrEqual(MOST_LAMPS_OUTSIDE);
      const stands = dressed.candlelit.filter(({ room }) => room === id);
      expect(stands.length).toBeGreaterThanOrEqual(CANDLELIT.fewest);
      for (const one of stands) for (const other of own) if (other !== one) expect(Math.hypot(one.at[0] - other.at[0], one.at[1] - other.at[1])).toBeGreaterThan(CANDLELIT.apart - 0.1);
      expect(own.every(({ kind }) => kind !== 'Fireplace')).toBe(true);
    }
  });

  it('stand in nobody’s way, and light their hall', () => {
    const { dressed, graph } = castle;
    expect(graph.next.reduce((sum, { length }) => sum + length, 0)).toBe(bare);
    const lights = new Set(lightsOf(dressed));
    for (const one of dressed.candlelit) expect(lights.has(one)).toBe(true);
  });

  it('are what Bat puts out: every light of the hall is among his candles', () => {
    const { dressed } = castle;
    for (const id of new Set(dressed.candlelit.map(({ room }) => room!))) {
      const candles = candlesOf(dressed, dressed.storeys.plan.rooms.find((room) => room.id === id)!)!;
      for (const { room, light: [x, y] } of lightsOf(dressed)) if (room === id) expect(candles.some((one) => Math.hypot(one.x - x, -one.z - y) < one.reach), `${x} ${y}`).toBe(true);
    }
  });
});
