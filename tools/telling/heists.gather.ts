// OUT=<folder> [CASTLE=mousehold] [SEEDS=3,5] npx vitest run --config tools/telling/vitest.config.ts
// Writes out whole heists of the campaign as a player hears them told (src/heist/telling/), scene by scene from first to last,
// to be read. About 20 s a castle: one CASTLE at a time, and several go side by side.
import { mkdirSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { it } from 'vitest';
import { CASTLES } from '../../src/campaign/castles';
import { castleSolids, planFor } from '../../src/castle/createCastle';
import { dressCastle } from '../../src/castle/dressCastle';
import { settle } from '../../src/castle/wish';
import { buildNavGraph, clearJoins } from '../../src/guards/navigation';
import { tellerAt } from '../../src/heist/alone';
import { labelOf } from '../../src/heist/crewNames';
import { nameRooms } from '../../src/heist/places';
import { tellingOf } from '../../src/heist/telling/telling';
import { wholePlan } from '../../src/heist/wholePlan';
import { createMeshLevel } from '../../src/player/meshLevel';

const { CASTLE, SEEDS = '3,5,9', OUT = 'telling-lines' } = process.env;
mkdirSync(OUT, { recursive: true });
for (const castle of CASTLES) if (!CASTLE || CASTLE === castle.id) for (const seed of SEEDS.split(',').map(Number)) it(`${castle.name}, seed ${seed}`, () => {
  const planned = planFor(settle(castle.recipe, seed), seed, true);
  const dressed = planned.dressed ?? dressCastle(planned.plan);
  const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
  const graph = buildNavGraph(dressed.storeys);
  while (!clearJoins(graph, level)(1000));
  const { plan } = wholePlan(dressed, level, graph)!;
  const names = nameRooms(dressed);
  const lines = [`${castle.name}, seed ${seed}`];
  for (let i = 0; i < plan.beats.length;) {
    if (i > 0 && plan.beats[i].round !== plan.beats[i - 1].round) lines.push('  (the offer: leave, or go deeper)');
    const { beats, who, phrases, later } = tellingOf(plan, i, names, graph);
    const tells = tellerAt(plan, i);
    lines.push(`${labelOf(who)}: ${phrases.map(({ words }) => tells(words)).join(' ')}`, ...(later.length ? [`  (as they come to it: ${later.map(({ words }) => tells(words)).join(' ')})`] : []));
    i = beats.at(-1)! + 1;
  }
  writeFileSync(`${OUT}/${castle.id}-${seed}.txt`, `${lines.join('\n')}\n`);
});
