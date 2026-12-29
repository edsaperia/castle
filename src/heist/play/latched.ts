// The doors that are only shut (../latched.ts), in play: found shut as the beat comes on whose way they are on, opened by
// whoever is played by the button at the handle, heard by whoever is near, and open by themselves for anybody else. They
// stay as they are left until the heist begins again.
import type { ShutWay } from '../../castle/shutWays';
import { SLACK } from '../../deeds/deed';
import { asleepIn, gaolerOf, guardsInPlay, setGuardsInPlay, type GuardsInPlay } from '../../guards/live';
import type { GuardBody } from '../../guards/guards';
import type { Player } from '../../player/movement';
import { metres } from '../../scale';
import type { HeardAt } from '../../sounds/ears';
import type { Watch } from '../../minigames/evade/place';
import { guardsOnRound } from '../../minigames/evade/round';
import { handleOf, heardAt, isShutYet, LATCHED, latchedFor, latchedInPlay, opensItself, tickLatched, type LatchedDone, type LatchedDoor, type LatchedInPlay, type Listener } from '../latched';
import { LATCHED_WORDS } from '../latchedWords';
import { openLatchedDeed } from '../walkDeeds';
import type { Beat } from '../plan';
import type { HeistNow } from './now';

/** From so far off it can be opened by whoever is played: in time to shove it without breaking step. And from nearer than the last, anybody else opens it for themselves. */
const REACH = metres(2);
const OTHERS = metres(1.6);
/** It is told of from so near. */
const TOLD = metres(3.5);
/** None is found shut that they stand so near to as their beat begins. */
const NOT_BY = metres(4);
/** Down for no longer than this on a key, it is a shove. */
const TAP = 0.25;
/** A guard who has heard it is still looking that way so long after, as their scene begins. In seconds. */
const LOOKS_FOR = 6;
/** Facing one so near, with its handle out of the picture for so long, as behind a pier: the button is under the thumb, for nobody is to be shut in. The cosine, and seconds. */
const [FACES, UNSEEN] = [0.5, 0.8];
/** How dim a guard is who is seen through the gap. */
const LIT = 0.7;

export interface LatchedTools {
  /** What a crash costs (counting.ts). */
  noise(): void;
  /** What is drawn of the heist has changed. */
  show(): void;
}

