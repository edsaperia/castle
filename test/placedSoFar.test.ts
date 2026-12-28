// The plan as it stands after each step of placing the scenes (src/heist/watches.ts, `placeScenes`), which the page gives
// to the beats still to be played before the last of it is placed, for a slow phone (#267).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { castleSolids } from '../src/castle/createCastle';
import { dressCastle } from '../src/castle/dressCastle';
import { buildNavGraph, clearJoins } from '../src/guards/navigation';
import { planFromAnswer } from '../src/heist/fromAnswer';
import { nameRooms } from '../src/heist/places';
import type { Plan } from '../src/heist/plan';
import { placeScenes, withScenes } from '../src/heist/watches';
import { createMeshLevel } from '../src/player/meshLevel';
import { firstCastleInHooks } from './helpers/firstCastle';

interface Placed { soFar: Plan[]; end: Plan; all: Plan }

describe('the scenes, placed a step at a time', () => {
  let placed: Placed;
  firstCastleInHooks({ what: 'a plan with a minigame', id: 'belfry-crag', has: ({ plan: made, dressed: own }): Placed | undefined => {
    const dressed = own ?? dressCastle(made);
    const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
    const graph = buildNavGraph(dressed.storeys);
    while (!clearJoins(graph, level)(1000));
    const before = planFromAnswer(dressed, graph, level)!.plan;
    const names = nameRooms(dressed);
    const placing = placeScenes(before, dressed, level, names, graph);
    const soFar: Plan[] = [];
    for (;;) {
      const { done, value } = placing.next();
      if (done) return value.beats.some(({ game }) => game) ? { soFar, end: value, all: withScenes(before, dressed, level, names, graph) } : undefined;
      if (value) soFar.push(value);
    }
  } }, (found) => { placed = found; });

  it('gives the plan as it stands before the end, with a minigame in it already', () => {
    expect(placed.soFar.length).toBeGreaterThan(0);
    expect(placed.soFar.some(({ beats }) => beats.some(({ game }) => game))).toBe(true);
  });

  it('never takes a minigame away from a beat once it has one, and ends as it does all at once', () => {
    for (const [k, plan] of placed.soFar.entries()) for (const [i, { game }] of plan.beats.entries()) {
      if (!game) continue;
      for (const later of [...placed.soFar.slice(k + 1), placed.end]) expect(later.beats[i].game, `beat ${i}, after step ${k}`).toBeDefined();
    }
    expect(placed.end).toEqual(placed.all);
  });
});
