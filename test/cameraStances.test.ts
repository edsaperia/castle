// What somebody sees who has never seen the castle: stopped anywhere on a spiral stair, facing any way, the next steps and
// their own animal; and with the camera's place in the stone, the room they stand in. In a real castle.
import { describe, expect, it } from 'vitest';
import { spiralsOf } from '../src/castle/pieceLevel';
import { sightBy, sightlinesOf, standsAt } from '../src/castle/sight';
import { isIndoors } from '../src/castle/storeys';
import { TALL } from '../src/crew/tall';
import { createFollowCamera, type FollowView } from '../src/player/followCamera';
import { EYE_HEIGHT } from '../src/player/measures';
import { indoors } from './helpers/cameraIndoors';
import { bodyHides, HALF_HIGH, HALF_WIDE, isSeenPast } from './helpers/cameraWalk';
import { firstHeistInHooks, type HeistCastle } from './helpers/heistCastles';

/** So far from the middle one walks, and so far round, in radians, are the next steps. */
const [OUT, NEXT] = [0.62, [0.7, 0.9, 1.1, 1.3]];
/** Which ways one faces, in eighths of a turn to the left from straight out to the wall. */
const FACES = [0, 1, 2, 3, 4, 5, 6, 7];

/** Where in the picture a place is, from -1 to 1 across and up; none behind the camera. */
function placeIn(seen: FollowView, [px, py, pz]: readonly number[]): readonly [number, number] | undefined {
  const [dx, dy, dz] = [px - seen.x, py - seen.y, pz - seen.z];
  const [ahead, right] = [-Math.sin(seen.yaw) * dx - Math.cos(seen.yaw) * dz, Math.cos(seen.yaw) * dx - Math.sin(seen.yaw) * dz];
  const [along, up] = [ahead * Math.cos(seen.pitch) + dy * Math.sin(seen.pitch), dy * Math.cos(seen.pitch) - ahead * Math.sin(seen.pitch)];
  return along > 0 ? [right / along / Math.tan(HALF_WIDE), up / along / Math.tan(HALF_HIGH)] : undefined;
}
/** Well in it: off its edges, and not under the thumb's stick at its lower left. */
const isWellIn = (at: readonly [number, number] | undefined) => at !== undefined && Math.abs(at[0]) < 0.9 && Math.abs(at[1]) < 0.95 && !(at[0] < -0.62 && at[1] < -0.25);

describe('the camera of a castle with spiral stairs', () => {
  let castle!: HeistCastle;
  firstHeistInHooks({ what: 'two spiral stairs or more', mayHave: ({ stairs }) => stairs.filter(({ kind }) => kind === 'spiral').length > 1, has: (made) => made }, (made) => { castle = made; });

  /** The share of stances on the steps from which the picture shows half of the next steps or more well in it, on the way they are to go or either way, and the animal from its feet to its head. */
  function shown(tall: number, on: 1 | -1 | undefined, faces: readonly number[]): number {
    const { level } = castle;
    let [tried, seenBoth] = [0, 0];
    for (const { at: [cx, cz], foot, floor } of spiralsOf(castle.dressed).slice(0, 2)) for (const angle of [0.2, 1.7, 3.2, 4.7]) {
      const [x, z] = [cx + OUT * Math.cos(angle), cz - OUT * Math.sin(angle)];
      const y = level.surfaceBelow(x, z, foot + floor + 0.3, foot + 0.15);
      // On the steps, and not on a landing.
      if (y === undefined || y > foot + floor - 0.15) continue;
      const stepsOn = (way: number) => NEXT.flatMap((round) => {
        const [px, pz] = [cx + OUT * Math.cos(angle + way * round), cz - OUT * Math.sin(angle + way * round)];
        const step = level.surfaceBelow(px, pz, y + (way < 0 ? 0.1 : 0.7), y - (way < 0 ? 0.7 : 0.1));
        return step === undefined ? [] : [[px, step + 0.02, pz]];
      });
      for (const face of faces) {
        const eye = { x, y: y + EYE_HEIGHT, z, yaw: Math.atan2(-Math.cos(angle), Math.sin(angle)) + (face * Math.PI) / 4, pitch: 0 };
        const camera = createFollowCamera(level);
        [camera.tall, camera.on] = [tall, on];
        let seen!: FollowView;
        for (let k = 0; k < 40; k++) seen = camera.follow(eye, 1 / 30);
        const from = [seen.x, seen.y, seen.z];
        const shows = (way: number) => {
          const steps = stepsOn(way);
          return steps.length > 0 && steps.filter((step) => isWellIn(placeIn(seen, step)) && isSeenPast(level, from, step, [x, eye.y, z]) && !bodyHides(from, step, [x, y - (TALL.fox - tall), z])).length >= steps.length / 2;
        };
        tried++;
        // From its feet up: one cut off at the waist stood before the steps.
        const isWhole = [0.05, 0.85].every((over) => { const at = placeIn(seen, [x, y + over * tall, z]); return at && Math.abs(at[0]) < 0.9 && Math.abs(at[1]) < 1.02; });
        if (isWhole && (on ? shows(on) : shows(1) || shows(-1)) && indoors(level, eye, seen, tall).animal > 1 / 3) seenBoth++;
      }
    }
    expect(tried).toBeGreaterThan(3 * faces.length);
    return seenBoth / tried;
  }

  // Three to six tries at each spiral stair (#161): of eight ways to face, some three in five showed both.
  it.each(Object.entries(TALL))('shows the next steps, and the animal on them, whichever way %s faces on a spiral stair', (_, tall) => {
    expect(shown(tall, undefined, FACES)).toBeGreaterThan(0.95);
  });
  it.each(Object.entries(TALL))('shows the steps on the way that %s is to go, up or down, unless they face right back the other way', (_, tall) => {
    expect(shown(tall, 1, FACES.filter((face) => face !== 6))).toBeGreaterThan(0.9);
    expect(shown(tall, -1, FACES.filter((face) => face !== 2))).toBeGreaterThan(0.9);
  });

  // The castle was gone, with the sky behind, at a door in Foxhall (#541).
  it('draws the room that whoever is played stands in, wherever the camera is taken to be: in the stone, or out past the wall', () => {
    const { graph, dressed: { storeys } } = castle;
    const sightlines = sightlinesOf(castle.dressed);
    let [tried, lost] = [0, 0];
    for (let node = 0; node < graph.x.length && tried < 1500; node += 7) {
      const [x, y, z] = [graph.x[node], graph.height[node], -graph.y[node]];
      const own = storeys.under(x, y, z);
      if (!isIndoors(own)) continue;
      const yaw = node % 6;
      const view = { x: x + Math.sin(yaw) * 1.4, y: y + EYE_HEIGHT + 0.2, z: z + Math.cos(yaw) * 1.4, yaw, pitch: -0.12 };
      const facing = { middle: yaw + Math.PI / 2, half: HALF_WIDE + 0.3 };
      tried++;
      if (!sightlines.from(view.x, -view.z, standsAt(view), view.y, facing).rooms.has(own.id)) lost++;
      expect(sightBy(sightlines, storeys, view, { x, y: y + EYE_HEIGHT, z }, facing).rooms.has(own.id)).toBe(true);
    }
    // By the camera's own cell alone, it would have been gone in some of them.
    expect(tried).toBeGreaterThan(200);
    expect(lost).toBeGreaterThan(5);
  });
});
