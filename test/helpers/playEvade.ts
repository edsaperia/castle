// Somebody who plays the scene past the guards by a script: along the way that was found, so many seconds late, by the stick.
import type { EvadeRun } from '../../src/minigames/evade/evade';
import type { Watch } from '../../src/minigames/evade/place';

const TICK = 1 / 60;
/** The pace the found way is walked at: nine tenths of 1.4 m/s, in grid units of 2 m. Written out, for the browser checks load this file as it is. */
const PACE = 0.63;

/** Where the found way has them, `time` seconds after it is begun. */
export function placeAt({ way }: Watch, time: number): { x: number; z: number } {
  const next = way.findIndex(({ at }) => at > time);
  if (next === 0) return way[0];
  if (next < 0) return way.at(-1)!;
  const [a, b] = [way[next - 1], way[next]];
  // It is stood at until it is time to go on to the next, and that is walked at the walking pace.
  const takes = Math.hypot(b.x - a.x, b.z - a.z) / PACE || 1;
  const k = Math.max(0, 1 - (b.at - time) / takes);
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
}

/** What the stick asks for, to be where the way has them. It is begun with the guards' second round, for the first opens with a look at the way out. */
export function stickFor(run: Pick<EvadeRun, 'watch' | 'time' | 'player'>, late: number): { right: number; up: number } {
  const { x, z, yaw } = run.player;
  const to = placeAt(run.watch, run.time - late - run.watch.period + 0.15);
  const [dx, dz] = [(to.x - x) * 5, (to.z - z) * 5];
  const size = Math.max(1, Math.hypot(dx, dz));
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  return { right: (dx * cos - dz * sin) / size, up: (-dx * sin - dz * cos) / size };
}

/** Plays it to its end, or for as long as three rounds and the way. */
export function playEvade(run: EvadeRun, late = 0): EvadeRun {
  const most = run.watch.period * 4 + run.watch.way.at(-1)!.at + late;
  while (!run.result && run.time < most) run.tick(TICK, { ...stickFor(run, late), press: false, isHeld: false });
  return run;
}

interface Page { evaluate<A>(act: (asked: A) => void, asked: A): Promise<void> }

/** The same in the castle's page, for the browser checks, looking the way they go. With `straight`, they walk on with no thought of the guards, up to one who is near, and stand still as soon as one notices them. */
export const playEvadeOut = (page: Page, straight = false): Promise<void> => page.evaluate((straight) => {
  const { playing } = (window as any).castleChecks.minigames;
  const { run } = playing;
  const tick = playing.tick;
  const { exit, out } = run.watch;
  // One who has his dinner, or whose fountain has stopped, stays where he is for half an hour: there is no second round to wait for, and they walk by behind him.
  const isStaying = !straight && run.watch.period > 600;
  const way = straight || isStaying ? [...run.watch.straight, { ...exit, x: exit.x + out.x, z: exit.z + out.z }] : run.watch.way;
  const pace = 0.63;
  let [gone, caught] = [0, 0];
  playing.tick = (seconds: number) => {
    const { x, z, yaw } = run.player;
    // With the guards' second round: the first opens with a look at the way out.
    const time = run.time - run.watch.period + 0.15;
    let to = way.at(-1);
    if (straight || isStaying) {
      // Put back, they begin again from there.
      if (run.timesCaught !== caught) [gone, caught] = [way.findIndex((one: { x: number; z: number }) => Math.hypot(one.x - x, one.z - z) < 1), run.timesCaught];
      while (gone < way.length - 1 && Math.hypot(way[gone].x - x, way[gone].z - z) < 0.2) gone++;
      to = way[gone];
      // And right up to a guard who is near: past his back they can come through unseen, by when they set out and which way the doors hang.
      const near = !isStaying && run.guards.find((one: { x: number; y: number; z: number }) => Math.hypot(one.x - x, one.z - z) < 2 && Math.abs(one.y - run.player.y) < 0.6);
      if (near) to = near;
    } else {
      const next = way.findIndex(({ at }: { at: number }) => at > time);
      if (next === 0) to = way[0];
      else if (next > 0) {
        const [a, b] = [way[next - 1], way[next]];
        const k = Math.max(0, 1 - (b.at - time) / (Math.hypot(b.x - a.x, b.z - a.z) / pace || 1));
        to = { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
      }
    }
    // With no thought of the guards, until one of them notices: then they stand stock still in his light.
    // And while one looks round with his mouth full, he sees only what moves.
    if ((straight && run.guards.some(({ state }: { state: string }) => state !== 'patrolling')) || run.isLookingRound) to = { x, z };
    const [dx, dz] = [(to.x - x) * 5, (to.z - z) * 5];
    const size = Math.max(1, Math.hypot(dx, dz));
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    // They look where they go; and while they wait, at the nearest guard.
    const looks = Math.hypot(dx, dz) > 0.5 ? { x: x + dx, z: z + dz } : run.guards.reduce((best: any, one: any) => (Math.hypot(one.x - x, one.z - z) < Math.hypot(best.x - x, best.z - z) ? one : best));
    const want = Math.atan2(x - looks.x, z - looks.z) - yaw;
    const turn = Math.atan2(Math.sin(want), Math.cos(want));
    tick.call(playing, seconds, { right: (dx * cos - dz * sin) / size, up: (-dx * sin - dz * cos) / size, press: false, isHeld: false, turnLeft: turn * Math.min(1, seconds * 3) });
  };
}, straight);
