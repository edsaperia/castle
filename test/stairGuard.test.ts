// The guard on the landing of an open stairwell (src/minigames/evade/landing.ts, src/heist/stairGuard.ts): got past from the
// steps under his feet, in Owlscar and in Foxhall, and seen by whoever rides the lift.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { castleNamed } from '../src/campaign/castles';
import { heightOf, withCarriers } from '../src/castle/carriers';
import { planFor } from '../src/castle/createCastle';
import { dressCastle, type DressedCastle } from '../src/castle/dressCastle';
import { carriersIn, standLift } from '../src/castle/machines/lift';
import { standBeside } from '../src/castle/rideShot';
import { settle } from '../src/castle/wish';
import { GUARDS } from '../src/guards/tuning';
import { LIFT_GOES } from '../src/heist/liftLink';
import type { Beat, Plan } from '../src/heist/plan';
import { asLiftSets, guardOnStairs, meetsGuard } from '../src/heist/stairGuard';
import { startEvade } from '../src/minigames/evade/evade';
import { lengthOf, poseAt } from '../src/minigames/evade/round';
import { EVADE } from '../src/minigames/evade/measures';
import { isClearIn } from '../src/minigames/evade/sight';
import { taskOf } from '../src/minigames/evade/words';
import { NOTHING_ASKED } from '../src/minigames/frame';
import type { Level } from '../src/player/level';
import { placePlayer } from '../src/player/movement';
import { firstInHooks } from './helpers/firstCastle';
import { pagePlan, standOn, waysIn } from './helpers/pagePlan';
import { playEvade } from './helpers/playEvade';

interface Made { dressed: DressedCastle; level: Level; plan: Plan }
const meeting = ({ plan }: Made): Beat[] => plan.beats.filter(({ onStairs }) => onStairs);
/** Each castle once, for all that look through them. */
const looked = new Map<string, Made>();
function madeOf(id: string, seed: number): Made {
  const own = looked.get(`${id} ${seed}`);
  if (own) return own;
  const dressed = dressCastle(planFor(settle(castleNamed(id)!.recipe, seed), seed, true).plan);
  const { level, graph } = standOn(dressed);
  // The very plan that a player has, for with another way in Mouse would be sent elsewhere.
  const made = { dressed, level, plan: pagePlan(dressed, level, graph, waysIn(dressed, level, graph)) };
  looked.set(`${id} ${seed}`, made);
  return made;
}
/** Whom he is met by. By no castle's number (#386): twice in a day such a one became another castle, with nothing wrong. */
const BY_BOTH = { what: 'him met by Mouse on her way to her clock and by whoever rides the lift', is: (made: Made) => meeting(made).some(({ kind }) => kind === 'mend') && meeting(made).some(({ needs }) => needs.includes(LIFT_GOES)) };
const BY_ANY = { what: 'him met by somebody', is: (made: Made) => meeting(made).length > 0 && !BY_BOTH.is(made) };

