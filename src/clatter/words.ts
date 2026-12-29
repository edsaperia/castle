// What home says of what was knocked over.
import type { CrewName } from '../heist/ask';
import { CREW_NAMES } from '../heist/ask';
import { ourFirst } from '../heist/crewNames';
import type { FallKind } from './kinds';

/** Something that went over, and who did it. */
export interface Broken { readonly who: string; readonly kind: FallKind }

const CALLED: Readonly<Record<FallKind, readonly [one: string, more: string]>> = {
  vase: ['a vase', 'vases'], armour: ['a suit of armour', 'suits of armour'], candlestick: ['a tall candlestick', 'tall candlesticks'], pans: ['a stack of pans', 'stacks of pans'], flowers: ['a pot of flowers', 'pots of flowers'], statue: ['a statue', 'statues'], beast: ['a statue', 'statues'], churn: ['a milk churn', 'milk churns'], pails: ['a stack of pails', 'stacks of pails'],
};
const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

const isCrew = (who: string): who is CrewName => (CREW_NAMES as readonly string[]).includes(who);

/** A line for each of those who knocked anything over, the first to do so first: "Our dog knocked over a vase and two suits of armour." */
export function breakagesTold(broken: readonly Broken[]): string[] {
  if (!broken.length) return ['Nobody knocked anything over.'];
  return [...new Set(broken.map(({ who }) => who))].map((who) => {
    const own = broken.filter((one) => one.who === who).map(({ kind }) => kind);
    const things = [...new Set(own)].map((kind) => {
      const count = own.filter((one) => one === kind).length;
      return count === 1 ? CALLED[kind][0] : `${NUMBERS[count] ?? count} ${CALLED[kind][1]}`;
    });
    return `${isCrew(who) ? ourFirst(who) : `The ${who}`} knocked over ${things.length === 1 ? things[0] : `${things.slice(0, -1).join(', ')} and ${things.at(-1)}`}.`;
  });
}
