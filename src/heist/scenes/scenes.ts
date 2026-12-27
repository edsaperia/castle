// The change from one scene of a heist to the next, played on the castle's page: what the scene was for is seen to be
// done, the plan on the tavern's table shows how far they have got, and then it is down into the drawing and in to whoever
// is next (Ed, 2026-12-27: "they should be a bit more cinematic, and they give the player a chance to breathe and
// reorient"; "The scene cuts could go via the blueprint, which is kind of a progress bar?"). The heist's clock stands still
// meanwhile. The page asks it each picture where the camera is, where the player is, and what the paws do.
import type { Blueprint } from '../../castle/blueprint';
import type { Doing } from '../../crew/acts';
import type { FollowView } from '../../player/followCamera';
import type { Level } from '../../player/level';
import { FIELD_OF_VIEW } from '../../player/measures';
import { STAND_STILL, type Player } from '../../player/movement';
import type { View, Walk } from '../../player/walk';
import { metres } from '../../scale';
import type { CrewName } from '../ask';
import type { CutKind } from '../cuts';
import type { Carried, ThingToTake } from '../live';
import { createPlanView, type Inked } from './planView';
import type { Progress } from './progress';
import { closingShot, ease, openingShot, type Shot } from './shots';
import { timelineOf, type Part, type Timeline } from './timeline';

/** A change, as the heist asks for it. */
export interface Change {
  readonly from: CrewName;
  readonly to: CrewName;
  /** How the picture goes over to the plan, and from the castle to whoever is next. */
  readonly kind: CutKind;
  readonly side: 'left' | 'right';
  readonly isLate: boolean;
  /** What the scene was for, if that is a thing: it is taken now, and seen to be. */
  readonly thing?: ThingToTake;
  readonly progress: Progress;
  /** What the narrator says: of the scene just done, and of the next. */
  readonly words: readonly [done: string, next: string];
}

/** The narrator's line, for whoever speaks it: `hold` has the plan stay for at least so many seconds from its beginning. */
export interface Says { readonly words: string; readonly to: CrewName; hold(seconds: number): void }

export interface ScenesPage {
  level(): Level | undefined;
  blueprint(): Blueprint | undefined;
  /** Where the paws are, as drawn. */
  paws(): { x: number; y: number; z: number };
  /** The player becomes the next of the crew, unseen under the plan. */
  goOn(): void;
  /** It is over, and the heist goes on. */
  over(): void;
}

