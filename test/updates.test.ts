// Checking for a newer version, with stand-ins for the browser's service workers and the network.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkForUpdate, versionOf } from '../src/offline/updates';

class Worker extends EventTarget {
  constructor(readonly version: string, public state: ServiceWorkerState = 'installing') { super(); }
  postMessage(question: string, [port]: MessagePort[]) { if (question === 'version') port.postMessage(this.version); }
  become(state: ServiceWorkerState) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}
class Registration {
  installing: Worker | null = null;
  waiting: Worker | null = null;
  constructor(public active: Worker | null) {}
  update = vi.fn(async () => {});
}

const text = (version: string) => `const SITE = {"version":"${version}","files":{}};\nmore`;
function browser(registration: Registration | undefined, served: () => Response) {
  vi.stubGlobal('navigator', { serviceWorker: { getRegistration: async () => registration } });
  vi.stubGlobal('fetch', vi.fn(async () => served()));
}
const page = (version: string | undefined) => async () => version;
afterEach(() => vi.unstubAllGlobals());

describe('checking for a newer version', () => {
  it('says when there is none, and fetches nothing more', async () => {
    const registration = new Registration(new Worker('aaa', 'activated'));
    browser(registration, () => new Response(text('aaa')));
    expect(await checkForUpdate('service-worker.js', page('aaa'))).toBe('up to date');
    expect(registration.update).not.toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledWith('service-worker.js', { cache: 'no-store' });
  });

  it('is ready only once all of the new one is kept and has taken over', async () => {
    const [registration, newer] = [new Registration(new Worker('aaa', 'activated')), new Worker('bbb')];
    registration.update.mockImplementation(async () => { registration.installing = newer; });
    browser(registration, () => new Response(text('bbb')));
    const steps: string[] = [];
    const found = checkForUpdate('service-worker.js', page('aaa'), () => steps.push('fetching')).then((what) => { steps.push(what); });
    await vi.waitFor(() => expect(registration.update).toHaveBeenCalled());
    newer.become('installed');
    newer.become('activating');
    await new Promise((resolve) => setImmediate(resolve));
    expect(steps).toEqual(['fetching']);
    registration.active = newer;
    newer.become('activated');
    await found;
    expect(steps).toEqual(['fetching', 'ready']);
  });

  it('is ready at once when the browser has kept the new one already', async () => {
    const registration = new Registration(new Worker('bbb', 'activated'));
    browser(registration, () => new Response(text('bbb')));
    expect(await checkForUpdate('service-worker.js', page('aaa'))).toBe('ready');
    expect(registration.update).not.toHaveBeenCalled();
  });

  it('is never ready when a file of the new one is missing', async () => {
    const [registration, newer] = [new Registration(new Worker('aaa', 'activated')), new Worker('bbb')];
    registration.update.mockImplementation(async () => { registration.installing = newer; });
    browser(registration, () => new Response(text('bbb')));
    const found = checkForUpdate('service-worker.js', page('aaa'));
    await vi.waitFor(() => expect(registration.update).toHaveBeenCalled());
    newer.become('redundant');
    expect(await found).toBe('not fetched');
  });

  it('is not ready when the connection goes on the way, or the browser finds nothing new', async () => {
    const registration = new Registration(new Worker('aaa', 'activated'));
    browser(registration, () => new Response(text('bbb')));
    expect(await checkForUpdate('service-worker.js', page('aaa'))).toBe('not fetched');
    registration.update.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await checkForUpdate('service-worker.js', page('aaa'))).toBe('not fetched');
  });

  it('says when there is no connection', async () => {
    browser(new Registration(new Worker('aaa', 'activated')), () => { throw new TypeError('Failed to fetch'); });
    expect(await checkForUpdate('service-worker.js', page('aaa'))).toBe('offline');
  });

  it('cannot tell where the site is not kept, or something else answers', async () => {
    browser(undefined, () => new Response(text('bbb')));
    expect(await checkForUpdate('service-worker.js', page(undefined))).toBe('not kept');
    const registration = new Registration(new Worker('aaa', 'activated'));
    browser(registration, () => new Response('Not found', { status: 404 }));
    expect(await checkForUpdate('service-worker.js', page('aaa'))).toBe('not kept');
    browser(registration, () => new Response('<!doctype html><title>Sign in to the network</title>'));
    expect(await checkForUpdate('service-worker.js', page('aaa'))).toBe('not kept');
  });

  it('waits no longer than it must for a worker that cannot say its version', async () => {
    vi.useFakeTimers();
    try {
      const answer = versionOf({ postMessage() {} } as never);
      await vi.advanceTimersByTimeAsync(3000);
      expect(await answer).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
});
