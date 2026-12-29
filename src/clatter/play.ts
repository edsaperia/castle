// The things that can fall, on the page: placed beside the ways of a heist's plan a little at a time once it is made, met by
// the player as they walk, heard, and told to whoever counts the noise.
import { keptClear, roundTable, type Kept } from './keptClear';
import type { OpenCastle } from '../castle/createCastle';
import type { Doing } from '../crew/acts';
import { HEIST } from '../heist/measures';
import type { HeistPlay } from '../heist/play/heistPlay';
import type { Player } from '../player/movement';
import type { Walk } from '../player/walk';
import type { Table } from '../minigames/paw/place';
import { metres } from '../scale';
import type { HeardAt } from '../sounds/ears';
import { carriesOf, createClatter, type Clatter, type ClatterEvent, type Placed } from './clatter';
import type { Hardness } from '../heist/hardness';
import { type FallKind } from './kinds';
import { setClatterInPlay } from './live';
import { createNotice, NOTICES } from './notice';
import { standing, type Lying } from './pieces';
import { placeFallible, suitsOf } from './place';
import type { Plan } from '../heist/plan';
import type { Machine } from '../machines/machine';
import type { Vec } from '../play/vec';
import type { Storeys } from '../castle/storeys';
import { heightOf } from '../guards/navigation';
import { heardOf } from './sounds';
import { breakagesTold, type Broken } from './words';

/** A thing has gone over: where, for whoever hears it. */
export interface Crash { readonly at: { readonly x: number; readonly y: number; readonly z: number }; readonly room: string | undefined; readonly by: string; readonly kind: FallKind; /** How far it is heard, in grid units: half as far through a wall. */ readonly carries: number }

export interface ClatterPlay {
  /** A castle that can be walked in now. */
  open(castle: OpenCastle): void;
  /** Makes a walk meet them. */
  meet(walk: Walk): void;
  /** Lets time pass: places them once there is a plan, and says what is to be heard. `who` is played. */
  advance(seconds: number, heist: HeistPlay, who: string, hardness?: Hardness): readonly HeardAt[];
  /** What a touch or a crash does to the face, for a moment. */
  readonly feels: Doing['feels'];
  /** What has gone over in this heist, and who had each of them over; and that in words, or nothing where nothing could. */
  readonly broken: readonly Broken[];
  readonly told: readonly string[];
  onCrash(act: (crash: Crash) => void): void;
  /** Whether one stands close before somebody, where their own body hides it from the camera behind them. */
  isBefore(player: Pick<Player, 'x' | 'y' | 'z' | 'yaw'>): boolean;
  /** Takes away those that stand within a metre and a half of places that something else needs clear, such as a way past the guards. */
  keepOff(places: readonly Kept[]): void;
  readonly clatter: Clatter | undefined;
}

/** What is kept clear for something else, round each of its places. */
const NEEDS = metres(1.5);
/** The middle of where a door's leaf swings is so far beyond its doorway. */
const SWINGS = metres(0.8);
/** What is before somebody: so far ahead, and so far to each side. */
const BEFORE = { far: metres(4), wide: metres(0.7) };
/** A wince lasts so long, and a held breath. */
const [WINCES, HOLDS] = [1.5, 0.7];

/** How many rounds on each hardness is, in how near they stand and how many there are. */
const HARDER: Readonly<Record<Hardness, number>> = { easy: -1, usual: 0, hard: 1 };

/** A candle burns for as long as it stands. */
const withFlames = (pieces: readonly Lying[]): readonly Lying[] => [...pieces, ...pieces.filter(({ shape }) => shape === 'candle').map((one): Lying => ({ ...one, shape: 'flame', y: one.y + metres(0.1), turn: [0, 0, 0, 1] }))];

