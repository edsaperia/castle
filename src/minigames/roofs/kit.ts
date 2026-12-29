// Bat's kit, a tick at a time, as plain numbers: he runs, vaults, leaps, runs along walls and up them, swings on his hook,
// goes down his rope and glides (#269). One button is always the next thing, and it is held and let go. Nothing hurts him:
// his wings catch him. It knows the castle only as the `Level` that everybody walks in.
import type { Level } from '../../player/level';
import { BODY_HEIGHT, BODY_RADIUS, STEP_HEIGHT } from '../../player/measures';
import { pushOut } from '../../player/movement';
import { fits, moveBody } from '../../play/body';
import { aimHook } from '../../play/grapple';
import { add, dot, length, scale, sub, unit, vec, type Vec } from '../../play/vec';
import { goOnRope, onRope, type OnRope } from '../../ropes/climbing';
import { slide, startSliding, type Sliding } from '../../ropes/sliding';
import { ropeAcross, type Strung } from '../../ropes/stringing';
import { createRopes, lieOf, ropeAt, type CastleRope, type Ropes } from '../../ropes/ropes';
import type { Happening } from '../frame';
import type { Spot } from '../minigame';
import { KIT } from './measures';

export type Doing = 'runs' | 'vaults' | 'leaps' | 'along a wall' | 'climbs' | 'swings' | 'down the rope' | 'on a rope' | 'aims across' | 'throws across' | 'draws in' | 'pulls tight' | 'glides' | 'slides';
/** What the button does next. */
export type Next = 'leap' | 'run along' | 'climb' | 'hook' | 'glide' | 'let go' | 'slide' | 'throw' | 'pull';
export type KitKind = 'leaps' | 'vaults' | 'along a wall' | 'climbs' | 'over the top' | 'throws' | 'holds' | 'lets go' | 'opens his wings' | 'lands' | 'is caught' | 'goes down' | 'stands' | 'takes a rope' | 'up the rope' | 'aims across' | 'throws across' | 'falls short' | 'too short' | 'holds across' | 'slips' | 'is tight, level' | 'is tight, sloping' | 'slides down';
export type KitHappening = Happening<KitKind>;

export interface KitAsked { readonly right: number; readonly up: number; readonly isHeld: boolean; /** The way the eye looks, which the stick goes by. */ readonly yaw: number; /** How far a swipe turns him to the left as he aims, in radians. */ readonly swiped?: number; /** The finger that held has begun to swipe: its letting go throws nothing. */ readonly isLook?: boolean }

export interface Kit {
  /** His feet. */
  readonly at: Vec;
  readonly velocity: Vec;
  readonly yaw: number;
  readonly doing: Doing;
  readonly since: number;
  readonly time: number;
  /** The way out of the wall he is on. */
  readonly out: Vec | undefined;
  /** His rope, from where it holds, while he has it out. */
  readonly rope: { readonly anchor: Vec; readonly long: number } | undefined;
  /** Going up one that hangs there, his own or another's. */
  readonly on: OnRope | undefined;
  /** Down a rope that slopes, hanging from it by his paws: his own or another's (`src/ropes/sliding.ts`). */
  readonly sliding: Sliding | undefined;
  /** Where the hook would hold if it were thrown now. */
  readonly hold: Vec | undefined;
  readonly next: Next;
  /** On his wings: how far he leans, and how steeply he goes up. */
  readonly lean: number;
  readonly slope: number;
  /** Where a rope would take him down, from the edge of a drop just before him, or one that hangs or slopes from there already. */
  readonly downAt: Vec | undefined;
  goDown(): void;
  /** The place across the drop before him that a rope could be pulled tight to. */
  readonly acrossTo: Vec | undefined;
  /** Begins to aim at one, or leaves it. */
  goAcross(): void;
  /** Has him stand somewhere and string this one, and no other: turned this way to begin with, he finds the line of it. */
  strings(at: Vec, yaw: number, rope: Strung): void;
  /**
   * The rope across as he aims, throws and pulls it: how far the hook has got, from 0 to 1, and how tight it is; and
   * how much of the way it has reach for, as he whirls it or as it was thrown, or undefined while he does not whirl it.
   */
  readonly across: { readonly rope: Strung; readonly thrown: number; readonly tight: number; readonly reach: number | undefined } | undefined;
  /** Where his hook would go now if he let go of it, on target or not, where he is sent to throw to one place: the way he points, and that place. */
  readonly points: { readonly to: Vec; readonly goal: Vec; readonly reach: number | undefined } | undefined;
  /** Set down again where he began. */
  goBack(): void;
  /** Things joined one to the next since he last ran. */
  readonly row: number;
  readonly best: number;
  readonly happenings: readonly KitHappening[];
  tick(seconds: number, asked: KitAsked): void;
}

const level2 = (a: Vec): Vec => vec(a.x, 0, a.z);
const facing = (yaw: number): Vec => vec(-Math.sin(yaw), 0, -Math.cos(yaw));
const yawOf = (way: Vec) => Math.atan2(-way.x, -way.z);
const turnBy = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const toward = (from: Vec, to: Vec, most: number): Vec => { const by = sub(to, from); const far = length(by); return far <= most ? to : add(from, by, most / far); };
/** Under the edge of his feet, too, there is ground. */
const FEET = [[0, 0], ...Array.from({ length: 6 }, (_, k) => [Math.cos((k * Math.PI) / 3) * BODY_RADIUS * 0.8, Math.sin((k * Math.PI) / 3) * BODY_RADIUS * 0.8])] as const;

