import { describe, expect, it } from 'vitest';
import type { Course } from '../src/minigames/tray/course';
import { anyCourse, courseOn } from '../src/minigames/tray/place';
import type { LaidTray } from '../src/minigames/tray/onPage';
import { startTray } from '../src/minigames/tray/run';
import { NOTHING_ASKED } from '../src/minigames/frame';
import { rideFrom, seekRide } from '../src/heist/ride';
import { leavingBeats } from '../src/heist/rounds';
import { heistInHooks, type HeistCastle } from './helpers/heistCastles';
import { sledger } from './helpers/sledgers';

const played = <Found>(search: Generator<void, Found>): { found: Found; longest: number; took: number } => {
  let [longest, took] = [0, 0];
  for (;;) {
    const from = performance.now();
    const { done, value } = search.next();
    longest = Math.max(longest, performance.now() - from);
    took += performance.now() - from;
    if (done) return { found: value, longest, took };
  }
};

for (const seed of [1, 2, 3, 9]) {
  describe(`the ways down of the heist’s castle ${seed}`, () => {
    let castle: HeistCastle;
    const courses: { name: string; course: Course }[] = [];
    heistInHooks(seed, (own) => { castle = own; });
    it('has one by itself, and one on Dog’s way out from the end', () => {
      const alone = played(anyCourse(castle.dressed, castle.level, seed));
      expect(alone.found).toBeDefined();
      courses.push({ name: 'alone', course: alone.found! });
      const home = castle.plan.waysOut!.filter(({ who }) => who === 'dachshund').at(-1)!;
      const out = played(courseOn(castle.level, castle.graph, home.route.path));
      expect(out.found).toBeDefined();
      courses.push({ name: 'out', course: out.found! });
      if (process.env.STATS) console.log(`alone ${alone.took.toFixed(0)} ms (${alone.longest.toFixed(0)}), out ${out.took.toFixed(0)} ms (${out.longest.toFixed(0)})`);
    });
    it('is found for the heist in Dog’s beat out, beginning in a room on her way', () => {
      const guide = { graph: castle.graph, storeys: castle.dressed.storeys, names: castle.names };
      const last = Math.max(...castle.plan.beats.map((beat) => beat.round ?? 1));
      const outs = leavingBeats(castle.plan, last, 'dachshund', guide, 3);
      const plan = { ...castle.plan, beats: [...castle.plan.beats, ...outs] };
      const sought = seekRide(plan, castle.graph, castle.level, castle.plan.beats.length)!;
      expect(plan.beats[sought.beat]).toMatchObject({ who: 'dachshund', kind: 'out' });
      const game = played(sought.search).found!;
      expect(game).toMatchObject({ name: 'tray', isRough: true });
      expect(plan.beats[sought.beat].route.path.map((id) => castle.graph.room[id])).toContain(game.room);
      // Whoever has walked on while it was looked for has the rest of it, from where they are; and nobody who is nowhere near it.
      const { course } = game.laid as LaidTray;
      const on = course.points[20];
      const rest = rideFrom(game, on, 'the next room');
      if (rest) expect((rest.laid as LaidTray).course.points[0]).toEqual(on);
      expect(rideFrom(game, { ...on, x: on.x + 9 }, 'elsewhere')).toBeUndefined();
      expect(rideFrom(game, on, game.room)).toBe(game);
    });
    it('are clear of the stone all the way, and can be ridden down', () => {
      for (const { name, course } of courses) {
        course.points.forEach(({ x, y, z }, i) => expect(castle.level.nearest(x, z, y + 0.48, y + 0.55, 0.075), `${name}, ${i}`).toBeUndefined());
        for (const round of [1, 3, 5] as const) {
          const run = startTray(course, round, seed);
          const asks = sledger(run);
          let fastest = 0;
          for (let k = 0; k < 60 * 150 && !run.result; k++) { run.tick(1 / 60, { ...NOTHING_ASKED, ...asks() }); fastest = Math.max(fastest, run.pace); }
          expect(run.result, name).toBeDefined();
          if (process.env.STATS) console.log(`${name} round ${round}: ${(course.length * 2).toFixed(0)} m down ${(course.drops * 2).toFixed(0)} m, ${run.took.toFixed(0)} s of ${run.par}, loot ${run.loot}, jars ${run.smashed.size} of ${run.things.filter(({ kind }) => kind === 'jar').length}, barrels ${run.things.filter(({ kind }) => kind === 'barrels').length}, hits ${run.hits}, fastest ${(fastest * 2).toFixed(1)} m/s, ${run.result?.grade}`);
          expect(run.hits, `${name}, round ${round}`).toBe(0);
          if (round > 1) expect(run.things.some(({ kind }) => kind === 'barrels'), `${name}, round ${round}`).toBe(true);
        }
      }
    });
  });
}
