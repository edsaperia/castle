// The bonk as the page plays it: the player's own walk, the guard ahead with a friend by the scruff, his light on the
// floor, and one button, at the back of his helmet once he is in reach.
import type { OpenCastle } from '../../castle/createCastle';
import { underfootIn } from '../../castle/underfoot';
import type { Feeling } from '../../crew/acts';
import { howLitIn } from '../../guards/howLit';
import { createGuardEars } from '../../guards/sounds';
import type { CrewName } from '../../heist/ask';
import { createFollowCamera } from '../../player/followCamera';
import { CROUCH_DROP, EYE_HEIGHT } from '../../player/measures';
import type { View } from '../../player/walk';
import { metres } from '../../scale';
import { createEars, type HeardAt } from '../../sounds/ears';
import { createLanternLight, type LanternLight } from '../evade/lanternLight';
import type { Asked } from '../frame';
import type { Minigame, Playing } from '../minigame';
import { clatterInPlay } from '../../clatter/live';
import { heldAt, HELMETS } from '../../guards/storybook/holds';
import { houseOf, type HouseName } from '../../houses';
import { startBonk, type BonkRun, type Holds } from './bonk';
import type { ClubKind } from './view';
import { along, guardAt, type Lead } from './lead';
import { BONK } from './measures';
import { patience } from './patience';
import { leadIn } from './place';
import { shotOf } from './shot';
import { resultWords, saysNow, taskOf } from './words';

const STEPS = 2.6;
/** So long after the swing, whoever is freed waves to whoever came. */
const THANKS = 1.1;
/** The camera looks so far to one side, or the head of whoever follows him would be over him. */
const BESIDE = -0.34;
const CLOSE = -0.55;

const holdsOf = (house: HouseName | undefined, friend: CrewName = 'mouse'): Holds => ({ leading: heldAt(house, friend, true), standing: heldAt(house, friend, false) });

/** A guard already found on his way, as the page plays it. `friend` is whoever he has, and `rescuer` who comes, where that is known; `isLockedUp`, whether they go to a cell if they are not freed, which is then told on the plan. */
export function bonking(castle: OpenCastle, lead: Lead, friend?: CrewName, rescuer?: CrewName, isLockedUp?: () => boolean): Playing & { run: BonkRun; /** For the browser checks: what somebody patient would ask for now. */ patient: () => Asked } {
  const { level } = castle;
  const house = houseOf(castle.dressed.plan.seed);
  const club: ClubKind = lead.seed % 2 ? 'Loaf' : 'Candlestick';
  const helmet = HELMETS[house ?? 'scratch'] ?? HELMETS.scratch;
  const run = startBonk(lead, level, holdsOf(house, friend), howLitIn(castle), helmet);
  const follow = createFollowCamera(level, true);
  const underfoot = underfootIn(castle);
  const [ears, guardEars] = [createEars(lead.seed), createGuardEars(underfoot, lead.seed, house)];
  let light: LanternLight | undefined;
  let [walked, listened] = [0, 0];
  let shot: View | undefined;
  const stands = () => (clatterInPlay(castle.dressed)?.things ?? []).map(({ at }) => at);
  /** They are seen from the side as it opens, both of them from the look's beginning to its end. */
  const first = (() => {
    const { guard, friend: held } = run;
    const [begins, ends] = [0, BONK.looksFor].map((at) => along(lead.way, guardAt(lead, at).gone));
    const ahead = { x: held.x - guard.x, z: held.z - guard.z };
    return shotOf(level, [begins, ends].flatMap((at) => [at, { x: at.x + ahead.x, y: at.y, z: at.z + ahead.z }]), guard.yaw, true, stands());
  })();
  /** As they swing at his helmet, and then whatever comes of itself. */
  const thanks = () => ((run.swungFor ?? 0) > THANKS && run.isFreed === undefined ? { play: 'wave on' } : {});
  const swings = () => (run.swungFor !== undefined && run.swungFor < BONK.swings ? { play: 'bonk', strikesAt: helmet } : {});
  /** Further to the side the nearer he is, where that head would hide more of him. */
  const beside = () => {
    const far = Math.hypot(run.guard.x - run.player.x, run.guard.z - run.player.z);
    return BESIDE + (CLOSE - BESIDE) * Math.min(1, Math.max(0, (metres(4) - far) / metres(2.5)));
  };
  const feeling = (): Feeling => (run.isFreed || run.guard.down > 0 ? 'delighted' : run.guard.state !== 'patrolling' ? 'afraid' : 'sly');
  return {
    round: lead.round,
    tick(seconds, asked) {
      run.tick(seconds, asked);
      walked += Math.hypot(run.player.vx, run.player.vz) * seconds;
    },
    isCutTo: true,
    told: taskOf(friend, rescuer),
    get body() {
      const { x, y, z, yaw, pitch, vx, vz, vy, standing, crouching = false } = run.player;
      return { x, y, z, yaw, standing, vy, walks: { vx, vz, pitch, crouching }, ...(run.isLooking && { faces: yaw }), doing: { feels: feeling(), ...swings() } };
    },
    club,
    camera(seconds) {
      const { x, y, z, yaw, pitch, crouching } = run.player;
      if (run.isLooking && first) return first;
      // As it is swung, the picture cuts to where all three can be seen.
      if (run.swungFor !== undefined) shot ??= shotOf(level, [run.player, run.guard, run.friend], run.player.yaw, false, stands());
      if (shot) return shot;
      const { distance: _, isFirstPerson, ...at } = follow.follow({ x, y: y + EYE_HEIGHT - (crouching ? CROUCH_DROP : 0), z, yaw: yaw + beside(), pitch }, seconds);
      return isFirstPerson ? { ...at, isFirstPerson } : at;
    },
    get says() {
      const now = saysNow(run);
      return { task: taskOf(friend, rescuer), ...(now && { now }) };
    },
    button: '',
    isByDeeds: true,
    get deeds() { return run.deeds; },
    walksToo: true,
    meter: undefined,
    meterName: '',
    get seconds() { return run.time; },
    par: run.par,
    another: 'Another way',
    counts: { clean: ['not a sound', ''], mistakes: ['noticed once', 'times noticed'] },
    get result() { return run.result; },
    get verdict() { return run.result && (!run.isFreed && isLockedUp?.() ? '' : resultWords(run.result, run.isFreed === true, friend)); },
    get ends() {
      const { x, y, z, yaw } = run.player;
      return { x, y, z, yaw };
    },
    get friends() {
      const { x, y, z, yaw, isHeld } = run.friend;
      const feels: Feeling = isHeld ? 'afraid' : 'delighted';
      return [{ who: friend ?? 'mouse', at: { x, y, z, yaw }, doing: { feels, ...(isHeld ? { play: 'held by the scruff' } : thanks()) } }];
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
      light ??= createLanternLight(stage, level, 1, BONK.hearWalking);
      light.draw({ guards: [run.guard], time: run.time, cones: [run.cone] }, seconds);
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
