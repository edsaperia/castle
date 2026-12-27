// The heist on the page, while its switch is on (the cog's *Heist*, or `?heist`): a plan for each castle once it can be
// walked in, the clock from the gate, things picked up by walking up to them, and the one line at a time. Its things
// are drawn by the `heist` feature (live.ts joins the two).
import type { OpenCastle } from '../castle/createCastle';
import { isRoom } from '../castle/storeys';
import { buildNavGraph, clearJoins, type NavGraph } from '../guards/navigation';
import type { Player } from '../player/movement';
import type { PrototypeMode } from '../prototypes/mode';
import { playStage } from '../play/stage';
import { kindOf } from './beats';
import { atTheGate, startClock, tick, type Clock } from './clock';
import { createHeistHud } from './hud';
import { setHeistInPlay, type ThingToTake } from './live';
import { makePlan } from './makePlan';
import { HARDNESS, paced, type HardnessChoice } from './hardness';
import { HEIST } from './measures';
import { nameRooms, type NamedRoom } from './places';
import { followWay, type Way } from './following';
import { roomMap, type RoomMap } from './stages';
import type { Plan } from './plan';

export interface HeistPlay {
  readonly isOn: boolean;
  /** A castle that can be walked in now. */
  open(castle: OpenCastle): void;
  /** Lets time pass, with the player where they are. `before` is what is said until the clock starts, in place of the walk up. */
  advance(seconds: number, player: Player, before?: string): void;
  /** The plan from the start, the clock waiting at the gate, every thing back where it was. */
  reset(): void;
  /** For the browser checks: the plan and the clock, and where a beat's way ends, in the drawing's coordinates. */
  readonly plan: Plan | undefined;
  readonly clock: Clock;
  /** The room the player is in, if any. */
  readonly room: string | undefined;
  /** The words of the stage the player is on. */
  readonly stage: string | undefined;
  /** For the browser checks: whether the castle's own crown is drawn on its stand. */
  readonly isCrownOnStand: boolean | undefined;
  endOf(beat: number): { x: number; y: number; z: number } | undefined;
}

/** How long a phone's page gives each picture to clearing furniture from the graph, in milliseconds. */
const CLEARING_SHARE = 4;

/**
 * `mode` is the heist's own switch, which this puts in the cog's panel `panel`, before `before`. `again` puts the player
 * back at the start, as the cog's *Start again* does.
 */
export function createHeistPlay(mode: PrototypeMode, panel: HTMLElement, before: Element | null, again: () => void, hardness: HardnessChoice, page: HTMLElement = document.body): HeistPlay {
  const label = document.createElement('label');
  label.className = 'tick';
  label.innerHTML = '<input id="heist-switch" type="checkbox" /> Heist';
  panel.insertBefore(label, before);
  const toggle = label.querySelector('input')!;
  toggle.checked = mode.isOn();
  toggle.addEventListener('change', () => {
    toggle.blur();
    mode.set(toggle.checked);
  });

  let castle: OpenCastle | undefined;
  let graph: NavGraph | undefined;
  let clearing: ((ms: number) => boolean) | undefined;
  /** As it was made, and as it is played, by how hard it is to be. */
  let made: Plan | undefined;
  let plan: Plan | undefined;
  let names: ReadonlyMap<string, NamedRoom> | undefined;
  let clock = startClock();
  let things: ThingToTake[] = [];
  let map: RoomMap | undefined;
  let way: Way | undefined;
  let here: string | undefined;
  const hud = createHeistHud(page, () => names, () => {
    again();
    reset();
  });

  function reset() {
    clock = startClock();
    plan = made && paced(made, HARDNESS[hardness.now].times);
    way = undefined;
    things = (plan?.beats ?? []).flatMap(({ item }) => (item ? [{ kind: item.kind, at: item.at, isTaken: false }] : []));
    if (castle && plan) setHeistInPlay({ dressed: castle.dressed, things });
  }

  function start() {
    [graph, clearing, made, plan, names] = [undefined, undefined, undefined, undefined, undefined];
    setHeistInPlay(undefined);
    hud.hide();
    if (!castle || !mode.isOn()) return;
    graph = buildNavGraph(castle.dressed.storeys);
    clearing = clearJoins(graph, castle.level);
  }

  mode.listen((on) => {
    toggle.checked = on;
    start();
  });

  /** The room the player is in, if any. */
  const roomOf = ({ x, y, z }: Player) => {
    const { storeys } = castle!.dressed;
    const here = storeys.at(Math.floor(y / 2 + 0.2) + 1, storeys.cellAt(x, -z));
    return isRoom(here) ? here.id : undefined;
  };

  return {
    get isOn() { return mode.isOn(); },
    get plan() { return plan; },
    get clock() { return clock; },
    get room() { return here; },
    get stage() { return way?.stages[way.stage]?.words; },
    get isCrownOnStand() { return playStage.crownOnStand?.visible; },
    open(next) {
      castle = next;
      start();
    },
    advance(seconds, player, before) {
      if (!mode.isOn() || !castle) return;
      if (clearing && graph) {
        if (clearing(CLEARING_SHARE)) {
          clearing = undefined;
          made = makePlan(castle.dressed, graph, castle.level);
          names = nameRooms(castle.dressed);
          map = roomMap(castle.dressed.storeys);
          reset();
        }
        hud.show(undefined, clock, [], undefined, before);
        return;
      }
      if (!plan) return;
      const room = here = roomOf(player);
      // The clock starts at the gate: on the first step into the castle's own rooms.
      if (clock.state === 'waiting' && room !== undefined) clock = atTheGate(clock);
      if (clock.state === 'running') {
        const beat = plan.beats[clock.beat];
        // A thing is taken by walking up to it.
        const thing = beat.item && things.find(({ at }) => at === beat.item!.at);
        if (thing && !thing.isTaken && Math.hypot(thing.at.x - player.x, thing.at.z - player.z) <= HEIST.reach && Math.abs(thing.at.y - player.y) < 1.2) thing.isTaken = true;
        clock = tick(plan, clock, seconds, kindOf(beat.kind).isDone(beat, { room, hasItem: thing?.isTaken ?? false }), HARDNESS[hardness.now].blownAfter);
      }
      if (clock.state === 'running') way = followWay({ graph: graph!, map: map!, names: names!, plan }, way, clock.beat, room, { x: player.x, y: -player.z });
      hud.show(plan, clock, things.filter(({ isTaken }) => isTaken).map(({ kind }) => kind), way?.stages[way.stage]?.words, before);
    },
    reset,
    endOf(i) {
      const beat = plan?.beats[i];
      if (!beat || !graph) return undefined;
      const end = beat.route.path.at(-1)!;
      const y = Number.isNaN(graph.height[end]) ? (graph.floor[end] - 1) * 2 : graph.height[end];
      const stand = beat.item?.stand;
      return stand ? { x: stand.x, y, z: -stand.y } : { x: graph.x[end], y, z: -graph.y[end] };
    },
  };
}
