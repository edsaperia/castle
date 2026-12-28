import { beforeAll, it } from 'vitest';
import * as THREE from 'three';
import { castleSolids, planFor } from '../src/castle/createCastle';
import { dressCastle } from '../src/castle/dressCastle';
import { settle } from '../src/castle/wish';
import { castleNamed } from '../src/campaign/castles';
import { createFollowCamera, freeShare } from '../src/player/followCamera';
import { createMeshLevel } from '../src/player/meshLevel';
import { withPieces, piecesOf } from '../src/castle/pieceLevel';
import { swingOn, spiralUnder } from '../src/player/winding';
import type { Level } from '../src/player/level';
let level: Level;
beforeAll(() => { const d = dressCastle(planFor(settle(castleNamed('mousehold')!.recipe, 7), 7, true).plan); level = withPieces(createMeshLevel([new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, -.02, 0), ...castleSolids(d)]), piecesOf(d)); }, 60000);
it('x', () => {
  for (const [n, x, y, z, yaw] of [[7, 11.414, 4, -.584, 4.44], [43, 8.988, 1.998, 1.534, -1.179], [46, 9.054, 0, 1.857, .466], [21, 10.382, 2.01, .297, 2.499], [22, 10.382, 2.01, .297, 1.976], [28, 8.354, 2, .964, 2.849], [31, 7.398, 2, 4.046, 2.849], [49, 7.894, 0, .47, 1.749]] as const) {
    const eye = { x, y: y + .8, z, yaw, pitch: 0 }; const cam = createFollowCamera(level); let s = cam.follow(eye, 0); for (let k = 0; k < 60; k++) s = cam.follow(eye, 1 / 60);
    const room = (sw: number, up: number) => { const a = yaw + sw, b = 1.4; return (2.8 * freeShare(level.pastLeaves ?? level, [x, eye.y - .025, z], [Math.sin(a) * b * Math.cos(up), b * Math.sin(up), Math.cos(a) * b * Math.cos(up)])).toFixed(1); };
    const sp = spiralUnder(level, { x, y, z });
    console.log('S', n, 'd', (2 * s.distance).toFixed(2), 'place', s.place, 'body', s.body?.toFixed(2), s.isFirstPerson, sp ? `spiral swing ${swingOn(sp, eye, 0).toFixed(2)} r ${Math.hypot(x - sp.at[0], z - sp.at[1]).toFixed(2)}` : '', [-1.2, -.9, -.6, -.3, 0, .3, .6, .9, 1.2].map((w) => `${w}:${room(w, .15)}/${room(w, .5)}`).join(' '));
  }
}, 60000);
