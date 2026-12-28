import { it } from 'vitest';
import * as THREE from 'three';
import { castleSolids, planFor } from '../../src/castle/createCastle';
import { dressCastle } from '../../src/castle/dressCastle';
import { settle } from '../../src/castle/wish';
import { castleNamed } from '../../src/campaign/castles';
import { buildNavGraph, clearJoins } from '../../src/guards/navigation';
import { wholePlan } from '../../src/heist/wholePlan';
import { createMeshLevel } from '../../src/player/meshLevel';
const IDS = ['mousehold', 'belfry-crag', 'houndsmoor', 'goosemere', 'bearbridge', 'owlscar', 'foxhall'];
for (const id of IDS) it(id, () => {
  for (const seed of [3, 5, 9]) {
    const planned = planFor(settle(castleNamed(id)!.recipe, seed), seed, true);
    const dressed = planned.dressed ?? dressCastle(planned.plan);
    const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), ...castleSolids(dressed)]);
    const graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000));
    const { plan } = wholePlan(dressed, level, graph)!;
    const links = plan.beats.flatMap((b, i) => (b.links ?? []).map((l) => `${i + 1}${b.who[0]}:${l.kind}>${l.beat + 1}`));
    const games = plan.beats.flatMap((b, i) => (b.game ? [`${i + 1}:${b.game.name}`] : []));
    const rounds = Math.max(...plan.beats.map((b) => b.round ?? 1));
    console.log(`KINDS ${id} ${seed} beats=${plan.beats.length} rounds=${rounds} links=[${links.join(' ')}] games=[${games.join(' ')}] kinds=[${plan.beats.map((b) => b.kind).join(',')}]`);
  }
}, 600_000);
