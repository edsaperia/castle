import { describe, expect, it } from 'vitest';
import { DEMO_RECIPE, type Castle } from '../src/castle/createCastle';
import { isPaved } from '../src/castle/paving';
import { underfootIn, type Underfoot } from '../src/castle/underfoot';
import { castleInSteps } from './helpers/castleInSteps';

describe('what is under the feet', () => {
  let castle: Castle;
  let under: (x: number, y: number, z: number) => Underfoot;
  castleInSteps(DEMO_RECIPE, 7, (made) => {
    castle = made;
    under = underfootIn({ plan: castle.plan, dressed: castle.dressed, onLand: castle.onLand, grounds: castle.ground.grounds });
  });

  it('is the floor that the room is drawn with, in every room', () => {
    const { storeys, workRooms } = castle.dressed;
    let rooms = 0;
    for (const room of castle.plan.rooms) {
      if (room.openToSky) continue;
      // A stairwell through a room is a room of its own there.
      const cell = room.cells.find((own) => (storeys.at(room.floor, own) as { id?: string } | undefined)?.id === room.id);
      if (!cell) continue;
      const [x, y] = storeys.cells.get(cell)!.centre;
      const here = under(x, (room.floor - 1) * 2, -y);
      expect(here.room).toBe(room.id);
      if (workRooms.has(room.id)) expect(['stone', 'rug']).toContain(here.surface);
      else if (room.kind === 'topRoom') expect(['tile', 'rug']).toContain(here.surface);
      rooms++;
    }
    expect(rooms).toBeGreaterThan(5);
  });

  it('is a rug on a rug', () => {
    const { furnishings } = castle.dressed;
    const rugs = furnishings.pieces.filter(({ model }) => ['Large rug', 'Runner'].includes(furnishings.models[model].kind));
    expect(rugs.length).toBeGreaterThan(0);
    for (const { at: [x, y, z] } of rugs) expect(under(x, z, -y).surface).toBe('rug');
  });

  it('is grass far off, stone on the road and gravel on a garden’s paths, and none of it a room', () => {
    expect(under(300, 0, 300)).toEqual({ surface: 'grass' });
    const path = castle.onLand.approach!.path;
    const [x, y] = path[Math.floor(path.length / 2)].at;
    expect(under(x, 0, -y)).toEqual({ surface: 'stone' });
    let gravel = 0;
    for (let u = -60; u <= 60; u += 0.7) for (let v = -60; v <= 60; v += 0.7) if (under(u, 0, -v).surface === 'gravel') gravel++;
    expect(gravel).toBeGreaterThan(20);
  });

  it('is stone on the walls and the roofs, and what a court has on its ground', () => {
    const { storeys } = castle.dressed;
    const court = castle.plan.rooms.find((room) => room.openToSky);
    for (const cell of court?.cells ?? []) {
      const [x, y] = storeys.cells.get(cell)!.centre;
      expect(under(x, 0, -y).surface).toBe(isPaved(storeys, cell) ? 'stone' : 'grass');
      expect(under(x, 3, -y).surface).toBe('stone');
    }
  });
});
