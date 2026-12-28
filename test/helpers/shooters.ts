// Players for the shot, played by a script, each as sure of the aim and as good a judge of the moment as its kind. An
// instrument for tuning, and for the tests.
import * as THREE from 'three';
import { BOLT_SPEED, GRAVITY } from '../../src/play/measures';
import { length, sub, type Vec } from '../../src/play/vec';
import type { Level } from '../../src/player/level';
import { createMeshLevel } from '../../src/player/meshLevel';
import { NOTHING_ASKED, type Asked, type Round } from '../../src/minigames/frame';
import { SHOT, SHOULDER, SWINGS_IN } from '../../src/minigames/shot/measures';
import { middleOf, type Mark, type Range } from '../../src/minigames/shot/place';
import { turnTo } from '../../src/sums';
import { startShot, type ShotRun } from '../../src/minigames/shot/shot';
import { createRng } from '../../src/rng';
import { metres } from '../../src/scale';

export type Shooter = (run: ShotRun) => Asked;
export const TICK = 1 / 60;

/** A bare hall, 26 m long, 14 m wide and 8 m high, with its floor at 0. */
export const bareHall = (): Level => createMeshLevel([new THREE.BoxGeometry(metres(26), metres(8), metres(14)).translate(0, metres(4), 0)]);

/** Marks on the hall's far wall and the sides of it, for a shooter at the other end, as far off as the round has them. */
export function hallRange(round: Round, seed: number): Range {
  const own = SHOT[round];
  const rng = createRng(seed * 131 + round);
  const feet = { x: metres(-11), y: 0, z: 0 };
  const marks = own.targets.map((kind, i): Mark => {
    const far = own.far[0] + (own.far[1] - own.far[0]) * (kind === 'bell' ? 1 : 0.2 + 0.7 * rng());
    const side = (i - (own.targets.length - 1) / 2) * 0.34 + (rng() - 0.5) * 0.08;
    return {
      kind, out: { x: -1, y: 0, z: 0 }, chain: kind === 'rope' ? metres(1.3) : metres(0.4), phase: rng(), swing: kind === 'bell' ? 0 : own.swing,
      hook: { x: feet.x + Math.cos(side) * far, y: metres(2.8 + rng() * 0.8), z: Math.sin(side) * far },
    };
  });
  return { round, seed, feet, yaw: -Math.PI / 2, pitch: 0.06, marks, room: 'hall' };
}

interface Skill {
  /** How near to where it should be the aim must come, in radians, before the bolt is loosed, and how unsure the eye is. */
  near: number;
  eye: number;
  /** Whether it holds its breath, allows for the bolt's fall, and leads what swings. */
  steadies: boolean;
  judgesFall: number;
  leads: number;
  /** Seconds to look about before each shot, and from seeing the moment to letting go. */
  looks: number;
  reacts: number;
  /** How much of its stick's way it uses. */
  pace: number;
  /** The gap at which it pushes the stick all the way. */
  gain: number;
}
const SKILLS = {
  master: { near: 0.006, eye: 0.003, steadies: true, judgesFall: 1, leads: 1, looks: 0.25, reacts: 0.04, pace: 1, gain: 0.03 },
  practised: { near: 0.011, eye: 0.009, steadies: true, judgesFall: 0.75, leads: 0.7, looks: 0.6, reacts: 0.1, pace: 0.8, gain: 0.06 },
  careful: { near: 0.016, eye: 0.017, steadies: true, judgesFall: 0.35, leads: 0.3, looks: 1.1, reacts: 0.2, pace: 0.6, gain: 0.12 },
  poor: { near: 0.03, eye: 0.03, steadies: false, judgesFall: 0, leads: 0, looks: 1.2, reacts: 0.3, pace: 0.6, gain: 0.12 },
} satisfies Record<string, Skill>;
export const SHOOTERS = ['master', 'practised', 'careful', 'poor', 'masher'] as const;

const normal = (rng: () => number) => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());

export function shooter(name: (typeof SHOOTERS)[number], range: Range, seed: number): Shooter {
  const rng = createRng(seed * 389 + 17);
  if (name === 'masher') {
    // The button as fast as it goes, at the nearest thing.
    let t = 0;
    const aim = shooter('poor', range, seed);
    return (run) => ({ ...aim(run), isHeld: t++ % 8 < 4 });
  }
  const skill = SKILLS[name];
  const eye = { x: range.feet.x, y: range.feet.y + SHOULDER, z: range.feet.z };
  let [aimed, since, off] = [-1, 0, { side: 0, up: 0 }];
  let [seenFor, isUp, shots] = [0, false, 0];
  return (run) => {
    const mark = run.hitAt.findIndex((one) => one === undefined);
    if (mark < 0 || run.bolts === 0) return NOTHING_ASKED;
    if (mark !== aimed || run.bolts !== shots) {
      [aimed, shots, since, seenFor] = [mark, run.bolts, run.time, 0];
      off = { side: normal(rng) * skill.eye, up: normal(rng) * skill.eye };
    }
    const at = run.middle(mark);
    const far = length(sub(at, eye));
    const flight = far / BOLT_SPEED;
    const lead = middleOf(range.marks[mark], run.time + flight * skill.leads, SWINGS_IN);
    const from = run.camera;
    const to: Vec = sub({ ...lead, y: lead.y + ((GRAVITY * flight * flight) / 2) * skill.judgesFall }, from);
    const side = turnTo(run.yaw, Math.atan2(-to.x, -to.z)) + off.side;
    const up = Math.atan2(to.y, Math.hypot(to.x, to.z)) - run.pitch + off.up;
    const gap = Math.hypot(side, up);
    const push = Math.min(1, gap / skill.gain) * skill.pace;
    const point = { right: (-side / (gap || 1)) * push, up: (up / (gap || 1)) * push, press: false };
    const isReady = run.time - since > skill.looks && run.winding === 0;
    const wants = isReady && gap < 0.1;
    seenFor = (SHOT[range.round].shows && skill.steadies ? run.isOn : gap < skill.near) ? seenFor + TICK : 0;
    const looses = wants && isUp && seenFor >= skill.reacts && (!skill.steadies || run.steady > 0.95 || run.breath < 0.2);
    isUp = wants && !looses && run.breath > 0.05;
    return { ...point, isHeld: isUp };
  };
}

/** Plays a shot to its end, or gives up after three minutes. */
export function shootOut(range: Range, level: Level, who: Shooter): ShotRun {
  const run = startShot(range, level);
  for (let i = 0; i < 180 * 60 && !run.result; i++) run.tick(TICK, who(run));
  return run;
}
