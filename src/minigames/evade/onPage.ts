// The scene past the guards as the page plays it: the player's own walk and the camera behind them, with the guards on
// their rounds, their light on the floor, and words.
import { clockAmong, hastenTo, untilItStrikes } from '../../machines/clock';
import { carriesUnder, underMachines } from '../../machines/cover';
import { machinesInPlay } from '../../machines/live';
import type { OpenCastle } from '../../castle/createCastle';
import { isRoom, type Storeys } from '../../castle/storeys';
import { underfootIn } from '../../castle/underfoot';
import type { Feeling } from '../../crew/acts';
import { facing, turnBetween, yawTowards, type HowLit } from '../../guards/senses';
import { howLitIn } from '../../guards/howLit';
import { createGuardEars } from '../../guards/sounds';
import { houseOf } from '../../houses';
import { heistInPlay } from '../../heist/live';
import { called, marksOf, nameRooms } from '../../heist/places';
import { createFollowCamera } from '../../player/followCamera';
import { createPeek } from '../../player/peek';
import type { Deed } from '../../deeds/deed';
import { CROUCH_DROP, EYE_HEIGHT } from '../../player/measures';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import { createEars, type HeardAt } from '../../sounds/ears';
import type { Minigame, Playing } from '../minigame';
import type { CrewName } from '../../heist/ask';
import { clatterInPlay } from '../../clatter/live';
import { shotOf } from '../bonk/shot';
import { byTheScarf, HOLDS, ledOff } from './caught';
import { isRoused, startEvade, type EvadeRun } from './evade';
import { watchIn, type Watch } from './place';
import { roomiest } from './sideView';
import { isClearIn } from './sight';
import { withPeople } from './solid';
import { createLanternLight, type LanternLight } from './lanternLight';
import { EVADE } from './measures';
import { AFTER_A_CRASH, besideOf, DINNER, DRAUGHT, habitOf, IN_THE_DARK, resultWords, SOMEBODY, saysNow, saysOfBells, taskOf, wayOutOf, type Sight } from './words';

/** The camera keeps a guard in view who is no further off than this. */
const KEEPS = metres(12);
/** How far it turns to one who looks round at his dinner, in radians. */
const TURNS_TO_HIM = 1.5;
/** What the guards of House Crumb do as a habit is eat (docs/GUARDS.md): halberd and lantern down, and both paws to it. */
const EATS = { clip: 'habit begins' } as const;
/** How high on a guard one looks, leaning out. */
const EYES_ON = metres(1.1);
/** Steps for each grid unit walked, as heard. */
const STEPS = 2.6;
/** The habit is said until then, after the rule about his light where that is told. */
const HABIT = 12;
const SAID_ANEW = 0.5;
/** A room is dark that has less light than this on the whole. That is looked at so often, in seconds, and said for so long, once in a castle. */
const DARK = { under: 0.3, looked: 0.5, said: 4.5 } as const;
const saidIn = new WeakSet<object>();

/** What a guard's habits can be told by in a castle: what hangs or stands in the room, and its windows. */
function sightsIn({ dressed }: Pick<OpenCastle, 'dressed'>, room: string): Sight[] {
  const { storeys, windows } = dressed;
  return [
    // The heist's signs too: where the way out has one, that is what tells it from the other doorways.
    ...(marksOf(dressed, heistInPlay(dressed)?.signs).get(room) ?? []).filter(({ words }) => words).map(({ words, x, y }) => ({ words: words.replace(/^an? /, 'the '), x, y })),
    ...windows.filter((window) => window.room === room).map(({ cell, side }) => {
      const { from, to } = storeys.cells.get(cell)!.sides[side];
      return { words: 'the window', x: (from[0] + to[0]) / 2, y: (from[1] + to[1]) / 2 };
    }),
  ];
}

/** What lies past the way out, by name. */
function beyond({ dressed }: Pick<OpenCastle, 'dressed'>, { room, exit }: Watch): string | undefined {
  const { storeys } = dressed;
  const own = storeys.plan.rooms.find(({ id }) => id === room)!;
  for (let k = 0; k < 12; k++) {
    const angle = (k * Math.PI) / 6;
    const there = storeys.at(own.floor, storeys.cellAt(exit.x + Math.cos(angle) * 0.4, -exit.z + Math.sin(angle) * 0.4));
    if (typeof there !== 'object' || there.id === room) continue;
    const name = nameRooms(dressed).get(there.id);
    return name?.landmark ? called(name, true) : undefined;
  }
  return undefined;
}

/** In a heist, who plays it, and whether somebody could come for them if they were caught now. */
export interface Company { readonly who: CrewName; canCome(): boolean; /** Something has just gone over with a crash. */ readonly isLoud?: boolean }

