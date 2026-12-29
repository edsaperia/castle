import { beforeAll, describe, expect, it } from 'vitest';
import { echo } from '../src/heist/games/echo';
import { swing } from '../src/heist/games/swing';
import { swoop } from '../src/heist/games/swoop';
import { placeRough } from '../src/heist/games';
import type { HeistGame } from '../src/heist/games/game';
import type { Beat } from '../src/heist/plan';
import { HELD, pressed } from '../src/minigames/pressed';
import { NOTHING_ASKED, type Touch } from '../src/minigames/frame';
import type { Playing, Spot } from '../src/minigames/minigame';
import type { Course as EchoCourse } from '../src/minigames/echo/course';
import { echoing } from '../src/minigames/echo/onPage';
import type { Course } from '../src/minigames/swing/course';
import { along } from '../src/minigames/way';
import { swinging } from '../src/minigames/swing/onPage';
import type { Hall } from '../src/minigames/swoop/hall';
import { swooping } from '../src/minigames/swoop/onPage';
import { onPicture } from '../src/minigames/swoop/picture';
import { metres } from '../src/scale';
import { firstHeistInHooks, type HeistCastle } from './helpers/heistCastles';

const TICK = 1 / 60;

interface Flown { castle: HeistCastle; beats: Record<string, Beat> }
/** The first two castles that have a place for each of his games. */
let flown: readonly Flown[];
firstHeistInHooks({ what: 'a place for each of Bat’s rough games', least: 2, among: 30, has: (castle): Flown | undefined => {
  const beats: Record<string, Beat> = {};
  for (const game of [swoop, swing, echo] as HeistGame[]) {
    const search = placeRough(castle.plan, castle.plan, castle.dressed, castle.level, castle.names, { games: [game], graph: castle.graph });
    let step = search.next();
    while (!step.done) step = search.next();
    const own = step.value.beats.find((beat) => beat.game?.name === game.name);
    if (!own) return undefined;
    beats[game.name] = own;
  }
  return { castle, beats };
} }, (_, __, all) => { flown = all; });

