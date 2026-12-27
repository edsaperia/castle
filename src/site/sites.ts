// The sites that this repository is built for: the castle, and the heist, which is the same code with nothing but the game
// (docs/OFFLINE.md, "Two sites from one repository"). `SITE=heist npm run build` chooses; with nothing said it is the castle's.

export interface Site {
  /** What it is called on its pages and on a phone's home screen. */
  readonly name: string;
  /** Where GitHub Pages serves it. */
  readonly base: string;
  /** What the names of its caches begin with. All of these sites are at one address, so they share the browser's caches: none of these begins another. */
  readonly cachePrefix: string;
  /** What its front page is about, for a search or a link's preview. */
  readonly description?: string;
  /** The pages it has. With none named, every one there is. */
  readonly pages?: readonly string[];
  /** The page that its bare address opens on, if not `index.html` itself: anything after the address goes to that. */
  readonly front?: string;
  /** Whether `index.html` is always the heist, and never a castle only to walk in. */
  readonly isHeist: boolean;
}

const description = 'A fox, a mouse, a bat and a dachshund plan to steal a crown. Every castle is a new one, with a heist of its own.';

export const SITES = {
  // The game is at its front (Ed, 2026-12-27: "Put the game at /castle").
  castle: { name: 'Castle', base: '/castle/', cachePrefix: 'castle ', description, front: 'map.html', isHeist: false },
  heist: {
    name: 'Heist', base: '/heist/', cachePrefix: 'heist ', description, isHeist: true,
    pages: ['index.html', 'map.html', 'heist.html', 'minigames.html'], front: 'map.html',
  },
} as const satisfies Record<string, Site>;

export type SiteName = keyof typeof SITES;

/** The site of a name, or the castle's with none. A name that is none of them is a mistake in a build. */
export function siteNamed(name = 'castle'): Site {
  if (!Object.hasOwn(SITES, name)) throw new Error(`There is no site "${name}": SITE is one of ${Object.keys(SITES).join(', ')}.`);
  return SITES[name as SiteName];
}
