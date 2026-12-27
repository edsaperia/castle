// The taverns' pictures and shapes, by the addresses they are served at. A tavern's are fetched only when it is wanted.
import { outfitFile } from '../crew/storybook/outfits';
import type { Table } from './tables';
import type { TavernName } from './taverns';

export const FILES = import.meta.glob<string>('./pictures/*/*.{webp,bin}', { eager: true, import: 'default', query: '?url' });

const filesOf = (tavern: TavernName) => Object.entries(FILES).filter(([path]) => path.startsWith(`./pictures/${tavern}/`)).map(([, url]) => url);
/** What a table needs besides what the site always keeps. */
export const filesFor = ({ at, crew, freed, outfit }: Table): string[] =>
  [...filesOf(at), ...[...crew, ...(freed ? [freed] : [])].map((who) => outfitFile(who, outfit)).filter((url) => url !== undefined)];

/** The pictures of a tavern's own table for the plan between two scenes (src/heist/scenes/), aslant and from straight above, if both are made. The corner's are the scenes' own. */
export function planTableOf(tavern: TavernName, files: Readonly<Record<string, string>> = FILES): { readonly slant: string; readonly above: string } | undefined {
  const [slant, above] = ['slant', 'above'].map((name) => files[`./pictures/${tavern}/${name}.webp`]);
  return slant && above ? { slant, above } : undefined;
}

/** Has the site's service worker keep a table that has been seen, for a visit with no connection: on a first visit it was not there yet to see it asked for. */
export function keepTable(table: Table): void {
  const keep = filesFor(table).map((url) => new URL(url, location.href).href);
  void navigator.serviceWorker?.ready.then(({ active }) => active?.postMessage({ keep }));
}

/** Brings a table's files to the device before they are wanted; from then on it opens with no connection too. Whatever cannot be had now is asked for again at the table. */
export async function fetchTable(table: Table): Promise<void> {
  await Promise.allSettled(filesFor(table).map(async (url) => { await (await fetch(url)).arrayBuffer(); }));
  keepTable(table);
}
