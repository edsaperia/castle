// The guards on the page, while the prototypes are on: set going in each castle once it can be walked in, moved with the
// player, and a "Caught!" when one lays hands on them. Their drawing is the `guards` feature's (live.ts joins the two).
import type { OpenCastle } from '../castle/createCastle';
import { isIndoors } from '../castle/storeys';
import type { Player } from '../player/movement';
import type { PrototypeMode } from '../prototypes/mode';
import { TARGETS } from '../prototypes/hits';
import type { Sky } from '../sky/sky';
import { createGuards, type GuardBody, type Guards } from './guards';
import { setGuardsInPlay } from './live';
import { buildNavGraph, clearJoins, type NavGraph } from './navigation';
import { planPatrols } from './patrols';
import { daylightOf, lightOnPlayer, type Place } from './senses';
import { GUARDS } from './tuning';
import './guards.css';

export interface GuardsPlay {
  /** A castle that can be walked in now, under its sky. */
  open(castle: OpenCastle, sky: Sky): void;
  /** Lets time pass. Says whether the player was caught, and so is to be put back at the start. */
  advance(seconds: number, player: Player): boolean;
  /** Every guard back on its round. */
  reset(): void;
  /** For the browser checks: the guards as they are, and a place a few steps ahead of one on its round. */
  bodies(): readonly GuardBody[];
  describe(): string;
  /** The latest changes of mind, as `guard state`. */
  changes(): readonly string[];
  spotAhead(guard: number): Place | undefined;
  /** For the browser checks: has a guard stand where he is, or at a place, and do a movement of his by name, or go on with his round. */
  stage(guard: number, clip?: string, at?: Place & { readonly yaw: number }): void;
}

/** How long a phone's page gives each picture to clearing furniture from the paths, in milliseconds. */
const CLEARING_SHARE = 4;

/** `offWhile` is a switch that keeps them away while it is on: the heist's, which tests walking and finding alone. */
export function createGuardsPlay(mode: PrototypeMode, page: HTMLElement = document.body, offWhile?: PrototypeMode): GuardsPlay {
  const notice = document.createElement('div');
  notice.className = 'guards-caught';
  notice.textContent = 'Caught!';
  notice.setAttribute('role', 'status');
  notice.hidden = true;
  page.append(notice);
  let hideNotice: ReturnType<typeof setTimeout> | undefined;

  let castle: OpenCastle | undefined;
  let sky: Sky | undefined;
  let graph: NavGraph | undefined;
  let clearing: ((ms: number) => boolean) | undefined;
  let guards: Guards | undefined;
  let untarget: (() => void)[] = [];
  const staged = new Map<number, GuardBody>();

  const shownBodies = (): readonly GuardBody[] => {
    const bodies = guards?.bodies ?? [];
    return staged.size ? bodies.map((body, i) => staged.get(i) ?? body) : bodies;
  };

  function stop() {
    for (const own of untarget) own();
    untarget = [];
    staged.clear();
    [graph, clearing, guards] = [undefined, undefined, undefined];
    setGuardsInPlay(undefined);
  }

  function start() {
    stop();
    if (!castle || !mode.isOn() || offWhile?.isOn()) return;
    graph = buildNavGraph(castle.dressed.storeys);
    clearing = clearJoins(graph, castle.level);
  }

  /** Once the paths are clear: the guards, on their rounds. */
  function setGoing(own: OpenCastle, shown: Sky, paths: NavGraph) {
    const { storeys } = own.dressed;
    const isInside = (x: number, y: number, z: number) => isIndoors(storeys.under(x, y, z));
    const daylight = daylightOf(shown);
    guards = createGuards({ graph: paths, patrols: planPatrols(paths, own.plan.gate, own.plan.seed), level: own.level, isInside, daylight });
    untarget = guards.targets.map((target) => TARGETS.add(target));
    setGuardsInPlay({
      dressed: own.dressed,
      bodies: shownBodies,
      // As light as it would be on the player there, without the player's own candle.
      lightOf: ({ x, y, z, hasLantern }) => Math.min(1, lightOnPlayer(daylight, isInside(x, y, z), hasLantern ? 0 : Infinity, { ...GUARDS, carriedLight: 0 }) + 0.15),
    });
  }

  mode.listen(() => start());
  offWhile?.listen(() => start());

  return {
    open(next, shown) {
      [castle, sky] = [next, shown];
      start();
    },
    advance(seconds, player) {
      if (clearing && castle && sky && graph) {
        if (clearing(CLEARING_SHARE)) {
          clearing = undefined;
          setGoing(castle, sky, graph);
        }
        return false;
      }
      if (!guards || !guards.advance(seconds, player).caught) return false;
      guards.reset();
      notice.hidden = false;
      clearTimeout(hideNotice);
      hideNotice = setTimeout(() => { notice.hidden = true; }, GUARDS.caughtFor * 1000);
      return true;
    },
    reset: () => guards?.reset(),
    bodies: shownBodies,
    describe: () => (guards ? guards.describe() : clearing ? 'clearing the paths' : 'off'),
    changes: () => guards?.changes ?? [],
    spotAhead: (i) => guards?.spotAhead(i),
    stage(i, clip, at) {
      const body = staged.get(i) ?? guards?.bodies[i];
      if (clip && body) staged.set(i, { ...body, ...at, speed: 0, act: { clip } });
      else staged.delete(i);
    },
  };
}
