// Going through a doorway is forgiving (docs/PLAYER.md, "Going round"): whoever walks roughly at one gets through it, at
// every pace, and nobody gets through anything else.
import { beforeAll, describe, expect, it } from 'vitest';
import { wayThrough } from '../src/castle/measures';
import { settle } from '../src/castle/wish';
import type { WayKind } from '../src/castle/storeys';
import { BODY_HEIGHT, BODY_RADIUS, STEP_HEIGHT } from '../src/player/measures';
import { placePlayer, tick } from '../src/player/movement';
import { createRng } from '../src/rng';
import { standInHooks } from './helpers/castleInHooks';
import { doorwaysOf, PACES, seesInto, startOf, walkAt, type Doorway } from './helpers/doorwayWalks';
import type { Standing } from './helpers/grandChecks';

describe.each([1, 5])('the doorways of the page’s castle %i', (seed) => {
  let castle: Standing;
  let doorways: Doorway[];
  standInHooks({ ...settle({}, seed), entrance: 'plain' }, seed, (made) => { castle = made; });
  beforeAll(() => { doorways = doorwaysOf(castle.dressed, (kind, length) => wayThrough(kind as WayKind, length).width); });

  it.each(Object.entries(PACES))('let through whoever walks roughly at them within a second or two of starting: %s', (_, pace) => {
    const rng = createRng(seed);
    const caught: string[] = [];
    let walkers = 0;
    for (const doorway of doorways.filter((_, i) => i % 5 === 0)) {
      for (let i = 0; i < 6; i++) {
        // From 0.6 to 1.4 m off, up to 60° from square on, at any part of it from one side to the other.
        const aim = { away: 0.3 + rng() * 0.4, turn: ((rng() * 2 - 1) * Math.PI) / 3, share: rng() * 2 - 1 };
        const start = startOf(castle.level, doorway, aim);
        if (!start || !seesInto(castle.level, doorway, start)) continue;
        walkers++;
        const { through, end } = walkAt(castle.level, doorway, start, pace);
        if (through === undefined) caught.push(`${doorway.name}: at ${end.x.toFixed(2)}, ${(-end.z).toFixed(2)}`);
      }
    }
    expect(walkers).toBeGreaterThan(300);
    expect(caught.length / walkers, caught.join('\n')).toBeLessThan(0.005);
  });

  it('let through whoever walks straight at one of their sides', () => {
    let [walkers, through] = [0, 0];
    for (const doorway of doorways.filter((_, i) => i % 3 === 0)) {
      for (const share of [-1, 1]) {
        const start = startOf(castle.level, doorway, { away: 0.5, turn: 0, share });
        if (!start || !seesInto(castle.level, doorway, start)) continue;
        walkers++;
        if (walkAt(castle.level, doorway, start, PACES.walking).through !== undefined) through++;
      }
    }
    expect(walkers).toBeGreaterThan(200);
    expect(through / walkers).toBeGreaterThan(0.99);
  });

  it.each([0, 1, 2, 3])('are the only ways out of a cell, whichever way one pushes, and not its walls, its railings or its closed doors: share %i of 4', (share) => {
    const { storeys } = castle.dressed;
    const { level } = castle;
    const out: string[] = [];
    let [pushes, crossed, barred] = [0, 0, 0];
    const rooms = castle.plan.rooms.filter(({ openToSky, kind }) => !openToSky && !/stair/i.test(kind));
    const grilles = new Set(storeys.grilles.flatMap(({ floor, between }) => between.map((cell) => `${floor} ${cell}`)));
    const cells = rooms.flatMap(({ floor, cells: own }) => own.map((cell) => ({ floor, cell }))).filter(({ floor, cell }, i) => i % 9 === 0 || grilles.has(`${floor} ${cell}`)).filter((_, i) => i % 4 === share);
    for (const { floor, cell } of cells) {
      const [cx, cy] = storeys.cells.get(cell)!.centre;
      const base = (floor - 1) * 2;
      if (level.nearest(cx, -cy, base + STEP_HEIGHT + 0.001, base + BODY_HEIGHT, BODY_RADIUS)) continue;
      for (let k = 0; k < 8; k++) {
        let player = { ...placePlayer(cx, base, -cy, (k + 0.37) * Math.PI / 4), standing: true };
        let here = cell;
        pushes++;
        for (let i = 0; i < 75; i++) {
          player = tick(level, player, { right: 0, forward: 1, fast: true });
          const now = storeys.cellAt(player.x, -player.z);
          if (now === here) continue;
          if (Math.abs(player.y - base) > 0.1) break;
          const sides = storeys.cells.get(here)!.sides.filter(({ beyond }) => beyond === now);
          const isWay = sides.some((side) => {
            const stand = storeys.standing(floor, here, side);
            return stand.kind === 'clear' || (stand.kind === 'wall' && stand.opening !== null && !/grille|railing|cloisterArch/i.test(stand.opening));
          });
          // Between two cells that meet only at a corner one goes over a third for less than a tick.
          if (sides.length > 0 && !isWay) out.push(`from ${here} to ${now} on floor ${floor}`);
          crossed++;
          if (!now) break;
          here = now;
        }
        if (grilles.has(`${floor} ${cell}`)) barred++;
      }
    }
    expect(out).toEqual([]);
    expect(pushes).toBeGreaterThan(100);
    expect(crossed).toBeGreaterThan(25);
    expect(barred).toBeGreaterThan(5);
  });
});
