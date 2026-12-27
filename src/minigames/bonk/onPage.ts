// The bonk as the page plays it: the player's own walk, the guard ahead with a friend by the scruff, his light on the
// floor, and one button.
import type { OpenCastle } from '../../castle/createCastle';
import { underfootIn } from '../../castle/underfoot';
import type { Feeling } from '../../crew/acts';
import { createGuardEars } from '../../guards/sounds';
import { NAMES } from '../../heist/crewNames';
import type { CrewName } from '../../heist/ask';
import { createFollowCamera } from '../../player/followCamera';
import { CROUCH_DROP, EYE_HEIGHT } from '../../player/measures';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import { createEars, type HeardAt } from '../../sounds/ears';
import { createLanternLight, type LanternLight } from '../evade/lanternLight';
import type { Asked } from '../frame';
import type { Minigame, Playing } from '../minigame';
import { startBonk, type BonkRun } from './bonk';
import type { Lead } from './lead';
import { BONK, LEADING, leadingTuning } from './measures';
import { patience } from './patience';
import { leadIn } from './place';
import { shotOf } from './shot';
import { resultWords, saysNow, taskOf } from './words';

const STEPS = 2.6;
/** The camera looks so far to one side, or the head of whoever follows him would be over him. */
const BESIDE = -0.34;

/** A guard already found on his way, as the page plays it. `friend` is whoever he has. */
export function bonking(castle: OpenCastle, lead: Lead, friend?: CrewName): Playing & { run: BonkRun; /** For the browser checks: what somebody patient would ask for now. */ patient: () => Asked } {
  const { level } = castle;
  const run = startBonk(lead, level);
  const follow = createFollowCamera(level);
  const underfoot = underfootIn(castle);
  const [ears, guardEars] = [createEars(lead.seed), createGuardEars(underfoot, lead.seed)];
  let light: LanternLight | undefined;
  let [walked, listened] = [0, 0];
  let shot: View | undefined;
  /** They are seen from the side as it opens, where they will be half way through the look. */
  const first = (() => {
    const { x, y, z, yaw } = run.guard;
    const on = (LEADING[lead.round].pace * BONK.looksFor) / 2;
    const at = (far: number) => ({ x: x - Math.sin(yaw) * far, y, z: z - Math.cos(yaw) * far });
    return shotOf(level, [at(on), at(on + metres(0.5))], yaw);
  })();
  const feeling = (): Feeling => (run.isFreed || run.guard.down > 0 ? 'delighted' : run.guard.state !== 'patrolling' ? 'afraid' : 'sly');
  return {
    round: lead.round,
    tick(seconds, asked) {
      run.tick(seconds, asked);
      walked += Math.hypot(run.player.vx, run.player.vz) * seconds;
    },
    isCutTo: true,
    get body() {
      const { x, y, z, yaw, pitch, vx, vz, vy, standing, crouching = false } = run.player;
      return { x, y, z, yaw, standing, vy, walks: { vx, vz, pitch, crouching }, doing: { feels: feeling() } };
    },
    camera(seconds) {
      const { x, y, z, yaw, pitch, crouching } = run.player;
      if (run.isLooking && first) return first;
      // Once he is bonked, the picture cuts to where all three can be seen.
      if (run.guard.down > 0) shot ??= shotOf(level, [run.player, run.guard, run.friend], run.player.yaw);
      if (shot) return shot;
      const { distance: _, isFirstPerson, ...at } = follow.follow({ x, y: y + EYE_HEIGHT - (crouching ? CROUCH_DROP : 0), z, yaw: yaw + BESIDE, pitch }, seconds);
      return isFirstPerson ? { ...at, isFirstPerson } : at;
    },
    get says() {
      const now = saysNow(run);
      return { task: taskOf(friend && NAMES[friend]), ...(now && { now }) };
    },
    button: 'Bonk',
    walksToo: true,
    meter: undefined,
    meterName: '',
    get seconds() { return run.time; },
    par: run.par,
    another: 'Another way',
    counts: { clean: ['not a sound', ''], mistakes: ['noticed once', 'times noticed'] },
    get result() { return run.result; },
    get verdict() { return run.result && resultWords(run.result, run.isFreed === true, friend && NAMES[friend]); },
    get ends() {
      const { x, y, z, yaw } = run.player;
      return { x, y, z, yaw };
    },
    get friend() {
      const { x, y, z, yaw, isHeld } = run.friend;
      const feels: Feeling = isHeld ? 'afraid' : 'delighted';
      return { x, y, z, yaw, standing: !isHeld, vy: isHeld ? -0.5 : 0, doing: { feels }, ...(friend && { who: friend }) };
    },
    get others() { return [run.guard]; },
    heard(animal): readonly HeardAt[] {
      const { x, y, z, vx, vz, vy, standing, crouching = false } = run.player;
      const seconds = run.time - listened;
      listened = run.time;
      return [
        ...ears({ seconds, animal, at: { x, y, z }, steps: Math.floor(walked * STEPS), speed: Math.hypot(vx, vz), standing, crouching, vy, surface: underfoot(x, y, z).surface, doing: {} }),
        ...guardEars(seconds, [run.guard], { x, y, z }),
      ];
    },
    draw(stage, seconds) {
      light ??= createLanternLight(stage, level, 1, { reach: LEADING[lead.round].reach, halfAngle: leadingTuning(lead.round).sightHalfAngle, heard: BONK.hearWalking });
      light.draw({ guards: [run.guard], time: run.time, sees: run.sees }, seconds);
    },
    dispose() {
      light?.dispose();
      light = undefined;
    },
    run,
    patient: patience(run),
  };
}

export const bonk: Minigame = {
  name: 'bonk',
  label: 'The bonk',
  begin(castle, round, seed) {
    const lead = leadIn(castle.dressed.storeys, castle.level, round, seed);
    return lead && bonking(castle, lead);
  },
};
