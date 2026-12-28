// Mouse goes up with the dinner (docs/HEIST.md, *A dinner sent up*): she gets in under the cover of the kitchen's dumb waiter,
// with the cheese. Up in the hall somebody has waited a long while for it. He takes the cover off and looks. As long as
// nothing moves he thinks nothing of it, and holds out his paw; then a small paw holds out the cheese. He takes it, puts the
// cover back, and turns aside to eat, and she climbs out behind him. Plain data, but for what its view draws.
import type { Doing, Feeling } from '../crew/acts';
import type { GuardBody } from '../guards/guards';
import type { MachineRun } from '../machines/run';
import { ease } from '../minigames/crane';
import { judge, type Asked, type Happening } from '../minigames/frame';
import type { Playing, Seen, Spot } from '../minigames/minigame';
import type { Level } from '../player/level';
import { BODY_RADIUS } from '../player/measures';
import type { Player } from '../player/movement';
import { createRng } from '../rng';
import { metres } from '../scale';
import type { HeardAt } from '../sounds/ears';
import { SPIT } from '../spitMeasures';
import type { Hatch } from './dinner';
import { createWaiterView, type Lies, type WaiterView } from './waiterView';

/** `?heist&castle=mousehold&try=waiter` begins just before it. */
export const WAITER_TRY = 'waiter';

/** Seconds of each part of it that is not the player's. */
export const TAKES = {
  hops: 0.5, covers: 0.55, rises: 1.7, waits: 2.2, rings: 0.8, lifts: 0.65, looks: 0, asks: 0, starts: 1.9, takes: 0.6, shuts: 0.6, turns: 0.7, peeks: 0.8, out: 0.5, creeps: 1.1,
} as const;
export type Part = keyof typeof TAKES;
const NEXT: Readonly<Record<Part, Part | undefined>> = {
  hops: 'covers', covers: 'rises', rises: 'waits', waits: 'rings', rings: 'lifts', lifts: 'looks', looks: 'asks', asks: 'looks', starts: 'lifts', takes: 'shuts', shuts: 'turns', turns: 'peeks', peeks: 'out', out: 'creeps', creeps: undefined,
};
/** He looks for so long, from the least to the most, before he holds out his paw; and holds it out for so long, and longer after each start. */
const [LOOKS, ASKS, KINDER] = [[1.3, 2.9], 1.6, 0.6] as const;
/** Nothing counts so soon after the cover is off: a button that was down already is no slip. */
const GRACE = 0.25;
/** What it is meant to take, for the plan too. */
export const WAITER_PAR = 17;

export const WAITER_WORDS = {
  near: 'Into the dinner lift, and up with it.', up: 'Up with the dinner.', still: 'Quite still, till his paw is out.', now: 'Now we hold out the cheese.',
  soon: 'Too soon. Dinner doesn’t move.', off: 'Off, behind his back.', past: 'He never looked twice.', button: 'Cheese',
} as const;

/** In metres: how far out from the wall he stands, and she sits, and how low in the tray. */
const [HE_STANDS, SHE_SITS, SITS_LOW] = [1.5, 0.32, 0.29] as const;
/** How far along she may come out, and out from the wall, the best first. */
const [ALONG, OUT] = [[1.9, 1.6, 1.3], [1.05, 1.35, 0.8]] as const;
/** Where it is seen from, along and out, and how good each is: beside the two of them, face to face, or else from behind him, to one side. */
const SEATS = [[2.3, 1.75, 3], [2.1, 2.2, 3], [2.6, 1.6, 3], [1.8, 2.6, 2.6], [1.5, 3, 2.2], [1.1, 3.4, 1.8], [1.6, 3.8, 1.8], [2.4, 3.2, 2.2]] as const;
/** No nearer to them than this, in metres, if it can be: his head would be all there is. */
const NOT_NEARER = 1.9;