describe.each([['owlscar', BY_BOTH, 1], ['owlscar', BY_BOTH, 2], ['owlscar', BY_ANY, 1], ['owlscar', BY_ANY, 2], ['foxhall', BY_ANY, 1], ['foxhall', BY_ANY, 2]] as const)('the guard on the landing, %s (%#)', (id, { what, is }, nth) => {
  let [dressed, level, plan] = [] as unknown as [DressedCastle, Level, Plan];
  firstInHooks({ what: `${what} (${id})`, least: nth, has: (seed) => { const made = madeOf(id, seed); return is(made) ? made : undefined; } }, (_, __, all) => { ({ dressed, level, plan } = all[nth - 1]); });
  const passing = (): Beat[] => plan.beats.filter(({ onStairs }) => onStairs);
  const watch = () => passing()[0].onStairs!.watch;
  /** Whether he notices whoever goes straight up, so many seconds after it opens. */
  const isNoticed = (after: number): boolean => {
    const { straight } = watch();
    const run = startEvade(watch(), level);
    const isUnsure = () => run.happenings.some(({ kind }) => kind === 'unsure');
    let gone = 0;
    for (let t = 0; t < 60 && !run.result && !isUnsure(); t += 1 / 60) {
      const { x, z, yaw } = run.player;
      while (gone < straight.length - 1 && Math.hypot(straight[gone].x - x, straight[gone].z - z) < 0.2) gone++;
      const [dx, dz] = t < after ? [0, 0] : [straight[gone].x - x, straight[gone].z - z];
      const far = Math.hypot(dx, dz) || 1;
      run.tick(1 / 60, { ...NOTHING_ASKED, right: (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / far, up: (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) / far });
    }
    return isUnsure();
  };

  it('is met by those who go up that stairwell, the same one by all of them, and by nobody in the first round', () => {
    expect(passing().length).toBeGreaterThan(0);
    for (const { onStairs, round } of passing()) {
      expect(onStairs!.watch).toBe(watch());
      expect(round).toBeGreaterThan(1);
    }
    // Mouse first, where the lift is hers to set going, and whoever rides it after her.
    if (is === BY_BOTH.is) expect(passing().slice(0, 2).map(({ who, needs }) => [who === 'mouse', needs.includes(LIFT_GOES)])).toEqual([[true, false], [false, true]]);
  });

  it('walks from the landing out through its door, and is waited for under his feet, on the steps', () => {
    const { guards, start, exit, period, hides } = watch();
    expect(guards).toHaveLength(1);
    const [landing, out] = guards[0].posts;
    expect(landing.y).toBeCloseTo(out.y, 1);
    expect(Math.hypot(landing.x - out.x, landing.z - out.z)).toBeGreaterThan(1.6);
    expect([start.y < landing.y - 0.5, exit.y > landing.y + 0.3]).toEqual([true, true]);
    expect(hides.some(({ y }) => y < landing.y)).toBe(true);
    expect(period).toBeCloseTo(lengthOf(guards[0]), 6);
  });

  it('comes in to be seen as it opens with a look up at him, and is there for whoever walks straight on', () => {
    const { guards: [guard], glance, begins } = watch();
    expect(glance.hasGuard).toBe(true);
    const { x, y, z } = poseAt(guard, begins + EVADE.looksFor);
    expect(isClearIn(level)(glance, { x, y: y + GUARDS.eyeHeight, z })).toBe(true);
    // Within a few seconds he is there.
    expect([1, 2, 3, 4].some((t) => { const at = poseAt(guard, begins + EVADE.looksFor + t); return Math.hypot(at.x - guard.posts[0].x, at.z - guard.posts[0].z) < 0.2; })).toBe(true);
    expect(isNoticed(EVADE.looksFor)).toBe(true);
  });

  it('is got past unseen by the way that was found, half a second late as well', () => {
    for (const late of [0, 0.5]) {
      const run = playEvade(startEvade(watch(), level), late);
      expect([run.result !== undefined, run.wentRound, run.timesCaught, run.happenings.some(({ kind }) => kind === 'unsure')], `${late} s late`).toEqual([true, false, 0, false]);
      expect(run.player.y).toBeGreaterThan(watch().guards[0].posts[0].y);
    }
  });

  it('notices whoever goes straight up without a thought, at a third of all moments or more', () => {
    const noticed = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((k) => isNoticed(3 + (k * watch().period) / 9));
    expect(noticed.length).toBeGreaterThanOrEqual(3);
  });

  it('is told of as on the landing, with the way on up the stairs', () => {
    expect(taskOf(watch(), undefined, 'straight ahead')).toBe('Past the guard on the landing, unseen, and on up the stairs.');
  });

  it('is met on the steps, and not from the lift as it goes by', () => {
    const { onStairs } = passing().at(-1)!;
    const { start } = watch();
    expect(meetsGuard(onStairs!, dressed, onStairs!.room, placePlayer(start.x, start.y, start.z, 0))).toBe(true);
    // Nor from a floor below or above him.
    for (const up of [-2, 2]) expect(meetsGuard(onStairs!, dressed, onStairs!.room, placePlayer(start.x, start.y + up, start.z, 0))).toBe(false);
    for (const carrier of carriersIn(dressed)) {
      standLift(dressed, 0);
      const inShaft = withCarriers(level, [carrier]);
      let isGoing = true;
      for (let t = 0; t < 30 && isGoing; t += 0.1) {
        const at = placePlayer(carrier.at.x, heightOf(carrier), carrier.at.z, 0);
        expect(meetsGuard(onStairs!, dressed, onStairs!.room, at)).toBe(false);
        expect(inShaft.surfaceBelow(at.x, at.z, at.y + 0.01, at.y - 0.01)).toBeDefined();
        carrier.ride.tick(0.1, { isOn: true, isUnder: false });
        isGoing = carrier.ride.moved < 1;
      }
      expect(carrier.ride.moved).toBe(1);
      standLift(dressed, 0);
    }
  });

  it('is in the picture, and on his landing, as a lift takes somebody up past him', () => {
    const { onStairs } = passing().at(-1)!;
    const [guard] = watch().guards;
    const [him] = guard.posts;
    for (const carrier of carriersIn(dressed)) {
      const { at } = carrier;
      const place = standBeside(level, carrier, him)!;
      const seen = [-2, -1, 0, 1, 2].filter((k) => {
        // By a camera that looks at the rider, whose picture is 60° high.
        const camera = new THREE.PerspectiveCamera(60, 844 / 390, 0.01, 100);
        camera.position.set(place.x, place.y, place.z);
        camera.lookAt(at.x, him.y + k * 0.3 + 0.55, at.z);
        camera.updateMatrixWorld();
        const head = new THREE.Vector3(him.x, him.y + 0.4, him.z);
        const [far, way] = [camera.position.distanceTo(head), head.clone().sub(camera.position).normalize()];
        const on = head.project(camera);
        return Math.abs(on.x) < 1 && Math.abs(on.y) < 1 && on.z < 1 && !level.cast!(place.x, place.y, place.z, way.x, way.y, way.z, far - 0.05);
      });
      expect(seen).toHaveLength(5);
      // He has just come on to it as the lift is there.
      const begins = asLiftSets(onStairs!, at.y, 0.55);
      const [there] = guardOnStairs(onStairs!, begins + (him.y - at.y) / 0.55);
      expect([Math.hypot(there.x - him.x, there.z - him.z), there.speed]).toEqual([0, 0]);
    }
  });

  it('goes his round while nobody plays with him, never with a jump', () => {
    const { onStairs } = passing()[0];
    let last = guardOnStairs(onStairs!, 0)[0];
    for (let t = 0.1; t < watch().period * 2; t += 0.1) {
      const [now] = guardOnStairs(onStairs!, t);
      expect(Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z)).toBeLessThan(0.1);
      last = now;
    }
  });
});
