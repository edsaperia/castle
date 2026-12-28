import { beforeAll, describe, expect, it } from 'vitest';
import { createFollowCamera } from '../../src/player/followCamera';
import { figuresOf, pointsOf, walkWaySteps, type Picture } from './cameraWalk';
import { heistInHooks, type HeistCastle } from './heistCastles';

/** Which castles each of the two files walks: 4 in all, or as many as `CASTLES` says (`npm run camerawalk`, 12). */
export function seedsOf(file: number): number[] {
  const each = Math.ceil((Number(process.env.CASTLES) || 4) / 2);
  return Array.from({ length: each }, (_, i) => 100 + file * each + i);
}

/** The most ways a heist has; each is walked in a hook of its own. */
const WAYS = 12;
/** How many hooks each way is walked in. */
const PARTS = 3;

/**
 * The third-person camera indoors, along the ways of the heists of these castles (#201): it looks ahead, never steeply
 * down unless the player does; the animal does not hide what is straight ahead; and it neither jumps nor swings from side
 * to side. The figures are logged, `camera walk`, for the pull request's before and after.
 */
export function checkCameraWalksOf(seeds: readonly number[]) {
  const walks: Picture[][] = [];
  describe.each(seeds)('the camera along the ways of the heist of castle %i', (seed) => {
    let castle: HeistCastle;
    const own: Picture[][] = [];
    heistInHooks(seed, (made) => { castle = made; });
    // Each way walked over PARTS hooks, a share of its stretches in each: a long way took a third of a hook's minute.
    for (let k = 0; k < WAYS; k++) {
      let [steps, stretches, walked, isWalked]: [Generator<number, Picture[]>?, number?, number?, boolean?] = [];
      for (let part = 1; part <= PARTS; part++) beforeAll(() => {
        const beat = castle.plan.beats[k];
        if (!beat || isWalked) return;
        if (!steps) {
          const points = pointsOf(castle.graph, beat.route.path, castle.level);
          [steps, stretches, walked] = [walkWaySteps(castle.level, points, createFollowCamera(castle.level)), points.length - 1, 0];
        }
        while (part === PARTS || walked! < (stretches! * part) / PARTS) {
          const step = steps.next();
          if (step.done) { own.push(step.value); isWalked = true; return; }
          walked = step.value;
        }
      }, 60_000);
    }
    beforeAll(() => {
      walks.push(...own);
      console.log(`camera walk, castle ${seed}: ${JSON.stringify({ walks: own.length, ...figuresOf(own) })}`);
    });

    it('never looks more than 25° down with a wall close behind while the player looks level, or 32° down a stair', () => {
      expect(own.length).toBe(Math.min(WAYS, castle.plan.beats.length));
      expect(figuresOf(own).steepest).toBeLessThanOrEqual(25.01);
      expect(figuresOf(own).steepestDownhill).toBeLessThanOrEqual(32.01);
    });
  });

  describe(`the camera along the ways of the heists of castles ${seeds.join(', ')}, all together`, () => {
    it('walks far enough to count: thousands of pictures, most of them under a roof, hundreds with a wall close behind', () => {
      const figures = figuresOf(walks);
      console.log(`camera walk, castles ${seeds.join(', ')}: ${JSON.stringify({ walks: walks.length, ...figures })}`);
      expect(figures.pictures).toBeGreaterThan(5000 * seeds.length);
      expect(figures.roofed).toBeGreaterThan(figures.pictures / 2);
      expect(figures.tight).toBeGreaterThan(300 * seeds.length);
    });

    it('hides little of what is straight ahead with a wall close behind: a tenth on average, and more than half in under 2% of pictures', () => {
      const figures = figuresOf(walks);
      expect(figures.meanHidden).toBeLessThan(0.1);
      expect(figures.mostlyHidden).toBeLessThan(figures.tight * 0.02);
    });

    it('draws the animal: less than half of it in under a tenth of all pictures, for by doors and walls it was in a third', () => {
      expect(figuresOf(walks).faint).toBeLessThan(0.1);
    });

    it('neither jumps nor swings: it turns under 90°/s beyond the player in 99% of pictures, jumps in under 0.5%, and crosses sides seldom', () => {
      const figures = figuresOf(walks);
      expect(figures.turn99).toBeLessThan(90);
      expect(figures.jumps).toBeLessThan(figures.pictures * 0.005);
      expect(figures.swaps).toBeLessThan(walks.length);
    });
  });
}
