// What a house's guard is heard doing: his snores, each with the breath that is seen, and his habit (docs/SOUNDS.md). It
// follows the same movements as `acting.ts`, by its own clock, so that it needs no drawing. Plain data.
import type { HouseName } from '../../houses';
import type { HouseSound } from '../../sounds/houseSounds';
import type { EffectName } from '../../sounds/effects';
import type { GuardBody } from '../guards';

/** What he is at, for how long, and whether that is something he would not mutter through. */
export interface Doing { readonly clip: string; readonly told?: string; readonly since: number; readonly isBusy: boolean }
export const NOTHING: Doing = { clip: '', since: 0, isBusy: false };

export interface Due { readonly name: EffectName; readonly loud: number; readonly near: number; readonly far: number; /** Over his feet, in grid units. */ readonly height: number; readonly isVoice: boolean; readonly isThroughWalls: boolean }

/** How long what leads on to something else takes, and what to (art/guards/moves.py). */
const LEADS: Readonly<Record<string, readonly [seconds: number, to: string]>> = { fall: [1.3, 'asleep'], stirs: [2.4, 'seated asleep'], snorts: [1.5, 'seated'], 'nods off': [2.6, 'seated asleep'], slumps: [0.5, 'seated asleep'] };
const BEGINS: Readonly<Partial<Record<HouseName, number>>> = { crumb: 0.7, dangle: 0.9, drool: 0.5, honk: 0.4, preen: 0.6, hoot: 0.3, swank: 0.4 };
const BUSY = /asleep|^habit|^fall$|^stirs$|^nods off$|^slumps$/;

/** What he is at now, from what he was. Told of a movement once, he goes on to what follows of itself. */
export function doingOf(was: Doing, body: GuardBody, house: HouseName | undefined, seconds: number): Doing {
  const told = body.act?.clip ?? (body.down > 0 || body.state === 'stunned' ? 'fall' : undefined);
  if (told === undefined) return NOTHING;
  let { clip, since } = was;
  if (told !== was.told && told !== clip) [clip, since] = [told, 0];
  else {
    since += seconds;
    const [lasts, to] = clip === 'habit begins' && house ? [BEGINS[house] ?? 0.5, 'habit'] : LEADS[clip] ?? [Infinity, clip];
    if (since >= lasts) [clip, since] = [to, since - lasts];
  }
  return { clip, told, since, isBusy: BUSY.test(clip) };
}

/** When in a movement a sound begins, in seconds, and how often again, if it is one that goes round. */
interface Cue { readonly name: EffectName; readonly at: readonly number[]; readonly every?: number; readonly loud?: number; readonly far?: number; readonly near?: number; readonly height?: number; readonly isThroughWalls?: boolean; readonly isNoVoice?: boolean }

/** How far each is heard: a snore about the room and the next, but for Drool's. */
const SNORES: Readonly<Record<HouseSound & `${string} snores`, number>> = { 'crumb snores': 7, 'dangle snores': 7, 'drool snores': 13, 'honk snores': 9, 'preen snores': 5, 'hoot snores': 8, 'swank snores': 7 };
/** The breath in begins at three quarters of the round, as his chest is at its lowest. */
const snoring = (house: HouseName, every: number, height: number): Cue => {
  const name = `${house} snores` as keyof typeof SNORES;
  return { name, at: [every * 0.75], every, far: SNORES[name], near: 1, height };
};
/** Where his head has gone round to, as `ease` in the scripts has it, is a tooth further on at each of these. */
const TEETH = Array.from({ length: 23 }, (_, n) => {
  const share = (n + 1) / 24;
  let [low, high] = [0, 1];
  for (let k = 0; k < 24; k++) { const u = (low + high) / 2; if (u * u * (3 - 2 * u) < share) low = u; else high = u; }
  return 7 * (0.1 + 0.8 * low);
});

const HABITS: Readonly<Partial<Record<HouseName, Readonly<Record<string, readonly Cue[]>>>>> = {
  crumb: { habit: [{ name: 'biscuit crunches', at: [0.02], every: 2, far: 8, isNoVoice: true }] },
  dangle: { 'habit begins': [{ name: 'claws on a bar', at: [0.78], far: 10, height: 1.3, isNoVoice: true }] },
  drool: { habit: [{ name: 'drool sniffs', at: [0.1], every: 1.7121, far: 9, height: 0.15 }] },
  // Three, as his neck goes out, and then a rest, though his neck goes on: Fox has to get a word in. No wall keeps it in.
  honk: { habit: [{ name: 'honk honks', at: [0, 0.77, 1.54], every: 4.25, near: 5, far: 34, height: 0.7, isThroughWalls: true }] },
  preen: {
    'habit begins': [{ name: 'quills rattle', at: [0.1], far: 11, isNoVoice: true }],
    habit: [{ name: 'quills rattle', at: [1.4], every: 5.2, loud: 0.3, far: 7, isNoVoice: true }],
    'habit ends': [{ name: 'quills rattle', at: [0], loud: 0.6, far: 9, isNoVoice: true }],
  },
  hoot: { habit: [{ name: 'neck clicks', at: TEETH, every: 7, far: 9, isNoVoice: true }] },
  swank: { habit: [{ name: 'swank hums', at: [0.6], every: 6.3, far: 8 }] },
};
/** The gaoler's, whatever his house: disturbed, and awake. */
const GAOLERS: Readonly<Record<string, readonly Cue[]>> = { stirs: [{ name: 'guard grumbles', at: [0.6], loud: 0.5, far: 10 }], snorts: [{ name: 'who is there', at: [0.45], far: 14 }] };

function cuesOf(house: HouseName, clip: string): readonly Cue[] {
  // Nobody has heard a cat or a sheep yet.
  if (!BEGINS[house]) return [];
  switch (clip) {
    case 'asleep': return [snoring(house, 3, 0.15)];
    case 'asleep hanging': return [snoring(house, 3.2, 0.8)];
    case 'seated asleep': return [snoring(house, 3.4, 0.45)];
    default: return HABITS[house]?.[clip] ?? GAOLERS[clip] ?? [];
  }
}

/** What has begun between two moments of him. */
export function dueOf(house: HouseName, was: Doing, now: Doing): Due[] {
  if (!now.clip) return [];
  const from = was.clip === now.clip && now.since >= was.since ? was.since : -1e-9;
  return cuesOf(house, now.clip).flatMap(({ name, at, every, loud = 1, near = 1.2, far = 8, height = 0.6, isThroughWalls = false, isNoVoice = false }) => {
    const isDue = at.some((when) => {
      const round = (time: number) => (every ? Math.floor((time - when) / every) : time >= when ? 0 : -1);
      return round(now.since) > Math.max(-1, round(from));
    });
    return isDue ? [{ name, loud, near, far, height, isVoice: !isNoVoice, isThroughWalls }] : [];
  });
}
