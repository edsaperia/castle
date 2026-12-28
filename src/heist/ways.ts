// The kinds of ways, and whose they are (Ed, 2026-12-27, #273: "they all walk sometimes; fox sneaks and balances and climbs,
// mouse goes through pipes and cracks, dog makes paths with strength. Bat glides, swings, rappels, parkours"). docs/WAYS.md.
import type { PassageKind, StopPurpose, WayKind } from '../recipe/criticalRoute';
import type { CrewName, HeistAsk } from './ask';

export const KINDS_OF: Readonly<Record<CrewName, readonly WayKind[]>> = {
  fox: ['walked', 'crept', 'balanced', 'climbed'], mouse: ['walked', 'crawled'], bat: ['walked', 'over'], dachshund: ['walked', 'forced'],
};

/** How each is told, before the passage's own name: "Balance along the beam". */
export const GONE_ALONG: Readonly<Record<PassageKind, string>> = {
  crept: 'creep round by', balanced: 'balance along', climbed: 'climb', crawled: 'crawl in at', forced: 'break through', over: 'go over by',
};

/** The kind that each is asked to go by where a castle has one for them: of those that have both a maker (`src/floorplan/passages.ts`) and a minigame that is played along them (`goesBy`, `games/game.ts`). */
const ASKED_OF: Partial<Record<CrewName, PassageKind>> = { mouse: 'crawled', dachshund: 'forced' };

/** The same ask, with each to go by a way of their own on any of their ways that has one; but not on one that is to lead through a place where they cross another's, nor to a stop for `busy`, where the castle's machine gives each of them something to do: a beat has one minigame. */
export const withOwnWays = (ask: HeistAsk, busy?: StopPurpose): HeistAsk => ({ ...ask, ways: ask.ways.map((way) => {
  const { who } = ask.stops.find(({ id }) => id === way.from)!;
  const kind = ASKED_OF[who];
  const isToCross = ask.places?.some(({ by }) => by.some((use) => 'from' in use && use.from === way.from && use.to === way.to));
  const isBusy = busy !== undefined && ask.stops.find(({ id }) => id === way.to)!.purpose === busy;
  return kind && !isToCross && !isBusy ? { ...way, kinds: [kind] } : way;
}) });

/** What an ask wants of somebody that they do not do. */
export const notTheirs = ({ stops, ways }: HeistAsk): string[] => ways.flatMap(({ from, to, kinds = [] }) => {
  const { who } = stops.find(({ id }) => id === from)!;
  return kinds.filter((kind) => !KINDS_OF[who].includes(kind)).map((kind) => `${who}'s way from "${from}" to "${to}" is to be ${kind}, which ${who} does not do.`);
});
