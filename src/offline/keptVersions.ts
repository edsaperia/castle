// What the browser keeps of the site for use with no connection.
import { SITE } from '../site/site';
import { versionOf } from './updates';

const PREFIX = SITE.cachePrefix;
const canKeep = () => 'serviceWorker' in navigator && 'caches' in window;
/** Each version kept, oldest first, and whether it has a file, by its whole address. */
const versionsWith = async (file: string) => Promise.all((await caches.keys()).filter((name) => name.startsWith(PREFIX)).map(
  async (name) => ({ version: name.slice(PREFIX.length), hasFile: await (await caches.open(name)).match(file) !== undefined })));

/**
 * To be called as soon as the page starts, for a newer version may take over from the page's own while it is open. Gives a
 * way to ask for the page's version, which is not known on a first visit until the site has been kept. `file` is one of
 * the page's own that changes with every version.
 */
export function rememberPageVersion(file: string): () => Promise<string | undefined> {
  if (!canKeep()) return async () => undefined;
  const { controller } = navigator.serviceWorker;
  const known = controller ? versionOf(controller) : Promise.resolve(undefined);
  return async () => await known ?? (await versionsWith(file)).filter(({ hasFile }) => hasFile).at(-1)?.version;
}

/** The same in words, for a report of what went wrong. */
export async function keptVersions(pageVersion: string | undefined): Promise<string> {
  if (!canKeep()) return 'this browser cannot keep the site';
  const kept = (await versionsWith('')).map(({ version }) => `${version}${version === pageVersion ? ' (this page)' : ''}`);
  return `${isFromKept ? 'page came from the kept site' : 'page came from the network'}; kept: ${kept.join(', ') || 'nothing'}`;
}
/** Whether a service worker answered for the page, which is so from the start or never. */
const isFromKept = canKeep() && navigator.serviceWorker.controller !== null;
