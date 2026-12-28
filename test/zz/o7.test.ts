import * as THREE from 'three';
import { it } from 'vitest';
import { castleNamed } from '../../src/campaign/castles';
import { castleSolids, planFor } from '../../src/castle/createCastle';
import { dressCastle } from '../../src/castle/dressCastle';
import { settle } from '../../src/castle/wish';
import { buildNavGraph, clearJoins } from '../../src/guards/navigation';
import { dogsWorkIn } from '../../src/heist/dogsWork';
import { planFromAnswer } from '../../src/heist/fromAnswer';
import { createMeshLevel } from '../../src/player/meshLevel';
it('o7', () => {
  const dressed = dressCastle(planFor(settle(castleNamed('owlscar')!.recipe, 7), 7, true).plan);
  const level = createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -0.02, 0), ...castleSolids(dressed)]);
  const graph = buildNavGraph(dressed.storeys); while (!clearJoins(graph, level)(1000));
  const bare = planFromAnswer(dressed, graph, level)!.plan;
  console.log('BEATS', bare.beats.map((b, i) => `${i}:${b.who}${b.game ? '/' + b.game.name : ''}`).join(' '));
  const w = dogsWorkIn(bare, dressed.storeys, graph);
  console.log('WORK', w ? `${w.dogBeat}>${w.forBeat} ${w.room} longer ${w.longer}` : 'none');
}, 300000);