/** The castle's clock strikes so many seconds after the scene begins: time to look about, and to see where one would run. */
const STRIKES_IN = 14;
/** The clocks that have been put on for a scene. */
const hastened = new WeakSet<object>();

/** Whether the scene's room is dark on the whole, not only some corner that a guard looks into. */
export function isDark({ places, room }: Pick<Watch, 'places' | 'room'>, howLit: HowLit, storeys: Storeys): boolean {
  const own = places.filter(({ x, y, z }) => { const here = storeys.under(x, y, z); return isRoom(here) && here.id === room; });
  return own.reduce((sum, at) => sum + howLit(at), 0) < DARK.under * own.length;
}

/** What a guard is heard doing, louder where he is behind whoever listens. */
export function heardBehind(one: HeardAt, { x, z, yaw }: { readonly x: number; readonly z: number; readonly yaw: number }): HeardAt {
  if (!one.at || Math.abs(turnBetween(yaw, yawTowards({ x, y: 0, z }, one.at))) < EVADE.behind.from) return one;
  return { ...one, loud: one.loud * EVADE.behind.loud, near: Math.max(one.near ?? 0, EVADE.behind.near) };
}

/** A scene already found, as the page plays it. */
export function evading(castle: OpenCastle, watch: Watch, company?: Company): Playing & { run: EvadeRun } {
  const { level } = castle;
  const machines = machinesInPlay(castle.dressed);
  const clock = clockAmong(machines);
  // With no place given, only what is heard all over the castle: its bells.
  const isStriking = () => carriesUnder(machines) < 1;
  // Once in a castle, its clock strikes a quarter while they are at it: a few seconds in which nobody hears them.
  if (clock && !hastened.has(clock)) {
    hastened.add(clock);
    hastenTo(clock, STRIKES_IN);
  }
  const howLit = howLitIn(castle);
  const run = startEvade(watch, level, (from, at) => (company?.canCome() ? ledOff : byTheScarf)(from, at), howLit, isStriking);
  const follow = createFollowCamera(withPeople(level, () => run.guards.filter(isBehind)), true);
  /** Only who stands behind them, on the camera's side, is in its way: one they have walked up to would push it into their eye. */
  function isBehind({ x, z }: { x: number; z: number }) {
    const { player } = run;
    const way = facing(player.yaw + aside);
    return (player.x - x) * way.x + (player.z - z) * way.z > metres(0.4);
  }
  /** What there is to see in it, for the camera to keep in view: who is not far off, and the way out. */
  const kept = () => [
    ...run.guards.filter(({ x, z }) => Math.hypot(x - run.player.x, z - run.player.z) < KEEPS).map(({ x, y, z }) => ({ x, y, z, counts: 1 })),
    { ...watch.exit, counts: 0.4 },
  ];
  const to = beyond(castle, watch);
  /** Where the way out is said to be, and since when: told anew now and then, or it would flicker as they look round. */
  let where = { words: 'straight ahead', at: -Infinity };
  /** The look at the way out, and at a guard, from a little nearer as it goes on. */
  function glance(): View {
    // On a stair it is the landing that is looked at, for there is only one way on from it.
    const { glance: from, exit, guards: [{ posts: [landing] }] } = watch;
    const looksAt = watch.isOnStair ? landing : exit;
    const door = { x: looksAt.x, y: looksAt.y + metres(1.2), z: looksAt.z };
    const far = Math.hypot(door.x - from.x, door.z - from.z);
    const near = Math.min(1, run.time / EVADE.looksFor) * 0.12;
    // From him to the way out, where they are not in one picture.
    const k = Math.min(1, Math.max(0, (run.time / EVADE.looksFor - EVADE.looksAtHim[0]) / (EVADE.looksAtHim[1] - EVADE.looksAtHim[0])));
    const turned = k * k * (3 - 2 * k);
    return { x: from.x + (door.x - from.x) * near, y: from.y, z: from.z + (door.z - from.z) * near, yaw: from.from === undefined ? from.yaw : from.yaw + turnBetween(from.yaw, from.from) * (1 - turned), pitch: Math.atan2(door.y - from.y, far) - (from.hasGuard ? 0.1 : 0) };
  }
  /** On the one who drinks, from close by, and down with him as he drops. */
  let low = 0;
  function onHim(): View {
    const { by, eye } = watch.cup!;
    const { x, y, z, down } = run.guards[by];
    low += (down - low) * 0.09;
    // His head is under the words, not behind them.
    const at = { x, y: y + metres(1.5 - 0.85 * low), z };
    return { ...eye!, yaw: yawTowards(eye!, at), pitch: Math.atan2(at.y - eye!.y, Math.hypot(at.x - eye!.x, at.z - eye!.z)) };
  }
  // One who has his dinner has no round to be told by.
  const habit = watch.dinner === 'fed' || watch.cup ? undefined : habitOf(watch, sightsIn(castle, watch.room));
  const by = besideOf(watch, sightsIn(castle, watch.room));
  const isEater = houseOf(castle.plan.seed) === 'crumb';
  const underfoot = underfootIn(castle);
  const [ears, guardEars] = [createEars(watch.seed), createGuardEars(underfoot, watch.seed, houseOf(castle.plan.seed))];
  let view: LanternLight | undefined;
  let [walked, listened, aside] = [0, 0, 0];
  let from: number | undefined;
  /** Where they are seen from as he has them, or nothing where no place sees both; looked for once each time. */
  let held: { readonly view: View | undefined } | undefined;
  /** The two of them as he will have them: he runs at whoever he has seen, and is there in no time. */
  function shotOfBoth(): View | undefined {
    const { player } = run;
    const he = run.guards[run.heldBy!];
    const share = Math.min(1, HOLDS / Math.max(1e-6, Math.hypot(he.x - player.x, he.z - player.z)));
    const people = [player, { x: player.x + (he.x - player.x) * share, y: player.y, z: player.z + (he.z - player.z) * share }];
    const view = shotOf(level, people, yawTowards(he, player), false, (clatterInPlay(castle.dressed)?.things ?? []).map(({ at }) => at));
    const isClear = isClearIn(level);
    return view && people.every(({ x, y, z }) => isClear(view, { x, y: y + metres(1.2), z })) ? view : undefined;
  }
  /** Since when it has been said that it is dark. */
  let darkAt: number | undefined;
  let lookedAt = -Infinity;
  /** Dark already as it begins: then that is what Fox says of it, and it is shown once the look at the way out is over. */
  const isDarkFrom = !saidIn.has(castle.dressed) && isDark(watch, howLit, castle.dressed.storeys);
  if (isDarkFrom) saidIn.add(castle.dressed);
  /** Then what he goes by is told after it, for as long as ever. */
  const late = isDarkFrom ? DARK.said : 0;

  /** Something in the castle goes over with a crash: `heist-noise` on the window, its detail where it is and how far it carries, in grid units (#163). */
  const hearNoise = (event: Event) => {
    const { at, carries } = underMachines(castle.dressed, (event as CustomEvent<{ at: { x: number; y: number; z: number }; carries: number }>).detail);
    run.noise(at, carries);
  };
  globalThis.addEventListener?.('heist-noise', hearNoise);

  /** From where they stand hidden, an eye round the corner at whoever is there (#612). */
  const peek = createPeek(level);
  let eye: Deed | undefined;
  const canPeek = () => !run.isLooking && !run.isOnHim && run.heldFor === undefined && !run.guards.some(isRoused);
  function peeps(seconds: number) {
    const { x, y, z, yaw, vx, vz, crouching } = run.player;
    if (!canPeek()) peek.stop();
    eye = canPeek() ? peek.look({ head: { x, y: y + EYE_HEIGHT - (crouching ? CROUCH_DROP : 0), z }, yaw, speed: Math.hypot(vx, vz), seen: run.guards.filter(({ state }) => state !== 'stunned').map((one) => ({ x: one.x, y: one.y + EYES_ON, z: one.z })) }, seconds) : undefined;
  }

  const feeling = (): Feeling => (run.heldFor !== undefined || run.guards.some(isRoused) ? 'afraid' : 'sly');
  return {
    round: watch.round,
    tick(seconds, asked) {
      // Leaning out, nobody walks: they are where they were, and as hidden.
      peek.hold(asked.deeds?.get('peek')?.isHeld === true);
      run.tick(seconds, peek.isHeld ? { ...asked, right: 0, up: 0, turnLeft: 0, turnUp: 0 } : asked);
      const { vx, vz } = run.player;
      walked += Math.hypot(vx, vz) * seconds;
    },
    get deeds() { return eye ? [eye] : []; },
    joins: run.joins,
    ...(isDarkFrom ? { told: IN_THE_DARK } : watch.cup ? { told: DRAUGHT.waits } : watch.dinner && { told: DINNER[watch.dinner] }),
    intro: (company?.isLoud ? AFTER_A_CRASH : SOMEBODY)[run.guards.length > 1 ? 'more' : 'one'],
    isCutTo: true,
    get body() {
      const { x, y, z, yaw, pitch, vx, vz, vy, standing, crouching = false } = run.player;
      return { x, y, z, yaw, standing, vy, walks: { vx, vz, pitch, crouching }, ...(run.isLooking && { faces: yaw }), doing: { feels: feeling() } };
    },
    camera(seconds) {
      peeps(seconds);
      if (run.isLooking) return glance();
      if (run.isOnHim) return onHim();
      const { x, y, z, yaw, pitch, crouching } = run.player;
      // While they hang there, from the side, where both of them can be seen.
      if (run.heldFor === undefined) {
        from = held = undefined;
        // While he looks round and they are furniture, the picture turns to his face; and as they go on, back to their way.
        const [he] = run.guards;
        const isStill = run.isLookingRound && Math.hypot(run.player.vx, run.player.vz) < metres(0.15);
        const goal = isStill ? Math.max(-TURNS_TO_HIM, Math.min(TURNS_TO_HIM, turnBetween(yaw, yawTowards(run.player, he)))) : 0;
        aside = Math.abs(goal - aside) < 1e-3 ? goal : aside + (goal - aside) * (1 - Math.exp(-(isStill ? 4 : 9) * seconds));
      } else {
        // From behind them there can be nothing but a wall, as on a threshold, and then nobody was seen to have them.
        held ??= { view: shotOfBoth() };
        if (held.view) return held.view;
        from ??= roomiest(level, run.player);
        aside += (from - aside) * (1 - Math.exp(-5 * seconds));
      }
      const { distance: _, isFirstPerson, ...at } = follow.follow({ x, y: y + EYE_HEIGHT - (crouching ? CROUCH_DROP : 0), z, yaw: yaw + aside, pitch }, seconds, false, false, run.heldFor === undefined ? kept() : []);
      return peek.view(isFirstPerson ? { ...at, distance: 0 } : at, seconds);
    },
    get says() {
      if (isDarkFrom && !run.isLooking) darkAt ??= run.time;
      const bells = clock && { isStriking: isStriking(), until: untilItStrikes(clock) };
      if (!run.isLooking && !saidIn.has(castle.dressed) && run.time - lookedAt > DARK.looked) {
        lookedAt = run.time;
        if (isDark(watch, howLit, castle.dressed.storeys)) {
          saidIn.add(castle.dressed);
          darkAt = run.time;
        }
      }
      // What the clock does is the more pressing.
      const isCalm = !saysOfBells(bells) && run.heldFor === undefined && !run.guards.some(isRoused);
      const now = (darkAt !== undefined && isCalm && run.time - darkAt < DARK.said ? IN_THE_DARK : undefined) ?? saysNow(run, company?.who, bells, late) ?? (run.time < HABIT + late ? habit : undefined);
      if (run.time - where.at > SAID_ANEW) where = { words: wayOutOf(watch, run.player), at: run.time };
      const task = taskOf(watch, to, where.words, by);
      // Nobody is left to see them, once the only one of them is asleep.
      return { task: run.guards.every(({ state }) => state === 'stunned') ? task.replace(', unseen,', ',') : task, ...(now && { now }) };
    },
    button: '',
    isSteered: true,
    meter: undefined,
    meterName: '',
    get seconds() { return run.took; },
    par: run.par,
    another: 'Another room',
    counts: { clean: ['never once seen', ''], mistakes: ['caught once', 'times caught'] },
    get result() { return run.result; },
    get verdict() { return run.result && (run.isTaken ? '' : resultWords(run.result, run.wentRound)); },
    get ends() {
      const { x, y, z, yaw } = run.player;
      return { x, y, z, yaw };
    },
    // Whoever has his dinner is at it, until something is the matter.
    get others() { return watch.dinner === 'fed' && isEater ? run.guards.map((guard) => (!guard.act && (guard.state === 'patrolling' || run.isLookingRound) ? { ...guard, head: run.isLookingRound ? guard.head : 0, act: EATS, hasCheese: true } : guard)) : run.guards; },
    // One who has drunk what was in his cup sleeps on where he dropped.
    get stays() { return run.guards.filter(({ state }) => state === 'stunned'); },
    heard(animal): readonly HeardAt[] {
      const { x, y, z, vx, vz, vy, standing, crouching = false } = run.player;
      const seconds = run.time - listened;
      listened = run.time;
      return [
        ...ears({ seconds, animal, at: { x, y, z }, steps: Math.floor(walked * STEPS), speed: Math.hypot(vx, vz), standing, crouching, vy, surface: underfoot(x, y, z).surface, doing: {} }),
        ...guardEars(seconds, run.guards, { x, y, z }).map((one) => heardBehind(one, run.player)),
      ];
    },
    draw(stage, seconds) { (view ??= createLanternLight(stage, level, watch.guards.length, EVADE.hearWalking, watch.isOnStair)).draw(run, seconds); },
    dispose() {
      globalThis.removeEventListener?.('heist-noise', hearNoise);
      view?.dispose();
      view = undefined;
    },
    run,
  };
}

export const evade: Minigame = {
  name: 'evade',
  label: 'Past the guards',
  begin(castle, round, seed, room) {
    const watch = watchIn(castle.dressed.storeys, castle.level, round, seed, room, howLitIn({ dressed: castle.dressed }));
    return watch && evading(castle, watch);
  },
};