/** `page` is what its few words are put on. */
export function createClatterPlay(page: HTMLElement): ClatterPlay {
  const notice = createNotice(page);
  /** Whether a wobble has been explained in this heist. */
  let isWarned = false;
  let castle: OpenCastle | undefined;
  let clatter: Clatter | undefined;
  let things: readonly Placed[] = [];
  let placing: ReturnType<typeof placeFallible> | undefined;
  /** The plan that they were placed for, and the going at it that they are standing for. */
  let [placedFor, placedAt, attempt]: [object | undefined, Hardness, number] = [undefined, 'usual', -1];
  let placedWithBoard = false;
  let face: { feels: Doing['feels']; left: number } | undefined;
  let broken: Broken[] = [];
  let version = 0;
  let who = '';
  let waiting = 0;
  let events: ClatterEvent[] = [];
  const acts: ((crash: Crash) => void)[] = [];
  /** How many scenes room has been made for, past the guards or at a sleeper's table: they are found one by one, some after these are placed. */
  let madeFor = 0;
  /** And the bridge that is let down, round whose rope and levers room has been made. */
  let ropeFor: string | undefined;
  /** And how many doors, where their leaves swing. */
  let swingFor = 0;

  function keepOff(places: readonly Kept[]) {
    clatter?.clear((at) => places.some(({ x, y, z }) => Math.abs(y - at.y) < 1 && Math.hypot(x - at.x, z - at.z) < NEEDS));
    if (clatter) things = clatter.things.map(({ placed }) => placed);
    show(true);
  }

  function show(isMoved: boolean) {
    if (!castle || !clatter) return setClatterInPlay(undefined);
    if (!isMoved) return;
    version++;
    setClatterInPlay({
      dressed: castle.dressed, version, things,
      pieces: clatter.things.map((one) => (one.isOver ? one.pieces : withFlames(standing(one.placed, one.lean, one.away)))),
    });
  }

  return {
    get feels() { return face?.feels; },
    get broken() { return broken; },
    get told() { return clatter && things.length ? breakagesTold(broken) : []; },
    get clatter() { return clatter; },
    onCrash(act) { acts.push(act); },
    isBefore({ x, y, z, yaw }) {
      return clatter?.things.some(({ isOver, placed: { at } }) => {
        if (isOver || Math.abs(at.y - y) > 0.6) return false;
        const [dx, dz] = [at.x - x, at.z - z];
        const [ahead, aside] = [-dx * Math.sin(yaw) - dz * Math.cos(yaw), Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw))];
        return ahead > 0 && ahead < BEFORE.far && aside < BEFORE.wide;
      }) ?? false;
    },
    keepOff,
    open(next) {
      [castle, clatter, placing, placedFor, face, broken] = [next, undefined, undefined, undefined, undefined, []];
      show(true);
    },
    meet(walk) {
      walk.settle = (before: Player, after: Player) => clatter?.settle(before, after) ?? after;
    },
    advance(seconds, heist, playing, hardness = 'usual') {
      who = playing;
      const { plan, graph } = heist;
      if (!castle || !heist.isOn || !plan || !graph) {
        if (clatter) {
          clatter = placedFor = undefined;
          notice.hide();
          show(true);
        }
        return [];
      }
      // The plan is copied as its times change: its seed's ways are the same, whatever they are.
      const [key] = plan.beats;
      // Placed again, before the heist starts, once Dog's board is laid in the plan, for nothing stands on it.
      const hasBoard = plan.beats.some(({ game }) => game?.work);
      if ((placedFor !== castle || (heist.clock.state === 'waiting' && (placedAt !== hardness || hasBoard !== placedWithBoard))) && key) {
        [placedFor, placedAt, placedWithBoard] = [castle, hardness, hasBoard];
        placing = placeFallible(graph, castle.dressed.storeys, castle.level, {
          harder: HARDER[hardness], suits: suitsOf(castle.dressed),
          ways: plan.beats.map(({ route, round }) => ({ path: route.path, round: round ?? 1 })), seed: plan.seed,
          keepOff: [...plan.beats.flatMap(({ item }) => (item ? [item.at] : []))], signs: (plan.signs ?? []).map(({ at }) => at), starts: (plan.starts ?? []).map(({ at }) => at),
          keepOffCells: keptCellsOf(plan, castle.dressed.storeys),
        });
      }
      if (placing) {
        const until = performance.now() + 3;
        let now = heist.asOpen(() => placing!.next());
        heist.asOpen(() => { while (!now.done && performance.now() < until) now = placing!.next(); });
        if (!now.done) return [];
        placing = undefined;
        things = now.value;
        clatter = createClatter(things, castle.level, plan.seed);
        [madeFor, ropeFor, swingFor] = [0, undefined, 0];
        show(true);
      }
      if (!clatter) return [];
      const watches = plan.beats.flatMap(({ game }) => game?.watch ?? []);
      const tables = plan.beats.flatMap(({ game }) => (game?.name === 'paw' && game.laid ? [game.laid as Table] : []));
      if (watches.length + tables.length !== madeFor) {
        madeFor = watches.length + tables.length;
        keepOff([...watches.flatMap(keptClear), ...tables.flatMap(roundTable)]);
      }
      // Nor where a door swings that is found shut (heist/latched.ts): each comes with its beat.
      if (heist.latched.length !== swingFor) {
        swingFor = heist.latched.length;
        keepOff(heist.latched.map(({ door: { at: [x, y, z], out } }) => ({ x: x + out[0] * SWINGS, y: z, z: -(y + out[1] * SWINGS) })));
      }
      // The rope over the bridge is in the plan only once its scenes are placed.
      if (plan.rope && plan.rope.bridge !== ropeFor) {
        ropeFor = plan.rope.bridge;
        keepOff(byRope(plan.rope, castle.dressed.machines));
      }
      if (heist.attempt !== attempt) {
        attempt = heist.attempt;
        [face, broken, isWarned] = [undefined, [], false];
        notice.hide();
        clatter.reset();
        show(true);
      }
      waiting = Math.min(0.25, waiting + seconds);
      const isBusy = clatter.things.some(({ lean, isOver }) => lean !== 0 || isOver);
      while (waiting >= 1 / 60) {
        waiting -= 1 / 60;
        clatter.tick(1 / 60);
      }
      events = [...clatter.heard()];
      notice.advance(seconds);
      if (face) face = face.left > seconds ? { ...face, left: face.left - seconds } : undefined;
      for (const { kind, at, of } of events) {
        if (kind === 'rocks' && !face) face = { feels: 'alert', left: HOLDS };
        if (kind === 'rocks' && !isWarned) {
          isWarned = true;
          notice.say(NOTICES.rocks);
        }
        if (kind !== 'goes over') continue;
        isWarned = true;
        // Only while there is a clock to take it.
        if (heist.clock.state === 'running') notice.say(NOTICES.crash(HEIST.hush));
        face = { feels: 'afraid', left: WINCES };
        const { kind: over, room } = things[of];
        broken.push({ who, kind: over });
        for (const act of acts) act({ at, room, by: who, kind: over, carries: carriesOf(things[of]) });
      }
      show(isBusy || events.length > 0);
      return events.flatMap((event) => heardOf(event, clatter!.things[event.of].placed.kind));
    },
  };
}

/** The places by the bridge that is let down where nothing stands: the two ends of Bat's rope, and its levers. */
export function byRope({ bridge, strung: { stands } }: NonNullable<Plan['rope']>, machines: readonly Machine[]): Vec[] {
  const levers = machines.find(({ name }) => name === bridge)?.parts.filter(({ kind }) => kind === 'lever') ?? [];
  return [...(stands ? [stands.top, stands.foot] : []), ...levers.map(({ at }) => at)];
}

/** The cells where nothing that can fall stands: every cell of a place the heist asked for, such as a crossing, and of Dog's board. */
export function keptCellsOf(plan: Pick<Plan, 'beats' | 'places'>, storeys: Pick<Storeys, 'plan'>): { cell: string; height: number }[] {
  const rooms = (plan.places ?? []).flatMap(({ room }) => storeys.plan.rooms.filter(({ id }) => id === room))
    .flatMap(({ cells, floor }) => cells.map((cell) => ({ cell, height: heightOf(floor) })));
  const boards = plan.beats.flatMap(({ game }) => (game?.work ? game.work.board.cells.map(({ id, y }) => ({ cell: id, height: y })) : []));
  return [...rooms, ...boards];
}
