// The campaign's addresses. A castle's tavern is the front page with its castle named; the map is a page of its own, light
// enough to open at once, and is what both sites open on (src/site/frontPage.ts).
import { markHeist } from '../heist/mode';
import type { Site } from '../site/sites';
import type { CampaignCastle } from './castles';

export const MAP_PAGE = 'map.html';
/** The word that asks for a castle by chance, and not the map: on the heist's site with a heist, on the castle's only to walk in. */
export const FREE_PLAY = 'free';

/** To a castle's tavern, for a new castle at each visit. */
export const tavernOf = ({ id }: Pick<CampaignCastle, 'id'>, site: Pick<Site, 'isHeist'>): string => `./?${markHeist(new URLSearchParams({ castle: id }), true, site)}`;
/** To a heist in any castle, by its seed or by chance. */
export const freePlay = (site: Pick<Site, 'isHeist'>): string => (site.isHeist ? `./?${FREE_PLAY}` : './?heist');
/** To a castle only to walk in, which the heist's site has none of. */
export const onlyWalk = (site: Pick<Site, 'isHeist'>): string | undefined => (site.isHeist ? undefined : `./?${FREE_PLAY}`);
/** Back to the map; from a castle just won, with the stars it had before: any more arrive there, and if it has opened the next, the crew walk on. */
export const mapFrom = (castle?: Pick<CampaignCastle, 'id'>, had = 0): string => (castle ? `${MAP_PAGE}?from=${castle.id}&had=${had}` : MAP_PAGE);