export function goingUp({ part: hall }: Hatch, run: MachineRun, level: Pick<Level, 'cast' | 'surfaceBelow' | 'nearest'>, from: Pick<Player, 'x' | 'y' | 'z'>, seed: number): Playing & { readonly doing: Part } {
  const rng = createRng(seed * 7717 + 5);
  const { at, yaw, reach = 0, room } = hall;
  const below = at.y - reach;
  /** A place by metres along the wall and out from it. */
  const place = (along: number, out: number, y: number, faces = yaw): Spot => {
    const far = out - SPIT.waiter.out;
    return { x: at.x + metres(Math.cos(yaw) * along + Math.sin(yaw) * far), y, z: at.z + metres(-Math.sin(yaw) * along + Math.cos(yaw) * far), yaw: faces };
  };
  const outward = yaw + Math.PI;
  const happenings: Happening<Part>[] = [];
  let [time, since, told, starts, looksFor, moved] = [0, 0, 0, 0, 0, 0];
  let doing: Part = 'hops';
  let wasPressed = true;
  /** The cheese is his: he has it in his own paw, and then eats it. */
  let isHis = false;
  let result: Playing['result'];
  let view: WaiterView | undefined;
  let belowSeat: Seen | undefined;

  /** Where there is most to be seen from, on either side; his right one before the other, for his right paw is what one has to watch. */
  function seatAt(isUnder: boolean): { readonly seat: Seen; readonly on: 1 | -1 } {
    const floor = isUnder ? below : at.y;
    const look = place(0, isUnder ? 0.5 : 1.05, floor + metres(isUnder ? 1.15 : 0.92));
    const all = ([1, -1] as const).flatMap((on) => SEATS.map(([along, out, good]) => {
      // From before them, for the shaft and he are no stone of the castle's.
      const [eye, clear] = [place(on * along, out, floor + metres(1.3)), place(on * 0.35, 1.3, look.y)];
      const [dx, dy, dz] = [eye.x - clear.x, eye.y - clear.y, eye.z - clear.z];
      const long = Math.hypot(dx, dy, dz);
      const share = Math.min(1, Math.max(0, (level.cast?.(clear.x, clear.y, clear.z, dx / long, dy / long, dz / long, long + metres(0.25))?.distance ?? Infinity) - metres(0.25)) / long);
      const spot = { x: clear.x + dx * share, y: clear.y + dy * share, z: clear.z + dz * share };
      const far = Math.hypot(spot.x - look.x, spot.z - look.z) / metres(1);
      return { ...spot, on, worth: good + (on > 0 ? 0.3 : 0) - 4 * Math.max(0, NOT_NEARER - far) - 0.5 * (1 - share) };
    }));
    const { x, y, z, on } = all.reduce((a, b) => (b.worth > a.worth ? b : a));
    const [dx, dy, dz] = [look.x - x, look.y - y, look.z - z];
    return { on, seat: { x, y, z, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), distance: 10 } };
  }
  const seatAbove = seatAt(false);

  const isFree = (to: Spot) => level.surfaceBelow(to.x, to.z, at.y + 0.2, at.y - 0.2) !== undefined && !level.nearest(to.x, to.z, at.y + 0.15, at.y + 0.8, BODY_RADIUS);
  /** She comes out on the far side of it from where it is seen, if there is floor for her there; he turns the other way. */
  const [side, ends] = ((): [1 | -1, Spot] => {
    for (const to of [seatAbove.on === 1 ? -1 : 1, seatAbove.on] as const) for (const along of ALONG) for (const out of OUT) {
      const spot = place(to * along, out, at.y, outward);
      if (isFree(spot) && isFree(place(to * 0.95, 1.1, at.y))) return [to, spot];
    }
    return [-1, place(-0.95, 1.1, at.y, outward)];
  })();

  const lasts = () => (doing === 'looks' ? looksFor : doing === 'asks' ? ASKS + KINDER * Math.min(3, starts) : TAKES[doing]);
  const k = () => Math.min(1, since / lasts());
  const is = (...parts: Part[]) => parts.includes(doing);
  const isBelow = () => is('hops', 'covers', 'rises');
  /** The top of the tray, wherever it is. */
  const tray = () => below + metres(SPIT.waiter.low) + moved * reach;

  function begin(next: Part) {
    [doing, since] = [next, 0];
    happenings.push({ kind: next, number: happenings.length + 1, at: time });
    if (next === 'looks') looksFor = LOOKS[0] + (LOOKS[1] - LOOKS[0]) * rng();
    if (next === 'rings') run.ring('dinner bell');
    if (next === 'starts') starts++;
    if (next === 'shuts') isHis = true;
  }
  /** The tray is moved by hand while it lasts, and what is on it is drawn by the scene. */
  function hold() {
    if (doing === 'rises') moved = 0.34 * ease(k()) * k();
    else if (doing === 'waits') moved = 0.55 + 0.45 * ease(k());
    else if (!isBelow()) moved = 1;
    for (const id of ['dumb waiter', hall.id]) { run.put(id, moved); run.bare(id, true); }
    run.bare('great spit', true);
  }

  const mix = (a: Spot, b: Spot, share: number, hop = 0): Spot => ({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share + hop * 4 * share * (1 - share), z: a.z + (b.z - a.z) * share, yaw: b.yaw });
  const sits = (low: number = SITS_LOW) => place(0, SHE_SITS, tray() + metres(0.06 - low), outward);
  const down = place(side * 0.95, 1.1, at.y, outward - side * Math.PI / 2);

  function spot(): Spot {
    if (doing === 'hops') return mix({ ...from, yaw }, sits(), ease(k()), metres(0.35));
    if (doing === 'peeks') return sits(SITS_LOW * (1 - ease(k())));
    if (doing === 'out') return mix(sits(0), down, k(), metres(0.2));
    if (doing === 'creeps') return { ...mix(down, ends, ease(k())), yaw: k() < 1 ? down.yaw : ends.yaw };
    return sits();
  }
  /** From 0, on the tray, to 1, put down on the floor beside him. */
  function lidOff(): number {
    if (doing === 'covers') return 1 - ease(k());
    if (doing === 'lifts') return ease(k());
    if (doing === 'starts') return 1 - Math.min(1, since / 0.16);
    if (doing === 'shuts') return 1 - ease(k());
    return is('hops', 'looks', 'asks', 'takes') ? 1 : 0;
  }
  function lid(): Lies {
    const [off, on] = [lidOff(), place(0, SPIT.waiter.out, tray())];
    // In the kitchen she has it on herself from before the tray.
    const beside = isBelow() ? place(0, 1.15, tray() - metres(0.1)) : place(seatAbove.on * 0.72, 2.05, at.y);
    const { x, y, z } = mix(on, beside, off, metres(isBelow() ? 0.1 : 0.4));
    // She has it up on her head as she looks out, and jolts it as she goes.
    const lifted = doing === 'peeks' ? ease(k()) : doing === 'out' ? 1 - ease(k()) : 0;
    return { x, y: y + metres(0.3) * lifted, z, yaw, tilts: 0.25 * lifted * side };
  }
  function cheese(): Lies | undefined {
    if (isHis) return undefined;
    const lies = place(0, 0.66, tray() + metres(0.1));
    const held = place(0, 0.98, tray() + metres(0.24));
    // Into his right paw, as he holds it out.
    const paw = place(0.12, HE_STANDS - 0.46, at.y + metres(0.66));
    if (doing === 'takes') return { ...(k() < 0.4 ? mix(lies, held, ease(k() / 0.4)) : mix(held, paw, ease((k() - 0.4) / 0.6))), tilts: 0 };
    return { ...lies, tilts: 0 };
  }
  function guard(): GuardBody {
    const his = place(0, HE_STANDS, at.y);
    const turned = doing === 'turns' ? ease(k()) : is('peeks', 'out', 'creeps') ? 1 : 0;
    const act = doing === 'lifts' || doing === 'shuts' ? { clip: 'hold up', at: Math.sin(Math.PI * k()) } : is('asks', 'takes') ? { clip: 'begs' }
      : doing === 'looks' ? { clip: 'wonder' } : doing === 'starts' && since < 0.7 ? { clip: 'alarm' } : is('peeks', 'out', 'creeps') ? { clip: 'habit begins' } : undefined;
    return {
      ...his, yaw: yaw + side * 1.75 * turned, head: 0, hasNapkin: true, hasCheese: isHis, hasLantern: true, ...(act && { act }),
      state: doing === 'starts' ? 'chasing' : 'patrolling', awareness: 0, stride: 0, speed: 0, down: 0,
    };
  }

  const sees = (isUnder: boolean): Seen => (isUnder ? (belowSeat ??= seatAt(true).seat) : seatAbove.seat);
  /** Under the cover there is nothing of her to see. */
  const isHidden = () => is('rises', 'waits', 'rings', 'turns') || (doing === 'covers' && k() > 0.8) || (doing === 'lifts' && k() < 0.12) || (doing === 'starts' && since > 0.13) || (doing === 'shuts' && k() > 0.85) || (doing === 'peeks' && k() < 0.1);

  hold();
  return {
    round: 1,
    who: 'mouse',
    isCutTo: true,
    get doing() { return doing; },
    tick(seconds, { press, isHeld }: Asked) {
      if (result) return;
      time += seconds;
      since += seconds;
      const isPressed = press || (isHeld && !wasPressed);
      wasPressed = isHeld;
      if (isPressed && doing === 'asks') begin('takes');
      else if (isPressed && doing === 'looks' && since > GRACE) begin('starts');
      else if (since >= lasts()) {
        const next = NEXT[doing];
        if (next) begin(next);
        else result = judge({ seconds: time, par: WAITER_PAR, noises: 0, mistakes: starts, clean: starts ? 0 : 1 });
      }
      hold();
    },
    get body() {
      const own = spot();
      const feels: Feeling = is('starts') ? 'afraid' : is('looks', 'lifts') ? 'alert' : is('takes', 'peeks', 'out', 'creeps') ? 'delighted' : 'sly';
      const does: Doing = is('hops', 'out') ? { feels } : is('asks', 'takes') && doing === 'takes' ? { feels, isCarrying: true } : { feels, play: doing === 'creeps' ? 'creep' : 'crouch' };
      return { ...own, standing: !is('hops', 'out'), vy: is('hops', 'out') ? (k() < 0.5 ? 1 : -1) : 0, doing: does };
    },
    camera(): Seen { return { ...sees(isBelow()), ...(isHidden() && { distance: 0 }) }; },
    get says() {
      if (is('looks', 'asks', 'lifts')) return { task: WAITER_WORDS.still, ...(doing === 'asks' && { now: WAITER_WORDS.now }) };
      return { task: isHis ? WAITER_WORDS.off : WAITER_WORDS.up, ...(doing === 'starts' && { now: WAITER_WORDS.soon }) };
    },
    get button() { return is('looks', 'asks') ? WAITER_WORDS.button : ''; },
    get isReady() { return doing === 'asks'; },
    meter: undefined,
    meterName: '',
    get seconds() { return time; },
    par: WAITER_PAR,
    another: '',
    counts: { clean: ['never moved a whisker', ''], mistakes: ['start', 'starts'] },
    get result() { return result; },
    get verdict() { return result && WAITER_WORDS.past; },
    ends,
    get others() { return isBelow() ? [] : [guard()]; },
    // She is in the dark of a cupboard, and what matters is small.
    get shines() { return { ...place((isBelow() ? 1 : seatAbove.on) * 0.9, 1.7, (isBelow() ? below : at.y) + metres(1.7)), strength: 0.9 }; },
    heard(): HeardAt[] {
      const heard: HeardAt[] = [];
      for (const { number, kind } of happenings) {
        if (number <= told) continue;
        told = number;
        if (kind === 'covers') heard.push({ name: 'put down', loud: 0.5, pitch: 1.4 }, { name: 'lid rings', loud: 0.5, pitch: 1.1, after: 0.45 });
        if (kind === 'lifts') heard.push({ name: 'lid rings', loud: 0.6, pitch: 0.9 });
        if (kind === 'looks') heard.push({ name: 'guard mutters', loud: 0.7, pitch: 1.1 });
        if (kind === 'starts') heard.push({ name: 'lid rings', loud: 1, pitch: 0.7, after: 0.12 }, { name: 'gasps', loud: 0.9, pitch: 0.7 });
        if (kind === 'shuts') heard.push({ name: 'lid rings', loud: 0.6, pitch: 1, after: 0.5 });
        if (kind === 'out') heard.push({ name: 'jump', loud: 0.4, pitch: 1.4 });
        if (kind === 'creeps') heard.push({ name: 'landing', loud: 0.35, pitch: 1.5 });
      }
      return heard;
    },
    draw(stage) { (view ??= createWaiterView(stage, room!, at)).show(lid(), cheese()); },
    // However it ends, dinner is up, with its own cover on; and there is no cheese on the spit until another go (levers.ts).
    dispose() {
      for (const id of ['dumb waiter', hall.id]) { run.put(id, 1); run.bare(id, false); }
      view?.dispose();
      view = undefined;
    },
  };
}
