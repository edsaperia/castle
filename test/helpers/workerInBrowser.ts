import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const types: Record<string, string> = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', png: 'image/png' };
type Handler = (event: object) => void;

/**
 * A browser's side of a service worker: its caches, and a network that serves a built folder at /castle/, or at `base`.
 * Each `start` runs the service worker that the folder holds, as a browser does after a deploy. Two sites at one address
 * share their caches: the `stores` of the one are given to the other.
 */
export function createBrowser(folder: string, base = '/castle/', stores = new Map<string, Map<string, Response>>()) {
  const scope = `https://example.test${base}`;
  const network = {
    folder,
    online: true,
    /** Files the network answers wrongly: another body, or undefined for a 404. */
    wrong: new Map<string, string | undefined>(),
    asked: [] as string[],
  };
  let registered = true;

  const fetchFromSite = async (input: string | Request) => {
    const file = new URL(typeof input === 'string' ? input : input.url).href.slice(scope.length).replace(/\?.*/, '') || 'index.html';
    if (!network.online) throw new TypeError('Failed to fetch');
    network.asked.push(file);
    if (network.wrong.has(file)) {
      const body = network.wrong.get(file);
      return body === undefined ? new Response('Not found', { status: 404 }) : new Response(body);
    }
    try {
      return new Response(readFileSync(join(network.folder, file)), { headers: { 'content-type': types[file.split('.').at(-1)!] ?? 'text/plain' } });
    } catch {
      return new Response('Not found', { status: 404 });
    }
  };

  const caches = {
    async open(name: string) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name)!;
      return {
        async put(url: string, response: Response) { store.set(url, response); },
        async match(url: string) { return store.get(url)?.clone(); },
      };
    },
    async match(url: string, options?: { cacheName?: string }) {
      for (const [name, store] of stores) {
        if ((!options?.cacheName || options.cacheName === name) && store.has(url)) return store.get(url)!.clone();
      }
      return undefined;
    },
    async keys() { return [...stores.keys()]; },
    async delete(name: string) { return stores.delete(name); },
  };

  function start() {
    const handlers = new Map<string, Handler>();
    let skipped = false;
    const self = {
      registration: { scope, async unregister() { registered = false; return true; } },
      addEventListener(kind: string, handler: Handler) { handlers.set(kind, handler); },
      async skipWaiting() { skipped = true; },
    };
    new Function('self', 'caches', 'fetch', readFileSync(join(network.folder, 'service-worker.js'), 'utf8'))(self, caches, fetchFromSite);
    async function send(kind: string, more: object = {}) {
      const waits: Promise<unknown>[] = [];
      let answer: Promise<Response> | undefined;
      handlers.get(kind)!({
        ...more,
        waitUntil(promise: Promise<unknown>) { waits.push(promise); },
        respondWith(promise: Promise<Response>) { answer = promise; },
      });
      const response = await answer;
      await Promise.all(waits);
      return response;
    }
    return {
      async install() {
        await send('install');
        if (skipped) await send('activate');
      },
      /** What the worker says to a message from a page. */
      async ask(question: unknown) {
        let answer: unknown;
        await send('message', { data: question, ports: [{ postMessage(said: unknown) { answer = said; } }] });
        return answer;
      },
      /** What the worker answers, or undefined where it leaves the request to the browser. */
      visit: (path: string, mode = 'navigate') => send('fetch', { request: { url: scope + path, method: 'GET', mode } }),
    };
  }

  return { start, stores, network, isRegistered: () => registered };
}
