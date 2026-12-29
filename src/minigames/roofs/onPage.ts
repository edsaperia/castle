// Bat's kit as the page plays it (`?bat`): set down on a roof of the castle, to go where he likes. No task and no clock.
import type { OpenCastle } from '../../castle/createCastle';
import type { Doing } from '../../crew/acts';
import type { Level } from '../../player/level';
import type { View } from '../../player/walk';
import { add, sub, unit } from '../../play/vec';
import { createRopes, type Ropes } from '../../ropes/ropes';
import { metres } from '../../scale';
import type { Asked } from '../frame';
import type { Body, Minigame, Playing, Spot } from '../minigame';
import { createAtThings, type AtThing } from './atThings';
import { createComers } from './comers';
import { startKit, type Kit } from './kit';
import { EYE, KIT } from './measures';
import { createKitEars } from './sounds';
import { findRoof } from './start';
import { createKitView, type KitView } from './view';
import { buttonOf, INTRO, saysNow, taskNow } from './words';

/** The paws hold a rope so far over the feet, as the crew are drawn on one. */
const HOLD = metres(1.78);
/** So far under where he began, he may be put back there: it is a long climb. */
const LOW = metres(6);
/** The paw goes out after the hook for so long, before both have hold of the rope. */
const THROWS = 0.45;
const turnBy = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** `ropes` is where the castle keeps the ropes left in it: his stay there, and any there already he can climb. */
export function roaming(level: Level, start: Spot, ropes: Ropes = createRopes(), keepsRope = false): Playing & { kit: Kit; faces(yaw: number): void } {
  const kit = startKit(level, start, ropes, keepsRope);
  const comers = createComers(level, ropes);
  let [yaw, pitch]: [number, number] = [start.yaw, EYE.pitch];
  /** When a swipe last turned the view: for a while after that it is left where it was put. */
  let turned = -9;
  let eye: View | undefined;
  let far: number = EYE.back;
  let view: KitView | undefined;
  /** Moved aside for a rope across, from 0 to 1, and to which side. */
  let [aside, side] = [0, 0];

  /** Stringing one across, and for a moment after, unless he is off. */
  function isAtRope(): boolean {
    const last = kit.happenings.at(-1);
    return kit.next === 'throw' || kit.next === 'pull' || !!last?.kind.startsWith('is tight') && kit.time - last.at < 2.5 && Math.hypot(kit.velocity.x, kit.velocity.z) < metres(0.5);
  }
  function camera(seconds: number): View {
    const { at, velocity, doing } = kit;
    const flat = Math.hypot(velocity.x, velocity.z);
    if (kit.time - turned > EYE.waits) {
      // Round behind the way he goes, more quickly the faster that is; on a wall it stays.
      const isStrung = isAtRope();
      const isOnStone = doing === 'climbs' || doing === 'down the rope' || doing === 'on a rope' || isStrung;
      const goes = isOnStone ? kit.yaw : flat > metres(1.5) ? Math.atan2(-velocity.x, -velocity.z) : yaw;
      const back = Math.abs(turnBy(yaw, goes));
      // Coming towards the eye, he is not turned after.
      const share = back > 2.4 && !isOnStone ? 0 : 1 - Math.exp(-EYE.turns * Math.min(1.6, flat / KIT.run.speed + (doing === 'climbs' ? 0.8 : isOnStone ? 1.6 : 0)) * seconds);
      yaw += turnBy(yaw, goes) * share;
      const tips = doing === 'glides' ? clamp(kit.slope * 0.6 - 0.12, -0.6, 0.2) : doing === 'down the rope' ? -0.35 : doing === 'climbs' ? 0.15 : isStrung ? -0.2 : EYE.pitch;
      pitch += (tips - pitch) * (1 - Math.exp(-1.6 * seconds));
    }
    const isStringing = isAtRope();
    aside += ((isStringing ? 1 : 0) - aside) * (1 - Math.exp(-4 * seconds));
    const from = { x: at.x, y: at.y + KIT.chest + EYE.over * 0.55, z: at.z };
    if (aside > 0.01) {
      // To the side with more room, for the rope to be seen past him.
      const right = { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
      const room = (sign: number) => level.cast?.(from.x, from.y, from.z, right.x * sign, 0, right.z * sign, EYE.aside + EYE.off)?.distance ?? EYE.aside + EYE.off;
      side ||= room(1) >= room(-1) ? 1 : -1;
      const to = Math.max(0, Math.min(EYE.aside, room(side) - EYE.off)) * aside * side;
      from.x += right.x * to;
      from.z += right.z * to;
      from.y += EYE.above * aside;
    } else side = 0;
    const way = { x: Math.sin(yaw) * Math.cos(pitch), y: -Math.sin(pitch) + EYE.over * 0.18, z: Math.cos(yaw) * Math.cos(pitch) };
    const back = unit(way);
    const wide = doing === 'glides' ? 1.25 : 1;
    // Never in stone, nor just before it: at once nearer, and slowly back.
    const hit = level.cast?.(from.x, from.y, from.z, back.x, back.y, back.z, EYE.back * wide + EYE.off);
    const free = clamp((hit?.distance ?? Infinity) - EYE.off, metres(0.5), EYE.back * wide);
    far = free < far ? free : far + (free - far) * (1 - Math.exp(-3 * seconds));
    const place = add(from, back, far);
    const smooth = eye ? 1 - Math.exp(-EYE.follows * seconds) : 1;
    const on = eye ? add(eye, sub(place, eye), smooth) : place;
    // What the smoothing puts in stone is not smoothed.
    const gap = unit(sub(on, from));
    const reach = Math.hypot(on.x - from.x, on.y - from.y, on.z - from.z);
    const blocked = level.cast?.(from.x, from.y, from.z, gap.x, gap.y, gap.z, reach + EYE.off * 0.5);
    const spot = blocked ? place : on;
    return (eye = { ...spot, yaw, pitch });
  }
  /** What his paws do with a rope across: one points where it is to go, and whirls the hook; and both have hold of it once it is thrown. */
  function stringing(): Doing {
    if (kit.doing === 'aims across') return { aim: { yaw: kit.yaw, pitch: 0.12 }, feels: 'sly' };
    if (kit.doing === 'throws across' && kit.time - kit.since < THROWS) return { threw: kit.time - kit.since < 0.1, feels: 'sly' };
    return { isCarrying: true, feels: kit.next === 'pull' ? 'straining' : 'sly' };
  }
  function doingNow(): Body {
    const { at, velocity: v, yaw: faces, doing, out, rope, lean, slope } = kit;
    const place = { ...at, yaw: faces };
    if (doing === 'runs' || doing === 'vaults' || doing === 'along a wall') return { ...place, yaw, standing: doing !== 'vaults', vy: doing === 'vaults' ? 1 : 0, walks: { vx: v.x, vz: v.z, pitch: 0, crouching: false }, doing: { feels: kit.row > 2 ? 'delighted' : 'sly' } };
    if (doing === 'climbs') return { ...place, standing: false, vy: 0, doing: { hold: { on: 'wall', out: [out!.x, out!.z] } } };
    if (kit.sliding) return { ...place, standing: kit.sliding.phase === 'gets off', vy: 0, doing: kit.sliding.phase === 'gets off' ? { feels: 'delighted' } : { hold: { on: 'rope', up: [0, 1, 0], isPulled: false }, feels: 'delighted' } };
    if (kit.on) return { ...place, standing: !kit.on.isHanging, vy: 0, doing: kit.on.isHanging ? { hold: { on: 'rope', up: [0, 1, 0], isPulled: false }, feels: 'sly' } : { feels: 'delighted' } };
    if (rope && (doing === 'swings' || doing === 'down the rope')) {
      const up = unit(sub(rope.anchor, add(at, { x: 0, y: KIT.chest, z: 0 })));
      return { ...place, y: at.y + KIT.chest - HOLD + metres(0.5), standing: false, vy: 0, doing: { hold: { on: 'rope', up: [up.x, up.y, up.z], isPulled: false }, feels: 'delighted' } };
    }
    if (doing === 'glides') return { ...place, standing: false, vy: -1, doing: { flies: { left: lean, up: slope * 0.8 }, play: 'glide', banks: clamp(lean / KIT.glide.leans, -1, 1), feels: 'delighted' } };
    if (kit.next === 'throw' || kit.next === 'pull') return { ...place, standing: true, vy: 0, doing: stringing() };
    return { ...place, standing: false, vy: v.y, doing: { feels: 'delighted' } };
  }

  const atThings = createAtThings();
  /** What can be done here and now, each at its thing. */
  function things(): AtThing[] {
    const [{ downAt, acrossTo }, { next, top }] = [kit, comers];
    const isStringing = kit.next === 'pull' || kit.doing === 'aims across';
    return [
      ...(next && top ? [{ name: 'come', label: `${next} up`, key: 'KeyF', at: top, isBeside: true as const }] : []),
      ...(isStringing ? [{ name: 'across', label: 'Leave it', key: 'KeyX', at: kit.at, isBeside: true as const }] : acrossTo ? [{ name: 'across', label: 'Rope across', key: 'KeyX', at: acrossTo }] : []),
      ...(downAt ? [{ name: 'rope', label: 'Rope down', key: 'KeyC', at: downAt }] : []),
    ];
  }

  return {
    round: 1,
    who: 'bat',
    isUnhurried: true,
    keepsButton: true,
    tick(seconds, asked: Asked) {
      for (const name of atThings.tick(seconds, asked.deeds)) this.act!(name);
      if (asked.turnLeft || asked.turnUp) turned = kit.time;
      yaw += asked.turnLeft ?? 0;
      pitch = clamp(pitch + (asked.turnUp ?? 0), EYE.lowest, EYE.highest);
      comers.tick(seconds);
      kit.tick(seconds, { right: asked.right, up: asked.up, isHeld: asked.isHeld, yaw, ...(asked.turnLeft && { swiped: asked.turnLeft }), ...(asked.isLook && { isLook: true }) });
    },
    get body() { return doingNow(); },
    camera,
    get says() { const now = saysNow(kit); return { task: taskNow(kit), left: '', ...(now && { now }) }; },
    intro: INTRO,
    get button() { return buttonOf(kit); },
    // Only there while they do something: one that did nothing would lie under the thumb that leaps.
    get deeds() { return atThings.deeds(things()); },
    get actions() {
      return [...atThings.small(things()), ...(kit.doing === 'runs' && kit.at.y < start.y - LOW ? [{ name: 'back', label: 'Back up', key: 'KeyR' }] : [])];
    },
    act(name) {
      if (name === 'rope') kit.goDown();
      if (name === 'across') kit.goAcross();
      if (name === 'come') comers.call();
      if (name === 'back' && kit.at.y < start.y - LOW) [yaw, pitch, eye, far] = [start.yaw, EYE.pitch, undefined, EYE.back], kit.goBack();
    },
    get meter() { return kit.doing === 'pulls tight' ? Math.min(0.99, kit.across!.tight) : undefined; },
    meterName: 'tight',
    get seconds() { return kit.time; },
    par: 60,
    another: 'Another roof',
    counts: { clean: ['', ''], mistakes: ['', ''] },
    result: undefined,
    verdict: undefined,
    get ends() { return { ...kit.at, yaw: kit.yaw }; },
    others: [],
    get friends() { return comers.friends; },
    heard: createKitEars(kit),
    draw(stage, _seconds, paws) { (view ??= createKitView(stage)).draw(kit, paws); },
    dispose() {
      view?.dispose();
      view = undefined;
    },
    kit,
    /** Seen from behind him at once, turned this way. */
    faces(next) { [yaw, pitch, eye, far] = [next, EYE.pitch, undefined, EYE.back]; },
  };
}

export const roofs: Minigame = {
  name: 'roofs',
  label: 'Over the roofs',
  begin(castle: OpenCastle, _round, seed) {
    const search = findRoof(castle, seed);
    for (;;) {
      const { done, value } = search.next();
      if (done) return value && roaming(castle.level, value, castle.ropes);
    }
  },
};
