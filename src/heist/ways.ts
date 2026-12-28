// The kinds of ways, and whose they are (Ed, 2026-12-27, #273: "they all walk sometimes; fox sneaks and balances and climbs,
// mouse goes through pipes and cracks, dog makes paths with strength. Bat glides, swings, rappels, parkours"). docs/WAYS.md.
import type { PassageKind, WayKind } from '../recipe/criticalRoute';
import type { CrewName, HeistAsk } from './ask';

export const KINDS_OF: Readonly<Record<CrewName, readonly WayKind[]>> = {
  fox: ['walked', 'crept', 'balanced', 'climbed'], mouse: ['walked', 'crawled'], bat: ['walked', 'over'], dachshund: ['walked', 'forced'],
};

/** How each is told, before the passage's own name: "Balance along the beam". */
export const GONE_ALONG: Readonly<Record<PassageKind, string>> = {
  crept: 'creep round by', balanced: 'balance along', climbed: 'climb', crawled: 'crawl in at', forced: 'break through', over: 'go over by',
};

/** What an ask wants of somebody that they do not do. */
export const notTheirs = ({ stops, ways }: HeistAsk): string[] => ways.flatMap(({ from, to, kinds = [] }) => {
  const { who } = stops.find(({ id }) => id === from)!;
  return kinds.filter((kind) => !KINDS_OF[who].includes(kind)).map((kind) => `${who}'s way from "${from}" to "${to}" is to be ${kind}, which ${who} does not do.`);
});
