// What is said in the scene past the guards: where to, what one of them always does, what matters just now, and how it went.
// Never when to go, nor which way he will look next: that is for the player to see.
import type { CrewName } from '../../heist/ask';
import { ourFirst } from '../../heist/crewNames';
import type { MinigameResult } from '../frame';
import { isRoused, type EvadeRun } from './evade';
import { EVADE } from './measures';
import { isTurned, type Watch } from './place';
import { turnBetween, yawTowards } from '../../guards/senses';
import { metres } from '../../scale';

/** Something to see, where it is in plan: "the tapestry", "a window". */
export interface Sight { readonly words: string; readonly x: number; readonly y: number }

/** Of a way to something, the place to walk to next: so far on along it, which a low wall or a pillar between never hides. */
const AHEAD = metres(2.4);
function nextOn({ straight, exit }: Pick<Watch, 'straight' | 'exit'>, { x, z }: { x: number; z: number }) {
  const far = straight.map((at) => Math.hypot(at.x - x, at.z - z));
  const nearest = far.indexOf(Math.min(...far));
  return straight.slice(nearest).find((at) => Math.hypot(at.x - straight[nearest].x, at.z - straight[nearest].z) >= AHEAD) ?? exit;
}

/** Where the way out is for somebody who looks along `yaw`, in the heist's own words; to something that is to be taken, where the way there goes. */
export function wayOutOf(watch: Pick<Watch, 'straight' | 'exit' | 'prize'>, { x, z, yaw }: { x: number; z: number; yaw: number }): string {
  const side = turnBetween(yaw, yawTowards({ x, y: 0, z }, watch.prize ? nextOn(watch, { x, z }) : watch.exit));
  const to = side > 0 ? 'on your left' : 'on your right';
  return Math.abs(side) < 0.3 ? 'straight ahead' : Math.abs(side) < 0.85 ? `ahead ${to}` : Math.abs(side) > 2.4 ? 'behind you' : to;
}

/** The task. `to` is what lies beyond the way out, by name, `by` what is beside it, and `where` the way out is for them now. */
export const taskOf = (watch: Watch, to: string | undefined, where: string, by?: string): string => (watch.isOnStair ? 'Past the guard on the landing, unseen, and on up the stairs.' : watch.prize ? `Past the guard, unseen, to the ${watch.prize.words}, ${where}.` :
  `Past the ${watch.guards.length > 1 ? 'guards' : 'guard'}, unseen, and out by the doorway ${by ? `by ${by}, ` : ''}${where}${to ? `, to ${to}` : ''}.`);

/** Something is by a guard's post within this of it. */
const BY = metres(2.2);

/** What the way out can be told by from the room's other doorways: something beside it that there is only one of. */
export function besideOf({ exit }: Watch, sights: readonly Sight[]): string | undefined {
  const far = ({ x, y }: Sight) => Math.hypot(x - exit.x, y + exit.z);
  return sights.filter((one) => far(one) < BY && sights.filter(({ words }) => words === one.words).length === 1).sort((a, b) => far(a) - far(b))[0]?.words;
}

/** What one of them always does, if there is anything by where he stands to tell it by, and only one such in the room. */
export function habitOf({ guards }: Watch, sights: readonly Sight[]): string | undefined {
  const only = sights.filter(({ words }) => sights.filter((other) => other.words === words).length === 1);
  const near = guards.flatMap(({ posts }) => posts.flatMap((post) => only.map((sight) => ({ sight, far: Math.hypot(sight.x - post.x, sight.y + post.z) })))).sort((a, b) => a.far - b.far)[0];
  if (!near || near.far > BY) return undefined;
  return `${guards.length > 1 ? 'One of them' : 'He'} always stops by ${near.sight.words}.`;
}

/** Said as a scene on the stairs opens. */
export const ON_THE_STAIRS = 'He goes out at that door, and comes back.';

const SAID_FOR = 2.2;
export const HELD = '“Got you!” By the scarf, too.';

/** As one comes in on them, before any may be in sight: "And past them, without a sound" was said where a player had seen nobody (#429). */
export const SOMEBODY = { one: 'There’s a guard in there. And past him, without a sound.', more: 'There are guards in there. And past them, without a sound.' } as const;
/** And where something has just gone over with a crash: that much is still true (#429). */
export const AFTER_A_CRASH = { one: 'There’s a guard in there.', more: 'There are guards in there.' } as const;
/** Said once, where the dark hides whoever plays (Ed's rule on #94). */
export const IN_THE_DARK = 'It’s dark in there. He’ll hardly see past his nose.';