export interface Scenes {
  readonly isPlaying: boolean;
  /** What part of the change is shown, for the page and the checks. */
  readonly part: Part | undefined;
  begin(change: Change, from: View, player: Player, facing: number): void;
  /** Lets time pass, and moves the player's body while it is acted. */
  advance(seconds: number, walk: () => Walk): void;
  readonly doing: Doing;
  readonly facing: number | undefined;
  view(own: FollowView): FollowView;
  /** The picture just drawn is to be copied, and gone from by this transition; asked once each time. */
  takeCut(): { readonly kind: CutKind; readonly name: string; readonly side: 'left' | 'right' } | undefined;
  /** Straight to the end of it. */
  skip(): void;
  stop(): void;
  /** For the checks: puts it at a time. */
  seek(time: number): void;
  readonly time: number;
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
/** The blueprint is turned an eighth from the plan (src/castle/blueprint.ts). */
const EIGHTH = Math.PI / 4;

/** Taking the thing, in seconds from the beginning: up to it, the paws out, it leaves the table, and it is put away. */
const TAKING = { steps: 0.45, reaches: 0.35, lifts: 0.62, held: 0.86, away: 1.95, gone: 2.25 } as const;
/** How near one stands to a thing to take it: 42 cm, and the body's own half width. */
const [ARM, BODY] = [metres(0.42), 0.125];
/** A press sooner than this is the end of something else, in seconds. */
const TOO_SOON = 0.35;
/** Shares of the plan's time: the way is inked, its thing ticked, and the pen goes on. */
const PLAN = { inked: [0.2, 0.5], ticked: [0.46, 0.6], on: [0.6, 0.9] } as const;
const within = ([from, to]: readonly [number, number], x: number) => Math.min(1, Math.max(0, (x - from) / (to - from)));

export function createScenes(page: ScenesPage, canvas: HTMLCanvasElement, body: HTMLElement = document.body): Scenes {
  const planView = createPlanView(canvas);
  const says = document.createElement('p');
  says.id = 'heist-says';
  says.setAttribute('role', 'status');
  says.hidden = true;
  const skipWords = document.createElement('p');
  skipWords.id = 'heist-skip';
  skipWords.textContent = 'Press to skip';
  skipWords.hidden = true;
  body.append(says, skipWords);

  let change: Change | undefined;
  let timeline: Timeline | undefined;
  let time = 0;
  let part: Part | undefined;
  /** The player and the camera as they were, where one stands to take the thing, and which way that faces. */
  let start: { player: Player; facing: number } | undefined;
  let stand: { x: number; z: number; yaw: number } | undefined;
  let closing: Shot | undefined;
  let opening: Shot | undefined;
  let cut: ReturnType<Scenes['takeCut']>;
  let isGoneOn = false;
  let doing: Doing = {};
  let facing: number | undefined;
  /** The player, as they are now: whoever is next, once the plan is shown. */
  let here: Player | undefined;

  const say = (words: string) => {
    if (says.textContent === words && !says.hidden) return;
    says.textContent = words;
    says.hidden = !words;
    if (!words || !change) return;
    const began = time;
    const own = change;
    const detail: Says = { words, to: own.to, hold: (seconds) => {
      if (change !== own || !timeline || part !== 'plan') return;
      const least = began + seconds - timeline.startOf('plan');
      if (least > timeline.seconds.plan) timeline = timelineOf({ hasThing: own.thing !== undefined, isLate: own.isLate, plan: least });
    } };
    globalThis.dispatchEvent?.(new CustomEvent<Says>('heist-says', { detail }));
  };

  const carry = (to: Carried | undefined) => { if (change?.thing) change.thing.carried = to; };

  function goOn() {
    if (isGoneOn) return;
    isGoneOn = true;
    carry(undefined);
    [doing, facing] = [{}, undefined];
    page.goOn();
  }

  function stop() {
    carry(undefined);
    planView.hide();
    [says.hidden, skipWords.hidden] = [true, true];
    body.classList.remove('in-change');
    [change, timeline, part, closing, opening, cut, start, stand, doing, facing] = [undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, {}, undefined];
  }

  function finish() {
    if (!change) return;
    goOn();
    stop();
    page.over();
  }

  /** Where to stand to take a thing: as near as the arms want, but not in the table. */
  function standBy(level: Level, player: Player, { at }: ThingToTake): { x: number; z: number; yaw: number } {
    const [dx, dz] = [player.x - at.x, player.z - at.z];
    const far = Math.max(1e-3, Math.hypot(dx, dz));
    let near = Math.min(far, ARM);
    const isFree = (share: number) => level.nearest(at.x + (dx / far) * share, at.z + (dz / far) * share, player.y + 0.2, player.y + 0.7, BODY) === undefined;
    while (near < far && !isFree(near)) near = Math.min(far, near + 0.04);
    return { x: at.x + (dx / far) * near, z: at.z + (dz / far) * near, yaw: Math.atan2(dx, dz) };
  }

  /** The scene's end, acted. */
  function act(walk: Walk, seconds: number) {
    if (!change || !start || !timeline) return;
    const pace = timeline.seconds.closing / (change.thing ? 2.5 : 1.8);
    const t = time / pace;
    const { thing } = change;
    if (!thing || !stand) {
      // Nothing to take: a look round, as whoever has got where they were going.
      walk.advance(seconds, STAND_STILL, (player) => ({ ...player, vx: 0, vz: 0 }));
      [doing, facing] = [{ play: 'look', feels: 'sly' }, start.facing];
      return;
    }
    const k = ease(t / TAKING.steps);
    const [x, z] = [mix(start.player.x, stand.x, k), mix(start.player.z, stand.z, k)];
    const own = stand;
    walk.advance(seconds, STAND_STILL, (player) => ({ ...player, x, z, vx: seconds > 0 ? (x - player.x) / seconds : 0, vz: seconds > 0 ? (z - player.z) / seconds : 0, standing: true }));
    facing = start.facing + wrap(own.yaw - start.facing) * k;
    doing = { ...(t >= TAKING.reaches && t < TAKING.away && { isCarrying: true }), feels: t > TAKING.lifts ? 'delighted' : 'sly' };
    if (t < TAKING.lifts) return carry({ ...thing.at, turn: thing.turn ?? 0, size: 1 });
    const paws = page.paws();
    // A little ahead of the paws, and under them, for they hold it by its sides.
    const held = { x: paws.x - Math.sin(facing) * metres(0.05), y: paws.y - metres(0.05), z: paws.z - Math.cos(facing) * metres(0.05) };
    const up = ease((t - TAKING.lifts) / (TAKING.held - TAKING.lifts));
    // Away under the cloak, which is behind the paws and lower.
    const away = ease((t - TAKING.away) / (TAKING.gone - TAKING.away));
    if (away >= 1) return carry(undefined);
    carry({
      x: mix(thing.at.x, held.x, up) + Math.sin(facing) * away * metres(0.22), y: mix(thing.at.y, held.y, up) - away * metres(0.12), z: mix(thing.at.z, held.z, up) + Math.cos(facing) * away * metres(0.22),
      turn: (thing.turn ?? 0) + (t - TAKING.lifts) * 0.7 * up, size: 1 - away * 0.85,
    });
  }

  /** Straight over the place of whoever is next, so high that so much of the castle is in sight, or nearer by a share. */
  function over(nearer: number): View {
    const [u, v] = change!.progress.next?.at ?? [0, 0];
    return { x: (u + v) * Math.SQRT1_2, z: -(v - u) * Math.SQRT1_2, y: (planView.tall / 2 / Math.tan((FIELD_OF_VIEW * Math.PI) / 360)) * (1 - nearer), yaw: -EIGHTH, pitch: -Math.PI / 2 };
  }

  /** The plan, at a share of its part. */
  function drawPlan(now: Part, share: number) {
    if (now === 'plan' || now === 'down') {
      const inked: Inked = now === 'down' ? { way: 1, tick: 1, on: 1, table: 1 - within([0.55, 1], share) }
        : { way: within(PLAN.inked, share), tick: within(PLAN.ticked, share), on: within(PLAN.on, share), table: 1 };
      planView.draw(now === 'down' ? share : 0, inked, time);
    } else if (now === 'above') planView.drawOver(over(share * 0.35), 1 - ease(share / 0.8));
  }

  const press = () => { if (change && time > TOO_SOON) finish(); };
  window.addEventListener('pointerdown', press);
  window.addEventListener('keydown', ({ repeat }) => { if (!repeat) press(); });

  function reach(next: Part) {
    const before = part;
    part = next;
    if (!change) return;
    const blueprint = page.blueprint();
    if (next === 'plan') {
      if (blueprint) planView.show(blueprint, change.progress);
      goOn();
    }
    if (next === 'opening') planView.hide();
    if (before && next !== before) skipWords.hidden = false;
  }

  return {
    get isPlaying() { return change !== undefined; },
    get part() { return part; },
    get time() { return time; },
    get doing() { return doing; },
    get facing() { return facing; },
    begin(next, from, player, faced) {
      const level = page.level();
      if (!level) return;
      stop();
      [change, time, isGoneOn] = [next, 0, false];
      timeline = timelineOf({ hasThing: next.thing !== undefined, isLate: next.isLate });
      start = { player, facing: faced };
      stand = next.thing && standBy(level, player, next.thing);
      const at = { x: stand?.x ?? player.x, y: player.y, z: stand?.z ?? player.z };
      closing = closingShot(level, from, { who: next.from, at, facing: stand?.yaw ?? faced });
      body.classList.add('in-change');
      reach('closing');
    },
    advance(seconds, walk) {
      if (!change || !timeline) return;
      const before = part;
      time += seconds;
      const now = timeline.at(time);
      if (!now) return finish();
      here = walk().player;
      if (now.part !== before) {
        // The picture is copied before it goes: over to the plan, and from the castle's roofs to whoever is under them.
        if (now.part === 'plan') cut = { kind: change.kind, name: '', side: change.side };
        else if (now.part === 'opening') cut = { kind: change.kind, name: `The ${change.to}`, side: change.side };
      }
      if (!cut && now.part !== before) reach(now.part);
      if (part === 'closing') act(walk(), seconds);
      if (part === 'plan') say(now.share < 0.55 ? change.words[0] : change.words[1]);
      if (part && part !== 'closing' && part !== 'opening') drawPlan(part, part === now.part ? now.share : 1);
      if (part === 'opening') say(now.share < 0.5 ? change.words[1] : '');
    },
    takeCut() {
      const asked = cut;
      if (!asked || !timeline) return undefined;
      cut = undefined;
      reach(timeline.at(time)?.part ?? 'opening');
      return asked;
    },
    view(own) {
      if (!change || !timeline || !part) return own;
      const share = Math.min(1, (time - timeline.startOf(part)) / timeline.seconds[part]);
      const from = (view: View, distance = 10): FollowView => ({ ...own, ...view, distance, isFirstPerson: false });
      if (part === 'closing') return closing ? from(closing(share)) : own;
      if (part === 'plan' || part === 'down') return from(over(0));
      if (part === 'above') return from(over(share * 0.35));
      const level = page.level()!;
      if (!here) return own;
      opening ??= openingShot(level, { who: change.to, at: here, facing: here.yaw }, own);
      const view = opening(share);
      return from(view, own.isFirstPerson && share > 0.93 ? 0 : 10);
    },
    skip: finish,
    stop,
    seek(to) { time = to; },
  };
}