/** How much of the way his hook has reach for, whirled for so long: it swells and sinks as it goes round. */
export function whirled(seconds: number): number {
  const { least, most, takes } = KIT.whirl;
  return least + ((most - least) * (1 - Math.cos((seconds / takes) * 2 * Math.PI))) / 2;
}

/** `ropes` are the castle's; one who `keepsRope` has it for something else, and throws no hook on the way. */
export function startKit(level: Level, start: Spot, ropes: Ropes = createRopes(), keepsRope = false): Kit {
  let at: Vec = vec(start.x, start.y, start.z);
  let v: Vec = vec(0, 0, 0);
  let [yaw, time, since] = [start.yaw, 0, 0];
  let doing: Doing = 'runs';
  let wasHeld = true;
  let out: Vec | undefined;
  let along: Vec = vec(1, 0, 0);
  let rope: { anchor: Vec; long: number; isSet: number } | undefined;
  /** The rope he hangs on that was there already; and where he stood when he let his own down. */
  let on: OnRope | undefined;
  let sliding: Sliding | undefined;
  let from: Vec | undefined;
  /** Which way the button takes him on it: up is 1. */
  let goes: 1 | -1 = 1;
  /** The rope across: where he saw that there could be one, which way he looked last, the one he aims at, and how tight it is. */
  let seen: { from: Vec; yaw: number; to: Vec } | undefined;
  let turn = 0;
  let strung: Strung | undefined;
  let given: Strung | undefined;
  let isWound = false;
  /** Since when he whirls the hook, and what reach it was let go with. */
  let [whirledAt, reach] = [0, 1];
  /** Sent to throw, from when a press is one. */
  let settledAt = -1;
  let tight = 0;
  let hold: Vec | undefined;
  let looked = -9;
  let [lean, slope, speed] = [0, 0, 0];
  /** Let go of a wall or a rope, he is not at once on it again. */
  let freeFrom = 0;
  let over: { from: Vec; to: Vec; high: number } | undefined;
  let [row, best] = [0, 0];
  const happenings: KitHappening[] = [];
  const tell = (kind: KitKind) => { happenings.push({ kind, number: (happenings.at(-1)?.number ?? 0) + 1, at: time }); if (happenings.length > 60) happenings.splice(0, 20); };
  const now = (to: Doing) => {
    [doing, since] = [to, time];
    if (to === 'runs') row = 0; else if (to !== 'leaps') best = Math.max(best, ++row);
  };
  const cast = (from: Vec, way: Vec, far: number) => level.cast?.(from.x, from.y, from.z, way.x, way.y, way.z, far);
  const chest = () => vec(at.x, at.y + KIT.chest, at.z);
  const groundAt = (x: number, y: number, z: number, up: number, reach: number) => FEET.reduce<number | undefined>((high, [dx, dz]) => {
    const found = level.surfaceBelow(x + dx, z + dz, y + up, y - reach);
    return found !== undefined && (high === undefined || found > high) ? found : high;
  }, undefined);
  /** The wall beside him, from the knees to the chest: the way out of it, and how far off his body it is. */
  const wallBy = (reach: number): { out: Vec; far: number } | undefined => {
    const contact = level.nearest(at.x, at.z, at.y + KIT.chest * 0.45, at.y + KIT.chest, BODY_RADIUS + reach);
    return contact && contact.distance > 1e-6 ? { out: vec(-contact.dx / contact.distance, 0, -contact.dz / contact.distance), far: contact.distance - BODY_RADIUS } : undefined;
  };

  /** Whether nothing is between his chest and just before a place. */
  const isClear = (from: Vec, to: Vec) => { const by = sub(to, from); const far = length(by); return !cast(from, scale(by, 1 / far), far); };
  /**
   * The best place for the hook ahead of him and over him: whatever is overhead, a bridge, an arch or a beam, before the top
   * of a wall or a battlement, and of those one that he would swing by before one that he would swing at.
   */
  function findHold(wayYaw: number): Vec | undefined {
    if (!level.cast || keepsRope) return undefined;
    const from = chest();
    let [found, worth]: [Vec | undefined, number] = [undefined, -Infinity];
    const offer = (anchor: Vec, aside: number, isOverhead: boolean, extra: number) => {
      const by = sub(anchor, from);
      const far = length(by);
      if (far < KIT.hook.least || far > KIT.hook.most || by.y < (isOverhead ? KIT.hook.under : KIT.hook.top)) return;
      // Ahead rather than aside, about 45° up, and not too near.
      const own = extra - Math.abs(aside) - Math.abs(Math.atan2(by.y, Math.hypot(by.x, by.z)) - 0.85) + Math.min(1, far / (KIT.hook.most * 0.6));
      if (own <= worth) return;
      // Seen from where he is: a hook on a top comes over its edge from his side.
      const edge = add(anchor, unit(level2(sub(from, anchor))), KIT.hook.over);
      if (isClear(from, vec(edge.x, anchor.y + (isOverhead ? -0.03 : 0.05), edge.z))) [found, worth] = [anchor, own];
    };
    for (const aside of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8]) {
      const ahead = facing(wayYaw + aside);
      for (const up of [0.12, 0.25, 0.4, 0.55, 0.7, 0.9, 1.15]) {
        const aim = aimHook(cast, from, vec(ahead.x * Math.cos(up), Math.sin(up), ahead.z * Math.cos(up)), at.y);
        if ('hold' in aim) offer(aim.hold.anchor, aside, aim.hold.over === 'overhead', aim.hold.over === 'overhead' ? 0.6 : 0);
      }
      // The wall he sees there, and up to its top.
      const wall = cast(from, ahead, KIT.hook.most);
      if (!wall || Math.abs(wall.ny) > 0.5) continue;
      const [x, z] = [from.x + ahead.x * wall.distance - wall.nx * 0.1, from.z + ahead.z * wall.distance - wall.nz * 0.1];
      const top = level.surfaceBelow(x, z, from.y + KIT.hook.most, from.y);
      if (top !== undefined) offer(vec(x, top, z), aside, false, Math.abs(aside) < 0.2 ? -0.4 : 0);
    }
    return found;
  }
  function whatNext(): Next {
    if (doing === 'swings' || doing === 'along a wall' || doing === 'climbs' || doing === 'glides') return 'let go';
    if (doing === 'down the rope' || doing === 'slides') return 'slide';
    if (doing === 'aims across' || doing === 'throws across' || doing === 'draws in') return 'throw';
    if (doing === 'pulls tight') return 'pull';
    if (doing === 'on a rope') return goes > 0 ? 'climb' : 'slide';
    if (doing === 'runs' && ropeAt(ropes, at, 'foot', KIT.down.near, STEP_HEIGHT)) return 'climb';
    const wall = wallBy(KIT.wall.near);
    if (wall && time >= freeFrom) {
      const isAt = dot(facing(yaw), wall.out) < -0.72;
      if (isAt) return 'climb';
      if (doing === 'leaps' && length(sub(level2(v), scale(wall.out, dot(v, wall.out)))) > KIT.wall.least) return 'run along';
    }
    if (doing === 'runs' || doing === 'vaults') return 'leap';
    return hold ? 'hook' : 'glide';
  }

  // --- on his feet
  function runs(seconds: number, wish: Vec, isNew: boolean) {
    const want = scale(wish, KIT.run.speed);
    v = toward(level2(v), want, KIT.run.starts * seconds);
    if (length(v) > 0.05) yaw += turnBy(yaw, yawOf(v)) * (1 - Math.exp(-KIT.run.turns * seconds));
    if (isNew) {
      const rope = ropeAt(ropes, at, 'foot', KIT.down.near, STEP_HEIGHT);
      if (rope) return takes(rope, 1);
      if (whatNext() === 'climb') return begins('climbs');
      v = vec(v.x, KIT.leap.up, v.z);
      tell('leaps');
      return now('leaps');
    }
    const before = at;
    const moved = pushOut(level, at.x + v.x * seconds, at.y, at.z + v.z * seconds) ?? at;
    const wanted = length(v) * seconds;
    const got = Math.hypot(moved.x - before.x, moved.z - before.z);
    // Held up by something low that he runs at: over it, or on to it.
    if (wanted > 1e-4 && got < wanted * 0.6 && length(wish) > 0.4 && goesOver(unit(level2(wish)))) return;
    const ground = groundAt(moved.x, at.y, moved.z, STEP_HEIGHT + 1e-3, STEP_HEIGHT);
    if (ground === undefined) {
      at = vec(moved.x, at.y, moved.z);
      return now('leaps');
    }
    at = vec(moved.x, ground, moved.z);
  }
  function goesOver(way: Vec): boolean {
    const high = KIT.vault.high;
    const topAt = (far: number) => level.surfaceBelow(at.x + way.x * far, at.z + way.z * far, at.y + high, at.y - KIT.vault.high);
    let top: number | undefined;
    let far = BODY_RADIUS * 0.6;
    for (; far < BODY_RADIUS + KIT.wall.near; far += BODY_RADIUS * 0.25) {
      const found = topAt(far);
      if (found !== undefined && found > at.y + STEP_HEIGHT) { top = found; break; }
    }
    if (top === undefined) return false;
    // How thick it is, and what is beyond.
    let end = far;
    while (end < far + KIT.vault.thick * 2 && (topAt(end) ?? -Infinity) > at.y + STEP_HEIGHT) end += BODY_RADIUS * 0.25;
    const isThin = end - far <= KIT.vault.thick;
    const goal = isThin ? end + BODY_RADIUS * 1.3 : far + BODY_RADIUS * 1.1;
    const place = vec(at.x + way.x * goal, 0, at.z + way.z * goal);
    const y = isThin ? Math.min(top, groundAt(place.x, top, place.z, 0.01, KIT.vault.high * 2) ?? at.y) : top;
    const to = vec(place.x, y, place.z);
    if (!fits(level, to)) return false;
    over = { from: at, to, high: top + 0.03 };
    v = scale(way, Math.max(length(level2(v)), KIT.run.speed * 0.85));
    yaw = yawOf(way);
    tell('vaults');
    now('vaults');
    return true;
  }
  function vaults(isNew: boolean) {
    const { from, to, high } = over!;
    const k = clamp((time - since) / KIT.vault.takes, 0, 1);
    const arc = Math.sin(Math.PI * Math.min(1, k * 1.05));
    at = vec(from.x + (to.x - from.x) * k, Math.max(from.y + (to.y - from.y) * k, from.y + (high - from.y) * arc), from.z + (to.z - from.z) * k);
    if (isNew && k > 0.3) {
      v = vec(v.x, KIT.leap.up, v.z);
      tell('leaps');
      now('leaps');
    } else if (k >= 1) {
      at = to;
      now(groundAt(at.x, at.y, at.z, STEP_HEIGHT, STEP_HEIGHT) === undefined ? 'leaps' : 'runs');
    }
  }

  // --- in the air
  function moves(seconds: number): { isDown: boolean; hit: Vec | undefined } {
    const moved = moveBody(level, at, scale(v, seconds));
    // What stopped him: the part of his way that he did not go.
    const lost = level2(sub(add(at, v, seconds), moved.at));
    const hit = length(lost) > length(level2(v)) * seconds * 0.35 + 1e-5 ? unit(scale(lost, -1)) : undefined;
    let isDown = moved.isOnFloor;
    let y = moved.at.y;
    if (!isDown && v.y <= 0) {
      const ground = groundAt(moved.at.x, y, moved.at.z, STEP_HEIGHT * 0.6, 0);
      if (ground !== undefined) [isDown, y] = [true, ground];
    }
    if (moved.isHeadStopped && v.y > 0) v = vec(v.x, 0, v.z);
    at = vec(moved.at.x, y, moved.at.z);
    return { isDown, hit };
  }
  function lands() {
    v = level2(v);
    const fast = length(v);
    if (fast > KIT.run.speed * 1.15) v = scale(v, (KIT.run.speed * 1.15) / fast);
    [lean, slope] = [0, 0];
    tell('lands');
    now('runs');
  }
  function leaps(seconds: number, wish: Vec, isHeld: boolean, isNew: boolean) {
    v = vec(v.x, Math.max(-KIT.leap.fastest, v.y - KIT.leap.falls * seconds), v.z);
    const fast = Math.max(length(level2(v)), KIT.run.speed);
    if (length(wish) > 0.1) { const own = toward(level2(v), scale(wish, fast), KIT.leap.steers * seconds); v = vec(own.x, v.y, own.z); }
    if (length(level2(v)) > 0.3) yaw += turnBy(yaw, yawOf(v)) * (1 - Math.exp(-7 * seconds));
    const next = whatNext();
    // Held on through the air, a wall that comes is taken, and as he begins to fall his wings open: a stranger who was told to
    // hold held on from the leap. The hook wants a press of its own.
    if (isNew || isHeld && (next === 'run along' || next === 'climb' || (next === 'glide' && v.y < 0))) {
      if (next === 'run along') return begins('along a wall');
      if (next === 'climb') return begins('climbs');
      if (next === 'hook') return throws(hold!);
      return opens();
    }
    const { isDown } = moves(seconds);
    if (isDown) return lands();
    // Nothing hurts him.
    if (v.y < -KIT.caught.faster && groundAt(at.x, at.y, at.z, 0, KIT.caught.near) !== undefined) {
      v = vec(v.x, -KIT.caught.to, v.z);
      tell('is caught');
    }
  }

  // --- on a wall
  function begins(how: 'along a wall' | 'climbs') {
    const wall = wallBy(KIT.wall.near * 1.3);
    if (!wall) return;
    out = wall.out;
    if (how === 'along a wall') {
      const side = sub(level2(v), scale(out, dot(v, out)));
      along = length(side) > 1e-3 ? unit(side) : vec(-out.z, 0, out.x);
      yaw = yawOf(along);
    } else yaw = yawOf(scale(out, -1));
    v = vec(0, 0, 0);
    tell(how === 'climbs' ? 'climbs' : 'along a wall');
    now(how);
  }
  function offWall(way: Vec, up: number) {
    v = vec(way.x, up, way.z);
    yaw = yawOf(way);
    freeFrom = time + 0.22;
    out = undefined;
    tell('leaps');
    now('leaps');
  }
  function runsAlong(seconds: number, wish: Vec, isHeld: boolean) {
    const t = time - since;
    if (!isHeld) return offWall(add(add(scale(along, KIT.wall.speed), out!, KIT.wall.off), wish, KIT.wall.off * 0.4), KIT.wall.leaps);
    // Against the wall as it goes, round what bend it has.
    v = add(add(scale(along, KIT.wall.speed), out!, -KIT.wall.near), vec(0, 1, 0), KIT.wall.up - KIT.wall.falls * t);
    const { x, z } = at;
    const { isDown } = moves(seconds);
    v = scale(along, KIT.wall.speed);
    if (isDown && t > 0.2) return lands();
    const wall = wallBy(KIT.wall.near);
    const gone = Math.hypot(at.x - x, at.z - z);
    if (!wall) return offWall(scale(along, KIT.wall.speed), Math.max(0, KIT.wall.up - KIT.wall.falls * t));
    out = wall.out;
    const side = sub(along, scale(out, dot(along, out)));
    if (gone < KIT.wall.speed * seconds * 0.3 || length(side) < 0.4) return begins('climbs');
    along = unit(side);
    yaw = yawOf(along);
    if (t > KIT.wall.takes) offWall(add(scale(along, KIT.wall.speed), out, KIT.wall.off * 0.3), 0);
  }
  function climbs(seconds: number, asked: KitAsked) {
    if (!isHeldOn(asked)) return offWall(add(scale(out!, KIT.climb.off), wishOf(asked), KIT.climb.off * 0.5), KIT.leap.up * 0.75);
    const isDownwards = asked.up < -0.4;
    const aside = vec(-out!.z, 0, out!.x);
    // To the right as he faces it.
    v = add(add(scale(out!, -KIT.wall.near), aside, -asked.right * KIT.climb.aside), vec(0, 1, 0), isDownwards ? -KIT.climb.down : KIT.climb.up);
    const before = at.y;
    const { isDown } = moves(seconds);
    v = vec(0, 0, 0);
    if (isDown && isDownwards) return lands();
    const wall = wallBy(KIT.wall.near);
    if (wall) {
      out = wall.out;
      yaw = yawOf(scale(out, -1));
      // Under something that sticks out he can go no further.
      if (!isDownwards && at.y - before < 1e-4 && time - since > 0.3) offWall(scale(out, KIT.climb.off), 0);
      return;
    }
    // The top is under his paws: over it.
    for (const beyond of [BODY_RADIUS * 1.4, BODY_RADIUS * 2.2, BODY_RADIUS * 3.2]) {
      const [x, z] = [at.x - out!.x * beyond, at.z - out!.z * beyond];
      const top = level.surfaceBelow(x, z, at.y + KIT.climb.over, at.y - KIT.climb.over);
      if (top === undefined || !fits(level, vec(x, top, z))) continue;
      at = vec(x, top, z);
      v = scale(out!, -KIT.run.speed * 0.6);
      out = undefined;
      tell('over the top');
      return now('runs');
    }
    offWall(scale(out!, -KIT.run.speed * 0.5), KIT.leap.up * 0.5);
  }

  // --- on the rope
  function throws(anchor: Vec) {
    const far = length(sub(anchor, chest()));
    // Short enough to go clear of the ground at the lowest.
    const ground = level.surfaceBelow(anchor.x, anchor.z, anchor.y - 0.2, at.y - KIT.hook.most) ?? -Infinity;
    const free = anchor.y - Math.max(ground, groundAt(at.x, at.y, at.z, 0, KIT.hook.most) ?? -Infinity) - KIT.chest - KIT.hook.clear;
    rope = { anchor, long: Math.max(KIT.hook.least * 0.6, Math.min(far * KIT.hook.slack, free)), isSet: time + KIT.hook.flies };
    tell('throws');
    now('swings');
  }
  function swings(seconds: number, wish: Vec, asked: KitAsked) {
    const { anchor, isSet } = rope!;
    if (time < isSet) {
      v = vec(v.x, v.y - KIT.leap.falls * seconds * 0.7, v.z);
      moves(seconds);
      if (time + seconds >= isSet) tell('holds');
      return;
    }
    if (!isHeldOn(asked)) {
      v = add(scale(v, KIT.hook.off), vec(0, 1, 0), KIT.hook.lift);
      rope = undefined;
      freeFrom = time + 0.12;
      tell('lets go');
      return now('leaps');
    }
    // Hanging still, the stick goes up and down the rope; moving, it swings him.
    const isStill = length(v) < metresStill;
    if (isStill && Math.abs(asked.up) > 0.3) rope!.long = clamp(rope!.long - asked.up * KIT.hook.climbs * seconds, KIT.hook.least * 0.4, KIT.hook.most);
    v = add(v, vec(0, -1, 0), KIT.hook.falls * seconds);
    if (!isStill || Math.abs(asked.right) > 0.3) v = add(v, wish, KIT.hook.push * seconds);
    v = scale(v, Math.exp(-KIT.hook.bends * seconds));
    const goal = add(chest(), v, seconds);
    const by = sub(goal, anchor);
    const far = length(by);
    if (far > rope!.long) {
      // Taut: it takes away what would lengthen it, and draws him in quickly but not at once.
      const way = scale(by, 1 / far);
      const pulls = Math.max(rope!.long, far - KIT.hook.climbs * 4 * seconds);
      const place = add(anchor, way, pulls);
      const outwards = dot(v, way);
      if (outwards > 0) v = add(v, way, -outwards);
      const moved = moveBody(level, at, sub(place, chest()));
      const lost = level2(sub(place, add(moved.at, vec(0, KIT.chest, 0))));
      at = moved.at;
      if (length(lost) > 0.01) {
        // Swung at a wall, he takes it: along it if he comes to it aslant, and otherwise up.
        const into = dot(v, unit(lost));
        if (into > metresStill && time - since > KIT.hook.flies * 2 && wallBy(KIT.wall.near * 1.3)) {
          const isAlong = Math.sqrt(Math.max(0, dot(v, v) - into * into - v.y * v.y)) > Math.max(KIT.wall.least, into);
          rope = undefined;
          tell('lets go');
          return begins(isAlong ? 'along a wall' : 'climbs');
        }
        v = add(v, unit(lost), -Math.max(0, into));
      }
      if (moved.isOnFloor && v.y <= 0.1) {
        rope = undefined;
        return lands();
      }
    } else if (moves(seconds).isDown) {
      rope = undefined;
      return lands();
    }
    if (length(level2(v)) > 0.6) yaw += turnBy(yaw, yawOf(v)) * (1 - Math.exp(-3 * seconds)) * (dot(facing(yaw), unit(level2(v))) > -0.2 ? 1 : 0);
  }
  /** The edge of a drop just before him, over a battlement if there is one: where the rope would hold, and where he would hang. */
  function edge(look = yaw): { place: Vec; anchor: Vec } | undefined {
    if (doing !== 'runs' && doing !== 'aims across') return undefined;
    const way = facing(look);
    const high = KIT.vault.high;
    let anchor = vec(at.x, at.y + 0.04, at.z);
    for (let far = 0.15; far < KIT.down.reach; far += 0.12) {
      const [x, z] = [at.x + way.x * far, at.z + way.z * far];
      const top = level.surfaceBelow(x, z, at.y + high, at.y - KIT.down.drop);
      if (top !== undefined) {
        if (top < at.y - STEP_HEIGHT) return undefined;
        anchor = vec(x, top + 0.04, z);
        continue;
      }
      const place = vec(x + way.x * KIT.down.out, at.y - BODY_HEIGHT, z + way.z * KIT.down.out);
      // A drop where he would hang as well, and not a ledge just under it; and no wall between.
      if (!fits(level, place) || level.surfaceBelow(place.x, place.z, at.y, at.y - KIT.down.drop) !== undefined) continue;
      return cast(vec(at.x, at.y + high + 0.05, at.z), way, far + KIT.down.out) ? undefined : { place, anchor };
    }
    return undefined;
  }
  function goesDown(seconds: number, isHeld: boolean) {
    const { anchor } = rope!;
    if (isHeld) rope!.long += KIT.down.speed * seconds;
    const moved = moveBody(level, at, vec(0, isHeld ? -KIT.down.speed * seconds : 0, 0));
    at = moved.at;
    v = vec(0, isHeld ? -KIT.down.speed : 0, 0);
    const ground = groundAt(at.x, at.y, at.z, STEP_HEIGHT * 0.5, 0.02);
    if (moved.isOnFloor || ground !== undefined && isHeld) {
      // It is left hanging, for whoever comes after.
      ropes.leave({ ends: [{ at: anchor, by: 'hook' }, { at, by: 'nothing' }], stands: { top: from!, foot: at } });
      rope = undefined;
      tell('stands');
      now('runs');
    }
  }

  // --- one pulled tight across a drop, for somebody else
  const farEnd = ({ ends: [{ at: a }, { at: b }] }: Strung): Vec => (length(sub(a, at)) > length(sub(b, at)) ? a : b);
  function acrossAt(look: number): Strung | undefined {
    if (given) {
      const far = farEnd(given);
      return Math.abs(turnBy(look, yawOf(sub(far, at)))) < KIT.across.finds ? given : undefined;
    }
    const near = edge(look);
    // One from there is enough.
    if (!near || ropes.all.some((rope) => lieOf(rope) !== 'hangs' && rope.ends.some(({ at: end }) => length(sub(end, near.anchor)) < KIT.across.apart))) return undefined;
    return ropeAcross(level, at, near.anchor, facing(look));
  }
  /** On his feet by an edge, he looks about him a little at a time. */
  function looksAcross() {
    if (seen && length(sub(seen.from, at)) > KIT.across.moved) seen = undefined;
    if (seen || !edge()) return;
    turn = (turn + 1) % KIT.across.looks.length;
    const look = yaw + KIT.across.looks[turn];
    const one = acrossAt(look);
    if (one) seen = { from: at, yaw: look, to: farEnd(one) };
  }
  function aims(seconds: number, asked: KitAsked, isNew: boolean, isLetGo: boolean) {
    v = vec(0, 0, 0);
    if (given) {
      // One place to throw to: it does not flash past, and he does not turn his back on it.
      const { slows, within, most } = KIT.sent;
      const goal = yawOf(sub(farEnd(given), at));
      const off = turnBy(goal, yaw);
      // By the stick, or by a swipe, which goes as far as the thumb does.
      yaw = goal + clamp(off - asked.right * KIT.across.turns * (Math.abs(off) < within ? slows : 1) * seconds + (asked.swiped ?? 0), -most, most);
    } else yaw += (asked.swiped ?? 0) - asked.right * KIT.across.turns * seconds;
    if (time - looked > KIT.hook.looks * 0.6) {
      looked = time;
      strung = acrossAt(yaw);
    }
    // What he held on to as he came is not the rope.
    // Nor is a press that was meant for his leap.
    if (isNew && time > settledAt) [isWound, whirledAt] = [true, time];
    if (asked.isLook) isWound = false;
    if (!isLetGo || !isWound) return;
    isWound = false;
    strung = acrossAt(yaw);
    if (!strung) return tell('falls short');
    // Told to let go, a thumb does so a little after.
    const held = time - whirledAt;
    reach = whirled(held) < KIT.whirl.catches && whirled(Math.max(0, held - KIT.whirl.late)) >= KIT.whirl.catches ? 1 : whirled(held);
    tell('throws across');
    now('throws across');
  }
  function pulls(seconds: number, isHeld: boolean, isLetGo: boolean) {
    const { across } = KIT;
    if (isLetGo && tight >= across.tight) {
      ropes.leave(strung!);
      tell(lieOf(strung!) === 'level' ? 'is tight, level' : 'is tight, sloping');
      [strung, seen, given] = [undefined, undefined, undefined];
      return now('runs');
    }
    tight = Math.max(0, tight + (isHeld ? across.pulls : -across.eases) * seconds);
    if (tight < across.slips) return;
    // Pulled too hard, the hook comes off, and he has it to throw again.
    tight = 0;
    tell('slips');
    now('aims across');
  }

  // --- on one that hangs there already
  function takes(rope: CastleRope, way: 1 | -1) {
    on = onRope(rope, way > 0 ? 0 : Infinity);
    [goes, v, at] = [way, vec(0, 0, 0), on.at];
    yaw = yawOf(scale(on.out, -1));
    tell('takes a rope');
    now('on a rope');
  }
  function onOne(seconds: number, { isHeld, up }: KitAsked) {
    // The stick turns him round on it, and the button takes him on.
    if (Math.abs(up) > 0.4) goes = up > 0 ? 1 : -1;
    const next = goOnRope(on!, 'bat', isHeld ? goes : 0, seconds);
    v = scale(sub(next.at, at), 1 / seconds);
    [at, on] = [next.at, next.on];
    if (on) return;
    v = next.stands === 'top' ? scale(facing(yaw), KIT.run.speed * 0.4) : vec(0, 0, 0);
    tell(next.stands === 'top' ? 'up the rope' : 'stands');
    now('runs');
  }

  // --- down one that slopes
  function slides(seconds: number) {
    const next = slide(sliding!, seconds);
    v = scale(sub(next.feet, at), 1 / seconds);
    [at, sliding, yaw] = [next.feet, next, yawOf(next.down)];
    if (next.phase !== 'down') return;
    [sliding, v] = [undefined, vec(0, 0, 0)];
    tell('stands');
    now('runs');
  }

  // --- on his wings
  function opens() {
    const flat = length(level2(v));
    speed = Math.max(flat, KIT.glide.slowest * 1.15);
    if (flat > 0.3) yaw = yawOf(v);
    slope = clamp(Math.atan2(v.y, Math.max(flat, 0.5)), -1, 0.35);
    lean = 0;
    tell('opens his wings');
    now('glides');
  }
  function glides(seconds: number, asked: KitAsked) {
    if (!isHeldOn(asked)) {
      tell('lets go');
      return now('leaps');
    }
    const { glide } = KIT;
    lean += (asked.right * glide.leans - lean) * (1 - Math.exp(-glide.answers * seconds));
    yaw -= (lean / glide.leans) * glide.turns * seconds;
    // Forward is down and fast; back spends the speed for height.
    const isSlow = speed < glide.slowest * 1.08;
    const wish = -glide.sinks - Math.max(0, asked.up) * (glide.dives - glide.sinks) + Math.max(0, -asked.up) * (isSlow ? 0 : glide.flares + glide.sinks);
    slope += (wish - slope) * (1 - Math.exp(-glide.answers * seconds));
    speed += (-Math.sin(slope) * KIT.hook.falls - (speed - glide.speed) * glide.drag - Math.sin(glide.sinks) * KIT.hook.falls) * seconds;
    speed = clamp(speed, glide.slowest, glide.fastest);
    v = add(scale(facing(yaw), Math.cos(slope) * speed), vec(0, 1, 0), Math.sin(slope) * speed);
    const { isDown, hit } = moves(seconds);
    if (isDown) return lands();
    // Into a wall: he has it by his paws if he came at it, and slides along it if not.
    if (hit && time - since > 0.15) {
      if (dot(facing(yaw), hit) < -0.55 && wallBy(KIT.wall.near)) return begins('climbs');
      const side = sub(facing(yaw), scale(hit, dot(facing(yaw), hit)));
      if (length(side) > 0.1) yaw += turnBy(yaw, yawOf(side)) * (1 - Math.exp(-8 * seconds));
    }
  }

  const isHeldOn = ({ isHeld }: KitAsked) => isHeld;
  const metresStill = KIT.wall.least * 0.45;
  function wishOf({ right, up, yaw: look }: KitAsked): Vec {
    const [ahead, aside] = [facing(look), vec(Math.cos(look), 0, -Math.sin(look))];
    const wish = add(scale(ahead, up), aside, right);
    const size = length(wish);
    return size > 1 ? scale(wish, 1 / size) : wish;
  }

  return {
    get at() { return at; }, get velocity() { return v; }, get yaw() { return yaw; }, get doing() { return doing; }, get since() { return since; }, get time() { return time; },
    get out() { return doing === 'along a wall' || doing === 'climbs' ? out : undefined; },
    get rope() { return rope && { anchor: rope.anchor, long: rope.long }; }, get on() { return on; }, get sliding() { return sliding; },
    get hold() { return doing === 'leaps' || doing === 'runs' ? hold : undefined; }, get next() { return whatNext(); },
    get lean() { return lean; }, get slope() { return slope; }, get downAt() { return doing === 'runs' ? (ropeAt(ropes, at, 'top', KIT.down.near, STEP_HEIGHT) ?? ropeAt(ropes, at, 'top', KIT.down.near, STEP_HEIGHT, 'slopes'))?.stands!.top ?? edge()?.anchor : undefined; }, get row() { return row; }, get best() { return best; }, happenings,
    get acrossTo() { return doing === 'runs' && seen !== undefined && length(sub(seen.from, at)) < KIT.across.moved ? seen.to : undefined; },
    get across() {
      if (!strung || (doing !== 'aims across' && doing !== 'throws across' && doing !== 'draws in' && doing !== 'pulls tight')) return undefined;
      return {
        rope: strung, tight: doing === 'pulls tight' ? tight : 0,
        thrown: doing === 'aims across' ? 0 : doing === 'throws across' ? Math.min(1, (time - since) / KIT.across.flies) : doing === 'draws in' ? Math.max(0, 1 - (time - since) / KIT.across.draws) : 1,
        reach: doing === 'aims across' ? (isWound ? whirled(time - whirledAt) : undefined) : doing === 'pulls tight' ? 1 : reach,
      };
    },
    get points() {
      if (!given || doing !== 'aims across') return undefined;
      const goal = farEnd(given);
      const long = length(level2(sub(goal, at)));
      return { to: add(vec(at.x, goal.y, at.z), facing(yaw), long), goal, reach: isWound ? whirled(time - whirledAt) : undefined };
    },
    strings(place, look, own) {
      [at, v, yaw, given, strung, looked] = [vec(place.x, place.y, place.z), vec(0, 0, 0), look, own, undefined, -9];
      [rope, on, out, over, hold, lean, slope, sliding] = [undefined, undefined, undefined, undefined, undefined, 0, 0, undefined];
      isWound = false;
      settledAt = time + KIT.whirl.settles;
      tell('aims across');
      now('aims across');
    },
    goAcross() {
      if (given) return;
      if (doing === 'aims across' || doing === 'pulls tight') {
        strung = undefined;
        return now('runs');
      }
      if (!this.acrossTo) return;
      yaw = seen!.yaw;
      v = vec(0, 0, 0);
      looked = -9;
      isWound = false;
      tell('aims across');
      now('aims across');
    },
    goBack() {
      at = vec(start.x, start.y, start.z);
      v = vec(0, 0, 0);
      yaw = start.yaw;
      given = undefined;
      [rope, on, out, over, hold, strung, seen, lean, slope, sliding] = [undefined, undefined, undefined, undefined, undefined, undefined, undefined, 0, 0, undefined];
      now('runs');
    },
    goDown() {
      if (doing !== 'runs') return;
      const own = ropeAt(ropes, at, 'top', KIT.down.near, STEP_HEIGHT);
      if (own) return takes(own, -1);
      // One that slopes from here, his own or another's, he slides down.
      const sloping = ropeAt(ropes, at, 'top', KIT.down.near, STEP_HEIGHT, 'slopes');
      if (sloping && (sliding = startSliding(sloping, 'bat'))) {
        v = vec(0, 0, 0);
        tell('slides down');
        return now('slides');
      }
      const found = edge();
      if (!found) return;
      from = at;
      at = found.place;
      out = scale(facing(yaw), 1);
      yaw += Math.PI;
      rope = { anchor: found.anchor, long: length(sub(found.anchor, chest())), isSet: 0 };
      v = vec(0, 0, 0);
      tell('goes down');
      now('down the rope');
    },
    tick(seconds, asked) {
      time += seconds;
      const wish = wishOf(asked);
      const isNew = asked.isHeld && !wasHeld;
      const isLetGo = wasHeld && !asked.isHeld;
      wasHeld = asked.isHeld;
      if ((doing === 'leaps' || doing === 'runs') && time - looked > KIT.hook.looks) {
        looked = time;
        hold = findHold(length(wish) > 0.3 ? yawOf(wish) : asked.yaw);
        if (doing === 'runs') looksAcross();
      }
      if (doing === 'runs') runs(seconds, wish, isNew);
      else if (doing === 'vaults') vaults(isNew);
      else if (doing === 'leaps') leaps(seconds, wish, asked.isHeld, isNew);
      else if (doing === 'along a wall') runsAlong(seconds, wish, asked.isHeld);
      else if (doing === 'climbs') climbs(seconds, asked);
      else if (doing === 'swings') swings(seconds, wish, asked);
      else if (doing === 'down the rope') goesDown(seconds, asked.isHeld);
      else if (doing === 'aims across') aims(seconds, asked, isNew, isLetGo);
      else if (doing === 'throws across') {
        if (time - since < KIT.across.flies) return;
        // Too short, it drops into the gap, and he draws it in to throw again.
        if (reach < KIT.whirl.catches) { tell('too short'); return now('draws in'); }
        tight = 0;
        tell('holds across');
        now('pulls tight');
      } else if (doing === 'draws in') {
        if (time - since < KIT.across.draws) return;
        now('aims across');
        // Pressed already, it goes round at once.
        if (asked.isHeld) [isWound, whirledAt] = [true, time];
      } else if (doing === 'pulls tight') pulls(seconds, asked.isHeld, isLetGo);
      else if (doing === 'on a rope') onOne(seconds, asked);
      else if (doing === 'slides') slides(seconds);
      else glides(seconds, asked);
    },
  };
}
