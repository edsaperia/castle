// What is said at the recipe: the task, what matters just now, and how it went.
import type { MinigameResult, Round } from '../frame';
import { BREW } from './measures';
import type { BrewRun, Smoke } from './brew';

export const INTRO = 'A sleeping draught, for a guard. Our mouse follows her nose.';
export const taskOf = (round: Round): string => `Brew a guard’s sleeping draught: the right ${BREW[round].takes === 3 ? 'three' : 'four'} bottles, in order.`;
const SAID_FOR = 2.5;

export function saysNow({ round, happenings, time, tries, rack, pouring, since, cursor, held }: BrewRun): string | undefined {
  const last = happenings.filter(({ kind }) => ['not full', 'helped'].includes(kind)).at(-1);
  const isLatest = (kind: string) => last?.kind === kind && time - last.at < SAID_FOR;
  if (since !== undefined) return happenings.some(({ kind }) => kind === 'gold') ? 'That’s the one. One sip, and a guard sleeps till noon.' : 'It’s turning…';
  if (pouring !== undefined) return undefined;
  if (isLatest('not full')) return 'Fill the rack first.';
  if (isLatest('helped')) return 'That one goes there. It stays.';
  const isFull = rack.every((bottle) => bottle !== undefined);
  if (tries.length === 0) {
    if (isFull) return cursor ? 'Now the pot: Space pours them in.' : 'Now tap the pot to pour them in.';
    return cursor ? 'Arrows choose, Space puts a bottle in the rack.' : held === undefined ? 'Put bottles in the rack: tap one, or drag it.' : undefined;
  }
  return BREW[round].isEachSeen ? (tries.length <= 3 ? 'Gold: right. Blue: in it, but elsewhere. A cross: not in it.' : undefined) : smokeSays(tries.at(-1)!.smoke);
}

const MANY = ['No', 'One', 'Two', 'Three', 'Four'];
/** What the smoke of one try says, where it all came up together. */
export function smokeSays(smoke: readonly Smoke[]): string {
  const [gold, blue] = (['gold', 'blue'] as const).map((kind) => smoke.filter((one) => one === kind).length);
  if (!gold && !blue) return 'No smoke at all: none of those is in it.';
  const parts = [...(gold ? [`${MANY[gold]} gold: ${gold === 1 ? 'in its place' : 'in their places'}.`] : []), ...(blue ? [`${MANY[blue]} blue: in it, but elsewhere.`] : [])];
  return parts.join(' ');
}

export function resultWords({ mistakes, clean: tries }: MinigameResult): string {
  if (mistakes > 0) return 'Brewed, with a little help.';
  if (tries === 1) return 'First try! Pure luck, or a very good nose.';
  if (tries === 2) return 'Brewed in 2 tries. What a nose!';
  if (tries === 3) return 'Brewed in 3 tries. A born cook.';
  return tries === 4 ? 'Brewed in 4 tries. Worth every puff.' : `Brewed in ${tries} tries. The pot has seen worse.`;
}
