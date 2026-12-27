// The taverns' pictures and shapes, by the addresses they are served at. A tavern's are fetched only when it is wanted.
import { outfitFile } from '../crew/storybook/outfits';
import type { Table } from './tables';
import type { TavernName } from './taverns';

export const FILES = import.meta.glob<string>('./pictures/*/*.{webp,bin}', { eager: true, import: 'default', query: '?url' });

const filesOf = (tavern: TavernName) => Object.entries(FILES).filter(([path]) => path.startsWith(`./pictures/${tavern}/`)).map(([, url]) => url);
/** What a table needs besides what the site always keeps. */
export const filesFor = ({ at, crew, freed, outfit }: Table): string[] =>
  [...filesOf(at), ...[...crew, ...(freed ? [freed] : [])].map((who) => outfitFile(who, outfit)).filter((url) => url !== undefined)];

/** Brings a table's files to the device before they are wanted; from then on it opens with no connection too. Whatever cannot be had now is asked for again at the table. */
export async function fetchTable(table: Table): Promise<void> {
  await Promise.allSettled(filesFor(table).map(async (url) => { await (await fetch(url)).arrayBuffer(); }));
}