/** Led off, it is said who has gone: the player is about to be somebody else. */
const NABBED = 1.5;
export const nabbed = (who: CrewName | undefined): string => `Oh dear. ${who === 'fox' ? 'I have' : `${who ? ourFirst(who) : 'One of us'} has`} been nabbed.`;

/** Of one who has something to do there: his dinner, or the lack of it. */
export const DINNER = { hungry: 'He’s waiting for his dinner. It’s late.', fed: 'He has his dinner. We slip by behind him. If he looks round, we’re furniture.' } as const;
/** As he turns with his mouth full: he sees only what moves. */
export const LOOKS_ROUND = 'His mouth’s full, and he’s looking round. We’re furniture.';
const DINNER_FOR = 9;
/** And of one who looks after a fountain. */
export const FOUNTAIN = { running: 'He looks after the fountain. He’s fond of it.', dry: 'His fountain has stopped. Slip by behind him.' } as const;

/** And of one with a sleeping draught in his cup (src/heist/draught.ts). */
export const DRAUGHT = { waits: 'Our draught’s in his cup. We wait till he’s thirsty.', drinks: 'Down it goes…', asleep: '…and down he goes. He’ll sleep till noon.', other: 'That’s one of them. Mind the other.' } as const;
const DROPPED_FOR = 5;

/** Of the castle's clock: that it is about to strike, for so long before; and that it does. */
const BEFORE = 4;
export const STRIKES = { soon: 'The clock is about to strike. He won’t hear you run.', now: 'It’s striking. Run, but mind his light.' } as const;

/** What the castle's clock does, if it has one: whether it is striking, and in how many seconds it will. */
export interface Bells { readonly isStriking: boolean; readonly until?: number }
export const saysOfBells = (bells: Bells | undefined): string | undefined => (bells?.isStriking ? STRIKES.now : (bells?.until ?? Infinity) < BEFORE ? STRIKES.soon : undefined);

/** `who` is whoever plays it, where that is known. Fox is the one who tells it. What he goes by is told `late` seconds later, after something else. */
export function saysNow(run: EvadeRun, who?: CrewName, bells?: Bells, late = 0): string | undefined {
  const { happenings, time, heldFor, guards, watch } = run;
  if (run.isLooking && watch.isOnStair) return ON_THE_STAIRS;
  if (run.isLooking) return watch.glance.from !== undefined && time < EVADE.looksFor * EVADE.looksAtHim[0] ? (guards.length > 1 ? 'There’s one of them.' : 'There he is.') : watch.prize ? `There’s the ${watch.prize.words}.` : 'That’s the way out.';
  if (heldFor !== undefined) return run.isTaken && heldFor > NABBED ? nabbed(who) : heldFor > 0.5 ? HELD : undefined;
  const latest = (kind: string) => happenings.some((one) => one.kind === kind && time - one.at < SAID_FOR);
  if (latest('put back')) return 'Wriggled free, and back into hiding.';
  if (run.isLookingRound) return LOOKS_ROUND;
  if (guards.some(isRoused)) return run.isOnlyHeard ? 'He’s heard something. Don’t be there when he looks!' : 'He’s seen something. Out of his light!';
  if (run.cup === 'waits' || run.cup === 'drinks') return DRAUGHT[run.cup];
  if (happenings.some(({ kind, at }) => kind === 'drops' && time - at < DROPPED_FOR)) return watch.guards.length > 1 ? DRAUGHT.other : DRAUGHT.asleep;
  const ofBells = saysOfBells(bells);
  if (ofBells) return ofBells;
  if (latest('nearly')) return 'By a whisker.';
  if (latest('calm')) return 'He thinks it was a draught.';
  if (watch.dinner && time < DINNER_FOR) return DINNER[watch.dinner];
  if (watch.fountain && time < DINNER_FOR) return FOUNTAIN[watch.fountain];
  if (isTurned(watch) || (watch.cup && watch.guards.length === 1)) return undefined;
  // The first times, what he goes by.
  if (watch.round <= 2 && !happenings.some(({ kind }) => kind === 'hidden')) return time < 7.5 + late ? 'He sees as far as his light falls. Crouched, less far.' : time < 12 + late ? undefined : time < 17 + late ? 'Running is heard. Walking is not, unless you are close.' : undefined;
  return undefined;
}

export function resultWords({ grade, mistakes, clean }: MinigameResult, wentRound: boolean): string {
  if (wentRound) return 'Another way, then.';
  if (mistakes > 1) return 'Past them, in the end. That scarf will never be the same.';
  if (mistakes === 1) return 'Past, by a scarf’s breadth.';
  if (clean) return grade === 'badly' ? 'Past, and nobody saw a thing. We’d nearly given up.' : 'Past, and nobody saw a thing.';
  return 'Past. He’ll say it was the draught.';
}