describe.each([0, 1])('Bat’s rough games in a heist, the one %i after the first that has all three', (nth) => {
  let { castle, beats } = {} as Flown;
  beforeAll(() => { ({ castle, beats } = flown[nth]); });

  /** Whether anything is between the eye and a place. */
  function isHidden(from: { x: number; y: number; z: number }, x: number, y: number, z: number) {
    const [dx, dy, dz] = [x - from.x, y - from.y, z - from.z];
    const far = Math.hypot(dx, dy, dz);
    return (castle.level.cast!(from.x, from.y, from.z, dx / far, dy / far, dz / far, far)?.distance ?? Infinity) < far - metres(0.15);
  }
  /** That he is seen as he bows, stands on the floor, and then faces the way he goes on. */
  function bows(playing: Playing, during: boolean[]) {
    expect(during.length).toBeGreaterThan(30);
    expect(during.filter(Boolean)).toHaveLength(0);
    const { x, y, z, yaw } = playing.body;
    const ends: Spot = playing.ends;
    expect(Math.hypot(x - ends.x, z - ends.z)).toBeLessThan(0.01);
    expect(castle.level.surfaceBelow(x, z, y + 0.3, y - 0.3)).toBeDefined();
    expect(yaw).toBeCloseTo(ends.yaw, 5);
  }

  it('the swing goes along his own way, from its room on, and he is hardly ever out of sight', () => {
    const beat = beats.swing;
    const course = beat.game!.laid as Course;
    const { x: xs, y: ys, room } = castle.graph;
    const own = beat.route.path.filter((node) => Math.abs(xs[node] - course.start.x) < 1e-6 && Math.abs(-ys[node] - course.start.z) < 1e-6);
    expect(own.map((node) => room[node])).toContain(beat.game!.room);
    // Never far from the way that one walks.
    for (let s = 0; s < course.length; s += 1) {
      const { x, z } = along(course, s);
      expect(Math.min(...beat.route.path.map((node) => Math.hypot(xs[node] - x, -ys[node] - z)))).toBeLessThan(1.3);
    }
    const playing = swinging(course, castle.level);
    const { run } = playing;
    let [good, hidden, all] = [0, 0, 0];
    const bow: boolean[] = [];
    while (!run.result && run.time < 60) {
      good = run.ahead?.isGood ? good + TICK : 0;
      // By the button on the thing itself, for as long as there is one.
      const holds = run.doing === 'hangs' ? good <= 0.12 : run.doing === 'flies' ? run.isNear : true;
      const [grip] = playing.deeds!;
      playing.tick(TICK, { ...NOTHING_ASKED, ...(holds && grip && { deeds: pressed(playing.deeds!, grip.id, HELD) }) });
      const eye = playing.camera(TICK);
      const { x, z } = along(course, run.s);
      const isIt = isHidden(eye, x, course.floor + metres(run.y), z);
      all++;
      if (isIt) hidden++;
      if (run.doing === 'bows' && run.time - run.since > 0.4) bow.push(isIt);
    }
    expect(run.result).toMatchObject({ grade: 'well', mistakes: 0 });
    expect(hidden / all).toBeLessThan(0.12);
    bows(playing, bow);
  });

  it('the echo shows all that its cry rings in the picture, and he is hardly ever out of sight', () => {
    const course = beats.echo.game!.laid as EchoCourse;
    const playing = echoing(course, castle.level);
    const { run } = playing;
    let [hidden, all, isLow] = [0, 0, false];
    const bow: boolean[] = [];
    while (!run.result && run.time < 90) {
      const thing = course.things[run.next];
      if (thing && thing.s - run.s < 2) isLow = thing.hangs;
      playing.tick(TICK, { ...NOTHING_ASKED, isHeld: isLow });
      const eye = playing.camera(TICK);
      const { x, z } = along(course, run.s);
      const isIt = isHidden(eye, x, course.floor + metres(run.y), z);
      all++;
      if (isIt) hidden++;
      if (run.doing === 'bows' && run.time - run.since > 0.4) bow.push(isIt);
      run.rang.forEach((at, i) => {
        if (at === undefined || run.passed[i] || Math.abs(run.time - at - 0.3) > TICK) return;
        const seen = onPicture(eye, { ...along(course, course.things[i].s), y: course.floor + metres(1.7) });
        expect(Math.abs(seen.x), `${i}`).toBeLessThan(844 / 390);
      });
    }
    expect(run.result).toMatchObject({ grade: 'well', mistakes: 0 });
    expect(hidden / all).toBeLessThan(0.12);
    bows(playing, bow);
  });

  it('the swoop is flown by one finger on the picture, and his bow is seen', () => {
    const hall = beats.swoop.game!.laid as Hall;
    const playing = swooping(hall, castle.level);
    const { run, over } = playing;
    const finger = (kind: Touch['kind'], at: { x: number; z: number }) => {
      const { x, y } = onPicture(over, { ...at, y: hall.y });
      playing.tick(TICK, { ...NOTHING_ASKED, touches: [{ kind, id: 1, x, y, isFinger: true }] });
    };
    finger('down', hall.start);
    for (const at of hall.best) finger('move', at);
    finger('up', hall.best.at(-1)!);
    expect(run.doing).toBe('flies');
    const bow: boolean[] = [];
    while (!run.result && run.time < 60) {
      playing.tick(TICK, NOTHING_ASKED);
      const eye = playing.camera(TICK);
      const { x, y, z } = playing.body;
      if (run.doing === 'bows' && run.time - run.since > 0.4) bow.push(isHidden(eye, x, y + metres(0.8), z));
    }
    expect(run.lit.some(Boolean)).toBe(false);
    bows(playing, bow);
  });
});