export function createLatched(heist: HeistNow, { noise, show }: LatchedTools) {
  let all: LatchedInPlay[] = [];
  /** The beat that they have been looked for up to. */
  let lookedFor = -1;
  /** Whoever has hold of one: how far open it was then, how far off, and whether it is with a thumb. */
  let hold: { readonly one: LatchedInPlay; readonly from: number; isThumb: boolean } | undefined;
  /** The one that they are by whose handle they do not see, and for how long. */
  let unseen: { readonly one: LatchedInPlay; for: number } | undefined;
  let heard: HeardAt[] = [];
  /** The last noise that a guard of the scene to come has heard, and how long ago. */
  let roused: { readonly door: LatchedDoor; ago: number } | undefined;
  /** Those that are solid just now. */
  let solid: readonly LatchedDoor[] = [];
  /** The guards of the scene to come, and for how long they have gone their round. */
  let ahead: { readonly play: GuardsInPlay; readonly watch: Watch; for: number } | undefined;
  let isPeeking = false;

  /** Whether whoever is played walks, and is in no scene. */
  const isOnWalk = () => heist.clock.state === 'running' || heist.clock.state === 'waiting' ? !heist.changing && !heist.cut && heist.flown !== 'flying' && !(heist.game && !heist.game.isOver) : false;
  const beatNow = (): Beat | undefined => heist.plan?.beats[heist.clock.beat];
  /** A scene past the guards that this beat has yet to come to. */
  const watchToCome = (): Watch | undefined => { const { game } = beatNow() ?? {}; return game?.watch && heist.game?.beat !== heist.clock.beat ? game.watch : undefined; };

  /** Whoever would hear a door, as things are now: all who sleep in the castle, and the guards of the scene to come. */
  function listeners(): Listener[] {
    if (!heist.castle) return [];
    const { dressed } = heist.castle;
    const gaoler = gaolerOf(dressed);
    const watch = watchToCome();
    return [
      ...asleepIn(dressed).map(({ room, own: { body: { x, y, z } } }): Listener => ({ x, y, z, room, is: 'sleeper' })),
      ...(gaoler ? [{ x: gaoler.body.x, y: gaoler.body.y, z: gaoler.body.z, room: undefined, is: 'sleeper' as const }] : []),
      ...(watch?.guards ?? []).flatMap(({ posts }) => posts.map(({ x, y, z }): Listener => ({ x, y, z, room: watch!.room, is: 'guard' }))),
    ];
  }

  function putSolid(ways: readonly LatchedDoor[]) {
    if (!heist.castle || (ways.length === solid.length && ways.every((way, i) => way === solid[i]))) return;
    for (const way of solid) heist.castle.shut.delete(way);
    for (const way of ways) heist.castle.shut.add(way);
    solid = ways;
  }
  /** Solid for whoever walks, until one can go through; and for nobody in a scene, where they are opened for themselves. */
  const settle = () => putSolid(isOnWalk() ? all.filter(isShutYet).map(({ door }) => door) : []);

  /** The door of the beat that has come, if its way has one. */
  function look(isAnyhow = false) {
    const { plan, graph, castle, names, seen: player } = heist;
    if (!plan || !graph || !castle || !names || heist.leaving || heist.offer || heist.clock.beat <= lookedFor || heist.clock.state === 'done') return;
    lookedFor = heist.clock.beat;
    const { doors, storeys } = castle.dressed;
    if (!doors || !storeys) return;
    const next = latchedFor({ plan, graph, floorPlan: storeys.plan, doors, level: castle.level, names }, heist.clock.beat, all.map(({ door }) => door), listeners());
    // Nor one that is before whoever goes on: a door does not shut under their eyes.
    const isBefore = !isAnyhow && next && player && !heist.changing && Math.hypot(player.x - next.at[0], player.z + next.at[1]) < NOT_BY;
    if (!next || isBefore) return;
    all = [...all, latchedInPlay(next)];
    show();
  }

  /** Whether the walk that is being played goes through it: one that somebody left shut on theirs is in nobody else's way who comes in by another. */
  const isOnTheirWay = ({ at: [x, y, z] }: LatchedDoor): boolean => {
    const { graph } = heist;
    return graph !== undefined && beatNow()?.route.path.some((k) => Math.abs(graph.height[k] - z) < 0.1 && Math.hypot(graph.x[k] - x, graph.y[k] - y) < 0.1) === true;
  };

  const farFrom = ({ at: [x, y, z] }: LatchedDoor, at: { readonly x: number; readonly y: number; readonly z: number }) => (Math.abs(at.y - z) < metres(1.2) ? Math.hypot(at.x - x, at.z + y) : Infinity);

  function sounds(one: LatchedInPlay, what: 'creaks' | 'bangs') {
    const { door } = one;
    const at = { x: door.at[0], y: door.at[2] + metres(1), z: -door.at[1] };
    const carries = what === 'bangs' ? LATCHED.bang : LATCHED.creak;
    heard.push(...(what === 'bangs' ? [{ name: 'sack lands' as const, loud: 1.1, pitch: 0.8, at }, { name: 'board creaks' as const, loud: 0.8, pitch: 1.2, at }] : [{ name: 'board creaks' as const, loud: 1.3, pitch: 0.72, at }]));
    const by = heardAt(door, carries, listeners());
    if (by.some(({ is }) => is === 'guard')) roused = { door, ago: 0 };
    // It costs what a crash does, but only if anybody is there to hear it.
    if (by.length) noise();
    tellNoise(door, carries);
  }
  /** Whoever hears a crash in the castle hears this. */
  const tellNoise = ({ at: [x, y, z] }: LatchedDoor, carries: number) => { globalThis.window?.dispatchEvent(new CustomEvent('heist-noise', { detail: { at: { x, y: z, z: -y }, carries } })); };

  const isFacing = ({ at: [x, y] }: LatchedDoor, player: Player): boolean => {
    const [dx, dz] = [x - player.x, -y - player.z];
    return (-Math.sin(player.yaw) * dx - Math.cos(player.yaw) * dz) / Math.max(1e-6, Math.hypot(dx, dz)) > FACES;
  };
  /** Which way its handle goes, for whoever faces it. */
  function swingsTo(one: LatchedInPlay, { yaw }: Player): 'left' | 'right' {
    const [from, to] = [handleOf(one, 0), handleOf(one, 1)];
    return (to.x - from.x) * Math.cos(yaw) - (to.z - from.z) * Math.sin(yaw) > 0 ? 'right' : 'left';
  }

  /** What whoever is played does with one, by its button. */
  function done(one: LatchedInPlay, player: Player, seconds: number): LatchedDone {
    const far = farFrom(one.door, player) / REACH;
    const isHolding = hold?.one === one;
    if (one.goes || one.share >= 1 || (far > SLACK && !isHolding)) return void (isHolding && (hold = undefined));
    const isListened = heardAt(one.door, LATCHED.bang, listeners()).length > 0;
    const isUnder = unseen?.one === one && unseen.for > UNSEEN && (isHolding || isFacing(one.door, player));
    const { isShown, isPressed, isHeld, isLetGo, isTap, share, thumb, heldFor, isDone } = heist.deeds.offer(openLatchedDeed(one, isHolding ? hold!.from : one.share, isListened, far, isUnder ? swingsTo(one, player) : undefined));
    // Once it is under the thumb it stays there, for as long as they are by it.
    if (!isUnder) unseen = !isShown && far <= 1 && isFacing(one.door, player) ? { one, for: (unseen?.one === one ? unseen.for : 0) + seconds } : unseen?.one === one ? undefined : unseen;
    if (isPressed) hold = { one, from: one.share, isThumb: false };
    if (hold?.one === one && thumb) hold.isThumb = true;
    const wasThumb = isHolding && hold!.isThumb;
    if (isLetGo) hold = undefined;
    if (isTap || (isLetGo && !wasThumb && heldFor <= TAP)) return 'shoved';
    if (isHeld && thumb) return { to: isDone ? 1 : share };
    return isHeld && heldFor > TAP ? 'gently' : undefined;
  }

  /** The guards of the scene to come, on their round from now on: seen through the gap of a door that is ajar, or by whoever peeks. */
  function showGuards(seconds: number) {
    const { castle } = heist;
    // One who may be at his dinner by now, or asleep of his cup, is not shown on his round: that is settled as his scene begins.
    const watch = castle && isOnWalk() && !heist.isOnStairs && !beatNow()?.game?.fed ? watchToCome() : undefined;
    if (ahead?.watch !== watch) {
      hideGuards();
      const own = watch && { watch, for: 0, play: { dressed: castle!.dressed, bodies: () => guardsOnRound(watch, own!.for), lightOf: () => LIT } };
      ahead = own;
    }
    if (!ahead) return;
    ahead.for += seconds;
    if (isPeeking || all.some(({ door, share }) => door.room === ahead!.watch.room && share > 0)) setGuardsInPlay(ahead.play);
    else hideGuards();
  }
  const hideGuards = () => { if (ahead && heist.castle && guardsInPlay(heist.castle.dressed) === ahead.play) setGuardsInPlay(undefined); };

  return {
    get all(): readonly LatchedInPlay[] { return all; },
    /** As a heist begins, or begins again. */
    again() {
      putSolid([]);
      [all, lookedFor, hold, unseen, heard, roused] = [[], -1, undefined, undefined, [], undefined];
      hideGuards();
      [ahead, isPeeking] = [undefined, false];
    },
    /** For the browser checks: the door of this beat is found shut, though they stand by it already. */
    shutNow() { [all, lookedFor] = [all.filter(({ door }) => door.beat !== heist.clock.beat), heist.clock.beat - 1]; look(true); },
    /** In every picture of a plan, a scene or a change too, before anything is done in it. */
    swing(player: Player, seconds: number) {
      look();
      if (roused && (roused.ago += seconds) > LOOKS_FOR) roused = undefined;
      const isWalk = isOnWalk();
      // Getting out in a hurry, or led about by a guard, nobody stops at one.
      const bodies = isWalk ? [] : [player, ...(heist.castle ? guardsInPlay(heist.castle.dressed)?.bodies() ?? [] : [])];
      for (const one of all) {
        if (one.share >= 1) continue;
        if (heist.leaving?.isBlown || (heist.offer === undefined && bodies.some((at) => farFrom(one.door, at) < OTHERS))) opensItself(one);
        const what = tickLatched(one, isWalk && !heist.leaving?.isBlown ? done(one, player, seconds) : undefined, seconds);
        if (what) sounds(one, what);
        if (one.share >= 1) show();
      }
      if (!isWalk) hold = undefined;
      showGuards(seconds);
      settle();
    },
    /** Whatever is looked for in the castle, and any scene begun in it, has them open: nobody is shut out of what is to come. */
    asOpen<T>(work: () => T): T {
      putSolid([]);
      try { return work(); } finally { settle(); }
    },
    /** Whether a scene waits for the door of its room to be opened: they are still on this side of it. */
    isBefore(room: string, here: string | undefined): boolean { return here !== room && all.some((one) => one.door.room === room && isShutYet(one) && isOnTheirWay(one.door)); },
    /** The guards of a scene that has just begun have heard the door go: `hears` tells them. That they were near enough is settled already, wherever on their round they are by now. */
    rouse(hears: (at: { x: number; y: number; z: number }, carries: number) => void) {
      if (!roused) return;
      const [x, y, z] = roused.door.at;
      hears({ x, y: z, z: -y }, Infinity);
      roused = undefined;
    },
    /** What is said by one, before the way's own line. */
    says(player: Player): string | undefined {
      if (heist.clock.state !== 'running' || heist.leaving?.isBlown) return undefined;
      // From one of its own two rooms, and not through the wall of a third.
      const one = all.find((own) => isShutYet(own) && farFrom(own.door, player) < TOLD && (heist.here === undefined || heist.here === own.door.room || heist.here === own.door.other));
      if (!one) return undefined;
      if (one.share >= LATCHED.peeps) return LATCHED_WORDS.ajar;
      const by = heardAt(one.door, LATCHED.bang, listeners());
      return LATCHED_WORDS[by.some(({ is }) => is === 'guard') ? 'guard' : by.length ? 'sleeper' : 'nobody'];
    },
    isAt: (player: Player): boolean => isOnWalk() && all.some((one) => isShutYet(one) && farFrom(one.door, player) < REACH),
    /** Whoever is played leans out to look; and who of the scene to come is there to be seen. */
    peeks(is: boolean) { isPeeking = is; },
    guardsAhead: (): readonly GuardBody[] => ahead?.play.bodies() ?? [],
    /** Whether something that is pushed at is one of these. */
    isOne: (way: ShutWay): boolean => all.some(({ door }) => door === way),
    /** What is to be heard of them since last asked. */
    heard(): readonly HeardAt[] { const now = heard; heard = []; return now; },
  };
}
export type Latched = ReturnType<typeof createLatched>;
