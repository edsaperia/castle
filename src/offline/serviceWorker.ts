// Keeps the whole site on the device, so that it opens with no connection. `offlineSite.ts` puts SITE in
// front of this when the site is built, and compiles it alone, so it can import nothing. It has a
// tsconfig of its own, because a worker's globals are not a page's.
// What it does and why: docs/OFFLINE.md.

/** The build this worker belongs to: its version, what its caches' names begin with, each file of the site with its SHA-256, and those that are kept only once they have been asked for. */
declare const SITE: { version: string; cachePrefix: string; files: Record<string, string>; later: Record<string, string> };

const worker = self as unknown as ServiceWorkerGlobalScope;
const { cachePrefix } = SITE;
const cacheName = cachePrefix + SITE.version;
const seenNewer = 'newer-version-seen';
const daysBehind = 3;

/** The origin is shared with Ed's other sites, the castle or the heist among them, so only caches with this prefix are this one's. */
const ownCaches = async () => (await caches.keys()).filter((name) => name.startsWith(cachePrefix));
/** What is kept of an address: by this version, or else by another of this site's. `caches.match` alone would ask every site's. */
async function keptAt(address: string): Promise<Response | undefined> {
  for (const name of new Set([cacheName, ...await ownCaches()])) {
    const kept = await caches.match(address, { cacheName: name });
    if (kept) return kept;
  }
  return undefined;
}

const addressOf = (file: string) => new URL(file, worker.registration.scope).href;

async function hashOf(bytes: ArrayBuffer) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

const remade = (bytes: ArrayBuffer, from: Response) =>
  new Response(bytes, { headers: { 'content-type': from.headers.get('content-type') ?? '' } });

/** What the versions before this one kept of an address, if it is still the same. */
async function sameKept(address: string, hash: string): Promise<Response | undefined> {
  const kept = await keptAt(address);
  if (!kept) return undefined;
  const bytes = await kept.arrayBuffer();
  return await hashOf(bytes) === hash ? remade(bytes, kept) : undefined;
}

/** One file of this version: from the version before if it has not changed, or else from the site. */
async function getFile(file: string, hash: string) {
  const address = addressOf(file);
  const kept = await sameKept(address, hash);
  if (kept) return kept;
  const fetched = await fetch(address, { cache: 'no-cache' });
  if (!fetched.ok) throw new Error(`${file} could not be fetched: ${fetched.status}`);
  const bytes = await fetched.arrayBuffer();
  // Just after a deploy the site can still serve an old file. A mixture must never be kept.
  if (await hashOf(bytes) !== hash) throw new Error(`${file} is not the one of version ${SITE.version}`);
  return remade(bytes, fetched);
}

/** All of this version or none of it. The browser tries again at the next visit. */
async function keepSite() {
  const files = await Promise.all(Object.entries(SITE.files).map(
    async ([file, hash]) => [addressOf(file), await getFile(file, hash)] as const));
  // What was seen before is taken over, and what was not is not fetched.
  for (const [file, hash] of Object.entries(SITE.later)) {
    const kept = await sameKept(addressOf(file), hash);
    if (kept) files.push([addressOf(file), kept]);
  }
  await caches.delete(cacheName);
  try {
    const cache = await caches.open(cacheName);
    await Promise.all(files.map(([address, response]) => cache.put(address, response)));
  } catch (error) {
    await caches.delete(cacheName);
    throw error;
  }
}

/** Keeps the version before this one too, for a page that was opened with it and still asks for its files. */
async function dropOldVersions() {
  const others = (await ownCaches()).filter((name) => name !== cacheName);
  await Promise.all(others.slice(0, -1).map((name) => caches.delete(name)));
}

/** A file that is kept only once it has been asked for: from the site, and kept from now on. */
async function getLater(request: Request, file: string) {
  const fetched = await fetch(request);
  if (!fetched.ok) return fetched;
  const bytes = await fetched.arrayBuffer();
  if (await hashOf(bytes) === SITE.later[file]) {
    // With no room for it, it is only not kept.
    await caches.open(cacheName).then((cache) => cache.put(addressOf(file), remade(bytes, fetched))).catch(() => {});
  }
  return remade(bytes, fetched);
}

async function answer(request: Request) {
  let file = '';
  try {
    const path = new URL(request.url).pathname.slice(new URL(worker.registration.scope).pathname.length);
    file = [path || 'index.html', `${path}.html`].find((name) => name in SITE.files) ?? path;
    const kept = await keptAt(addressOf(file));
    if (kept) return kept;
  } catch {
    // Whatever is wrong with what was kept, the site itself may still answer.
  }
  return file in SITE.later ? getLater(request, file) : fetch(request);
}

/**
 * The way out, so that nobody is left on an old version for good. If the site no longer has a service
 * worker, or this one has known of a newer version for days without the browser managing to keep it, it
 * removes itself, and the next visit comes from the site. The open page keeps its files until it closes.
 */
async function leaveIfStuck() {
  const served = await fetch(addressOf('service-worker.js'), { cache: 'no-store' }).catch(() => undefined);
  if (served?.status === 404) {
    await worker.registration.unregister();
    return;
  }
  // Anything else that is not a service worker, such as a hotel's sign-in page, says nothing.
  const version = served?.ok && /^const SITE = {"version":"(\w+)"/m.exec(await served.text())?.[1];
  if (!version || version === SITE.version) return;
  const cache = await caches.open(cacheName);
  const seen = await cache.match(addressOf(seenNewer));
  if (!seen) await cache.put(addressOf(seenNewer), new Response(String(Date.now())));
  else if (Date.now() - Number(await seen.text()) > daysBehind * 24 * 60 * 60 * 1000) await worker.registration.unregister();
}

worker.addEventListener('install', (event) => {
  // Without skipWaiting, a refresh would never bring the new version while a page is open.
  event.waitUntil(keepSite().then(() => worker.skipWaiting()));
});

worker.addEventListener('activate', (event) => event.waitUntil(dropOldVersions()));

/** Keeps files that a page has had before this worker was there to answer it, as on a first visit. */
async function keepNow(addresses: unknown[]) {
  const scope = worker.registration.scope;
  await Promise.all(addresses.map(async (address) => {
    const file = typeof address === 'string' && address.startsWith(scope) ? address.slice(scope.length) : '';
    if (!(file in SITE.later) || await caches.match(addressOf(file), { cacheName })) return;
    // The browser has just had it, so this seldom goes to the site.
    await getLater(new Request(addressOf(file)), file).catch(() => {});
  }));
}

worker.addEventListener('message', (event) => {
  // A page asks which version is keeping it (`updates.ts`), or for files to be kept (`src/tavern/files.ts`).
  if (event.data === 'version') event.ports[0]?.postMessage(SITE.version);
  else if (Array.isArray(event.data?.keep)) event.waitUntil(keepNow(event.data.keep));
});

worker.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(worker.registration.scope)) return;
  if (request.mode === 'navigate') event.waitUntil(leaveIfStuck());
  event.respondWith(answer(request));
});
